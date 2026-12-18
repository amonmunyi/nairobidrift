import { createHash, createSign } from "node:crypto";
import { fetchAllFutDbPlayers, mapFutDbBatch, planStagingUpserts } from "./player-ingestion.mjs";

const enabled = process.env.PLAYER_DATA_SYNC_ENABLED === "true";
if (!enabled) {
  console.log("Player ingestion skipped: PLAYER_DATA_SYNC_ENABLED is not true.");
  process.exit(0);
}

const permissionApproved = process.env.PLAYER_DATA_PERMISSION_APPROVED === "true";
const permissionReference = process.env.PLAYER_DATA_PERMISSION_REFERENCE?.trim();
if (!permissionApproved || !permissionReference) {
  throw new Error("Player ingestion is locked. Written provider permission and PLAYER_DATA_PERMISSION_REFERENCE are required before fetching or storing provider data.");
}
const apiKey = process.env.FUTDB_API_KEY;
const projectId = process.env.FIREBASE_PROJECT_ID;
const serviceAccountRaw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
if (!apiKey || !projectId || !serviceAccountRaw) {
  throw new Error("FUTDB_API_KEY, FIREBASE_PROJECT_ID and FIREBASE_SERVICE_ACCOUNT_JSON are required.");
}
if (process.env.PLAYER_DATA_EDITION !== "FC 27") {
  throw new Error("FUT-DB edition coverage is only configured for FC 27. Do not label its current catalogue as another edition.");
}

const serviceAccount = JSON.parse(serviceAccountRaw);
if (!serviceAccount.client_email || !serviceAccount.private_key) {
  throw new Error("Firebase service account JSON is missing client_email or private_key.");
}
const baseUrl = process.env.FUTDB_API_BASE_URL || "https://api.fut-db.com";
const now = new Date().toISOString();

function base64url(value) {
  return Buffer.from(value).toString("base64url");
}
function firestoreValue(value) {
  if (value === null) return { nullValue: null };
  if (typeof value === "string") return { stringValue: value };
  if (typeof value === "boolean") return { booleanValue: value };
  if (typeof value === "number") return Number.isInteger(value) ? { integerValue: String(value) } : { doubleValue: value };
  if (Array.isArray(value)) return { arrayValue: { values: value.map(firestoreValue) } };
  if (typeof value === "object") return { mapValue: { fields: Object.fromEntries(Object.entries(value).map(([key, item]) => [key, firestoreValue(item)])) } };
  throw new Error("Unsupported Firestore value.");
}
function fromFirestoreValue(value) {
  if (!value) return null;
  if ("stringValue" in value) return value.stringValue;
  if ("integerValue" in value) return Number(value.integerValue);
  if ("doubleValue" in value) return value.doubleValue;
  if ("booleanValue" in value) return value.booleanValue;
  if ("nullValue" in value) return null;
  if ("mapValue" in value) return Object.fromEntries(Object.entries(value.mapValue.fields || {}).map(([key, item]) => [key, fromFirestoreValue(item)]));
  if ("arrayValue" in value) return (value.arrayValue.values || []).map(fromFirestoreValue);
  return null;
}
function decodeFields(fields = {}) {
  return Object.fromEntries(Object.entries(fields).map(([key, value]) => [key, fromFirestoreValue(value)]));
}
async function request(url, options = {}) {
  const response = await fetch(url, options);
  if (!response.ok) throw new Error("Firestore request failed (" + response.status + "): " + (await response.text()).slice(0, 400));
  return response.status === 204 ? null : response.json();
}
async function getGoogleAccessToken() {
  const issued = Math.floor(Date.now() / 1000);
  const header = base64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claims = base64url(JSON.stringify({
    iss: serviceAccount.client_email,
    scope: "https://www.googleapis.com/auth/datastore",
    aud: serviceAccount.token_uri || "https://oauth2.googleapis.com/token",
    iat: issued,
    exp: issued + 3600,
  }));
  const unsigned = header + "." + claims;
  const signer = createSign("RSA-SHA256");
  signer.update(unsigned);
  signer.end();
  const assertion = unsigned + "." + signer.sign(serviceAccount.private_key).toString("base64url");
  const response = await fetch(serviceAccount.token_uri || "https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion }),
  });
  if (!response.ok) throw new Error("Google OAuth token exchange failed: " + response.status);
  return (await response.json()).access_token;
}

const { players, pageTotal } = await fetchAllFutDbPlayers({ apiKey, baseUrl });
const incoming = mapFutDbBatch(players, now);
const accessToken = await getGoogleAccessToken();
const documentsBase = "https://firestore.googleapis.com/v1/projects/" + projectId + "/databases/(default)/documents";
const existingDocuments = [];
let pageToken = "";
do {
  const url = documentsBase + "/playerImportStaging?pageSize=1000" + (pageToken ? "&pageToken=" + encodeURIComponent(pageToken) : "");
  const result = await request(url, { headers: { authorization: "Bearer " + accessToken } });
  existingDocuments.push(...(result.documents || []));
  pageToken = result.nextPageToken || "";
} while (pageToken);

const existing = new Map(existingDocuments
  .filter((document) => document.fields?.source?.stringValue === "futdb" && document.fields?.edition?.stringValue === "FC 27")
  .map((document) => [document.name.split("/").pop(), decodeFields(document.fields)]));
const plan = planStagingUpserts(incoming, existing, createHash);
const writes = plan.writes.map((record) => ({
  update: {
    name: documentsBase + "/playerImportStaging/" + record.id,
    fields: Object.fromEntries(Object.entries(record).map(([key, value]) => [key, firestoreValue(value)])),
  },
}));
const meta = {
  source: "futdb",
  recordType: "ultimate_team",
  edition: "FC 27",
  status: "staged",
  rightsStatus: "permission_approved_for_staging",
  permissionReference,
  lastSyncedAt: now,
  providerPageCount: pageTotal,
  playerCount: incoming.length,
  addedCount: plan.added,
  changedCount: plan.changed,
  unchangedCount: plan.unchanged,
  deactivatedCount: 0,
  publicationEnabled: false,
};
writes.push({
  update: {
    name: documentsBase + "/playerImportMeta/futdb_FC_27",
    fields: Object.fromEntries(Object.entries(meta).map(([key, value]) => [key, firestoreValue(value)])),
  },
});

for (let index = 0; index < writes.length; index += 400) {
  await request(documentsBase + ":commit", {
    method: "POST",
    headers: { authorization: "Bearer " + accessToken, "content-type": "application/json" },
    body: JSON.stringify({ writes: writes.slice(index, index + 400) }),
  });
}

console.log(JSON.stringify({
  ...meta,
  stagedWrites: plan.writes.length,
  note: "Staging only. No public player catalogue or playerDataMeta approval was changed.",
}, null, 2));
