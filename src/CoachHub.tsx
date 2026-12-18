import { useMemo, useState } from "react";
import { Activity, AlertTriangle, BrainCircuit, CheckCircle2, ClipboardList, Crosshair, Shield, Target, TrendingUp } from "lucide-react";
import { resultFor, type Match, type Stats } from "./domain";
import "./coach-hub.css";

type Insight = { title: string; detail: string; action: string; tone: "focus" | "strength" | "neutral"; icon: typeof Activity };
const editions = ["All editions", "FC 27", "FC 26", "FC 25", "FC 24"];
const average = (values: number[]) => values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : undefined;
const pct = (value: number | undefined) => value === undefined ? "—" : value.toFixed(1) + "%";

function userStats(match: Match): Stats {
  return match.userSide === "home" ? match.homeStats ?? {} : match.awayStats ?? {};
}
function opponentStats(match: Match): Stats {
  return match.userSide === "home" ? match.awayStats ?? {} : match.homeStats ?? {};
}
function userScore(match: Match) {
  return match.userSide === "home" ? match.homeScore : match.awayScore;
}
function opponentScore(match: Match) {
  return match.userSide === "home" ? match.awayScore : match.homeScore;
}

export default function CoachHub({ matches }: { matches: Match[] }) {
  const [edition, setEdition] = useState("All editions");
  const sample = useMemo(() => matches.filter(match => match.status === "verified" && (edition === "All editions" || match.edition === edition)), [matches, edition]);
  const stats = useMemo(() => sample.map(userStats), [sample]);
  const wins = sample.filter(match => resultFor(match) === "W").length;
  const winRate = sample.length ? wins / sample.length * 100 : undefined;
  const goalsFor = sample.reduce((sum, match) => sum + userScore(match), 0);
  const goalsAgainst = sample.reduce((sum, match) => sum + opponentScore(match), 0);
  const avgPossession = average(stats.map(s => s.possession).filter((v): v is number => typeof v === "number"));
  const avgPassAccuracy = average(stats.map(s => s.passAccuracy).filter((v): v is number => typeof v === "number"));
  const shootingRows = stats.filter(s => s.shots !== undefined && s.shotsOnTarget !== undefined);
  const shots = shootingRows.reduce((sum, s) => sum + (s.shots ?? 0), 0);
  const shotsOnTarget = shootingRows.reduce((sum, s) => sum + (s.shotsOnTarget ?? 0), 0);
  const shotAccuracy = shots > 0 ? shotsOnTarget / shots * 100 : undefined;
  const xg = stats.map(s => s.xg).filter((v): v is number => typeof v === "number");
  const avgXg = average(xg);
  const avgGoals = sample.length ? goalsFor / sample.length : undefined;
  const avgConceded = sample.length ? goalsAgainst / sample.length : undefined;
  const insights = useMemo<Insight[]>(() => {
    if (sample.length < 3) return [];
    const items: Insight[] = [];
    if (shotAccuracy !== undefined) {
      if (shotAccuracy < 40) items.push({ title: "Improve shot selection", detail: "Only " + shotAccuracy.toFixed(0) + "% of recorded shots hit the target across this sample.", action: "In your next sessions, prioritise clear chances and take an extra touch when the shooting lane is crowded.", tone: "focus", icon: Crosshair });
      else if (shotAccuracy >= 60) items.push({ title: "Your accuracy is a strength", detail: shotAccuracy.toFixed(0) + "% of recorded shots were on target.", action: "Keep creating high-quality chances and track whether this holds over the next five matches.", tone: "strength", icon: Target });
    }
    if (avgPassAccuracy !== undefined && avgPassAccuracy < 72) items.push({ title: "Reduce risky passes", detail: "Average recorded pass accuracy is " + avgPassAccuracy.toFixed(1) + "%.", action: "Use safer outlet passes when pressed, and avoid forcing vertical balls through a crowded midfield.", tone: "focus", icon: Activity });
    if (avgPossession !== undefined && avgPossession < 42) items.push({ title: "Build calmer possession", detail: "Average recorded possession is " + avgPossession.toFixed(1) + "%.", action: "Create a short passing outlet before progressing. You do not need to dominate possession, but avoid giving the ball away immediately after winning it.", tone: "focus", icon: TrendingUp });
    if (avgConceded !== undefined && avgConceded >= 2) items.push({ title: "Review defensive transitions", detail: "You are conceding " + avgConceded.toFixed(1) + " goals per verified match.", action: "After losing the ball, protect the central passing lane first and avoid pulling centre-backs out of the defensive line too early.", tone: "focus", icon: Shield });
    if (avgGoals !== undefined && avgGoals >= 2) items.push({ title: "Consistent scoring output", detail: "You are scoring " + avgGoals.toFixed(1) + " goals per verified match.", action: "Keep the attacking patterns that are producing chances. Compare your shot accuracy to make sure volume is turning into quality.", tone: "strength", icon: CheckCircle2 });
    if (winRate !== undefined && winRate >= 60) items.push({ title: "Results are trending well", detail: "You have won " + winRate.toFixed(0) + "% of this verified sample.", action: "Keep the same core approach for a few more matches before making major tactical changes.", tone: "strength", icon: TrendingUp });
    if (items.length === 0) items.push({ title: "Keep collecting clean data", detail: "There is not yet a strong repeated pattern in the available match statistics.", action: "Record shots, shots on target, possession and pass accuracy consistently for the next five matches.", tone: "neutral", icon: ClipboardList });
    return items;
  }, [sample.length, shotAccuracy, avgPassAccuracy, avgPossession, avgConceded, avgGoals, winRate]);

  return <div className="coach-hub">
    <section className="coach-hero">
      <div className="coach-hero-copy">
        <span className="eyebrow">NAIROBIDRIFT · PERFORMANCE LAB</span>
        <h2>Turn match data into <span>better decisions.</span></h2>
        <p>Your first coach is built from your own verified match history. No invented stats, no generic player ratings, and no claims that a screenshot can explain an entire match.</p>
        <div className="coach-hero-tags"><span><Shield size={14}/> Private to your account</span><span><CheckCircle2 size={14}/> Verified matches only</span><span><BrainCircuit size={14}/> Evidence-led insights</span></div>
      </div>
      <div className="coach-hero-mark"><BrainCircuit size={32}/><strong>READ<br/>THE GAME</strong></div>
    </section>

    <div className="coach-toolbar">
      <div><span className="eyebrow">ANALYSIS WINDOW</span><strong>{sample.length} verified match{sample.length === 1 ? "" : "es"}</strong></div>
      <select aria-label="Filter by edition" value={edition} onChange={event => setEdition(event.target.value)}>{editions.map(value => <option key={value}>{value}</option>)}</select>
    </div>

    {sample.length === 0 ? <section className="coach-empty">
      <div className="coach-empty-icon"><ClipboardList size={25}/></div>
      <h3>Your analysis starts with verified matches.</h3>
      <p>Record your results and enter the available match statistics. Once you have at least three verified matches, NairobiDrift can start identifying patterns from your own data.</p>
      <small>Match screenshots stay on your device. This coach currently analyses the statistics you choose to save.</small>
    </section> : <>
      <div className="coach-metrics">
        <article><span>WIN RATE</span><strong>{pct(winRate)}</strong><small>{wins} wins from {sample.length} matches</small></article>
        <article><span>GOALS PER MATCH</span><strong>{avgGoals?.toFixed(1) ?? "—"}</strong><small>{goalsFor} scored in total</small></article>
        <article><span>CONCEDED / MATCH</span><strong>{avgConceded?.toFixed(1) ?? "—"}</strong><small>{goalsAgainst} conceded in total</small></article>
        <article><span>PASS ACCURACY</span><strong>{pct(avgPassAccuracy)}</strong><small>{stats.filter(s => s.passAccuracy !== undefined).length} matches with data</small></article>
      </div>
      <section className="coach-section">
        <div className="coach-section-heading"><div><span className="eyebrow">YOUR MATCH PATTERNS</span><h3>What the data says</h3></div><span className="coach-sample-label">Based on {sample.length} matches</span></div>
        {sample.length < 3 ? <div className="coach-insufficient"><AlertTriangle size={18}/><p>Only {sample.length} verified match{sample.length === 1 ? "" : "es"} available. Treat these numbers as an early snapshot. Three or more matches are needed before pattern-based recommendations appear.</p></div> : <div className="coach-insight-grid">{insights.map((insight, index) => { const Icon = insight.icon; return <article className={"coach-insight " + insight.tone} key={insight.title}><div className="coach-insight-icon"><Icon size={18}/></div><span className="coach-insight-number">FOCUS {index + 1}</span><h4>{insight.title}</h4><p>{insight.detail}</p><div className="coach-action"><strong>Next-session action</strong><span>{insight.action}</span></div></article>; })}</div>}
      </section>
      <section className="coach-section">
        <div className="coach-section-heading"><div><span className="eyebrow">RECENT FORM</span><h3>Last five verified matches</h3></div></div>
        <div className="coach-form-list">{sample.slice(0, 5).map(match => <div className="coach-form-row" key={match.id}><span className={"coach-result " + resultFor(match).toLowerCase()}>{resultFor(match)}</span><div><strong>vs {match.opponentName}</strong><small>{match.edition} · {match.playedAt}</small></div><b>{userScore(match)} : {opponentScore(match)}</b></div>)}</div>
        <p className="coach-disclaimer">Insights are rule-based summaries of the match records you entered, not an AI video analysis. Incomplete statistics are excluded rather than treated as zero.</p>
      </section>
      <section className="coach-section coach-coverage">
        <div><span className="eyebrow">DATA COVERAGE</span><h3>Statistics available</h3><p>Only recorded fields are included in calculations.</p></div>
        <div className="coach-coverage-grid"><span>Possession <b>{pct(avgPossession)}</b></span><span>Shot accuracy <b>{pct(shotAccuracy)}</b></span><span>Average xG <b>{avgXg?.toFixed(2) ?? "—"}</b></span><span>Matches with xG <b>{xg.length}</b></span></div>
      </section>
    </>}
  </div>;
}
