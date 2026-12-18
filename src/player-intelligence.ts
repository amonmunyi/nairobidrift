export const SUPPORTED_EDITIONS = ["FC 24", "FC 25", "FC 26", "FC 27"] as const;

export type SupportedEdition = typeof SUPPORTED_EDITIONS[number];
export type PlayerRecordType = "career_mode" | "ultimate_team";
export type RightsStatus = "unknown" | "permission_required" | "approved" | "denied";
export type PublicationStatus = "staging" | "approved" | "rejected";

export type ProviderCapability = {
  id: string;
  name: string;
  recordTypes: PlayerRecordType[];
  editions: SupportedEdition[] | "unconfirmed";
  access: "partner_only" | "api_key_required" | "not_selected";
  technicalStatus: "partner_restricted" | "documentation_available" | "credentials_required" | "not_assessed";
  rightsStatus: RightsStatus;
  notes: string;
};

export const PLAYER_DATA_PROVIDERS: ProviderCapability[] = [
  {
    id: "ea-community-api",
    name: "EA FC Community API",
    recordTypes: ["ultimate_team"],
    editions: "unconfirmed",
    access: "partner_only",
    technicalStatus: "partner_restricted",
    rightsStatus: "permission_required",
    notes: "EA currently lists FUT.GG, FUTBIN and FUTWIZ as its approved community partners. NairobiDrift is not currently listed.",
  },
  {
    id: "futdb",
    name: "FUT-DB",
    recordTypes: ["ultimate_team"],
    editions: "unconfirmed",
    access: "api_key_required",
    technicalStatus: "credentials_required",
    rightsStatus: "permission_required",
    notes: "Published REST documentation exists. Authenticated endpoint access and written rights for public display/caching must be verified separately.",
  },
  {
    id: "career-mode-provider",
    name: "Career Mode provider (not selected)",
    recordTypes: ["career_mode"],
    editions: "unconfirmed",
    access: "not_selected",
    technicalStatus: "not_assessed",
    rightsStatus: "unknown",
    notes: "No Career Mode catalogue provider has passed access and licensing review.",
  },
];

export type PlayerRecordBase = {
  schemaVersion: 1;
  id: string;
  recordType: PlayerRecordType;
  edition: SupportedEdition;
  playerName: string;
  providerId: string;
  providerRecordId: string;
  sourceUrl?: string;
  retrievedAt: string;
  sourceUpdatedAt?: string;
  rights: {
    status: RightsStatus;
    permissionReference?: string;
  };
  publicationStatus: PublicationStatus;
  image: { mode: "placeholder" };
};

export type CareerModePlayerRecord = PlayerRecordBase & {
  recordType: "career_mode";
  careerMode: {
    overall?: number;
    potential?: number;
    age?: number;
    value?: number;
    wage?: number;
    attributes?: Record<string, number | null>;
  };
  ultimateTeam?: never;
};

export type UltimateTeamPlayerRecord = PlayerRecordBase & {
  recordType: "ultimate_team";
  ultimateTeam: {
    cardId: string;
    overall: number;
    rarity?: string;
    cardVersion?: string;
    positions?: string[];
    playStyles?: string[];
    playStylesPlus?: string[];
    attributes?: Record<string, number | null>;
  };
  careerMode?: never;
};

export type PlayerIntelligenceRecord = CareerModePlayerRecord | UltimateTeamPlayerRecord;

function isRating(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= 99;
}

function validateAttributes(attributes: Record<string, number | null> | undefined, label: string): void {
  if (!attributes) return;
  for (const [key, value] of Object.entries(attributes)) {
    if (value !== null && (typeof value !== "number" || !Number.isFinite(value) || value < 0 || value > 99)) {
      throw new Error(label + ' attribute "' + key + '" must be null or a number from 0 to 99.');
    }
  }
}

export function validatePlayerIntelligenceRecord(record: PlayerIntelligenceRecord): void {
  if (record.schemaVersion !== 1) throw new Error("Unsupported player record schema version.");
  if (!SUPPORTED_EDITIONS.includes(record.edition)) throw new Error("Unsupported EA FC edition.");
  if (!record.id.trim() || !record.playerName.trim()) throw new Error("Player record requires an id and player name.");
  if (!record.providerId.trim() || !record.providerRecordId.trim()) throw new Error("Player record requires provider provenance.");
  if (!record.retrievedAt || Number.isNaN(Date.parse(record.retrievedAt))) throw new Error("retrievedAt must be a valid timestamp.");
  if (record.sourceUrl) {
    let parsed: URL;
    try { parsed = new URL(record.sourceUrl); } catch { throw new Error("sourceUrl must be a valid HTTPS URL."); }
    if (parsed.protocol !== "https:") throw new Error("sourceUrl must be a valid HTTPS URL.");
  }
  if (record.image?.mode !== "placeholder") throw new Error("Only neutral placeholder images are enabled in this release.");
  if (record.rights.status === "approved" && !record.rights.permissionReference?.trim()) {
    throw new Error("Approved rights require a written permission reference.");
  }
  if (record.publicationStatus === "approved" && record.rights.status !== "approved") {
    throw new Error("A record cannot be published without approved usage rights.");
  }

  if (record.recordType === "career_mode") {
    if ("ultimateTeam" in record && record.ultimateTeam !== undefined) throw new Error("Career Mode records cannot contain Ultimate Team card fields.");
    const data = record.careerMode;
    if (!data) throw new Error("Career Mode record is missing careerMode data.");
    for (const field of ["overall", "potential"] as const) {
      if (data[field] !== undefined && !isRating(data[field])) throw new Error("Career Mode " + field + " must be an integer from 1 to 99.");
    }
    if (data.age !== undefined && (!Number.isInteger(data.age) || data.age < 14 || data.age > 60)) {
      throw new Error("Career Mode age must be an integer from 14 to 60.");
    }
    for (const field of ["value", "wage"] as const) {
      if (data[field] !== undefined && (!Number.isFinite(data[field]) || data[field]! < 0)) {
        throw new Error("Career Mode " + field + " must be a non-negative number.");
      }
    }
    validateAttributes(data.attributes, "Career Mode");
    return;
  }

  if (record.recordType === "ultimate_team") {
    if ("careerMode" in record && record.careerMode !== undefined) throw new Error("Ultimate Team records cannot contain Career Mode fields.");
    const data = record.ultimateTeam;
    if (!data?.cardId.trim()) throw new Error("Ultimate Team record requires a cardId.");
    if (!isRating(data.overall)) throw new Error("Ultimate Team overall must be an integer from 1 to 99.");
    validateAttributes(data.attributes, "Ultimate Team");
    return;
  }

  throw new Error("Unsupported player record type.");
}

export function isPlayerRecordPublishable(record: PlayerIntelligenceRecord): boolean {
  return record.publicationStatus === "approved"
    && record.rights.status === "approved"
    && Boolean(record.rights.permissionReference?.trim());
}

export function validatePlayerImportBatch(
  records: PlayerIntelligenceRecord[],
  expected: { edition: SupportedEdition; recordType: PlayerRecordType },
): { count: number; edition: SupportedEdition; recordType: PlayerRecordType } {
  const seen = new Set<string>();
  for (const record of records) {
    validatePlayerIntelligenceRecord(record);
    if (record.edition !== expected.edition) throw new Error("Import batch contains a different edition.");
    if (record.recordType !== expected.recordType) throw new Error("Import batch mixes Career Mode and Ultimate Team records.");
    if (seen.has(record.id)) throw new Error("Duplicate player record id: " + record.id);
    seen.add(record.id);
  }
  return { count: records.length, edition: expected.edition, recordType: expected.recordType };
}
