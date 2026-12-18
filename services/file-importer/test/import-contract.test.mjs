import test from "node:test";
import assert from "node:assert/strict";
import { MAX_FILE_BYTES, MAX_IMPORTS_PER_HOUR, PROJECT_ID, allowedOrigins } from "../src/config.mjs";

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
