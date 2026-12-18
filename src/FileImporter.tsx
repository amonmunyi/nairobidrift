import { useMemo, useState } from "react";
import { Download, FileUp, FolderOpen, LoaderCircle, ShieldCheck, Sparkles, Trophy } from "lucide-react";
import { auth } from "./firebase";
import "./file-importer.css";

type ImportMode = "auto" | "squad" | "career";
type TablePreview = { name: string; shortName: string; recordCount: number; records: Record<string, unknown>[] };
type DatabasePreview = { index: number; platform: string; endianness: string; tableCount: number; tables: TablePreview[] };
type CareerResult = {
  competitions: Record<string, unknown>[];
  standings: Record<string, any>[];
  fixtures: Record<string, any>[];
  playerStats: Record<string, any>[];
  settings: Record<string, unknown>[];
  tasks: Record<string, unknown>[];
};
type ImportResult = {
  ok: boolean;
  kind: "squad" | "career";
  version: string;
  fileName: string;
  byteLength: number;
  databases: DatabasePreview[];
  career?: CareerResult;
  warnings: string[];
  persisted: false;
};

const API_URL = (import.meta.env.VITE_FILE_IMPORT_API_URL || "https://nairobidrift-file-importer.onrender.com").replace(/\/$/, "");
const bytesLabel = (bytes: number) => bytes < 1024 * 1024 ? `${(bytes / 1024).toFixed(0)} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;
const display = (value: unknown) => value === null || value === undefined || value === "" ? "—" : String(value);
const recordName = (record: Record<string, unknown>) => {
  const first = [record.firstname, record.first_name, record.playerfirstname].find(Boolean);
  const last = [record.lastname, record.last_name, record.playerlastname].find(Boolean);
  return [first, last].filter(Boolean).join(" ") || display(record.playername ?? record.name ?? record.playerid ?? record.id);
};

export default function FileImporter({ uid }: { uid: string }) {
  const [file, setFile] = useState<File | null>(null);
  const [version, setVersion] = useState("FC 27");
  const [mode, setMode] = useState<ImportMode>("auto");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<ImportResult | null>(null);

  const tables = useMemo(() => result?.databases.flatMap(database => database.tables) ?? [], [result]);
  const playerTable = tables.find(table => table.name.toLowerCase() === "players");
  const teamTable = tables.find(table => table.name.toLowerCase() === "teams");
  const recordCount = tables.reduce((total, table) => total + table.recordCount, 0);

  async function importFile() {
    if (!file || !auth.currentUser || auth.currentUser.uid !== uid) {
      setError("Your sign-in session is not ready. Refresh and sign in again.");
      return;
    }
    if (file.size > 24 * 1024 * 1024) {
      setError("This file is larger than the 24 MB import limit.");
      return;
    }
    setBusy(true);
    setError("");
    setResult(null);
    try {
      const token = await auth.currentUser.getIdToken();
      const body = new FormData();
      body.append("file", file, file.name);
      body.append("version", version);
      body.append("mode", mode);
      const response = await fetch(`${API_URL}/api/import`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body,
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error || `Import failed (HTTP ${response.status}).`);
      setResult(payload as ImportResult);
    } catch (err) {
      setError(err instanceof Error ? err.message : "The file could not be imported. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  function exportJson() {
    if (!result) return;
    const blob = new Blob([JSON.stringify(result, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `nairobidrift-${result.kind}-import.json`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  return <div className="file-importer">
    <section className="file-import-hero">
      <div className="file-import-copy">
        <span className="eyebrow">EA FC FILE INTELLIGENCE</span>
        <h2>Bring your game data into focus.</h2>
        <p>Import a squad file or Career Mode save to explore the data it contains, from player and club records to league tables, fixtures and season statistics.</p>
        <div className="file-import-trust"><ShieldCheck size={15}/> Private processing · Read-only · No automatic database writes</div>
      </div>
      <div className="file-import-mark"><FolderOpen size={38}/><span>ND / DATA LAB</span></div>
    </section>

    <section className="panel file-import-panel">
      <div className="panel-heading"><div><span className="eyebrow">NEW IMPORT</span><h3>Select an EA FC file</h3></div><span className="file-import-limit">MAX 24 MB</span></div>
      <div className="file-import-controls">
        <label className="file-dropzone">
          <input type="file" onChange={event => { setFile(event.target.files?.[0] ?? null); setError(""); setResult(null); }} />
          <FileUp size={26}/>
          <strong>{file ? file.name : "Choose a squad or Career Mode file"}</strong>
          <small>{file ? `${bytesLabel(file.size)} · Ready to import` : "Select a file from your device. Original file stays untouched."}</small>
        </label>
        <div className="file-import-options">
          <label className="field"><span>EA FC edition</span><select value={version} onChange={event => setVersion(event.target.value)}><option>FC 27</option><option>FC 26</option><option>FC 25</option></select></label>
          <label className="field"><span>File type</span><select value={mode} onChange={event => setMode(event.target.value as ImportMode)}><option value="auto">Auto-detect</option><option value="squad">Squad file</option><option value="career">Career Mode save</option></select></label>
          <button className="primary-button file-import-submit" onClick={importFile} disabled={!file || busy}>
            {busy ? <><LoaderCircle className="file-import-spin" size={16}/> Processing file…</> : <><Sparkles size={16}/> Analyse file</>}
          </button>
        </div>
      </div>
      {error && <div className="file-import-error" role="alert">{error}</div>}
      {busy && <p className="file-import-progress">The parser is reading the file in memory. Larger saves can take a little longer.</p>}
    </section>

    {result && <>
      <section className="file-import-result-head">
        <div><span className="eyebrow">IMPORT COMPLETE / {result.version}</span><h3>{result.fileName}</h3><p>{result.kind === "career" ? "Career Mode save" : "Squad file"} · {bytesLabel(result.byteLength)} · Original file unchanged</p></div>
        <button className="secondary-button" onClick={exportJson}><Download size={15}/> Export JSON</button>
      </section>
      <div className="metric-grid file-import-metrics">
        <article className="metric-card"><div className="metric-top"><span>Databases</span><FolderOpen size={16}/></div><strong>{result.databases.length}</strong><small>Found in this file</small></article>
        <article className="metric-card"><div className="metric-top"><span>Decoded records</span><Sparkles size={16}/></div><strong>{recordCount.toLocaleString()}</strong><small>Across selected tables</small></article>
        <article className="metric-card"><div className="metric-top"><span>Career fixtures</span><Trophy size={16}/></div><strong>{result.career?.fixtures.length.toLocaleString() ?? "—"}</strong><small>{result.career ? "Extracted from save" : "Career import only"}</small></article>
        <article className="metric-card"><div className="metric-top"><span>Player season stats</span><Trophy size={16}/></div><strong>{result.career?.playerStats.length.toLocaleString() ?? "—"}</strong><small>{result.career ? "Extracted from save" : "Career import only"}</small></article>
      </div>
      {result.warnings.length > 0 && <div className="file-import-warnings"><strong>Parser notes</strong>{result.warnings.map((warning, index) => <p key={index}>{warning}</p>)}</div>}

      {result.career && <>
        <section className="panel file-import-data-panel">
          <div className="panel-heading"><div><span className="eyebrow">CAREER MODE</span><h3>League standings</h3></div><span className="file-import-count">{result.career.standings.length} entries</span></div>
          {result.career.standings.length ? <div className="file-import-table-wrap"><table className="file-import-table"><thead><tr><th>Group</th><th>Team ID</th><th>Played</th><th>W</th><th>D</th><th>L</th><th>GF</th><th>GA</th><th>Pts</th></tr></thead><tbody>{result.career.standings.slice(0, 80).map((standing, index) => {
            const played = (standing.home?.wins ?? 0) + (standing.home?.draws ?? 0) + (standing.home?.losses ?? 0) + (standing.away?.wins ?? 0) + (standing.away?.draws ?? 0) + (standing.away?.losses ?? 0);
            return <tr key={standing.index ?? index}><td>{display(standing.groupId)}</td><td>{display(standing.teamId)}</td><td>{played}</td><td>{(standing.home?.wins ?? 0) + (standing.away?.wins ?? 0)}</td><td>{(standing.home?.draws ?? 0) + (standing.away?.draws ?? 0)}</td><td>{(standing.home?.losses ?? 0) + (standing.away?.losses ?? 0)}</td><td>{(standing.home?.goalsFor ?? 0) + (standing.away?.goalsFor ?? 0)}</td><td>{(standing.home?.goalsAgainst ?? 0) + (standing.away?.goalsAgainst ?? 0)}</td><td><strong>{display(standing.points)}</strong></td></tr>;
          })}</tbody></table></div> : <p className="muted">No standings were found in this save.</p>}
        </section>
        <div className="content-grid">
          <section className="panel file-import-data-panel"><div className="panel-heading"><div><span className="eyebrow">SCHEDULE</span><h3>Fixtures</h3></div><span className="file-import-count">{result.career.fixtures.length} total</span></div>
            {result.career.fixtures.length ? <div className="file-import-list">{result.career.fixtures.slice(0, 12).map((fixture, index) => <div className="file-import-list-row" key={fixture.index ?? index}><span>R{display(fixture.round)}</span><strong>{display(fixture.home?.teamId)} <em>vs</em> {display(fixture.away?.teamId)}</strong><b>{fixture.played ? `${display(fixture.home?.goals)} - ${display(fixture.away?.goals)}` : "Upcoming"}</b></div>)}</div> : <p className="muted">No fixtures were found.</p>}
          </section>
          <section className="panel file-import-data-panel"><div className="panel-heading"><div><span className="eyebrow">PLAYER PERFORMANCE</span><h3>Season leaders</h3></div><span className="file-import-count">{result.career.playerStats.length} entries</span></div>
            {result.career.playerStats.length ? <div className="file-import-list">{[...result.career.playerStats].sort((a,b)=>(b.goals ?? 0)-(a.goals ?? 0)).slice(0, 12).map((stat,index)=><div className="file-import-list-row" key={stat.index ?? index}><span>#{display(stat.playerId)}</span><strong>{display(stat.goals)} goals · {display(stat.assists)} assists</strong><b>{display(stat.averageRating)} avg</b></div>)}</div> : <p className="muted">No player season statistics were found.</p>}
          </section>
        </div>
      </>}

      {(playerTable || teamTable) && <div className="content-grid">
        {playerTable && <section className="panel file-import-data-panel"><div className="panel-heading"><div><span className="eyebrow">SQUAD DATABASE</span><h3>Players</h3></div><span className="file-import-count">{playerTable.recordCount.toLocaleString()} records</span></div>
          <div className="file-import-list">{playerTable.records.slice(0, 12).map((record,index)=><div className="file-import-list-row" key={String(record.playerid ?? index)}><span>{display(record.overallrating ?? record.rating)}</span><strong>{recordName(record)}</strong><b>{display(record.teamid)}</b></div>)}</div>
        </section>}
        {teamTable && <section className="panel file-import-data-panel"><div className="panel-heading"><div><span className="eyebrow">CLUB DATABASE</span><h3>Teams</h3></div><span className="file-import-count">{teamTable.recordCount.toLocaleString()} records</span></div>
          <div className="file-import-list">{teamTable.records.slice(0, 12).map((record,index)=><div className="file-import-list-row" key={String(record.teamid ?? index)}><span>{display(record.teamid)}</span><strong>{display(record.teamname ?? record.name ?? record.clubname)}</strong><b>{display(record.leagueid)}</b></div>)}</div>
        </section>}
      </div>}

      <section className="panel file-import-data-panel"><div className="panel-heading"><div><span className="eyebrow">DATABASE MAP</span><h3>Extracted tables</h3></div></div>
        {result.databases.length ? result.databases.map(database => <div className="file-import-database" key={database.index}><strong>Database {database.index + 1} <small>{database.platform} · {database.endianness}-endian</small></strong><div className="file-import-table-chips">{database.tables.map(table=><span key={table.shortName}>{table.name} <b>{table.recordCount.toLocaleString()}</b></span>)}</div></div>) : <p className="muted">No embedded database tables were decoded.</p>}
      </section>
      <p className="file-import-footnote"><ShieldCheck size={14}/> This import exists in the current session only. Nothing was saved to your NairobiDrift account or shared with other players.</p>
    </>}
  </div>;
}
