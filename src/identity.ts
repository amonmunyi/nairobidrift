import { doc, getDoc, serverTimestamp, setDoc } from "firebase/firestore";
import type { User } from "firebase/auth";
import { db } from "./firebase";

export const PLATFORM_OWNER_UID = "1uHR6ROvhpeAsYM2xGGR1R6ZAdr1";

export type PlayerIdentity = {
  playerId: string;
  gamerTag: string;
  isPlatformAdmin: boolean;
};

export function isPlatformAdmin(uid?: string | null): boolean {
  return Boolean(uid && uid === PLATFORM_OWNER_UID);
}

/**
 * Creates the account-to-player link once, without assigning privileges through
 * user-editable account fields. Existing match and opponent collections remain
 * untouched during this identity foundation rollout.
 */
export async function ensureAccountIdentity(user: User): Promise<PlayerIdentity> {
  const playerId = user.uid;
  const accountRef = doc(db, "users", user.uid);
  const playerRef = doc(db, "players", playerId);
  const [accountSnapshot, playerSnapshot] = await Promise.all([
    getDoc(accountRef),
    getDoc(playerRef),
  ]);

  if (!accountSnapshot.exists()) {
    await setDoc(accountRef, {
      uid: user.uid,
      playerId,
      accountType: "registered",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } else if (accountSnapshot.data().playerId !== playerId) {
    await setDoc(accountRef, { playerId, updatedAt: serverTimestamp() }, { merge: true });
  }

  const isAdmin = isPlatformAdmin(user.uid);
  const gamerTag = isAdmin
    ? "NairobiDrift"
    : (user.displayName?.trim() || user.email?.split("@")[0] || "Player");

  if (!playerSnapshot.exists()) {
    await setDoc(playerRef, {
      gamerTag,
      displayName: user.displayName?.trim() || gamerTag,
      profileType: "registered",
      linkedAuthUid: user.uid,
      createdByUid: user.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  const latest = await getDoc(playerRef);
  const savedTag = latest.exists() && typeof latest.data().gamerTag === "string"
    ? latest.data().gamerTag
    : gamerTag;

  return { playerId, gamerTag: savedTag, isPlatformAdmin: isAdmin };
}
