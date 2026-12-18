export type PlayerDataSource = "futdb" | "manual" | "other";

export type ExternalPlayer = {
  id: string;
  source: PlayerDataSource;
  sourceId: string;
  /** FUT-DB card ID. Kept separate from the underlying player identity. */
  futdbId?: number;
  /** EA card resource ID, when supplied by FUT-DB. */
  resourceId?: number;
  resourceBaseId?: number;
  clubId?: number;
  leagueId?: number;
  nationId?: number;
  rarityId?: number;
  cardVersion?: string;
  alternatePositions?: string[];
  playStyles?: string[];
  playStylesPlus?: string[];
  roles?: string[];
  rolesPlusPlus?: string[];
  attributes?: Record<string, Record<string, number | null>>;
  providerImagePath?: string;
  edition: string;
  name: string;
  normalizedName: string;
  position: string;
  overall?: number;
  club?: string;
  nation?: string;
  league?: string;
  rarity?: string;
  /** Primary player-card artwork URL (preferred for card displays). */
  cardImageUrl?: string;
  /** Player portrait/headshot URL. */
  portraitUrl?: string;
  /** Backwards-compatible primary image URL. */
  imageUrl?: string;
  clubBadgeUrl?: string;
  nationFlagUrl?: string;
  leagueBadgeUrl?: string;
  sourceUrl?: string;
  sourceUpdatedAt?: string;
  syncedAt: string;
  contentHash: string;
  isActive: boolean;
};

export type ProviderPlayer = Omit<ExternalPlayer,
  "id" | "source" | "normalizedName" | "syncedAt" | "contentHash" | "isActive"
>;

export type PlayerDataProvider = {
  source: PlayerDataSource;
  fetchPlayers(edition: string): Promise<{
    edition: string;
    sourceUpdatedAt?: string;
    players: ProviderPlayer[];
  }>;
};

export type PlayerChangeSet = {
  added: string[];
  changed: string[];
  unchanged: string[];
  removed: string[];
};

export function normalizePlayerName(name: string): string {
  return name.normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
    .trim().toLocaleLowerCase().replace(/\s+/g, " ");
}

export function validateProviderPlayer(player: ProviderPlayer): void {
  if (!player.sourceId?.trim()) throw new Error("Provider player is missing sourceId.");
  if (!player.name?.trim()) throw new Error("Provider player is missing name.");
  if (!player.position?.trim()) throw new Error(`Player ${player.sourceId} is missing position.`);
  if (!player.edition?.trim()) throw new Error(`Player ${player.sourceId} is missing edition.`);
  if (player.overall !== undefined && (!Number.isInteger(player.overall) || player.overall < 0 || player.overall > 99)) {
    throw new Error(`Player ${player.sourceId} has an invalid overall rating.`);
  }
}

export function comparePlayerHashes(
  previous: Record<string, string>,
  incoming: Record<string, string>,
): PlayerChangeSet {
  const added: string[] = [];
  const changed: string[] = [];
  const unchanged: string[] = [];
  const removed: string[] = [];
  for (const [id, hash] of Object.entries(incoming)) {
    if (!(id in previous)) added.push(id);
    else if (previous[id] !== hash) changed.push(id);
    else unchanged.push(id);
  }
  for (const id of Object.keys(previous)) if (!(id in incoming)) removed.push(id);
  return { added, changed, unchanged, removed };
}
