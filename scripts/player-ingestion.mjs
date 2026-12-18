import { getFutDbItems, mapFutDbPlayer } from "./futdb-client.mjs";

export const FUTDB_SUPPORTED_EDITION = "FC 27";
export const MAX_PROVIDER_PAGES = 1000;

export function stablePlayerDocumentId(source, edition, sourceId) {
  return [source, edition, sourceId]
    .map((part) => String(part).trim().replace(/[^a-zA-Z0-9_-]/g, "_"))
    .join("_");
}

export function stableJson(value) {
  if (Array.isArray(value)) return value.map(stableJson);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.keys(value).sort().map((key) => [key, stableJson(value[key])]));
  }
  return value;
}

export function hashPlayerRecord(record, createHash) {
  const payload = { ...record };
  delete payload.syncedAt;
  delete payload.contentHash;
  return createHash("sha256").update(JSON.stringify(stableJson(payload))).digest("hex");
}

export function mapFutDbCardToStagingRecord(card, retrievedAt) {
  const mapped = mapFutDbPlayer(card, FUTDB_SUPPORTED_EDITION);
  if (!mapped.name || mapped.name === "Unknown player") {
    throw new Error("FUT-DB returned a card without a usable player name.");
  }
  if (!Number.isInteger(mapped.overall) || mapped.overall < 1 || mapped.overall > 99) {
    throw new Error("FUT-DB card " + mapped.sourceId + " has no valid overall rating.");
  }
  if (!mapped.position || mapped.position === "—") {
    throw new Error("FUT-DB card " + mapped.sourceId + " has no valid position.");
  }

  const id = stablePlayerDocumentId("futdb", FUTDB_SUPPORTED_EDITION, mapped.sourceId);
  return {
    id,
    source: "futdb",
    sourceId: mapped.sourceId,
    recordType: "ultimate_team",
    edition: FUTDB_SUPPORTED_EDITION,
    name: mapped.name,
    normalizedName: mapped.name.normalize("NFKD").replace(/[\\u0300-\\u036f]/g, "").trim().toLowerCase().replace(/\\s+/g, " "),
    position: mapped.position,
    overall: mapped.overall,
    ...(mapped.resourceId !== undefined ? { resourceId: mapped.resourceId } : {}),
    ...(mapped.resourceBaseId !== undefined ? { resourceBaseId: mapped.resourceBaseId } : {}),
    ...(mapped.clubId !== undefined ? { clubId: mapped.clubId } : {}),
    ...(mapped.leagueId !== undefined ? { leagueId: mapped.leagueId } : {}),
    ...(mapped.nationId !== undefined ? { nationId: mapped.nationId } : {}),
    ...(mapped.rarityId !== undefined ? { rarityId: mapped.rarityId } : {}),
    ...(mapped.cardVersion ? { cardVersion: mapped.cardVersion } : {}),
    ...(mapped.alternatePositions ? { alternatePositions: mapped.alternatePositions } : {}),
    ...(mapped.playStyles ? { playStyles: mapped.playStyles } : {}),
    ...(mapped.playStylesPlus ? { playStylesPlus: mapped.playStylesPlus } : {}),
    ...(mapped.roles ? { roles: mapped.roles } : {}),
    ...(mapped.rolesPlusPlus ? { rolesPlusPlus: mapped.rolesPlusPlus } : {}),
    attributes: mapped.attributes,
    retrievedAt,
    publicationStatus: "staging",
    rightsStatus: "approved-for-staging-only",
    displayApproved: false,
    imageMode: "placeholder",
  };
}

export function mapFutDbBatch(cards, retrievedAt) {
  if (!Array.isArray(cards) || cards.length === 0) {
    throw new Error("Provider returned an empty player catalogue; refusing to treat it as a valid sync.");
  }
  const seen = new Set();
  return cards.map((card) => {
    const record = mapFutDbCardToStagingRecord(card, retrievedAt);
    if (seen.has(record.id)) throw new Error("Provider returned duplicate card id: " + record.sourceId);
    seen.add(record.id);
    return record;
  });
}

export function planStagingUpserts(incoming, existing, createHash) {
  const writes = [];
  let added = 0;
  let changed = 0;
  let unchanged = 0;

  for (const record of incoming) {
    const contentHash = hashPlayerRecord(record, createHash);
    const next = { ...record, contentHash };
    const old = existing.get(record.id);
    if (old?.contentHash === contentHash) {
      unchanged += 1;
      continue;
    }
    if (old) changed += 1;
    else added += 1;
    writes.push(next);
  }

  return { writes, added, changed, unchanged, deactivated: 0 };
}

export async function fetchAllFutDbPlayers({ apiKey, baseUrl, fetchImpl = fetch, sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)) }) {
  const { futDbRequest } = await import("./futdb-client.mjs");
  const all = [];
  let page = 1;
  let pageTotal = 1;

  while (page <= pageTotal) {
    const response = await retryProviderRequest(() =>
      futDbRequest("/api/players?page=" + page, { apiKey, baseUrl, fetchImpl })
    );
    const items = getFutDbItems(response.data, "players");
    const pagination = response.data.pagination || {};
    const reportedPage = Number(pagination.page ?? page);
    const reportedTotal = Number(pagination.pageTotal ?? 1);
    if (reportedPage !== page || !Number.isInteger(reportedTotal) || reportedTotal < page || reportedTotal > MAX_PROVIDER_PAGES) {
      throw new Error("FUT-DB returned invalid pagination metadata; refusing a partial import.");
    }
    if (page === 1) pageTotal = reportedTotal;
    if (reportedTotal !== pageTotal) throw new Error("FUT-DB pagination changed during import; retry the sync later.");
    all.push(...items);
    if (page < pageTotal) await sleep(250);
    page += 1;
  }

  if (!all.length) throw new Error("FUT-DB returned no player cards; refusing an empty import.");
  return { players: all, pageTotal };
}

async function retryProviderRequest(operation) {
  let lastError;
  for (let attempt = 0; attempt < 4; attempt += 1) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;
      const retryable = error?.status === 429 || (error?.status >= 500 && error?.status <= 599);
      if (!retryable || attempt === 3) throw error;
      const retryHeader = Number(error?.rateLimit?.retryAfter);
      const delay = Number.isFinite(retryHeader) && retryHeader > 0
        ? Math.min(retryHeader * 1000, 60000)
        : Math.min(1000 * (2 ** attempt), 15000);
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }
  throw lastError;
}
