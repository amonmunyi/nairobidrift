import { useEffect, useMemo, useState } from "react";
import { collection, onSnapshot, query, orderBy } from "firebase/firestore";
import { CalendarDays, CheckCircle2, ChevronRight, Clock3, Search, ShieldCheck, Trophy, Users, XCircle } from "lucide-react";
import { db } from "./firebase";

type Row = { id: string; [key: string]: any };
type Filter = "all" | "mine" | "open" | "live" | "completed";
const labelStatus = (status: string) => ({
  draft: "Preparing", open: "Registration open", in_progress: "In progress",
  completed: "Completed", cancelled: "Cancelled"
}[status] ?? "Preparing");
const dateValue = (value: any): number => {
  const date = value?.toDate?.() ?? (value ? new Date(value) : null);
  return date && !Number.isNaN(date.getTime()) ? date.getTime() : 0;
};
const dateLabel = (value: any) => {
  const time = dateValue(value);
  return time ? new Date(time).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }) : "Schedule pending";
};

export default function CompetitionsHub({ uid }: { uid: string }) {
  const [competitions, setCompetitions] = useState<Row[]>([]);
  const [fixtures, setFixtures] = useState<Row[]>([]);
  const [players, setPlayers] = useState<Row[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [search, setSearch] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const stopCompetitions = onSnapshot(
      query(collection(db, "competitions"), orderBy("createdAt", "desc")),
      snapshot => {
        const rows = snapshot.docs.map(item => ({ id: item.id, ...item.data() }));
        setCompetitions(rows);
        setSelectedId(current => current && rows.some(row => row.id === current) ? current : rows[0]?.id ?? "");
      },
      error => setNotice(error.message)
    );
    const stopPlayers = onSnapshot(collection(db, "players"), snapshot =>
      setPlayers(snapshot.docs.map(item => ({ id: item.id, ...item.data() }))),
      error => setNotice(error.message)
    );
    return () => { stopCompetitions(); stopPlayers(); };
  }, []);

  useEffect(() => {
    if (!selectedId) { setFixtures([]); return; }
    return onSnapshot(
      collection(db, "competitions", selectedId, "fixtures"),
      snapshot => setFixtures(snapshot.docs.map(item => ({ id: item.id, ...item.data() } as Row))
        .sort((a, b) => dateValue(a.scheduledAt) - dateValue(b.scheduledAt))),
      error => setNotice(error.message)
    );
  }, [selectedId]);

  const playerNames = useMemo(() => new Map<string, string>(players.map(player => [
    player.id, String(player.gamerTag ?? player.displayName ?? "NairobiDrift player")
  ] as [string, string])), [players]);
  const filtered = useMemo(() => competitions.filter(item => {
    const status = String(item.status ?? "draft");
    const participants: string[] = Array.isArray(item.participantIds) ? item.participantIds : [];
    const mine = participants.includes(uid);
    const matchesFilter = filter === "all"
      || (filter === "mine" && mine)
      || (filter === "open" && status === "open")
      || (filter === "live" && status === "in_progress")
      || (filter === "completed" && status === "completed");
    return matchesFilter && String(item.title ?? "").toLowerCase().includes(search.toLowerCase());
  }), [competitions, filter, search, uid]);
  const selected = competitions.find(item => item.id === selectedId);
  const participants: string[] = Array.isArray(selected?.participantIds) ? selected.participantIds : [];
  const completed = fixtures.filter(item => item.status === "completed"
    && Number.isFinite(Number(item.homeScore)) && Number.isFinite(Number(item.awayScore)));
  const standings = useMemo(() => {
    const table = new Map<string, { played: number; wins: number; draws: number; losses: number; gf: number; ga: number; points: number }>();
    const ensure = (id: string) => {
      if (!table.has(id)) table.set(id, { played: 0, wins: 0, draws: 0, losses: 0, gf: 0, ga: 0, points: 0 });
      return table.get(id)!;
    };
    completed.forEach(match => {
      const homeId = String(match.homePlayerId ?? ""), awayId = String(match.awayPlayerId ?? "");
      if (!homeId || !awayId) return;
      const home = ensure(homeId), away = ensure(awayId);
      const hs = Number(match.homeScore), as = Number(match.awayScore);
      home.played++; away.played++; home.gf += hs; home.ga += as; away.gf += as; away.ga += hs;
      if (hs > as) { home.wins++; away.losses++; home.points += 3; }
      else if (hs < as) { away.wins++; home.losses++; away.points += 3; }
      else { home.draws++; away.draws++; home.points++; away.points++; }
    });
    return [...table.entries()].map(([playerId, row]) => ({ playerId, ...row }))
      .sort((a, b) => b.points - a.points || (b.gf - b.ga) - (a.gf - a.ga) || b.gf - a.gf);
  }, [completed]);

  const myCompetitionCount = competitions.filter(item =>
    Array.isArray(item.participantIds) && item.participantIds.includes(uid)
  ).length;

  return <div className="competitions-hub">
    <section className="competition-hero">
      <div>
        <span className="eyebrow">NAIROBIDRIFT · COMPETITIVE PLAY</span>
        <h2>Competitions<span>.</span></h2>
        <p>Follow community tournaments, check your fixtures and track the table as results come in.</p>
        <div className="competition-hero-meta">
          <span><Trophy size={14}/> {competitions.length} tournaments</span>
          <span><Users size={14}/> {myCompetitionCount} joined</span>
          <span><CalendarDays size={14}/> Live schedules</span>
        </div>
      </div>
      <div className="competition-hero-mark"><Trophy size={28}/><strong>PLAY<br/>TO WIN</strong></div>
    </section>

    <div className="competition-metrics">
      <article><span>AVAILABLE</span><strong>{competitions.filter(item => !["completed", "cancelled"].includes(item.status)).length}</strong><small>Not yet concluded</small></article>
      <article><span>REGISTRATION</span><strong>{competitions.filter(item => item.status === "open").length}</strong><small>Open tournaments</small></article>
      <article><span>LIVE EVENTS</span><strong>{competitions.filter(item => item.status === "in_progress").length}</strong><small>Currently running</small></article>
      <article><span>YOUR ENTRIES</span><strong>{myCompetitionCount}</strong><small>Where you are listed</small></article>
    </div>

    <section className="competition-layout">
      <div className="panel competition-browser">
        <div className="panel-heading">
          <div><span className="eyebrow">TOURNAMENT DIRECTORY</span><h3>Find your competition</h3></div>
          <span className="competition-count">{filtered.length} shown</span>
        </div>
        <label className="competition-search"><Search size={15}/><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search competitions"/></label>
        <div className="competition-filters">
          {([
            ["all", "All"], ["mine", "My entries"], ["open", "Open"], ["live", "Live"], ["completed", "Completed"]
          ] as [Filter, string][]).map(([value, label]) =>
            <button key={value} className={filter === value ? "selected" : ""} onClick={() => setFilter(value)}>{label}</button>
          )}
        </div>
        <div className="competition-list">
          {filtered.map(item => {
            const isMine = Array.isArray(item.participantIds) && item.participantIds.includes(uid);
            const isSelected = item.id === selectedId;
            return <button key={item.id} className={isSelected ? "competition-card selected" : "competition-card"} onClick={() => setSelectedId(item.id)}>
              <span className="competition-card-icon"><Trophy size={17}/></span>
              <span className="competition-card-copy"><strong>{item.title ?? "Untitled competition"}</strong><small>{item.edition ?? "EA SPORTS FC"} · {item.format ?? "Tournament"}</small><span className={"competition-status status-" + (item.status ?? "draft")}>{labelStatus(item.status ?? "draft")}</span></span>
              <span className="competition-card-side">{isMine && <small className="joined-label">YOUR ENTRY</small>}<ChevronRight size={16}/></span>
            </button>;
          })}
          {!filtered.length && <div className="competition-empty"><CalendarDays size={23}/><strong>No competitions found</strong><p>{competitions.length ? "Try another filter or search term." : "New tournaments will appear here when the organizer publishes them."}</p></div>}
        </div>
      </div>

      <div className="competition-detail-column">
        {selected ? <>
          <section className="panel competition-detail">
            <div className="panel-heading">
              <div><span className="eyebrow">TOURNAMENT DETAILS</span><h3>{selected.title ?? "Untitled competition"}</h3></div>
              <span className={"competition-status status-" + (selected.status ?? "draft")}>{labelStatus(selected.status ?? "draft")}</span>
            </div>
            <div className="competition-detail-stats">
              <div><Users size={15}/><strong>{participants.length}</strong><small>Players</small></div>
              <div><CalendarDays size={15}/><strong>{fixtures.length}</strong><small>Fixtures</small></div>
              <div><CheckCircle2 size={15}/><strong>{completed.length}</strong><small>Played</small></div>
            </div>
            <p className="competition-description">{selected.description || "Tournament details and match scheduling are managed by the NairobiDrift competition organizer."}</p>
            <div className="competition-entry-note">
              {participants.includes(uid)
                ? <><CheckCircle2 size={16}/><span>You are on the participant list. Your fixtures and standings will appear below.</span></>
                : selected.status === "open"
                  ? <><ShieldCheck size={16}/><span>Registration is open. Player entries are confirmed by the NairobiDrift organizer.</span></>
                  : <><ShieldCheck size={16}/><span>Participant access is managed by the NairobiDrift organizer.</span></>}
            </div>
          </section>

          <section className="panel">
            <div className="panel-heading"><div><span className="eyebrow">MATCH SCHEDULE</span><h3>Fixtures & results</h3></div><span className="competition-count">{fixtures.length} total</span></div>
            <div className="competition-fixtures">
              {fixtures.map(match => {
                const home = playerNames.get(String(match.homePlayerId)) ?? "Player";
                const away = playerNames.get(String(match.awayPlayerId)) ?? "Player";
                const isPlayed = match.status === "completed";
                const isMine = match.homePlayerId === uid || match.awayPlayerId === uid;
                return <article className={isMine ? "competition-fixture my-fixture" : "competition-fixture"} key={match.id}>
                  <div className="fixture-date"><Clock3 size={13}/><span>{dateLabel(match.scheduledAt)}</span></div>
                  <div className="fixture-contest">
                    <strong>{home}</strong><b>{isPlayed ? `${match.homeScore} : ${match.awayScore}` : "VS"}</b><strong>{away}</strong>
                  </div>
                  <span className={isPlayed ? "fixture-state played" : "fixture-state"}>{isPlayed ? "Final" : "Scheduled"}</span>
                </article>;
              })}
              {!fixtures.length && <div className="competition-empty"><CalendarDays size={22}/><strong>Fixtures are not published yet</strong><p>The organizer will add the schedule here.</p></div>}
            </div>
          </section>

          <section className="panel">
            <div className="panel-heading"><div><span className="eyebrow">LEAGUE TABLE</span><h3>Standings</h3></div><Trophy size={17}/></div>
            {standings.length ? <div className="competition-table-wrap"><table className="competition-table"><thead><tr><th>#</th><th>Player</th><th>P</th><th>W</th><th>D</th><th>L</th><th>GD</th><th>Pts</th></tr></thead><tbody>
              {standings.map((row, index) => <tr key={row.playerId} className={row.playerId === uid ? "is-current-player" : ""}><td>{index + 1}</td><td>{playerNames.get(row.playerId) ?? "Player"}</td><td>{row.played}</td><td>{row.wins}</td><td>{row.draws}</td><td>{row.losses}</td><td>{row.gf - row.ga > 0 ? "+" : ""}{row.gf - row.ga}</td><td><strong>{row.points}</strong></td></tr>)}
            </tbody></table></div> : <div className="competition-empty"><Trophy size={22}/><strong>Standings will appear here</strong><p>Once completed fixtures are recorded, the table updates automatically.</p></div>}
            <p className="competition-footnote">League points: 3 for a win, 1 for a draw. Knockout fixtures appear here as results are published.</p>
          </section>
        </> : <section className="panel competition-empty large"><CalendarDays size={26}/><strong>Select a competition</strong><p>Choose a tournament from the directory to view its schedule and standings.</p></section>}
      </div>
    </section>
    {notice && <div className="notice" role="status"><span>{notice}</span><button onClick={() => setNotice("")}><XCircle size={15}/></button></div>}
    <p className="competition-disclaimer">Competition information is read from the NairobiDrift organizer's published records. Player registration and official fixture results remain organizer-controlled.</p>
  </div>;
}
