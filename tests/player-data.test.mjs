import test from "node:test";
import assert from "node:assert/strict";
import { comparePlayerHashes } from "../src/player-data-compare.mjs";

test("classifies added, changed, unchanged and removed provider records", () => {
  const result = comparePlayerHashes(
    { a: "same", b: "old", c: "removed" },
    { a: "same", b: "new", d: "added" }
  );
  assert.deepEqual(result, {
    added: ["d"],
    changed: ["b"],
    unchanged: ["a"],
    removed: ["c"]
  });
});
