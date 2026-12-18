import test from "node:test";
import assert from "node:assert/strict";
import {
  getFutDbItems,
  mapFutDbPlayer,
  validateFutDbReadAccess,
} from "../scripts/futdb-client.mjs";

test("maps FUT-DB player and card identifiers without inventing image URLs", () => {
  const player = mapFutDbPlayer({
    id: 123,
    resourceId: 456,
    resourceBaseId: 789,
    name: "Example Player",
    position: "CM",
    rating: 88,
    club: 10,
    league: 20,
    nation: 30,
    rarity: 5,
    version: "27",
    paceAttributes: { acceleration: 80, sprintSpeed: 78 },
    playStyles: ["Pinged Pass"],
  }, "FC 27");

  assert.equal(player.source, "futdb");
  assert.equal(player.sourceId, "123");
  assert.equal(player.resourceId, 456);
  assert.equal(player.overall, 88);
  assert.equal(player.clubId, 10);
  assert.deepEqual(player.attributes.pace, { acceleration: 80, sprintSpeed: 78 });
  assert.equal(player.imageUrl, undefined);
  assert.equal(player.providerImagePath, "/api/players/123/image");
});

test("rejects malformed player list responses", () => {
  assert.throws(() => getFutDbItems({ players: [] }, "players"), /items array/);
});

test("validates the free read endpoints and never writes to a database", async () => {
  const calls = [];
  const fetchImpl = async (url, options) => {
    calls.push({ url: String(url), headers: options.headers });
    return {
      ok: true,
      status: 200,
      headers: new Headers({
        "content-type": "application/json",
        "x-ratelimit-limit": "100",
        "x-ratelimit-remaining": "95",
      }),
      json: async () => ({ items: [{ id: 1, name: "Example" }], pagination: { page: 1, pageTotal: 1 } }),
      text: async () => "",
    };
  };

  const report = await validateFutDbReadAccess({ apiKey: "test-key", fetchImpl });
  assert.equal(calls.length, 5);
  assert.ok(calls.every(call => call.headers["X-AUTH-TOKEN"] === "test-key"));
  assert.equal(report.databaseWrites, false);
  assert.equal(report.permissionToRedistribute, "not-confirmed");
  assert.deepEqual(report.results.map(item => item.name), ["players", "clubs", "leagues", "nations", "rarities"]);
});
