import { describe, expect, it } from "vitest";
import {
  isPlayerRecordPublishable,
  validatePlayerImportBatch,
  validatePlayerIntelligenceRecord,
  type CareerModePlayerRecord,
  type UltimateTeamPlayerRecord,
} from "../src/player-intelligence";

const base = {
  schemaVersion: 1 as const,
  edition: "FC 27" as const,
  playerName: "Example Player",
  providerId: "test-fixture",
  providerRecordId: "record-1",
  retrievedAt: "2026-12-18T10:00:00.000Z",
  rights: { status: "permission_required" as const },
  publicationStatus: "staging" as const,
  image: { mode: "placeholder" as const },
};

const career: CareerModePlayerRecord = {
  ...base,
  id: "career-fc27-1",
  recordType: "career_mode",
  careerMode: { overall: 82, potential: 88, age: 21, value: 25000000, wage: 45000, attributes: { pace: 84 } },
};

const fut: UltimateTeamPlayerRecord = {
  ...base,
  id: "fut-fc27-card-1",
  recordType: "ultimate_team",
  ultimateTeam: { cardId: "card-1", overall: 90, rarity: "special", playStyles: ["Example"] },
};

describe("player intelligence data contracts", () => {
  it("accepts valid Career Mode and Ultimate Team records as separate types", () => {
    expect(() => validatePlayerIntelligenceRecord(career)).not.toThrow();
    expect(() => validatePlayerIntelligenceRecord(fut)).not.toThrow();
  });

  it("does not treat a provider response as publication permission", () => {
    expect(isPlayerRecordPublishable(career)).toBe(false);
    expect(isPlayerRecordPublishable(fut)).toBe(false);
  });

  it("requires a written permission reference before rights can be approved", () => {
    const invalid = { ...career, rights: { status: "approved" as const } };
    expect(() => validatePlayerIntelligenceRecord(invalid)).toThrow(/permission reference/);
  });

  it("rejects a record that mixes Career Mode and Ultimate Team fields", () => {
    const invalid = { ...career, ultimateTeam: { cardId: "card-1", overall: 90 } };
    expect(() => validatePlayerIntelligenceRecord(invalid as CareerModePlayerRecord)).toThrow(/cannot contain Ultimate Team/);
  });

  it("rejects batches that mix record types or editions", () => {
    expect(() => validatePlayerImportBatch([career, fut], { edition: "FC 27", recordType: "career_mode" })).toThrow(/mixes Career Mode/);
    expect(() => validatePlayerImportBatch([career], { edition: "FC 26", recordType: "career_mode" })).toThrow(/different edition/);
  });

  it("rejects duplicate ids in a provider batch", () => {
    expect(() => validatePlayerImportBatch([career, { ...career }], { edition: "FC 27", recordType: "career_mode" })).toThrow(/Duplicate/);
  });

  it("blocks non-HTTPS provenance URLs and non-placeholder image assets", () => {
    expect(() => validatePlayerIntelligenceRecord({ ...career, sourceUrl: "http://example.com" })).toThrow(/HTTPS/);
    expect(() => validatePlayerIntelligenceRecord({ ...career, image: { mode: "provider" } } as unknown as CareerModePlayerRecord)).toThrow(/placeholder/);
  });

  it("only allows publication after explicit rights approval and a reference", () => {
    const approved = {
      ...career,
      rights: { status: "approved" as const, permissionReference: "provider-email-2026-001" },
      publicationStatus: "approved" as const,
    };
    expect(() => validatePlayerIntelligenceRecord(approved)).not.toThrow();
    expect(isPlayerRecordPublishable(approved)).toBe(true);
  });
});
