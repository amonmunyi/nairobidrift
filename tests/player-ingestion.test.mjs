import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import {
  FUTDB_SUPPORTED_EDITION,
  mapFutDbBatch,
  planStagingUpserts,
  stablePlayerDocumentId,
} from "../scripts/player-ingestion.mjs";

const sample = (id, rating = 88) => ({
  id,
  resourceId: 456,
  name: "Example Player",
  position: "CM",
  rating,
  club: 10,
  league: 20,
  nation: 30,
  rarity: 5,
  version: "Gold",
  paceAttributes: { acceleration: 80, sprintSpeed: 78 },
  playStyles: ["Pinged Pass"],
});

test("maps each card to a stable FC 27 Ultimate Team staging record", () => {
  const [record] = mapFutDbBatch([sample(123)], "2026-12-18T12:00:00.000Z");
  assert.equal(FUTDB_SUPPORTED_EDITION, "FC 27");
  assert.equal(record.id, "futdb_FC_27_123");
  assert.equal(record.recordType, "ultimate_team");
  assert.equal(record.edition, "FC 27");
  assert.equal(record.overall, 88);
  assert.equal(record.publicationStatus, "staging");
  assert.equal(record.displayApproved, false);
  assert.equal(record.imageMode, "placeholder");
  assert.equal(record.attributes.pace.acceleration, 80);
});

test("stable ids separate providers, editions and card ids", () => {
  assert.notEqual(stablePlayerDocumentId("futdb", "FC 27", 1), stablePlayerDocumentId("futdb", "FC 26", 1));
  assert.notEqual(stablePlayerDocumentId("futdb", "FC 27", 1), stablePlayerDocumentId("other", "FC 27", 1));
});

test("rejects empty, duplicate, incomplete and invalid player batches", () => {
  assert.throws(() => mapFutDbBatch([], "2026-12-18T12:00:00.000Z"), /empty player catalogue/);
  assert.throws(() => mapFutDbBatch([sample(1), sample(1)], "2026-12-18T12:00:00.000Z"), /duplicate card id/);
  assert.throws(() => mapFutDbBatch([{ ...sample(2), rating: null }], "2026-12-18T12:00:00.000Z"), /valid overall/);
  assert.throws(() => mapFutDbBatch([{ ...sample(3), position: "" }], "2026-12-18T12:00:00.000Z"), /valid position/);
});

test("plans idempotent upserts and never deactivates absent cards", () => {
  const incoming = mapFutDbBatch([sample(1), sample(2)], "2026-12-18T12:00:00.000Z");
  const existing = new Map();
  const first = planStagingUpserts(incoming, existing, createHash);
  assert.equal(first.added, 2);
  const populated = new Map(first.writes.map((record) => [record.id, record]));
  const second = planStagingUpserts(incoming, populated, createHash);
  assert.equal(second.added, 0);
  assert.equal(second.changed, 0);
  assert.equal(second.unchanged, 2);
  assert.equal(second.deactivated, 0);
  assert.equal(second.writes.length, 0);
});
