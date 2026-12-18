import { createServer } from "node:http";
import { URL } from "node:url";
import Busboy from "busboy";
import { createRemoteJWKSet, jwtVerify } from "jose";
import { loadTemplateMetadata, parseEaFile, parseCareerData } from "eafc-db-kit";

const PORT = Number(process.env.PORT || 10000);
const PROJECT_ID = process.env.FIREBASE_PROJECT_ID || "nairobidrift-cdae2";
const MAX_FILE_BYTES = 24 * 1024 * 1024;
const MAX_IMPORTS_PER_HOUR = 5;
const RATE_WINDOW_MS = 60 * 60 * 1000;
const allowedOrigins = new Set(
  (process.env.ALLOWED_ORIGINS || "https://nairobidrift.onrender.com,https://nairobidrift.com,https://www.nairobidrift.com,https://nairobidrift-preview.onrender.com,http://localhost:5173")
    .split(",").map((origin) => origin.trim()).filter(Boolean)
);
const jwks = createRemoteJWKSet(new URL("https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com"));
const rateBuckets = new Map();

function send(res, status, body, origin) {
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    ...(origin ? {
      "access-control-allow-origin": origin,
      "vary": "Origin",
      "access-control-allow-headers": "Authorization, Content-Type",
      "access-control-allow-methods": "GET, POST, OPTIONS",
    } : {}),
  });
  res.end(JSON.stringify(body));
}

function getOrigin(req) {
  const origin = req.headers.origin;
  if (!origin) return null;
  return allowedOrigins.has(origin) ? origin : false;
}

async function authenticate(req) {
  const authorization = req.headers.authorization || "";
  if (!authorization.startsWith("Bearer ")) throw Object.assign(new Error("Sign in again to import a file."), { status: 401 });
  const token = authorization.slice(7);
  const { payload } = await jwtVerify(token, jwks, {
    issuer: `https://securetoken.google.com/${PROJECT_ID}`,
    audience: PROJECT_ID,
    algorithms: ["RS256"],
  });
  if (typeof payload.sub !== "string" || !payload.sub) throw Object.assign(new Error("Invalid account token."), { status: 401 });
  return payload.sub;
}

function checkRateLimit(uid) {
  const now = Date.now();
  const current = (rateBuckets.get(uid) || []).filter((time) => now - time < RATE_WINDOW_MS);
  if (current.length >= MAX_IMPORTS_PER_HOUR) {
    rateBuckets.set(uid, current);
    throw Object.assign(new Error("Import limit reached. Try again later."), { status: 429 });
  }
  current.push(now);
  rateBuckets.set(uid, current);
  if (rateBuckets.size > 5000) {
    for (const [key, values] of rateBuckets) {
      if (!values.some((time) => now - time < RATE_WINDOW_MS)) rateBuckets.delete(key);
    }
  }
}

function receiveUpload(req) {
  return new Promise((resolve, reject) => {
    let parser;
    try {
      parser = Busboy({
        headers: req.headers,
        limits: { fileSize: MAX_FILE_BYTES, files: 1, fields: 3, fieldSize: 80 },
      });
    } catch {
      reject(Object.assign(new Error("Send the file as multipart form data."), { status: 400 }));
      return;
    }
    const fields = {};
    let upload = null;
    let fileError = null;
    parser.on("field", (name, value) => { fields[name] = value; });
    parser.on("file", (name, stream, info) => {
      if (name !== "file" || upload) {
        stream.resume();
        fileError = new Error("Upload exactly one file.");
        return;
      }
      const chunks = [];
      let size = 0;
      upload = { filename: info.filename || "EAFC file", mimeType: info.mimeType, bytes: null };
      stream.on("data", (chunk) => {
        size += chunk.length;
        if (size <= MAX_FILE_BYTES) chunks.push(chunk);
      });
      stream.on("limit", () => { fileError = Object.assign(new Error("File exceeds the 24 MB import limit."), { status: 413 }); });
      stream.on("end", () => {
        if (!fileError) upload.bytes = Buffer.concat(chunks, size);
      });
    });
    parser.on("error", () => reject(Object.assign(new Error("Could not read the upload."), { status: 400 })));
    parser.on("close", () => {
      if (fileError) return reject(fileError);
      if (!upload?.bytes?.length) return reject(Object.assign(new Error("Choose a non-empty file."), { status: 400 }));
      resolve({ ...upload, ...fields });
    });
    req.pipe(parser);
  });
}

function jsonSafe(value) {
  return JSON.parse(JSON.stringify(value, (_key, item) => {
    if (typeof item === "bigint") return item.toString();
    if (item instanceof Uint8Array) return Array.from(item);
    return item;
  }));
}

function tableSummary(file) {
  return (file.databases || []).map((database) => ({
    index: database.index,
    platform: database.platform,
    endianness: database.endianness,
    tableCount: database.tableCount,
    tables: (database.tables || []).map((table) => ({
      name: table.name || table.shortName,
      shortName: table.shortName,
      recordCount: table.records?.length || 0,
      records: jsonSafe((table.records || []).slice(0, 120)),
    })),
  }));
}

function summarizeCareer(career) {
  return {
    competitions: jsonSafe(career.competitions.slice(0, 300)),
    standings: jsonSafe(career.standings.slice(0, 300)),
    fixtures: jsonSafe(career.fixtures.slice(0, 500)),
    playerStats: jsonSafe(career.playerStats.slice(0, 1000)),
    settings: jsonSafe(career.settings.slice(0, 200)),
    tasks: jsonSafe(career.tasks.slice(0, 200)),
    sections: jsonSafe(career.sections),
  };
}

async function processUpload(upload) {
  const version = ["FC 25", "FC 26", "FC 27"].includes(upload.version) ? upload.version : "FC 27";
  const requestedMode = ["auto", "squad", "career"].includes(upload.mode) ? upload.mode : "auto";
  const filename = upload.filename.replace(/[\\/]/g, "").slice(0, 180) || "EAFC file";
  const detectedCareer = /^(Career|ManagerCareer|PlayerCareer|CmMgrC|CmPlr)/i.test(filename) || /\.career$/i.test(filename);
  const detectedFut = /^(FutSquads|WomenWocSquads|WocSquads)/i.test(filename);
  const kind = requestedMode === "auto" ? (detectedCareer ? "career" : "squad") : requestedMode;
  const database = detectedFut ? "fut" : "main";
  const bytes = new Uint8Array(upload.bytes);

  if (kind === "career") {
    let career;
    try {
      career = parseCareerData(bytes, {
        fileName: filename,
        limits: { maxFileBytes: MAX_FILE_BYTES, maxTotalRecords: 250000, maxDecodedValues: 3000000, maxDecodedStringBytes: 32 * 1024 * 1024 },
      });
    } catch (error) {
      throw Object.assign(new Error(error instanceof Error ? error.message : "This career save could not be parsed."), { status: 422 });
    }
    let databaseData = [];
    let databaseWarning = null;
    try {
      const metadata = await loadTemplateMetadata(version, "main", MAX_FILE_BYTES);
      const parsed = parseEaFile(bytes, {
        fileName: filename,
        kind: "career",
        metadata,
        tables: ["players", "teams", "teamplayerlinks", "leagueteamlinks"],
        limits: { maxFileBytes: MAX_FILE_BYTES, maxDatabases: 32, maxTablesPerDatabase: 4096, maxTotalRecords: 250000, maxDecodedValues: 3000000, maxDecodedStringBytes: 32 * 1024 * 1024 },
      });
      databaseData = tableSummary(parsed);
    } catch (error) {
      databaseWarning = error instanceof Error ? error.message : "Database tables were not available in this save.";
    }
    return {
      ok: true,
      kind,
      version,
      fileName: filename,
      byteLength: bytes.byteLength,
      career: summarizeCareer(career),
      databases: databaseData,
      warnings: databaseWarning ? [databaseWarning] : [],
      persisted: false,
    };
  }

  try {
    const metadata = await loadTemplateMetadata(version, database, MAX_FILE_BYTES);
    const parsed = parseEaFile(bytes, {
      fileName: filename,
      kind: "squad",
      metadata,
      tables: ["players", "teams", "teamplayerlinks", "leagueteamlinks"],
      limits: { maxFileBytes: MAX_FILE_BYTES, maxDatabases: 32, maxTablesPerDatabase: 4096, maxTotalRecords: 250000, maxDecodedValues: 3000000, maxDecodedStringBytes: 32 * 1024 * 1024 },
    });
    return {
      ok: true,
      kind,
      version,
      fileName: filename,
      byteLength: bytes.byteLength,
      databases: tableSummary(parsed),
      warnings: jsonSafe(parsed.warnings || []),
      persisted: false,
    };
  } catch (error) {
    throw Object.assign(new Error(error instanceof Error ? error.message : "This squad file could not be parsed."), { status: 422 });
  }
}

const server = createServer(async (req, res) => {
  const origin = getOrigin(req);
  if (origin === false) return send(res, 403, { error: "This website origin is not allowed." });
  if (req.method === "OPTIONS") {
    res.writeHead(204, {
      ...(origin ? { "access-control-allow-origin": origin, "vary": "Origin", "access-control-allow-headers": "Authorization, Content-Type", "access-control-allow-methods": "GET, POST, OPTIONS" } : {}),
    });
    return res.end();
  }
  const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
  if (req.method === "GET" && url.pathname === "/health") return send(res, 200, { ok: true, service: "nairobidrift-file-importer", node: process.versions.node }, origin);
  if (req.method !== "POST" || url.pathname !== "/api/import") return send(res, 404, { error: "Not found." }, origin);
  try {
    const uid = await authenticate(req);
    checkRateLimit(uid);
    const upload = await receiveUpload(req);
    const result = await processUpload(upload);
    return send(res, 200, result, origin);
  } catch (error) {
    const status = Number(error?.status) || (error?.code === "ERR_JWT_EXPIRED" || error?.code === "ERR_JWS_INVALID" ? 401 : 400);
    return send(res, status, { error: error instanceof Error ? error.message : "Import failed." }, origin);
  }
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`NairobiDrift file importer listening on ${PORT}`);
});
