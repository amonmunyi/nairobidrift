import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { doc, serverTimestamp, updateDoc } from "firebase/firestore";
import { Activity, Check, ShieldCheck, Trophy, UserRound, Zap } from "lucide-react";
import { db } from "./firebase";
import { resultFor, type Match } from "./domain";

type Props = {
  uid: string;
  gamerTag: string;
  email: string;
  matches: Match[];
  rating: number;
  onSaved: (tag: string) => void;
};

export default function ProfileHub({ uid, gamerTag, email, matches, rating, onSaved }: Props) {
  const [draft, setDraft] = useState(gamerTag);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  useEffect(() => setDraft(gamerTag), [gamerTag]);
  const record = useMemo(() => ({
    wins: matches.filter(match => resultFor(match) === "W").length,
    draws: matches.filter(match => resultFor(match) === "D").length,
    losses: matches.filter(match => resultFor(match) === "L").length,
  }), [matches]);
  const winRate = matches.length ? Math.round(record.wins / matches.length * 100) : 0;

  async function saveProfile(event: FormEvent) {
    event.preventDefault();
    const value = draft.trim().replace(/\s+/g, " ");
    if (value.length < 2 || value.length > 24) {
      setNotice("Your gamer tag must be between 2 and 24 characters.");
      return;
    }
    setBusy(true);
    setNotice("");
    try {
      await updateDoc(doc(db, "players", uid), {
        gamerTag: value,
        displayName: value,
        updatedAt: serverTimestamp(),
      });
      onSaved(value);
      setDraft(value);
      setNotice("Player profile updated.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not update your player profile.");
    } finally {
      setBusy(false);
    }
  }

  return <div className="profile-hub">
    <section className="profile-hero">
      <div className="profile-avatar"><UserRound size={30}/></div>
      <div className="profile-hero-copy"><span className="eyebrow">PLAYER IDENTITY</span><h2>{gamerTag}</h2><p>{email}</p><span className="profile-verified"><ShieldCheck size={13}/> Registered NairobiDrift player</span></div>
      <div className="profile-rating"><small>FC 27 ELO</small><strong>{rating.toLocaleString()}</strong><span><Zap size={12}/> Ranked rating</span></div>
    </section>

    <div className="profile-metrics">
      <article><span>VERIFIED MATCHES</span><strong>{matches.length}</strong><small>Career record</small></article>
      <article><span>WIN RATE</span><strong>{matches.length ? winRate + "%" : "—"}</strong><small>{record.wins} wins</small></article>
      <article><span>DRAW RECORD</span><strong>{record.draws}</strong><small>Verified draws</small></article>
      <article><span>LOSS RECORD</span><strong>{record.losses}</strong><small>Verified losses</small></article>
    </div>

    <section className="panel profile-editor">
      <div className="panel-heading"><div><span className="eyebrow">PUBLIC PLAYER DETAILS</span><h3>Gamer tag</h3></div><Activity size={17}/></div>
      <form onSubmit={saveProfile}>
        <label className="field"><span>Your NairobiDrift display name</span><input value={draft} onChange={event => setDraft(event.target.value)} minLength={2} maxLength={24} required placeholder="Enter your gamer tag"/></label>
        <p className="profile-help">This name identifies you in the NairobiDrift player directory and competition fixtures. Your email address remains private.</p>
        <div className="profile-save-row"><span className="muted">2–24 characters</span><button className="primary-button compact" disabled={busy || draft.trim() === gamerTag}>{busy ? "Saving…" : "Save profile"} <Check size={15}/></button></div>
      </form>
      {notice && <p className="profile-notice" role="status">{notice}</p>}
    </section>

    <section className="panel profile-privacy">
      <ShieldCheck size={19}/>
      <div><strong>Your account, your records</strong><p>Match history, opponent estimates and Elo events remain private to your account. Your gamer tag is visible to signed-in NairobiDrift players so competition fixtures can identify participants.</p></div>
      <Trophy size={18}/>
    </section>
  </div>;
}
