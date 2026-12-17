import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from "@firebase/rules-unit-testing";
import {
  deleteDoc,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from "firebase/firestore";
import { readFile } from "node:fs/promises";

const projectId = "nairobidrift-rules-test";
let testEnv: RulesTestEnvironment;

const matchData = (ownerUid: string, overrides: Record<string, unknown> = {}) => ({
  ownerUid,
  status: "draft",
  ranked: true,
  playedAt: "2026-12-17T12:00:00.000Z",
  edition: "FC 27",
  season: "2026",
  homeScore: 2,
  awayScore: 1,
  ...overrides,
});

beforeAll(async () => {
  testEnv = await initializeTestEnvironment({
    projectId,
    firestore: {
      host: "127.0.0.1",
      port: 8080,
      rules: await readFile("firestore.rules", "utf8"),
    },
  });
});

beforeEach(async () => {
  await testEnv.clearFirestore();
});

afterAll(async () => {
  await testEnv.cleanup();
});

describe("NairobiDrift Firestore security rules", () => {
  it("allows the fixed platform owner to access platform administration", async () => {
    const adminDb = testEnv.authenticatedContext("1uHR6ROvhpeAsYM2xGGR1R6ZAdr1").firestore();
    await assertSucceeds(setDoc(doc(adminDb, "platform/config"), { initialized: true }));
    await assertSucceeds(getDoc(doc(adminDb, "platform/config")));
  });

  it("does not allow an ordinary account to access platform administration", async () => {
    const playerDb = testEnv.authenticatedContext("ordinary-player").firestore();
    await assertFails(setDoc(doc(playerDb, "platform/config"), { admin: true }));
    await assertFails(getDoc(doc(playerDb, "platform/config")));
  });

  it("allows a registered account to create only its linked player profile", async () => {
    const db = testEnv.authenticatedContext("player-a").firestore();
    await assertSucceeds(setDoc(doc(db, "players/player-a"), {
      gamerTag: "PlayerA",
      profileType: "registered",
      linkedAuthUid: "player-a",
      createdByUid: "player-a",
    }));
    await assertFails(setDoc(doc(db, "players/player-b"), {
      gamerTag: "Impersonator",
      profileType: "registered",
      linkedAuthUid: "player-b",
      createdByUid: "player-a",
    }));
  });

  it("allows a guest player profile without a login account", async () => {
    const db = testEnv.authenticatedContext("player-a").firestore();
    await assertSucceeds(setDoc(doc(db, "players/guest-1"), {
      gamerTag: "GuestOpponent",
      profileType: "guest",
      linkedAuthUid: null,
      createdByUid: "player-a",
    }));
  });

  it("prevents a guest profile from claiming another account's reserved player ID", async () => {
    await testEnv.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), "players/player-b"), {
        gamerTag: "PlayerB",
        profileType: "registered",
        linkedAuthUid: "player-b",
        createdByUid: "player-b",
      });
    });
    const db = testEnv.authenticatedContext("player-a").firestore();
    await assertFails(setDoc(doc(db, "players/player-b"), {
      gamerTag: "Impersonator",
      profileType: "guest",
      linkedAuthUid: null,
      createdByUid: "player-a",
    }));
  });

  it("prevents a user from editing another player's profile", async () => {
    await testEnv.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), "players/player-a"), {
        gamerTag: "PlayerA",
        profileType: "registered",
        linkedAuthUid: "player-a",
        createdByUid: "player-a",
      });
    });
    const db = testEnv.authenticatedContext("player-b").firestore();
    await assertFails(updateDoc(doc(db, "players/player-a"), { gamerTag: "Hijacked" }));
  });


  it("allows only the platform owner to manage global players and competitions", async () => {
    const adminDb = testEnv.authenticatedContext("1uHR6ROvhpeAsYM2xGGR1R6ZAdr1").firestore();
    const playerDb = testEnv.authenticatedContext("ordinary-player").firestore();
    await testEnv.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), "players/player-a"), {
        gamerTag: "PlayerA", profileType: "registered",
        linkedAuthUid: "player-a", createdByUid: "player-a",
      });
    });
    await assertSucceeds(updateDoc(doc(adminDb, "players/player-a"), { accountStatus: "restricted" }));
    await assertFails(updateDoc(doc(playerDb, "players/player-a"), { accountStatus: "active" }));
    await assertSucceeds(setDoc(doc(adminDb, "competitions/cup-1"), { title: "Test Cup", status: "draft" }));
    await assertSucceeds(getDoc(doc(playerDb, "competitions/cup-1")));
    await assertFails(setDoc(doc(playerDb, "competitions/cup-2"), { title: "Fake Cup", status: "open" }));
    await assertSucceeds(setDoc(doc(playerDb, "reports/report-1"), {
      createdByUid: "ordinary-player", subjectType: "player", subjectId: "player-a", status: "open",
    }));
    await assertFails(getDoc(doc(playerDb, "reports/report-1")));
    await assertSucceeds(getDoc(doc(adminDb, "reports/report-1")));
    await assertSucceeds(updateDoc(doc(adminDb, "reports/report-1"), { status: "resolved" }));
  });


  it("allows players to submit tactic codes but keeps pending entries private", async () => {
    const playerA = testEnv.authenticatedContext("player-a").firestore();
    const playerB = testEnv.authenticatedContext("player-b").firestore();
    await assertSucceeds(setDoc(doc(playerA, "communityTactics/tactic-a"), {
      createdByUid: "player-a", formation: "4-3-1-2", code: "abc123XYZ789",
      status: "pending",
    }));
    await assertSucceeds(getDoc(doc(playerA, "communityTactics/tactic-a")));
    await assertFails(getDoc(doc(playerB, "communityTactics/tactic-a")));
    await assertFails(setDoc(doc(playerA, "communityTactics/invalid"), {
      createdByUid: "player-a", formation: "4-3-1-2", code: "x", status: "pending",
    }));
  });

  it("allows only the platform owner to approve community tactics", async () => {
    const adminDb = testEnv.authenticatedContext("1uHR6ROvhpeAsYM2xGGR1R6ZAdr1").firestore();
    const playerDb = testEnv.authenticatedContext("player-a").firestore();
    await testEnv.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), "communityTactics/tactic-a"), {
        createdByUid: "player-b", formation: "4-3-1-2", code: "abc123XYZ789", status: "pending",
      });
    });
    await assertFails(updateDoc(doc(playerDb, "communityTactics/tactic-a"), { status: "approved" }));
    await assertSucceeds(updateDoc(doc(adminDb, "communityTactics/tactic-a"), { status: "approved" }));
    await assertSucceeds(getDoc(doc(playerDb, "communityTactics/tactic-a")));
  });

  it("allows players to submit player picks but keeps pending picks private", async () => {
    const playerA = testEnv.authenticatedContext("player-a").firestore();
    const playerB = testEnv.authenticatedContext("player-b").firestore();
    await assertSucceeds(setDoc(doc(playerA, "communityPlayerPicks/pick-a"), {
      createdByUid: "player-a", playerName: "Example Player", position: "ST",
      role: "Advanced Forward", status: "pending",
    }));
    await assertSucceeds(getDoc(doc(playerA, "communityPlayerPicks/pick-a")));
    await assertFails(getDoc(doc(playerB, "communityPlayerPicks/pick-a")));
  });

  it("allows an owner to create a draft match", async () => {
    const db = testEnv.authenticatedContext("player-a").firestore();
    await assertSucceeds(setDoc(doc(db, "users/player-a/matches/match-1"), matchData("player-a")));
  });

  it("rejects unauthenticated match reads and writes", async () => {
    const db = testEnv.unauthenticatedContext().firestore();
    await assertFails(getDoc(doc(db, "users/player-a/matches/match-1")));
    await assertFails(setDoc(doc(db, "users/player-a/matches/match-1"), matchData("player-a")));
  });

  it("prevents one user from reading another user's matches", async () => {
    await testEnv.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), "users/player-a/matches/match-1"), matchData("player-a"));
    });
    const db = testEnv.authenticatedContext("player-b").firestore();
    await assertFails(getDoc(doc(db, "users/player-a/matches/match-1")));
  });

  it("rejects a match whose ownerUid does not match its path", async () => {
    const db = testEnv.authenticatedContext("player-a").firestore();
    await assertFails(setDoc(doc(db, "users/player-a/matches/match-1"), matchData("player-b")));
  });

  it("rejects creating a match directly as verified", async () => {
    const db = testEnv.authenticatedContext("player-a").firestore();
    await assertFails(setDoc(
      doc(db, "users/player-a/matches/match-1"),
      matchData("player-a", { status: "verified", verifiedBy: "player-a", verifiedAt: serverTimestamp() }),
    ));
  });

  it("allows the owner to verify an existing draft using server time", async () => {
    const db = testEnv.authenticatedContext("player-a").firestore();
    const ref = doc(db, "users/player-a/matches/match-1");
    await assertSucceeds(setDoc(ref, matchData("player-a")));
    await assertSucceeds(updateDoc(ref, {
      status: "verified",
      verifiedBy: "player-a",
      verifiedAt: serverTimestamp(),
    }));
  });

  it("prevents edits and deletion after a match is verified", async () => {
    const db = testEnv.authenticatedContext("player-a").firestore();
    const ref = doc(db, "users/player-a/matches/match-1");
    await testEnv.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), "users/player-a/matches/match-1"),
        matchData("player-a", { status: "verified", verifiedBy: "player-a" }));
    });
    await assertFails(updateDoc(ref, { homeScore: 5 }));
    await assertFails(deleteDoc(ref));
  });

  it("allows a rating event only for an already verified ranked match", async () => {
    const db = testEnv.authenticatedContext("player-a").firestore();
    await testEnv.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), "users/player-a/matches/ranked-match"),
        matchData("player-a", { status: "verified" }));
      await setDoc(doc(context.firestore(), "users/player-a/matches/casual-match"),
        matchData("player-a", { status: "verified", ranked: false }));
    });
    await assertSucceeds(setDoc(doc(db, "users/player-a/ratingEvents/event-1"), {
      ownerUid: "player-a",
      matchId: "ranked-match",
      ratingBefore: 1000,
      ratingAfter: 1016,
    }));
    await assertFails(setDoc(doc(db, "users/player-a/ratingEvents/event-2"), {
      ownerUid: "player-a",
      matchId: "casual-match",
      ratingBefore: 1000,
      ratingAfter: 1000,
    }));
    await assertFails(setDoc(doc(db, "users/player-a/ratingEvents/event-3"), {
      ownerUid: "player-a",
      matchId: "missing-match",
      ratingBefore: 1000,
      ratingAfter: 1000,
    }));
  });

  it("keeps rating events immutable", async () => {
    const db = testEnv.authenticatedContext("player-a").firestore();
    await testEnv.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), "users/player-a/ratingEvents/event-1"), {
        ownerUid: "player-a", matchId: "match-1",
      });
    });
    const ref = doc(db, "users/player-a/ratingEvents/event-1");
    await assertFails(updateDoc(ref, { ratingAfter: 1100 }));
    await assertFails(deleteDoc(ref));
  });


  it("allows signed-in players to read provider records but blocks client writes", async () => {
    const playerDb = testEnv.authenticatedContext("player-a").firestore();
    await testEnv.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), "externalPlayers/futgg_FC_27_1"), {
        source: "futgg", sourceId: "1", edition: "FC 27", name: "Example Player",
      });
    });
    await assertSucceeds(getDoc(doc(playerDb, "externalPlayers/futgg_FC_27_1")));
    await assertFails(setDoc(doc(playerDb, "externalPlayers/futgg_FC_27_2"), {
      source: "futgg", sourceId: "2", edition: "FC 27", name: "Forged Player",
    }));
  });

  it("restricts provider data writes to the fixed platform owner", async () => {
    const adminDb = testEnv.authenticatedContext("1uHR6ROvhpeAsYM2xGGR1R6ZAdr1").firestore();
    const playerDb = testEnv.authenticatedContext("player-a").firestore();
    await assertSucceeds(setDoc(doc(adminDb, "playerDataMeta/futgg_FC_27"), {
      source: "futgg", edition: "FC 27", status: "synced",
    }));
    await assertFails(setDoc(doc(playerDb, "playerDataMeta/futgg_FC_28"), {
      source: "futgg", edition: "FC 28", status: "synced",
    }));
  });

  it("denies unknown collection paths by default", async () => {
    const db = testEnv.authenticatedContext("player-a").firestore();
    await assertFails(setDoc(doc(db, "publicLeaderboard/player-a"), { rating: 1000 }));
  });
});
