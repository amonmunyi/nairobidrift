const DEFAULT_BASE_URL = "https://api.fut-db.com";

export function getFutDbItems(payload, label = "endpoint") {
  if (!payload || typeof payload !== "object" || !Array.isArray(payload.items)) {
    throw new Error(`FUT-DB ${label} response must contain an items array.`);
  }
  return payload.items;
}

export function mapFutDbPlayer(card, edition) {
  if (!card || typeof card !== "object" || !Number.isInteger(card.id)) {
    throw new Error("FUT-DB player card is missing its numeric id.");
  }
  const name = card.name || card.commonName ||
    [card.firstName, card.lastName].filter(Boolean).join(" ") || "Unknown player";
  const id = String(card.id);
  return {
    source: "futdb",
    sourceId: id,
    futdbId: card.id,
    ...(Number.isInteger(card.resourceId) ? { resourceId: card.resourceId } : {}),
    ...(Number.isInteger(card.resourceBaseId) ? { resourceBaseId: card.resourceBaseId } : {}),
    edition,
    name: String(name),
    position: typeof card.position === "string" && card.position ? card.position : "—",
    ...(Number.isInteger(card.rating) ? { overall: card.rating } : {}),
    ...(Number.isInteger(card.club) ? { clubId: card.club } : {}),
    ...(Number.isInteger(card.league) ? { leagueId: card.league } : {}),
    ...(Number.isInteger(card.nation) ? { nationId: card.nation } : {}),
    ...(Number.isInteger(card.rarity) ? { rarityId: card.rarity } : {}),
    ...(typeof card.version === "string" ? { cardVersion: card.version } : {}),
    ...(Array.isArray(card.positionAlternatives) ? { alternatePositions: card.positionAlternatives } : {}),
    ...(Array.isArray(card.playStyles) ? { playStyles: card.playStyles } : {}),
    ...(Array.isArray(card.playStylesPlus) ? { playStylesPlus: card.playStylesPlus } : {}),
    ...(Array.isArray(card.roles) ? { roles: card.roles } : {}),
    ...(Array.isArray(card.rolesPlusPlus) ? { rolesPlusPlus: card.rolesPlusPlus } : {}),
    attributes: {
      ...(card.paceAttributes ? { pace: card.paceAttributes } : {}),
      ...(card.shootingAttributes ? { shooting: card.shootingAttributes } : {}),
      ...(card.passingAttributes ? { passing: card.passingAttributes } : {}),
      ...(card.dribblingAttributes ? { dribbling: card.dribblingAttributes } : {}),
      ...(card.defendingAttributes ? { defending: card.defendingAttributes } : {}),
      ...(card.physicalityAttributes ? { physicality: card.physicalityAttributes } : {}),
      ...(card.goalkeeperAttributes ? { goalkeeper: card.goalkeeperAttributes } : {}),
    },
    // The image endpoint is authenticated. Do not expose the API key in a browser URL
    // or pretend this endpoint is a public image URL.
    providerImagePath: `/api/players/${id}/image`,
  };
}

export async function futDbRequest(path, {
  apiKey,
  baseUrl = DEFAULT_BASE_URL,
  fetchImpl = fetch,
} = {}) {
  if (!apiKey) throw new Error("FUTDB_API_KEY is required.");
  const url = new URL(path, baseUrl.endsWith("/") ? baseUrl : baseUrl + "/");
  const response = await fetchImpl(url, {
    headers: { "X-AUTH-TOKEN": apiKey, accept: "application/json" },
  });
  const rateLimit = {
    limit: response.headers.get("x-ratelimit-limit"),
    remaining: response.headers.get("x-ratelimit-remaining"),
    retryAfter: response.headers.get("x-ratelimit-retry-after") || response.headers.get("retry-after"),
  };
  if (!response.ok) {
    const body = await response.text();
    let detail = body.slice(0, 300);
    try {
      const parsed = JSON.parse(body);
      detail = parsed.message || parsed.error || detail;
    } catch { /* Keep the short response body. */ }
    const error = new Error(`FUT-DB request failed (${response.status}): ${detail}`);
    error.status = response.status;
    error.rateLimit = rateLimit;
    throw error;
  }
  return {
    data: await response.json(),
    rateLimit,
    contentType: response.headers.get("content-type") || "",
  };
}

export async function validateFutDbReadAccess({
  apiKey,
  baseUrl = DEFAULT_BASE_URL,
  fetchImpl = fetch,
} = {}) {
  if (!apiKey) throw new Error("Set FUTDB_API_KEY before running the validation.");
  const checks = [
    ["players", "/api/players?page=1"],
    ["clubs", "/api/clubs?page=1"],
    ["leagues", "/api/leagues?page=1"],
    ["nations", "/api/nations?page=1"],
    ["rarities", "/api/rarities?page=1"],
  ];
  const results = [];
  for (const [name, path] of checks) {
    const response = await futDbRequest(path, { apiKey, baseUrl, fetchImpl });
    const items = getFutDbItems(response.data, name);
    results.push({
      name,
      count: items.length,
      page: response.data.pagination?.page ?? 1,
      pageTotal: response.data.pagination?.pageTotal ?? null,
      sampleFields: items[0] ? Object.keys(items[0]) : [],
      rateLimit: response.rateLimit,
    });
  }
  return {
    provider: "futdb",
    mode: "read-only-validation",
    databaseWrites: false,
    permissionToRedistribute: "not-confirmed",
    results,
  };
}
