import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { addDoc, collection, doc, getDocs, onSnapshot, orderBy, query, serverTimestamp, updateDoc } from "firebase/firestore";
import { db } from "./firebase";

type Row = { id: string; [key: string]: any };
type Props = { uid: string };
const dateLabel = (value: any) => {
  const date = value?.toDate?.() ?? (value ? new Date(value) : null);
  return date && !Number.isNaN(date.getTime()) ? date.toLocaleString() : "Not scheduled";
};

export default function AdminPage({ uid }: Props) {
  const [players, setPlayers] = useState<Row[]>([]);
  const [competitions, setCompetitions] = useState<Row[]>([]);
  const [reports, setReports] = useState<Row[]>([]);
  const [fixtures, setFixtures] = useState<Row[]>([]);
  const [selectedCompetition, setSelectedCompetition] = useState("");
  const [playerSearch, setPlayerSearch] = useState("");
  const [title, setTitle] = useState("");
  const [edition, setEdition] = useState("FC 27");
  const [format, setFormat] = useState("knockout");
  const [participantIds, setParticipantIds] = useState("");
  const [homePlayerId, setHomePlayerId] = useState("");
  const [awayPlayerId, setAwayPlayerId] = useState("");
  const [fixtureDate, setFixtureDate] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  async function refresh() {
    const [p, c, r] = await Promise.all([
      getDocs(collection(db, "players")),
      getDocs(query(collection(db, "competitions"), orderBy("createdAt", "desc"))),
      getDocs(query(collection(db, "reports"), orderBy("createdAt", "desc"))),
    ]);
    setPlayers(p.docs.map(s => ({ id: s.id, ...s.data() })));
    setCompetitions(c.docs.map(s => ({ id: s.id, ...s.data() })));
    setReports(r.docs.map(s => ({ id: s.id, ...s.data() })));
  }

  useEffect(() => { void refresh().catch(e => setNotice(e.message)); }, []);
  useEffect(() => {
    if (!selectedCompetition) { setFixtures([]); return; }
    return onSnapshot(
      query(collection(db, "competitions", selectedCompetition, "fixtures"), orderBy("scheduledAt")),
      snapshot => setFixtures(snapshot.docs.map(s => ({ id: s.id, ...s.data() }))),
      error => setNotice(error.message),
    );
  }, [selectedCompetition]);

  const filteredPlayers = useMemo(() => players.filter(p =>
    String(p.gamerTag ?? p.displayName ?? "").toLowerCase().includes(playerSearch.toLowerCase())
      || p.id.toLowerCase().includes(playerSearch.toLowerCase())
  ), [players, playerSearch]);
  const selected = competitions.find(c => c.id === selectedCompetition);
  const standings = useMemo(() => {
    const rows = new Map<string, { played: number; wins: number; draws: number; losses: number; gf: number; ga: number; points: number }>();
    const ensure = (id: string) => {
      if (!rows.has(id)) rows.set(id, { played: 0, wins: 0, draws: 0, losses: 0, gf: 0, ga: 0, points: 0 });
      return rows.get(id)!;
    };
    for (const f of fixtures.filter(x => x.status === "completed" && Number.isFinite(Number(x.homeScore)) && Number.isFinite(Number(x.awayScore)))) {
      const h = ensure(f.homePlayerId), a = ensure(f.awayPlayerId);
      h.played++; a.played++; h.gf += Number(f.homeScore); h.ga += Number(f.awayScore);
      a.gf += Number(f.awayScore); a.ga += Number(f.homeScore);
      if (Number(f.homeScore) > Number(f.awayScore)) { h.wins++; a.losses++; h.points += 3; }
      else if (Number(f.homeScore) < Number(f.awayScore)) { a.wins++; h.losses++; a.points += 3; }
      else { h.draws++; a.draws++; h.points++; a.points++; }
    }
    return [...rows.entries()].map(([playerId, stats]) => ({ playerId, ...stats }))
      .sort((a, b) => b.points - a.points || (b.gf - b.ga) - (a.gf - a.ga));
  }, [fixtures]);

  async function createCompetition(e: FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    setBusy(true);
    try {
      const ids = [...new Set(participantIds.split(",").map(x => x.trim()).filter(Boolean))];
      const ref = await addDoc(collection(db, "competitions"), {
        title: title.trim(), edition, format, participantIds: ids, status: "draft",
        createdByUid: uid, createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
      });
      setTitle(""); setParticipantIds(""); setSelectedCompetition(ref.id);
      await refresh(); setNotice("Competition created.");
    } catch (e) { setNotice(e instanceof Error ? e.message : "Could not create competition."); }
    finally { setBusy(false); }
  }

  async function changePlayerStatus(player: Row, status: "active" | "restricted") {
    setBusy(true);
    try {
      await updateDoc(doc(db, "players", player.id), {
        accountStatus: status, moderationUpdatedAt: serverTimestamp(), moderationUpdatedBy: uid,
      });
      setPlayers(current => current.map(p => p.id === player.id ? { ...p, accountStatus: status } : p));
      setNotice((player.gamerTag ?? player.id) + " marked " + status + ".");
    } catch (e) { setNotice(e instanceof Error ? e.message : "Player update failed."); }
    finally { setBusy(false); }
  }

  async function changeCompetitionStatus(id: string, status: string) {
    try {
      await updateDoc(doc(db, "competitions", id), { status, updatedAt: serverTimestamp() });
      await refresh(); setNotice("Competition status updated.");
    } catch (e) { setNotice(e instanceof Error ? e.message : "Competition update failed."); }
  }

  async function createFixture(e: FormEvent) {
    e.preventDefault();
    if (!selectedCompetition || !homePlayerId || !awayPlayerId || homePlayerId === awayPlayerId) return;
    try {
      await addDoc(collection(db, "competitions", selectedCompetition, "fixtures"), {
        homePlayerId, awayPlayerId, scheduledAt: fixtureDate || null, status: "scheduled",
        createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
      });
      setHomePlayerId(""); setAwayPlayerId(""); setFixtureDate("");
      setNotice("Fixture added.");
    } catch (e) { setNotice(e instanceof Error ? e.message : "Fixture creation failed."); }
  }

  async function completeFixture(fixture: Row) {
    const home = window.prompt("Home score");
    if (home === null) return;
    const away = window.prompt("Away score");
    if (away === null || !/^\\d+$/.test(home) || !/^\\d+$/.test(away)) {
      setNotice("Enter whole-number scores."); return;
    }
    await updateDoc(doc(db, "competitions", selectedCompetition, "fixtures", fixture.id), {
      homeScore: Number(home), awayScore: Number(away), status: "completed", updatedAt: serverTimestamp(),
    });
  }

  async function resolveReport(report: Row, status: "reviewed" | "resolved" | "dismissed") {
    try {
      await updateDoc(doc(db, "reports", report.id), {
        status, reviewedByUid: uid, reviewedAt: serverTimestamp(),
      });
      setReports(current => current.map(r => r.id === report.id ? { ...r, status } : r));
      setNotice("Report updated.");
    } catch (e) { setNotice(e instanceof Error ? e.message : "Report update failed."); }
  }

  return <section className="admin-workspace">
    <div className="admin-intro panel">
      <span className="eyebrow">OWNER CONTROL CENTRE</span>
      <h2>Platform administration</h2>
      <p>Global oversight for player identities, competitions and community reports.</p>
      <div className="admin-metrics">
        <div><small>GLOBAL PLAYERS</small><strong>{players.length}</strong></div>
        <div><small>COMPETITIONS</small><strong>{competitions.length}</strong></div>
        <div><small>OPEN REPORTS</small><strong>{reports.filter(r => !["resolved", "dismissed"].includes(r.status)).length}</strong></div>
      </div>
    </div>
    {notice && <div className="notice" role="status"><span>{notice}</span><button onClick={() => setNotice("")}>×</button></div>}
    <section className="panel">
      <div className="panel-heading"><div><span className="eyebrow">IDENTITY DIRECTORY</span><h3>Global player management</h3></div><button className="secondary-button" onClick={() => void refresh()}>Refresh</button></div>
      <div className="search-box admin-search"><input value={playerSearch} onChange={e => setPlayerSearch(e.target.value)} placeholder="Search gamer tag or player ID…"/></div>
      <div className="admin-table">
        <div className="admin-table-head"><span>PLAYER</span><span>TYPE</span><span>STATUS</span><span>ACTION</span></div>
        {filteredPlayers.map(p => <div className="admin-table-row" key={p.id}>
          <div><strong>{p.gamerTag ?? p.displayName ?? "Unnamed player"}</strong><small>{p.id}</small></div>
          <span>{p.profileType ?? "unknown"}</span>
          <span className={p.accountStatus === "restricted" ? "admin-status restricted" : "admin-status"}>{p.accountStatus ?? "active"}</span>
          <button className="secondary-button" disabled={busy || p.linkedAuthUid === uid} onClick={() => void changePlayerStatus(p, p.accountStatus === "restricted" ? "active" : "restricted")}>{p.accountStatus === "restricted" ? "Restore" : "Restrict"}</button>
        </div>)}
        {!filteredPlayers.length && <p className="muted">No matching player profiles.</p>}
      </div>
      <p className="muted">Restrictions are moderation flags. They do not disable Firebase sign-in or erase match history.</p>
    </section>
    <section className="panel">
      <div className="panel-heading"><div><span className="eyebrow">TOURNAMENT OPERATIONS</span><h3>Competition management</h3></div></div>
      <form className="admin-form-grid" onSubmit={createCompetition}>
        <label className="field"><span>Competition name</span><input value={title} onChange={e => setTitle(e.target.value)} required placeholder="NairobiDrift FC 27 Cup"/></label>
        <label className="field"><span>Edition</span><select value={edition} onChange={e => setEdition(e.target.value)}><option>FC 27</option><option>FC 26</option><option>FC 25</option></select></label>
        <label className="field"><span>Format</span><select value={format} onChange={e => setFormat(e.target.value)}><option value="knockout">Knockout</option><option value="league">League</option><option value="groups_knockout">Groups + knockout</option></select></label>
        <label className="field"><span>Participant player IDs (comma separated)</span><input value={participantIds} onChange={e => setParticipantIds(e.target.value)} placeholder="Paste global player IDs"/></label>
        <button className="primary-button compact" disabled={busy}>Create competition</button>
      </form>
      <div className="admin-competition-list">{competitions.map(c => <article className="admin-competition" key={c.id}>
        <div><strong>{c.title}</strong><small>{c.edition} · {c.format} · {(c.participantIds ?? []).length} participants</small></div>
        <select value={c.status ?? "draft"} onChange={e => void changeCompetitionStatus(c.id, e.target.value)}><option value="draft">Draft</option><option value="open">Registration open</option><option value="in_progress">In progress</option><option value="completed">Completed</option><option value="cancelled">Cancelled</option></select>
        <button className="secondary-button" onClick={() => setSelectedCompetition(c.id)}>Manage fixtures</button>
      </article>)}</div>
    </section>
    {selected && <section className="panel">
      <div className="panel-heading"><div><span className="eyebrow">FIXTURES & STANDINGS</span><h3>{selected.title}</h3></div><span className="admin-status">{fixtures.length} fixtures</span></div>
      <form className="admin-form-grid" onSubmit={createFixture}>
        <label className="field"><span>Home player ID</span><input value={homePlayerId} onChange={e => setHomePlayerId(e.target.value)} required/></label>
        <label className="field"><span>Away player ID</span><input value={awayPlayerId} onChange={e => setAwayPlayerId(e.target.value)} required/></label>
        <label className="field"><span>Scheduled date</span><input type="datetime-local" value={fixtureDate} onChange={e => setFixtureDate(e.target.value)}/></label>
        <button className="primary-button compact">Add fixture</button>
      </form>
      {fixtures.map(f => <div className="admin-fixture" key={f.id}><span>{f.homePlayerId} vs {f.awayPlayerId}</span><strong>{f.status === "completed" ? String(f.homeScore) + " : " + String(f.awayScore) : dateLabel(f.scheduledAt)}</strong>{f.status !== "completed" && <button className="secondary-button" onClick={() => void completeFixture(f)}>Enter result</button>}</div>)}
      <h4>Standings</h4>
      <div className="admin-table">
        <div className="admin-table-head standings-row"><span>PLAYER ID</span><span>PLAYED</span><span>W-D-L</span><span>PTS</span></div>
        {standings.map(s => <div className="admin-table-row standings-row" key={s.playerId}><strong>{s.playerId}</strong><span>{s.played}</span><span>{s.wins}-{s.draws}-{s.losses}</span><b>{s.points}</b></div>)}
        {!standings.length && <p className="muted">Standings appear after fixture results are entered.</p>}
      </div>
    </section>}
    <section className="panel">
      <div className="panel-heading"><div><span className="eyebrow">COMMUNITY SAFETY</span><h3>Reports & moderation</h3></div></div>
      {reports.length ? reports.map(r => <article className="admin-report" key={r.id}>
        <div><strong>{r.subjectType ?? "Report"} · {r.subjectId ?? "Unknown subject"}</strong><small>{r.reason ?? "No reason supplied"} · Submitted {dateLabel(r.createdAt)}</small></div>
        <span className="admin-status">{r.status ?? "open"}</span>
        <div className="admin-report-actions"><button className="secondary-button" onClick={() => void resolveReport(r, "reviewed")}>Mark reviewed</button><button className="secondary-button" onClick={() => void resolveReport(r, "resolved")}>Resolve</button><button className="secondary-button" onClick={() => void resolveReport(r, "dismissed")}>Dismiss</button></div>
      </article>) : <p className="muted">No reports have been submitted.</p>}
    </section>
  </section>;
}
