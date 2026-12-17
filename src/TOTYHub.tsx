import { useMemo, useState } from "react";
import { Crown, ExternalLink, Search, Trophy } from "lucide-react";

type PlayerRow = { name: string; appearances: number };
type LeaderRow = { name: string; count: number };

const editions = Array.from({ length: 18 }, (_, index) => 10 + index);
const appearances: PlayerRow[] = [
  { name: "Andrés Iniesta", appearances: 8 },
  { name: "Kylian Mbappé", appearances: 8 },
  { name: "Dani Alves", appearances: 7 },
  { name: "Kevin De Bruyne", appearances: 7 },
  { name: "Virgil van Dijk", appearances: 7 },
  { name: "Marcelo", appearances: 6 },
  { name: "Xavi", appearances: 6 },
  { name: "Luka Modrić", appearances: 5 },
  { name: "Manuel Neuer", appearances: 5 },
  { name: "N'Golo Kanté", appearances: 4 },
  { name: "Gerard Piqué", appearances: 4 },
  { name: "Aitana Bonmatí", appearances: 3 },
  { name: "Alexia Putellas", appearances: 3 },
  { name: "Caroline Graham Hansen", appearances: 3 },
  { name: "Iker Casillas", appearances: 3 },
  { name: "Erling Haaland", appearances: 3 },
  { name: "Jude Bellingham", appearances: 3 }
];
const clubs: LeaderRow[] = [
  { name: "FC Barcelona", count: 54 }, { name: "Real Madrid", count: 45 },
  { name: "Paris Saint-Germain", count: 24 }, { name: "Manchester City", count: 17 },
  { name: "Liverpool", count: 16 }, { name: "Chelsea", count: 14 },
  { name: "FC Bayern München", count: 13 }, { name: "Manchester United", count: 10 },
  { name: "Arsenal", count: 6 }, { name: "OL", count: 4 }
];
const nations: LeaderRow[] = [
  { name: "Spain", count: 54 }, { name: "France", count: 38 },
  { name: "Brazil", count: 35 }, { name: "England", count: 23 },
  { name: "Portugal", count: 22 }, { name: "Argentina", count: 18 },
  { name: "Germany", count: 16 }, { name: "Netherlands", count: 16 },
  { name: "Italy", count: 10 }, { name: "Belgium", count: 8 }
];
const editionName = (year: number) => year < 24 ? `FIFA ${year}` : `EA FC ${year}`;

export default function TOTYHub() {
  const [year, setYear] = useState(27);
  const [search, setSearch] = useState("");
  const [leaderboard, setLeaderboard] = useState<"players" | "clubs" | "nations">("players");
  const filteredPlayers = useMemo(
    () => appearances.filter(player => player.name.toLowerCase().includes(search.toLowerCase())),
    [search]
  );
  const rows = leaderboard === "players" ? filteredPlayers : leaderboard === "clubs" ? clubs : nations;
  const max = Math.max(...rows.map(row => leaderboard === "players" ? (row as PlayerRow).appearances : (row as LeaderRow).count), 1);
  const current = year === 27;

  return <div className="toty-hub">
    <section className="toty-hero">
      <div className="toty-hero-copy">
        <span className="eyebrow">NAIROBIDRIFT · ULTIMATE TEAM ARCHIVE</span>
        <h2>Team of the Year<span>.</span></h2>
        <p>Explore the history of TOTY across FIFA and EA SPORTS FC. Browse editions, compare all-time appearances and jump to the full player-card archive.</p>
        <div className="toty-hero-actions">
          {current
            ? <a className="primary-button compact" href="https://toty.easports.com/" target="_blank" rel="noreferrer">Vote for FC 27 <ExternalLink size={14}/></a>
            : <a className="primary-button compact" href="https://www.fut.gg/toty/" target="_blank" rel="noreferrer">Open full TOTY archive <ExternalLink size={14}/></a>}
          <span className="toty-source-note">Historical reference: FUT.GG</span>
        </div>
      </div>
      <div className="toty-hero-mark"><Crown size={30}/><strong>TOTY<br/>ARCHIVE</strong><small>2010–2027</small></div>
    </section>

    <div className="toty-stat-grid">
      <article><span>CONFIRMED TEAMS</span><strong>17</strong><small>Historical editions</small></article>
      <article><span>PLAYER CARDS</span><strong>285</strong><small>Across the archive</small></article>
      <article><span>UNIQUE PLAYERS</span><strong>152</strong><small>Featured in TOTY</small></article>
      <article><span>EDITIONS</span><strong>18</strong><small>FIFA 10 to FC 27</small></article>
    </div>

    <section className="panel toty-editions-panel">
      <div className="panel-heading"><div><span className="eyebrow">THROUGH THE YEARS</span><h3>Choose an edition</h3></div><span className="toty-edition-count">18 editions</span></div>
      <div className="toty-edition-grid">
        {editions.map(item => <button key={item} className={year === item ? "toty-edition active" : "toty-edition"} onClick={() => setYear(item)}>
          <small>{item < 24 ? "FIFA" : "EA FC"}</small><strong>{item}</strong>{item === 27 && <span>VOTE</span>}
        </button>)}
      </div>
      <div className="toty-selected-edition">
        <div><span className="eyebrow">SELECTED EDITION</span><h3>{editionName(year)} Team of the Year</h3>
          <p>{current ? "The FC 27 selection is in its voting phase. The confirmed squad and player ratings will appear when the official team is announced." : "Browse the selected historical squad, player ratings, positions and card versions in the complete FUT.GG archive."}</p>
        </div>
        <a className="secondary-button" href="https://www.fut.gg/toty/" target="_blank" rel="noreferrer">View {editionName(year)} archive <ExternalLink size={13}/></a>
      </div>
    </section>

    <section className="toty-leaderboards">
      <div className="panel">
        <div className="panel-heading"><div><span className="eyebrow">ALL-TIME RECORDS</span><h3>TOTY appearances</h3></div><Trophy size={18}/></div>
        <div className="toty-leader-tabs">
          <button className={leaderboard === "players" ? "selected" : ""} onClick={() => setLeaderboard("players")}>Players</button>
          <button className={leaderboard === "clubs" ? "selected" : ""} onClick={() => setLeaderboard("clubs")}>Clubs</button>
          <button className={leaderboard === "nations" ? "selected" : ""} onClick={() => setLeaderboard("nations")}>Nations</button>
        </div>
        {leaderboard === "players" && <label className="toty-search"><Search size={14}/><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search player"/></label>}
        <div className="toty-ranking-list">
          {rows.map((row, index) => {
            const count = leaderboard === "players" ? (row as PlayerRow).appearances : (row as LeaderRow).count;
            return <div className="toty-ranking-row" key={row.name}>
              <span className="toty-rank">#{index + 1}</span><strong>{row.name}</strong>
              <div className="toty-bar"><i style={{ width: `${count / max * 100}%` }}/></div><b>{count}</b>
            </div>;
          })}
          {!rows.length && <p className="muted">No matching players.</p>}
        </div>
        <p className="toty-source-note">All-time totals shown from the FUT.GG archive snapshot. <a href="https://www.fut.gg/toty/" target="_blank" rel="noreferrer">Source: FUT.GG</a>.</p>
      </div>
      <aside className="panel toty-info-panel">
        <span className="eyebrow">NAIROBIDRIFT GUIDE</span><h3>What makes a TOTY?</h3>
        <p>Team of the Year celebrates standout football performances from the previous calendar year. The final selection is presented as special Ultimate Team player items.</p>
        <div className="toty-info-stat"><strong>Men's & women's</strong><span>Explore squads where editions include both teams.</span></div>
        <div className="toty-info-stat"><strong>Special cards</strong><span>Compare ratings, positions and card versions in the source archive.</span></div>
        <div className="toty-info-stat"><strong>Historical records</strong><span>Track players, clubs and nations with the most appearances.</span></div>
        <a className="toty-text-link" href="https://www.fut.gg/toty/" target="_blank" rel="noreferrer">Explore the complete player database <span>↗</span></a>
      </aside>
    </section>
    <p className="toty-disclaimer">NairobiDrift is an independent community app and is not affiliated with EA SPORTS or FUT.GG. Player-card artwork, complete edition rosters and live updates remain on the linked source until an authorised data feed is available.</p>
  </div>;
}
