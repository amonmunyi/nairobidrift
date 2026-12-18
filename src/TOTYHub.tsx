import { useState } from "react";
import { Crown, ExternalLink, Trophy } from "lucide-react";

const editions = Array.from({ length: 18 }, (_, index) => 10 + index);
const editionName = (year: number) => year < 24 ? `FIFA ${year}` : `EA FC ${year}`;

export default function TOTYHub() {
  const [year, setYear] = useState(27);
  const current = year === 27;

  return <div className="toty-hub">
    <section className="toty-hero">
      <div className="toty-hero-copy">
        <span className="eyebrow">NAIROBIDRIFT · ULTIMATE TEAM ARCHIVE</span>
        <h2>Team of the Year<span>.</span></h2>
        <p>Explore the FIFA and EA SPORTS FC TOTY timeline. Historical squad records will be added when NairobiDrift has a verified, permitted data source.</p>
        <div className="toty-hero-actions">
          {current
            ? <a className="primary-button compact" href="https://toty.easports.com/" target="_blank" rel="noreferrer">Official FC 27 voting <ExternalLink size={14}/></a>
            : <span className="toty-source-note">Historical edition · Data pending</span>}
        </div>
      </div>
      <div className="toty-hero-mark"><Crown size={30}/><strong>TOTY<br/>ARCHIVE</strong><small>2010–2027</small></div>
    </section>

    <div className="toty-stat-grid">
      <article><span>EDITION RANGE</span><strong>18</strong><small>FIFA 10 to EA FC 27</small></article>
      <article><span>SELECTED EDITION</span><strong>{year}</strong><small>{editionName(year)}</small></article>
      <article><span>HISTORICAL ROSTERS</span><strong>Pending</strong><small>Awaiting verified data</small></article>
      <article><span>PLAYER RECORDS</span><strong>Pending</strong><small>Awaiting permitted source</small></article>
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
          <p>{current
            ? "The FC 27 selection is in its voting phase. Follow the official EA voting page for the latest information."
            : "Historical player cards and squad details are temporarily unavailable while NairobiDrift rebuilds this archive using verified, permitted data."}</p>
        </div>
        {current
          ? <a className="secondary-button" href="https://toty.easports.com/" target="_blank" rel="noreferrer">EA official page <ExternalLink size={13}/></a>
          : <span className="toty-source-note">Archive data pending</span>}
      </div>
    </section>

    <section className="toty-leaderboards">
      <div className="panel">
        <div className="panel-heading"><div><span className="eyebrow">HISTORICAL RECORDS</span><h3>All-time appearances</h3></div><Trophy size={18}/></div>
        <div className="empty-state">
          <div className="empty-mark"><Trophy/></div>
          <h3>Verified archive data is not connected yet</h3>
          <p>Player, club and nation leaderboards will return when their underlying records can be verified and displayed under an approved data-use agreement.</p>
        </div>
      </div>
      <aside className="panel toty-info-panel">
        <span className="eyebrow">NAIROBIDRIFT GUIDE</span><h3>What makes a TOTY?</h3>
        <p>Team of the Year recognises standout football performances from the previous calendar year. Selected players receive special Ultimate Team items.</p>
        <div className="toty-info-stat"><strong>Men's & women's teams</strong><span>Explore the relevant squads for each edition once records are available.</span></div>
        <div className="toty-info-stat"><strong>Special player items</strong><span>Card ratings, positions and versions will be shown when verified.</span></div>
        <div className="toty-info-stat"><strong>Historical records</strong><span>Future leaderboards will be calculated from the archive's verified records.</span></div>
      </aside>
    </section>
    <p className="toty-disclaimer">NairobiDrift is an independent community application and is not affiliated with EA SPORTS.</p>
  </div>;
}
