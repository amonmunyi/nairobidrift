import { createHash, createSign } from "node:crypto";

const enabled = process.env.PLAYER_DATA_SYNC_ENABLED === "true";
if (!enabled) {
  console.log("Player data sync skipped: PLAYER_DATA_SYNC_ENABLED is not true.");
  process.exit(0);
}

if (enabled) {
  throw new Error("FUT-DB production sync is not implemented in this validation-only migration. Use npm run validate:futdb; no database writes are permitted.");
}

const providerUrl = process.env.PLAYER_DATA_PROVIDER_URL;
const providerToken = process.env.PLAYER_DATA_PROVIDER_TOKEN;
const edition = process.env.PLAYER_DATA_EDITION;
const projectId = process.env.FIREBASE_PROJECT_ID;
const serviceAccountRaw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
if (!providerUrl || !providerToken || !edition || !projectId || !serviceAccountRaw) {
  throw new Error("Sync is enabled but provider URL/token, edition, Firebase project ID or service account is missing.");
}

const serviceAccount = JSON.parse(serviceAccountRaw);
const now = new Date().toISOString();
const source = process.env.PLAYER_DATA_SOURCE;
if (source !== "futdb") {
  throw new Error("PLAYER_DATA_SOURCE must be explicitly set to futdb before sync can run.");
}

function assetUrl(...values) {
  const candidate = values.find(value => typeof value === "string" && value.trim());
  if (!candidate) return undefined;
  try {
    const url = new URL(candidate.trim());
    return ["https:", "http:"].includes(url.protocol) ? url.toString() : undefined;
  } catch {
    return undefined;
  }
}

function firestoreValue(value) {
  if (value === null) return { nullValue: null };
  if (typeof value === "string") return { stringValue: value };
  if (typeof value === "boolean") return { booleanValue: value };
  if (typeof value === "number") return Number.isInteger(value) ? { integerValue: String(value) } : { doubleValue: value };
  if (Array.isArray(value)) return { arrayValue: { values: value.map(firestoreValue) } };
  if (typeof value === "object") return { mapValue: { fields: Object.fromEntries(Object.entries(value).map(([k,v]) => [k,firestoreValue(v)])) } };
  throw new Error("Unsupported Firestore value.");
}
function fromFirestoreValue(value) {
  if (!value) return null;
  if ("stringValue" in value) return value.stringValue;
  if ("integerValue" in value) return Number(value.integerValue);
  if ("doubleValue" in value) return value.doubleValue;
  if ("booleanValue" in value) return value.booleanValue;
  if ("timestampValue" in value) return value.timestampValue;
  if ("nullValue" in value) return null;
  if ("mapValue" in value) return Object.fromEntries(Object.entries(value.mapValue.fields || {}).map(([k,v]) => [k,fromFirestoreValue(v)]));
  if ("arrayValue" in value) return (value.arrayValue.values || []).map(fromFirestoreValue);
  return null;
}
function decodeFields(fields = {}) {
  return Object.fromEntries(Object.entries(fields).map(([k,v]) => [k,fromFirestoreValue(v)]));
}
function base64url(value) {
  return Buffer.from(value).toString("base64url");
}
async function accessToken() {
  const issued = Math.floor(Date.now() / 1000);
  const header = base64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claims = base64url(JSON.stringify({
    iss: serviceAccount.client_email,
    scope: "https://www.googleapis.com/auth/datastore",
    aud: serviceAccount.token_uri || "https://oauth2.googleapis.com/token",
    iat: issued,
    exp: issued + 3600
  }));
  const unsigned = header + "." + claims;
  const signer = createSign("RSA-SHA256");
  signer.update(unsigned);
  signer.end();
  const assertion = unsigned + "." + signer.sign(serviceAccount.private_key).toString("base64url");
  const response = await fetch(serviceAccount.token_uri || "https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion })
  });
  if (!response.ok) throw new Error("Google OAuth token exchange failed: " + response.status);
  return (await response.json()).access_token;
}
async function request(url, options = {}) {
  const response = await fetch(url, options);
  if (!response.ok) throw new Error("Request failed (" + response.status + "): " + (await response.text()).slice(0, 500));
  return response.status === 204 ? null : response.json();
}

const providerResponse = await request(providerUrl + (providerUrl.includes("?") ? "&" : "?") + "edition=" + encodeURIComponent(edition), {
  headers: { authorization: "Bearer " + providerToken, accept: "application/json" }
});
if (!providerResponse || providerResponse.edition !== edition || !Array.isArray(providerResponse.players)) {
  throw new Error("Provider response must contain the requested edition and a players array.");
}
const incoming = new Map();
for (const player of providerResponse.players) {
  if (!player.sourceId || !player.name || !player.position) throw new Error("Provider returned a player without sourceId, name or position.");
  if (player.edition && player.edition !== edition) throw new Error("Provider returned a player from a different edition.");
  const id = [source, edition, String(player.sourceId)].join("_").replace(/[^a-zA-Z0-9_-]/g, "_");
  const record = {
    source, sourceId: String(player.sourceId), edition, name: String(player.name),
    normalizedName: String(player.name).normalize("NFKD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase().replace(/\s+/g, " "),
    position: String(player.position), syncedAt: now, isActive: true,
    ...(Number.isInteger(player.overall) ? { overall: player.overall } : {}),
    ...(player.club ? { club: String(player.club) } : {}),
    ...(player.nation ? { nation: String(player.nation) } : {}),
    ...(player.league ? { league: String(player.league) } : {}),
    ...(player.rarity ? { rarity: String(player.rarity) } : {}),
    ...(assetUrl(player.cardImageUrl, player.card_image_url, player.playerCardImage, player.player_card_image, player.imageUrl, player.image_url, player.image) ? { cardImageUrl: assetUrl(player.cardImageUrl, player.card_image_url, player.playerCardImage, player.player_card_image, player.imageUrl, player.image_url, player.image) } : {}),
    ...(assetUrl(player.portraitUrl, player.portrait_url, player.faceUrl, player.face_url, player.headshotUrl, player.headshot_url) ? { portraitUrl: assetUrl(player.portraitUrl, player.portrait_url, player.faceUrl, player.face_url, player.headshotUrl, player.headshot_url) } : {}),
    ...(assetUrl(player.imageUrl, player.image_url, player.image) ? { imageUrl: assetUrl(player.imageUrl, player.image_url, player.image) } : {}),
    ...(assetUrl(player.clubBadgeUrl, player.club_badge_url, player.clubImageUrl, player.club_image_url) ? { clubBadgeUrl: assetUrl(player.clubBadgeUrl, player.club_badge_url, player.clubImageUrl, player.club_image_url) } : {}),
    ...(assetUrl(player.nationFlagUrl, player.nation_flag_url, player.nationImageUrl, player.nation_image_url, player.flagUrl) ? { nationFlagUrl: assetUrl(player.nationFlagUrl, player.nation_flag_url, player.nationImageUrl, player.nation_image_url, player.flagUrl) } : {}),
    ...(assetUrl(player.leagueBadgeUrl, player.league_badge_url, player.leagueImageUrl, player.league_image_url) ? { leagueBadgeUrl: assetUrl(player.leagueBadgeUrl, player.league_badge_url, player.leagueImageUrl, player.league_image_url) } : {}),
    ...(player.sourceUrl ? { sourceUrl: String(player.sourceUrl) } : {}),
    ...(providerResponse.sourceUpdatedAt ? { sourceUpdatedAt: String(providerResponse.sourceUpdatedAt) } : {})
  };
  const hashPayload = { ...record };
  delete hashPayload.syncedAt;
  const contentHash = createHash("sha256").update(JSON.stringify(hashPayload, Object.keys(hashPayload).sort())).digest("hex");
  record.contentHash = contentHash;
  incoming.set(id, record);
}

const token = await accessToken();
const base = "https://firestore.googleapis.com/v1/projects/" + projectId + "/databases/(default)/documents";
const existingDocuments = [];
let pageToken = "";
do {
  const pageUrl = base + "/externalPlayers?pageSize=1000" + (pageToken ? "&pageToken=" + encodeURIComponent(pageToken) : "");
  const page = await request(pageUrl, { headers: { authorization: "Bearer " + token } });
  existingDocuments.push(...(page.documents || []));
  pageToken = page.nextPageToken || "";
} while (pageToken);
const existing = new Map(existingDocuments.map(doc => [doc.name.split("/").pop(), decodeFields(doc.fields)]));
const writes = [];
let added = 0, changed = 0, unchanged = 0, removed = 0;
for (const [id, record] of incoming) {
  const old = existing.get(id);
  if (old?.contentHash === record.contentHash) unchanged++;
  else if (old) changed++;
  else added++;
  writes.push({ update: { name: base + "/externalPlayers/" + id, fields: Object.fromEntries(Object.entries(record).map(([k,v]) => [k,firestoreValue(v)])) } });
}
for (const [id, old] of existing) {
  if (old.source === source && old.edition === edition && !incoming.has(id) && old.isActive !== false) {
    removed++;
    writes.push({ update: { name: base + "/externalPlayers/" + id, fields: Object.fromEntries(Object.entries({ ...old, isActive: false, syncedAt: now }).map(([k,v]) => [k,firestoreValue(v)])) } });
  }
}
const meta = {
  source, edition, status: "synced", lastSyncedAt: now,
  sourceUpdatedAt: providerResponse.sourceUpdatedAt || null,
  playerCount: incoming.size, addedCount: added, changedCount: changed,
  unchangedCount: unchanged, deactivatedCount: removed
};
writes.push({ update: { name: base + "/playerDataMeta/" + source + "_" + edition, fields: Object.fromEntries(Object.entries(meta).map(([k,v]) => [k,firestoreValue(v)])) } });
for (let i = 0; i < writes.length; i += 450) {
  await request(base + ":commit", {
    method: "POST",
    headers: { authorization: "Bearer " + token, "content-type": "application/json" },
    body: JSON.stringify({ writes: writes.slice(i, i + 450) })
  });
}
console.log(JSON.stringify({ source, edition, ...meta }, null, 2));
