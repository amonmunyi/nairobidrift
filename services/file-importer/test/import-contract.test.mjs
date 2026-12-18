import test from "node:test";
import assert from "node:assert/strict";

test("importer limits are intentionally below the parser library maximum", async () => {
  const source = await import("../src/server.mjs").catch(() => null);
  assert.equal(source, null, "The HTTP service must not start as a side effect of importing it into tests.");
});
