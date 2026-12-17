import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { addDoc, collection, doc, onSnapshot, query, serverTimestamp, setDoc, updateDoc, where } from "firebase/firestore";
import { Check, Clipboard, Copy, Database, Filter, Plus, Search, ShieldCheck, Sparkles, Swords, Users, X } from "lucide-react";
import { db } from "./firebase";

type Entry = { id: string; [key: string]: any };
type Props = { uid: string; isAdmin: boolean };
type Tab = "formations" | "codes" | "players" | "database";
const formations = [
  ["4-3-1-2",27,33],["4-2-1-3",23,16],["4-3-3 Holding",12,6],["4-1-2-1-2 Narrow",9,11],
  ["4-4-1-1",7,8],["4-3-3 Attack",6,2],["4-2-3-1 Wide",3,3],["4-4-2",3,10],
  ["4-2-3-1",1,0.5],["4-3-2-1",1,1],["4-1-2-1-2 Wide",1,1],["4-3-3 Defend",0.5,0.5],
  ["4-2-2-2",0.5,0.5],["4-3-3",0.5,0.5],["4-1-4-1",0.5,0.5],["4-2-4",0.5,0.5],
  ["4-4-2 Holding",0.5,2],["4-1-3-2",0.5,0.5],["3-5-2",0.5,0.5],["5-2-1-2",0.5,0.5],
  ["4-5-1 Attack",0.5,0.5],["4-5-1 Flat",0.5,0.5],["3-4-1-2",0.5,0.5],["3-1-4-2",0.5,0.5],
  ["5-3-2",0.5,1],["3-4-2-1",0.5,0.5],["3-4-3",0.5,0.5],["5-2-3",0.5,0.5],["5-4-1",0,0.5],
] as const;
const positions = ["GK","RB","CB","LB","CDM","CM","CAM","RM","LM","RW","LW","ST"];
const percent = (n:number) => n < 1 ? "<1%" : n + "%";
const popularRoles = [
  ["GK","Goalkeeper",59,"Defend"],["RB","Fullback",48,"Balanced"],["CB","Defender",93,"Defend"],["LB","Fullback",48,"Balanced"],
  ["CDM","Holding",38,"Defend"],["CM","Box-To-Box",36,"Balanced"],["CAM","Shadow Striker",54,"Attack"],["RM","Inside Forward",58,"Balanced"],
  ["LM","Inside Forward",58,"Balanced"],["RW","Inside Forward",67,"Balanced"],["LW","Inside Forward",67,"Balanced"],["ST","Advanced Forward",63,"Attack"]
] as const;
const buildUpFor = (name:string) => ["4-1-2-1-2 Wide","4-5-1 Attack","3-4-1-2"].includes(name) ? "Short Passing" : name==="5-2-3" ? "Counter" : "Balanced";


export default function TacticsHub({uid,isAdmin}:Props) {
  const [tab,setTab]=useState<Tab>("formations");
  const [sort,setSort]=useState<"community"|"pros">("community");
  const [formationFilter,setFormationFilter]=useState("All formations");
  const [selectedPosition,setSelectedPosition]=useState("All positions");
  const [search,setSearch]=useState("");
  const [tactics,setTactics]=useState<Entry[]>([]);
  const [picks,setPicks]=useState<Entry[]>([]);
  const [officialPlayers,setOfficialPlayers]=useState<Entry[]>([]);
  const [providerMeta,setProviderMeta]=useState<Entry[]>([]);
  const [myTactics,setMyTactics]=useState<Entry[]>([]);
  const [myPicks,setMyPicks]=useState<Entry[]>([]);
  const [showTacticForm,setShowTacticForm]=useState(false);
  const [showPickForm,setShowPickForm]=useState(false);
  const [notice,setNotice]=useState("");
  const [busy,setBusy]=useState(false);
  const [tactic,setTactic]=useState({formation:"4-3-1-2",code:"",buildUpStyle:"Balanced",defensiveApproach:"Balanced",lineHeight:"60",roleSetup:"",notes:""});
  const [pick,setPick]=useState({playerName:"",position:"ST",role:"",cardVersion:""});
  useEffect(()=>{
    const unsubT=onSnapshot(query(collection(db,"communityTactics"),where("status","==","approved")),s=>setTactics(s.docs.map(d=>({id:d.id,...d.data()}))),e=>setNotice(e.message));
    const unsubP=onSnapshot(query(collection(db,"communityPlayerPicks"),where("status","==","approved")),s=>setPicks(s.docs.map(d=>({id:d.id,...d.data()}))),e=>setNotice(e.message));
    const external=onSnapshot(query(collection(db,"externalPlayers"),where("edition","==","FC 27")),s=>setOfficialPlayers(s.docs.map(d=>({id:d.id,...d.data()} as Entry)).filter((p: Entry)=>p.isActive!==false)),e=>setNotice(e.message));
    const meta=onSnapshot(query(collection(db,"playerDataMeta"),where("edition","==","FC 27")),s=>setProviderMeta(s.docs.map(d=>({id:d.id,...d.data()}))),e=>setNotice(e.message));
    const ownT=onSnapshot(isAdmin?collection(db,"communityTactics"):query(collection(db,"communityTactics"),where("createdByUid","==",uid)),s=>setMyTactics(s.docs.map(d=>({id:d.id,...d.data()}))),e=>setNotice(e.message));
    const ownP=onSnapshot(isAdmin?collection(db,"communityPlayerPicks"):query(collection(db,"communityPlayerPicks"),where("createdByUid","==",uid)),s=>setMyPicks(s.docs.map(d=>({id:d.id,...d.data()}))),e=>setNotice(e.message));
    return ()=>{unsubT();unsubP();external();meta();ownT();ownP();};
  },[uid,isAdmin]);
  const rankedFormations=useMemo(()=>[...formations].sort((a,b)=>(sort==="community"?b[1]-a[1]:b[2]-a[2])),[sort]);
  const visibleTactics=useMemo(()=>tactics.filter(t=>(formationFilter==="All formations"||t.formation===formationFilter)&&(!search||String(t.formation+" "+t.code+" "+t.buildUpStyle).toLowerCase().includes(search.toLowerCase()))),[tactics,formationFilter,search]);
  const playerLeaders=useMemo(()=>{
    const grouped=new Map<string,{position:string;playerName:string;role:string;count:number;versions:Set<string>}>();
    for(const p of picks){const key=p.position+"|"+String(p.playerName).toLowerCase();const old=grouped.get(key)??{position:p.position,playerName:p.playerName,role:p.role??"",count:0,versions:new Set<string>()};old.count++;if(p.cardVersion)old.versions.add(p.cardVersion);grouped.set(key,old);}
    return [...grouped.values()].sort((a,b)=>b.count-a.count);
  },[picks]);
  async function submitTactic(e:FormEvent){
    e.preventDefault();setBusy(true);
    try{await addDoc(collection(db,"communityTactics"),{...tactic,lineHeight:Number(tactic.lineHeight),createdByUid:uid,status:"pending",createdAt:serverTimestamp()});setShowTacticForm(false);setTactic({formation:"4-3-1-2",code:"",buildUpStyle:"Balanced",defensiveApproach:"Balanced",lineHeight:"60",roleSetup:"",notes:""});setNotice("Tactic submitted for owner review. It will appear publicly after approval.");}
    catch(e){setNotice(e instanceof Error?e.message:"Could not submit tactic.");}finally{setBusy(false);}
  }
  async function submitPick(e:FormEvent){
    e.preventDefault();setBusy(true);
    try{const pickId=[uid,pick.position,pick.playerName,pick.cardVersion].join("_").toLowerCase().replace(/[^a-z0-9_-]/g,"").slice(0,150);await setDoc(doc(db,"communityPlayerPicks",pickId),{...pick,createdByUid:uid,status:"pending",createdAt:serverTimestamp()});setShowPickForm(false);setPick({playerName:"",position:"ST",role:"",cardVersion:""});setNotice("Player pick submitted for review. It will count after approval.");}
    catch(e){setNotice(e instanceof Error?e.message:"Could not submit player pick.");}finally{setBusy(false);}
  }
  async function moderate(kind:"tactic"|"pick",entry:Entry,status:"approved"|"rejected"){
    try{await updateDoc(doc(db,kind==="tactic"?"communityTactics":"communityPlayerPicks",entry.id),{status,reviewedByUid:uid,reviewedAt:serverTimestamp()});setNotice("Submission "+status+".");}
    catch(e){setNotice(e instanceof Error?e.message:"Moderation failed.");}
  }
  const pendingTactics=isAdmin?myTactics.filter(x=>x.status==="pending"):[];
  const pendingPicks=isAdmin?myPicks.filter(x=>x.status==="pending"):[];
  const reviewItems: Entry[] = [...pendingTactics.map(x=>({...x,kind:"tactic"})),...pendingPicks.map(x=>({...x,kind:"pick"}))];
  return <div className="tactics-hub">
    <section className="tactics-hero">
      <div><span className="eyebrow">EA FC 27 · TACTICS & FORMATIONS</span><h2>Find your meta.</h2><p>Explore the formations, tactical setups and player roles appearing most often in the FUT.GG reference snapshot. Build your own tactic and share it with NairobiDrift.</p><div className="tactics-hero-meta"><span><Swords size={14}/> {formations.length} formations</span><span><Clipboard size={14}/> {tactics.length} community codes</span><span><Users size={14}/> {popularRoles.length} meta roles</span></div></div>
      <div className="tactics-hero-mark"><Sparkles size={34}/><strong>TACTICS<br/>LAB</strong></div>
    </section>
    <div className="tactics-tabs" role="tablist">
      <button className={tab==="formations"?"active":""} onClick={()=>setTab("formations")}><Filter size={14}/> Tactics</button>
      <button className={tab==="codes"?"active":""} onClick={()=>setTab("codes")}><Clipboard size={14}/> Tactics Codes</button>
      <button className={tab==="players"?"active":""} onClick={()=>setTab("players")}><Users size={14}/> Most Used Players</button>
      <button className={tab==="database"?"active":""} onClick={()=>setTab("database")}><Database size={14}/> Player database</button>
    </div>
    {notice&&<div className="notice"><span>{notice}</span><button onClick={()=>setNotice("")}><X size={14}/></button></div>}
    {tab==="formations"&&<>
      <div className="tactics-section-head"><div><span className="eyebrow">MOST USED BY PROS</span><h3>Top pro formations</h3><p>The three formations with the highest pro usage in the supplied FUT.GG snapshot.</p></div><button className="primary-button compact" onClick={()=>setTab("codes")}><Plus size={14}/> Build your own tactic</button></div>
      <div className="pro-formation-grid">{[...formations].sort((a,b)=>b[2]-a[2]).slice(0,3).map((f,i)=><article className="pro-formation-card" key={f[0]}><div className="pro-card-top"><span className="eyebrow">PRO META · #{i+1}</span><strong>{percent(f[2])}<small> of pros</small></strong></div><h3>{f[0]}</h3><p>{buildUpFor(f[0])} build-up · Balanced line</p><button onClick={()=>{setFormationFilter(f[0]);setTab("codes");}}>View tactics <span>→</span></button></article>)}</div>
      <div className="tactics-section-head all-formations-head"><div><span className="eyebrow">FORMATION DATABASE</span><h3>All formations</h3><p>Ranked by how often each formation appears in the reference community and pro snapshots. Open a formation to explore submitted NairobiDrift tactics codes.</p></div><div className="tactics-sort"><button className={sort==="community"?"selected":""} onClick={()=>setSort("community")}>Community</button><button className={sort==="pros"?"selected":""} onClick={()=>setSort("pros")}>Pros</button></div></div>
      <div className="formation-grid">{rankedFormations.map((f,i)=><article className="formation-card" key={f[0]}><div className="formation-card-top"><span className="formation-rank">#{i+1}</span><span className="formation-share">{percent(sort==="community"?f[1]:f[2])} {sort==="community"?"community":"pros"}</span></div><h4>{f[0]}</h4><p className="formation-meta">{buildUpFor(f[0])} build-up · Balanced line</p><div className="formation-shape" aria-label={f[0]+" formation"}><span/><span/><span/><span/><span/></div><div className="formation-dual-stats"><span>{percent(f[1])} community</span><span>{percent(f[2])} pros</span></div><div className="formation-card-bottom"><small>FC 27 · Formation</small><button onClick={()=>{setFormationFilter(f[0]);setTab("codes");}}>View tactics <span>→</span></button></div></article>)}</div>
      <p className="tactics-attribution">Popularity figures are a supplied FUT.GG reference snapshot, not a live feed or NairobiDrift usage statistics. <a href="https://www.fut.gg/tactics/" target="_blank" rel="noreferrer">Source: FUT.GG</a>.</p>
      <div className="tactics-section-head role-section-head"><div><span className="eyebrow">PLAYER ROLE META</span><h3>Most popular roles</h3><p>The most-used role and focus at each position across the supplied EA FC 27 squad snapshot.</p></div></div>
      <div className="popular-role-grid">{popularRoles.map(([position,role,usage,focus])=><button className="popular-role-card" key={position} onClick={()=>{setSelectedPosition(position);setTab("players");}}><span className="role-position">{position}</span><strong>{usage}%</strong><span className="role-name">{role}</span><small>{focus} focus</small></button>)}</div>
    </>}
    {tab==="codes"&&<>
      <div className="tactics-section-head"><div><span className="eyebrow">COMMUNITY PLAYBOOK</span><h3>Custom tactics codes</h3><p>Share a code that works for you. Approved community submissions appear in this library.</p></div><button className="primary-button compact" onClick={()=>setShowTacticForm(v=>!v)}><Plus size={14}/> Submit a tactic</button></div>
      <div className="tactics-toolbar"><label className="search-box"><Search size={15}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search formation, code or style"/></label><select value={formationFilter} onChange={e=>setFormationFilter(e.target.value)}><option>All formations</option>{formations.map(f=><option key={f[0]}>{f[0]}</option>)}</select></div>
      {showTacticForm&&<form className="panel tactics-submit-form" onSubmit={submitTactic}><div className="panel-heading"><h3>Submit a custom tactic</h3><button type="button" className="icon-button" onClick={()=>setShowTacticForm(false)}><X size={16}/></button></div><div className="form-grid"><label className="field"><span>Formation</span><select value={tactic.formation} onChange={e=>setTactic(p=>({...p,formation:e.target.value}))}>{formations.map(f=><option key={f[0]}>{f[0]}</option>)}</select></label><label className="field"><span>EA tactic code</span><input required minLength={6} maxLength={24} value={tactic.code} onChange={e=>setTactic(p=>({...p,code:e.target.value.trim()}))} placeholder="Paste your share code"/></label><label className="field"><span>Build-up style</span><select value={tactic.buildUpStyle} onChange={e=>setTactic(p=>({...p,buildUpStyle:e.target.value}))}><option>Balanced</option><option>Short Passing</option><option>Counter</option></select></label><label className="field"><span>Defensive approach</span><select value={tactic.defensiveApproach} onChange={e=>setTactic(p=>({...p,defensiveApproach:e.target.value}))}><option>Balanced</option><option>High</option><option>Aggressive</option><option>Deep</option></select></label><label className="field"><span>Line height</span><input type="number" min="1" max="100" value={tactic.lineHeight} onChange={e=>setTactic(p=>({...p,lineHeight:e.target.value}))}/></label><label className="field"><span>Player roles (optional)</span><input value={tactic.roleSetup} onChange={e=>setTactic(p=>({...p,roleSetup:e.target.value}))} placeholder="e.g. Holding / Defend, Shadow Striker / Attack"/></label></div><label className="field"><span>Why it works (optional)</span><textarea rows={3} value={tactic.notes} onChange={e=>setTactic(p=>({...p,notes:e.target.value}))} placeholder="Describe the play style and strengths…"/></label><button className="primary-button compact" disabled={busy}>Send for review</button></form>}
      <div className="tactic-code-list">{visibleTactics.map(t=><article className="tactic-code-card" key={t.id}><div><span className="eyebrow">{t.formation}</span><h4>{t.buildUpStyle} · {t.defensiveApproach}</h4><p>Line height {t.lineHeight??"—"}{t.roleSetup?" · "+t.roleSetup:""}</p>{t.notes&&<small>{t.notes}</small>}</div><div className="tactic-code-copy"><code>{t.code}</code><button className="secondary-button" onClick={()=>{void navigator.clipboard.writeText(t.code);setNotice("Tactic code copied.");}}><Copy size={13}/> Copy code</button></div></article>)}{!visibleTactics.length&&<div className="panel"><div className="empty-state"><div className="empty-mark"><Clipboard/></div><h3>No approved codes yet</h3><p>Be the first to submit a working setup. Codes are checked before they become public.</p></div></div>}</div>
      <div className="panel tactics-own-submissions"><h4>Your submissions</h4>{myTactics.length?myTactics.map(t=><div key={t.id} className="submission-row"><span>{t.formation} · {t.code}</span><b className={"submission-status "+t.status}>{t.status}</b></div>):<p className="muted">You have not submitted a tactic yet.</p>}</div>
    </>}
    {tab==="players"&&<>
      <div className="tactics-section-head"><div><span className="eyebrow">COMMUNITY PLAYER PICKS</span><h3>{selectedPosition==="All positions"?"Community player picks":selectedPosition+" player picks"}</h3><p>This tab shows approved NairobiDrift community picks, not FUT.GG player-usage rankings. Counts reflect approved NairobiDrift submissions only.</p></div><div className="tactics-player-actions">{selectedPosition!=="All positions"&&<button className="secondary-button" onClick={()=>setSelectedPosition("All positions")}>All positions</button>}<button className="primary-button compact" onClick={()=>setShowPickForm(v=>!v)}><Plus size={14}/> Submit a player</button></div></div>
      {showPickForm&&<form className="panel tactics-submit-form" onSubmit={submitPick}><div className="panel-heading"><h3>Submit a player pick</h3><button type="button" className="icon-button" onClick={()=>setShowPickForm(false)}><X size={16}/></button></div><div className="form-grid"><label className="field"><span>Player name</span><input required minLength={2} value={pick.playerName} onChange={e=>setPick(p=>({...p,playerName:e.target.value}))}/></label><label className="field"><span>Position</span><select value={pick.position} onChange={e=>setPick(p=>({...p,position:e.target.value}))}>{positions.map(p=><option key={p}>{p}</option>)}</select></label><label className="field"><span>Player role</span><input value={pick.role} onChange={e=>setPick(p=>({...p,role:e.target.value}))} placeholder="e.g. Inside Forward"/></label><label className="field"><span>Card version (optional)</span><input value={pick.cardVersion} onChange={e=>setPick(p=>({...p,cardVersion:e.target.value}))} placeholder="e.g. Base, special card"/></label></div><button className="primary-button compact" disabled={busy}>Send for review</button></form>}
      <div className="player-pick-grid">{positions.filter(position=>selectedPosition==="All positions"||position===selectedPosition).map(position=>{const leaders=playerLeaders.filter(p=>p.position===position).slice(0,5);return <section className="panel player-position-card" key={position}><div className="panel-heading"><div><span className="eyebrow">POSITION</span><h3>{position}</h3></div><span className="player-pick-count">{playerLeaders.filter(p=>p.position===position).reduce((n,p)=>n+p.count,0)} picks</span></div>{leaders.length?leaders.map((p,i)=><div className="player-leader-row" key={p.playerName}><b>#{i+1}</b><div><strong>{p.playerName}</strong><small>{p.role||"Role not specified"}{p.versions.size?" · "+[...p.versions].join(", "):""}</small></div><span>{p.count} picks</span></div>):<p className="muted">No approved picks yet.</p>}</section>})}</div>
      <div className="panel tactics-own-submissions"><h4>Your player submissions</h4>{myPicks.length?myPicks.map(p=><div key={p.id} className="submission-row"><span>{p.position} · {p.playerName}</span><b className={"submission-status "+p.status}>{p.status}</b></div>):<p className="muted">You have not submitted a player pick yet.</p>}</div>
    </>}
    {tab==="database"&&<>
      <div className="tactics-section-head"><div><span className="eyebrow">EXTERNAL PLAYER DATA</span><h3>Official player database</h3><p>Provider-sourced player records, edition-specific and refreshed only when an authorised feed is connected.</p></div><span className="submission-status">{officialPlayers.length} records</span></div>
      {providerMeta.length?providerMeta.map(m=><div className="panel" key={m.id}><div className="panel-heading"><div><h3>{String(m.source||"External provider").toUpperCase()} · {m.edition}</h3><p>Last successful sync: {m.lastSyncedAt?new Date(m.lastSyncedAt).toLocaleString():"Not recorded"}</p></div><span className="submission-status approved">{m.status||"unknown"}</span></div><p className="muted">{m.playerCount??0} players · {m.addedCount??0} added · {m.changedCount??0} changed · {m.deactivatedCount??0} deactivated</p></div>):<div className="panel"><div className="empty-state"><div className="empty-mark"><Database/></div><h3>Provider connection pending</h3><p>No external player records have been synchronised. FUT.GG remains the preferred source, but this database will stay empty until authorised access is configured.</p></div></div>}
      <div className="player-pick-grid">{[...officialPlayers].sort((a,b)=>String(a.name).localeCompare(String(b.name))).slice(0,100).map(p=><article className="panel player-position-card" key={p.id}><div className="panel-heading"><div><span className="eyebrow">{p.position} · {p.edition}</span><h3>{p.name}</h3></div>{p.overall!==undefined&&<strong>{p.overall}</strong>}</div><p className="muted">{[p.club,p.league,p.nation,p.rarity].filter(Boolean).join(" · ")}</p><small>Source: {p.source} · Updated: {p.syncedAt?new Date(p.syncedAt).toLocaleDateString():"Unknown"}</small>{p.sourceUrl&&<p><a href={p.sourceUrl} target="_blank" rel="noreferrer">View source</a></p>}</article>)}</div>
    </>}
    {isAdmin&&<section className="panel tactics-review-panel"><div className="panel-heading"><div><span className="eyebrow">OWNER MODERATION</span><h3>Community submissions awaiting review</h3></div><ShieldCheck size={18}/></div>{reviewItems.map(x=><div className="submission-row review-row" key={x.id}><span>{x.kind==="tactic"?"Tactic · "+x.formation+" · "+x.code:"Player · "+x.position+" · "+x.playerName}</span><div><button className="secondary-button" onClick={()=>void moderate(x.kind,x,"approved")}><Check size={13}/> Approve</button><button className="secondary-button" onClick={()=>void moderate(x.kind,x,"rejected")}>Reject</button></div></div>)}{!pendingTactics.length&&!pendingPicks.length&&<p className="muted">No pending community submissions.</p>}</section>}
  </div>;
}
