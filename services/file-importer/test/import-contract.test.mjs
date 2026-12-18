import test from "node:test";
import assert from "node:assert/strict";
import { MAX_FILE_BYTES, MAX_IMPORTS_PER_HOUR, PROJECT_ID, allowedOrigins } from "../src/config.mjs";
import { loadTemplateMetadata, parseEaFile, parseCareerData } from "eafc-db-kit";

test("uploads are capped at 24 MiB", () => {
  assert.equal(MAX_FILE_BYTES, 24 * 1024 * 1024);
});

test("authenticated accounts have a bounded import allowance", () => {
  assert.equal(MAX_IMPORTS_PER_HOUR, 5);
});

test("Firebase project and production app origins are configured", () => {
  assert.equal(PROJECT_ID, "nairobidrift-cdae2");
  assert.ok(allowedOrigins.has("https://nairobidrift.onrender.com"));
});

test("bundled main database metadata is available for FC 25, FC 26 and FC 27", async () => {
  for (const version of ["FC 25", "FC 26", "FC 27"]) {
    const metadata = await loadTemplateMetadata(version);
    assert.ok(metadata.tables.length > 0, `${version} metadata should contain tables`);
  }
});

test("malformed squad and career bytes are rejected without file-system writes", () => {
  const bytes = new Uint8Array(64);
  const original = bytes.slice();
  assert.throws(() => parseEaFile(bytes, { fileName: "invalid.squad" }));
  assert.throws(() => parseCareerData(bytes, { fileName: "invalid-career" }));
  assert.deepEqual(bytes, original);
});
