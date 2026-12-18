import { useEffect, useMemo, useState } from "react";
import { collection, onSnapshot, query, where } from "firebase/firestore";
import { ArrowDownUp, Bookmark, ChevronDown, GitCompareArrows, Search, SlidersHorizontal, Sparkles, Users, X } from "lucide-react";
import { db } from "./firebase";
import "./player-explorer.css";

type Player = {
  id: string; name?: string; normalizedName?: string; edition?: string; position?: string; recordType?: "career_mode" | "ultimate_team"; careerMode?: Record<string, any>; ultimateTeam?: Record<string, any>;
  overall?: number; potential?: number; age?: number; value?: number | string; wage?: number | string;
  club?: string; nation?: string; league?: string; rarity?: string; source?: string;
  cardImageUrl?: string; imageUrl?: string; portraitUrl?: string;
  attributes?: Record<string, Record<string, number | null> | number | null>;
  playStyles?: string[]; playStylesPlus?: string[]; alternatePositions?: string[];
  isActive?: boolean;
};
type SortKey = "overall" | "potential" | "age" | "name";
const editions = ["FC 27", "FC 26", "FC 25", "FC 24"];
const attributeGroups = ["pace", "shooting", "passing", "dribbling", "defending", "physicality", "goalkeeper"];

const numberValue = (value: unknown): number | undefined =>
  typeof value === "number" && Number.isFinite(value) ? value : undefined;
const attributeEntries = (player: Player, group: string): [string, number | null][] => {
  const value = player.attributes?.[group];
  return value && typeof value === "object" ? Object.entries(value) : [];
};
const categoryAverage = (player: Player, group: string): number | undefined => {
  const groupValue = player.attributes?.[group];
  if (typeof groupValue === "number" && Number.isFinite(groupValue)) return groupValue;
  if (!groupValue || typeof groupValue !== "object") return undefined;
  const values = Object.values(groupValue).filter((value): value is number => typeof value === "number" && Number.isFinite(value));
  return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : undefined;
};
const initials = (name: string) => name.split(/\s+/).map(part => part[0]).slice(0, 2).join("").toUpperCase();

export default function PlayerExplorer() {
  const [edition, setEdition] = useState("FC 27");
  const [dataMode, setDataMode] = useState<"career_mode" | "ultimate_team">("ultimate_team");
  const [players, setPlayers] = useState<Player[]>([]);
  const [displayApproved, setDisplayApproved] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [search, setSearch] = useState("");
  const [position, setPosition] = useState("All positions");
  const [club, setClub] = useState("All clubs");
  const [nation, setNation] = useState("All nations");
  const [minOverall, setMinOverall] = useState("");
  const [minPotential, setMinPotential] = useState("");
  const [maxAge, setMaxAge] = useState("");
  const [playStyle, setPlayStyle] = useState("All PlayStyles");
  const [minimumAttributes, setMinimumAttributes] = useState<Record<string, string>>({});
  const [sort, setSort] = useState<SortKey>("overall");
  const [shortlist, setShortlist] = useState<string[]>([]);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [showCompare, setShowCompare] = useState(false);
  const [showFilters, setShowFilters] = useState(true);

  useEffect(() => {
    setLoading(true);
    setLoadError("");
    const stopMeta = onSnapshot(
      query(collection(db, "playerDataMeta"), where("edition", "==", edition)),
      snapshot => setDisplayApproved(snapshot.docs.some(item => {
        const meta = item.data();
        return meta.displayApproved === true && (dataMode === "ultimate_team" ? (!meta.recordType || meta.recordType === "ultimate_team") : meta.recordType === "career_mode");
      })),
      error => setLoadError(error.message)
    );
    const stopPlayers = onSnapshot(
      query(collection(db, "externalPlayers"), where("edition", "==", edition)),
      snapshot => {
        setPlayers(snapshot.docs.map(item => {
          const raw = item.data() as any;
          const recordType = raw.recordType ?? (raw.source === "futdb" ? "ultimate_team" : undefined);
          return { ...raw, id: item.id, recordType,
            overall: raw.overall ?? raw.careerMode?.overall ?? raw.ultimateTeam?.overall,
            potential: raw.potential ?? raw.careerMode?.potential,
            age: raw.age ?? raw.careerMode?.age,
            value: raw.value ?? raw.careerMode?.value,
            wage: raw.wage ?? raw.careerMode?.wage,
            position: raw.position ?? raw.ultimateTeam?.positions?.[0],
            playStyles: raw.playStyles ?? raw.ultimateTeam?.playStyles,
            playStylesPlus: raw.playStylesPlus ?? raw.ultimateTeam?.playStylesPlus,
            rarity: raw.rarity ?? raw.ultimateTeam?.rarity,
            attributes: raw.attributes ?? raw.careerMode?.attributes ?? raw.ultimateTeam?.attributes,
          } as Player;
        }).filter(player => player.isActive !== false));
        setLoading(false);
      },
      error => { setLoadError(error.message); setLoading(false); }
    );
    return () => { stopMeta(); stopPlayers(); };
  }, [edition, dataMode]);

  const approvedPlayers = displayApproved ? players.filter(player => player.recordType === dataMode) : [];
  const clubs = useMemo(() => ["All clubs", ...new Set(approvedPlayers.map(player => player.club).filter((value): value is string => !!value).sort())], [approvedPlayers]);
  const nations = useMemo(() => ["All nations", ...new Set(approvedPlayers.map(player => player.nation).filter((value): value is string => !!value).sort())], [approvedPlayers]);
  const positions = useMemo(() => ["All positions", ...new Set(approvedPlayers.flatMap(player => [player.position, ...(player.alternatePositions ?? [])]).filter((value): value is string => !!value).sort())], [approvedPlayers]);
  const playStyles = useMemo(() => ["All PlayStyles", ...new Set(approvedPlayers.flatMap(player => [...(player.playStyles ?? []), ...(player.playStylesPlus ?? [])]))], [approvedPlayers]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return approvedPlayers.filter(player => {
      const name = String(player.name ?? "").toLowerCase();
      const matchesSearch = !term || [name, player.club, player.nation, player.league, player.position]
        .some(value => String(value ?? "").toLowerCase().includes(term));
      const matchesPosition = position === "All positions" || player.position === position || player.alternatePositions?.includes(position);
      const matchesClub = club === "All clubs" || player.club === club;
      const matchesNation = nation === "All nations" || player.nation === nation;
      const matchesOverall = !minOverall || (numberValue(player.overall) ?? -1) >= Number(minOverall);
      const matchesPotential = !minPotential || (numberValue(player.potential) ?? -1) >= Number(minPotential);
      const matchesAge = !maxAge || (numberValue(player.age) !== undefined && Number(player.age) <= Number(maxAge));
      const matchesPlayStyle = playStyle === "All PlayStyles" || player.playStyles?.includes(playStyle) || player.playStylesPlus?.includes(playStyle);
      const matchesAttributes = Object.entries(minimumAttributes).every(([group, minimum]) => !minimum || (categoryAverage(player, group) ?? -1) >= Number(minimum));
      return matchesSearch && matchesPosition && matchesClub && matchesNation && matchesOverall && matchesPotential && matchesAge && matchesPlayStyle && matchesAttributes;
    }).sort((a, b) => {
      if (sort === "name") return String(a.name ?? "").localeCompare(String(b.name ?? ""));
      const av = numberValue(a[sort]) ?? -1, bv = numberValue(b[sort]) ?? -1;
      return sort === "age" ? av - bv : bv - av;
    });
  }, [approvedPlayers, search, position, club, nation, minOverall, minPotential, maxAge, playStyle, minimumAttributes, sort]);

  const compared = useMemo(() => compareIds.map(id => approvedPlayers.find(player => player.id === id)).filter((player): player is Player => !!player), [compareIds, approvedPlayers]);
  const toggleId = (id: string) => setCompareIds(current => current.includes(id)
    ? current.filter(value => value !== id)
    : current.length < 4 ? [...current, id] : current);
  const toggleShortlist = (id: string) => setShortlist(current => current.includes(id)
    ? current.filter(value => value !== id) : [...current, id]);
  const clearFilters = () => {
    setSearch(""); setPosition("All positions"); setClub("All clubs"); setNation("All nations");
    setMinOverall(""); setMinPotential(""); setMaxAge(""); setPlayStyle("All PlayStyles"); setMinimumAttributes({}); setSort("overall");
  };
  const activeFilters = [position !== "All positions", club !== "All clubs", nation !== "All nations", !!minOverall, !!minPotential, !!maxAge, playStyle !== "All PlayStyles", ...Object.values(minimumAttributes).map(Boolean)].filter(Boolean).length;

  return <div className="player-explorer">
    <section className="player-explorer-hero">
      <div className="player-explorer-hero-copy">
        <span className="eyebrow">NAIROBIDRIFT · PLAYER INTELLIGENCE</span>
        <h2>Find your next <span>game changer.</span></h2>
        <p>{dataMode === "career_mode" ? "Scout overall, potential, age and career attributes across editions." : "Explore Ultimate Team cards, PlayStyles and attributes for your next squad."}</p>
        <div className="player-explorer-meta"><span><Users size={14}/> {approvedPlayers.length.toLocaleString()} records loaded</span><span><GitCompareArrows size={14}/> Compare up to 4 players</span><span><Bookmark size={14}/> {shortlist.length} shortlisted</span></div>
      </div>
      <div className="player-explorer-emblem"><Sparkles size={30}/><strong>SCOUT<br/>SMARTER</strong></div>
    </section>

    <div className="player-mode-toggle" role="group" aria-label="Player data type">
      <button className={dataMode === "career_mode" ? "selected" : ""} onClick={() => { setDataMode("career_mode"); setCompareIds([]); clearFilters(); }}>Career Mode</button>
      <button className={dataMode === "ultimate_team" ? "selected" : ""} onClick={() => { setDataMode("ultimate_team"); setCompareIds([]); clearFilters(); }}>Ultimate Team</button>
    </div>
    <div className="player-explorer-toolbar">
      <label className="player-search"><Search size={17}/><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search players, clubs, nations or leagues…"/></label>
      <select aria-label="Game edition" value={edition} onChange={event => { setEdition(event.target.value); setCompareIds([]); }} className="player-edition-select">
        {editions.map(value => <option key={value}>{value}</option>)}
      </select>
      <button className={showFilters ? "player-tool-button active" : "player-tool-button"} onClick={() => setShowFilters(value => !value)}><SlidersHorizontal size={15}/> Filters {activeFilters > 0 && <span>{activeFilters}</span>}</button>
    </div>

    {showFilters && <section className="player-filter-panel">
      <div className="player-filter-heading"><div><span className="eyebrow">SCOUTING CONTROLS</span><h3>Refine your search</h3></div><button className="player-reset-button" onClick={clearFilters}>Reset filters</button></div>
      <div className="player-filter-grid">
        <label><span>Position</span><select value={position} onChange={event => setPosition(event.target.value)}>{positions.map(value => <option key={value}>{value}</option>)}</select></label>
        <label><span>Club</span><select value={club} onChange={event => setClub(event.target.value)}>{clubs.map(value => <option key={value}>{value}</option>)}</select></label>
        <label><span>Nationality</span><select value={nation} onChange={event => setNation(event.target.value)}>{nations.map(value => <option key={value}>{value}</option>)}</select></label>
        <label><span>Minimum overall</span><input type="number" min="0" max="99" placeholder="Any" value={minOverall} onChange={event => setMinOverall(event.target.value)}/></label>
        {dataMode === "career_mode" && <>
          <label><span>Minimum potential</span><input type="number" min="0" max="99" placeholder="Any" value={minPotential} onChange={event => setMinPotential(event.target.value)}/></label>
          <label><span>Maximum age</span><input type="number" min="15" max="60" placeholder="Any" value={maxAge} onChange={event => setMaxAge(event.target.value)}/></label>
        </>}
        {dataMode === "ultimate_team" && <label><span>PlayStyle</span><select value={playStyle} onChange={event => setPlayStyle(event.target.value)}>{playStyles.map(value => <option key={value}>{value}</option>)}</select></label>}
        {["pace", "shooting", "passing", "dribbling", "defending", "physicality"].map(group => <label key={group}><span>{"Minimum " + group}</span><input type="number" min="0" max="99" placeholder="Any" value={minimumAttributes[group] ?? ""} onChange={event => setMinimumAttributes(current => ({ ...current, [group]: event.target.value }))}/></label>)}
      </div>
      <p className="player-filter-note">Filters only use fields actually present in the selected player records. Missing values are never invented.</p>
    </section>}

    <div className="player-results-heading">
      <div><span className="eyebrow">PLAYER DATABASE</span><h3>{filtered.length.toLocaleString()} players <small>· {edition}</small></h3></div>
      <label className="player-sort"><ArrowDownUp size={14}/><select value={sort} onChange={event => setSort(event.target.value as SortKey)}><option value="overall">Highest overall</option>{dataMode === "career_mode" && <><option value="potential">Highest potential</option><option value="age">Youngest first</option></>}<option value="name">Name A–Z</option></select></label>
    </div>

    {loading ? <div className="player-empty"><div className="player-empty-mark"><Users size={24}/></div><strong>Loading player records…</strong><p>Connecting to the NairobiDrift player catalogue.</p></div>
      : loadError ? <div className="player-empty"><strong>Player catalogue unavailable</strong><p>{loadError}</p></div>
      : filtered.length === 0 ? <div className="player-empty"><div className="player-empty-mark"><Search size={24}/></div><strong>{approvedPlayers.length ? "No players match those filters" : dataMode === "career_mode" ? "Career Mode source not connected" : "Ultimate Team data is awaiting approval"}</strong><p>{approvedPlayers.length ? "Try widening your filters or clearing the search." : dataMode === "career_mode" ? "The Career Mode explorer is ready, but no provider has passed source and usage-rights validation. Personal scouting notes can be added separately without presenting them as official database records." : "The Ultimate Team explorer is ready, but provider data remains hidden until public display and caching rights are confirmed. An API key alone is not permission to republish data."}</p>{approvedPlayers.length > 0 && <button className="player-reset-button" onClick={clearFilters}>Clear all filters</button>}</div>
      : <div className="player-card-grid">{filtered.map(player => {
        const isCompared = compareIds.includes(player.id);
        const isShortlisted = shortlist.includes(player.id);
        return <article className={isCompared ? "scout-player-card compared" : "scout-player-card"} key={player.id}>
          <div className="scout-player-art">
            <div className="scout-player-fallback"><span>{initials(player.name ?? "ND")}</span></div>
            <strong className="scout-player-ovr">{player.overall ?? "—"}<small>OVR</small></strong>
            <span className="scout-player-pos">{player.position ?? "—"}</span>
            <button className={isShortlisted ? "scout-bookmark saved" : "scout-bookmark"} aria-label={isShortlisted ? "Remove from shortlist" : "Add to shortlist"} onClick={() => toggleShortlist(player.id)}><Bookmark size={15} fill={isShortlisted ? "currentColor" : "none"}/></button>
            <label className="scout-compare-check"><input type="checkbox" checked={isCompared} onChange={() => toggleId(player.id)} disabled={!isCompared && compareIds.length >= 4}/><span>{isCompared ? "Selected" : "Compare"}</span></label>
          </div>
          <div className="scout-player-info">
            <span className="eyebrow">{player.edition ?? edition} · {dataMode === "career_mode" ? "CAREER MODE" : player.rarity ?? "ULTIMATE TEAM"}</span>
            <h4>{player.name ?? "Unknown player"}</h4>
            <p>{[player.club, player.league].filter(Boolean).join(" · ") || "Club details unavailable"}</p>
            <div className="scout-player-stats"><span><small>NATION</small><b>{player.nation ?? "—"}</b></span>{dataMode === "career_mode" ? <><span><small>POTENTIAL</small><b>{player.potential ?? "—"}</b></span><span><small>AGE</small><b>{player.age ?? "—"}</b></span></> : <><span><small>RARITY</small><b>{player.rarity ?? "—"}</b></span><span><small>PLAYSTYLES</small><b>{player.playStyles?.length ?? "—"}</b></span></>}</div>
          </div>
        </article>;
      })}</div>}

    <div className="player-explorer-bottom"><span>Showing {filtered.length.toLocaleString()} of {approvedPlayers.length.toLocaleString()} approved {dataMode === "career_mode" ? "Career Mode records" : "Ultimate Team card records"}</span><span>Waiting for approved player-data access</span></div>

    {compareIds.length > 0 && <div className="player-compare-dock"><div><GitCompareArrows size={18}/><strong>{compareIds.length} / 4 selected</strong><small>{compared.map(player => player.name).join(" · ")}</small></div><button className="player-compare-clear" onClick={() => setCompareIds([])}>Clear</button><button className="primary-button compact" disabled={compareIds.length < 2} onClick={() => setShowCompare(true)}>Compare players <ChevronDown size={15}/></button></div>}

    {showCompare && <div className="player-compare-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) setShowCompare(false); }}>
      <section className="player-compare-modal">
        <header><div><span className="eyebrow">NAIROBIDRIFT · HEAD TO HEAD</span><h2>Player comparison</h2><p>Compare only verified values available in the database.</p></div><button className="player-modal-close" onClick={() => setShowCompare(false)} aria-label="Close comparison"><X size={18}/></button></header>
        <div className="player-compare-table-wrap"><table className="player-compare-table"><thead><tr><th>ATTRIBUTE</th>{compared.map(player => <th key={player.id}><strong>{player.name}</strong><small>{player.position ?? "—"} · {player.club ?? "Club unavailable"}</small></th>)}</tr></thead><tbody>
          {(["overall", "potential", "age", "value", "wage"] as const).map(key => <tr key={key}><th>{({overall:"Overall",potential:"Potential",age:"Age",value:"Value",wage:"Wage"} as const)[key]}</th>{compared.map(player => <td key={player.id}>{player[key] ?? "—"}</td>)}</tr>)}
          {attributeGroups.map(group => {
            const keys = [...new Set(compared.flatMap(player => attributeEntries(player, group).map(([key]) => key)))];
            return keys.map(key => <tr key={group + key}><th>{key.replace(/([A-Z])/g, " $1").replace(/^./, value => value.toUpperCase())}</th>{compared.map(player => <td key={player.id}>{attributeEntries(player, group).find(([attribute]) => attribute === key)?.[1] ?? "—"}</td>)}</tr>);
          })}
          {["playStyles", "playStylesPlus"].map(key => <tr key={key}><th>{key === "playStyles" ? "PlayStyles" : "PlayStyle+"}</th>{compared.map(player => <td key={player.id}>{(player[key as "playStyles" | "playStylesPlus"] ?? []).join(", ") || "—"}</td>)}</tr>)}
        </tbody></table></div>
        <footer><span>Missing data is shown as —, not treated as zero.</span><button className="primary-button compact" onClick={() => setShowCompare(false)}>Done</button></footer>
      </section>
    </div>}
  </div>;
}
