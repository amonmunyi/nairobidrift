import { useMemo, useState } from "react";
import { ClipboardCopy, RotateCcw, ShieldCheck, Sparkles } from "lucide-react";
import "./tactics-intelligence.css";

type Slot = { name: string; x: number; y: number; role: string; focus: string };
type Shape = { name: string; note: string; slots: Slot[] };

const shapes: Shape[] = [
  { name: "4-3-1-2", note: "Compact central overload with two forwards and a central creator.", slots: [
    {name:"GK",x:50,y:91,role:"Goalkeeper",focus:"Defend"},{name:"LB",x:13,y:70,role:"Fullback",focus:"Balanced"},{name:"LCB",x:38,y:76,role:"Defender",focus:"Defend"},{name:"RCB",x:62,y:76,role:"Defender",focus:"Defend"},{name:"RB",x:87,y:70,role:"Fullback",focus:"Balanced"},{name:"CDM",x:50,y:58,role:"Holding",focus:"Defend"},{name:"LCM",x:28,y:43,role:"Box-to-Box",focus:"Balanced"},{name:"RCM",x:72,y:43,role:"Playmaker",focus:"Build-Up"},{name:"CAM",x:50,y:29,role:"Shadow Striker",focus:"Attack"},{name:"ST",x:36,y:12,role:"Advanced Forward",focus:"Attack"},{name:"ST",x:64,y:12,role:"Poacher",focus:"Attack"}
  ]},
  { name: "4-2-3-1", note: "A stable double pivot, three creators and one central striker.", slots: [
    {name:"GK",x:50,y:91,role:"Goalkeeper",focus:"Defend"},{name:"LB",x:13,y:70,role:"Fullback",focus:"Balanced"},{name:"LCB",x:38,y:76,role:"Defender",focus:"Defend"},{name:"RCB",x:62,y:76,role:"Defender",focus:"Defend"},{name:"RB",x:87,y:70,role:"Fullback",focus:"Balanced"},{name:"LDM",x:38,y:58,role:"Holding",focus:"Defend"},{name:"RDM",x:62,y:58,role:"Deep-Lying Playmaker",focus:"Build-Up"},{name:"LAM",x:19,y:35,role:"Inside Forward",focus:"Attack"},{name:"CAM",x:50,y:35,role:"Playmaker",focus:"Build-Up"},{name:"RAM",x:81,y:35,role:"Inside Forward",focus:"Attack"},{name:"ST",x:50,y:13,role:"Advanced Forward",focus:"Attack"}
  ]},
  { name: "4-4-2", note: "Two banks of four, direct wide options and a paired strike partnership.", slots: [
    {name:"GK",x:50,y:91,role:"Goalkeeper",focus:"Defend"},{name:"LB",x:13,y:70,role:"Fullback",focus:"Balanced"},{name:"LCB",x:38,y:76,role:"Defender",focus:"Defend"},{name:"RCB",x:62,y:76,role:"Defender",focus:"Defend"},{name:"RB",x:87,y:70,role:"Fullback",focus:"Balanced"},{name:"LM",x:15,y:48,role:"Winger",focus:"Balanced"},{name:"LCM",x:39,y:52,role:"Box-to-Box",focus:"Balanced"},{name:"RCM",x:61,y:52,role:"Holding",focus:"Defend"},{name:"RM",x:85,y:48,role:"Winger",focus:"Balanced"},{name:"ST",x:37,y:17,role:"Advanced Forward",focus:"Attack"},{name:"ST",x:63,y:17,role:"Target Forward",focus:"Attack"}
  ]},
  { name: "4-3-3 Holding", note: "A single anchor protects the back four while the front three stretch the pitch.", slots: [
    {name:"GK",x:50,y:91,role:"Goalkeeper",focus:"Defend"},{name:"LB",x:13,y:70,role:"Fullback",focus:"Balanced"},{name:"LCB",x:38,y:76,role:"Defender",focus:"Defend"},{name:"RCB",x:62,y:76,role:"Defender",focus:"Defend"},{name:"RB",x:87,y:70,role:"Fullback",focus:"Balanced"},{name:"CDM",x:50,y:60,role:"Holding",focus:"Defend"},{name:"LCM",x:29,y:43,role:"Box-to-Box",focus:"Balanced"},{name:"RCM",x:71,y:43,role:"Playmaker",focus:"Build-Up"},{name:"LW",x:18,y:20,role:"Inside Forward",focus:"Attack"},{name:"ST",x:50,y:13,role:"Advanced Forward",focus:"Attack"},{name:"RW",x:82,y:20,role:"Winger",focus:"Attack"}
  ]}
];

const roleOptions = ["Goalkeeper","Defender","Fullback","Wingback","Holding","Box-to-Box","Playmaker","Winger","Inside Forward","Shadow Striker","Advanced Forward","Poacher","Target Forward","Deep-Lying Playmaker"];
const focusOptions = ["Defend","Balanced","Build-Up","Attack"];

export default function TacticsIntelligence() {
  const [formation,setFormation] = useState(shapes[0].name);
  const [buildUp,setBuildUp] = useState("Balanced");
  const [defence,setDefence] = useState("Balanced");
  const [line,setLine] = useState(60);
  const [roles,setRoles] = useState<Record<string,{role:string;focus:string}>>({});
  const [notice,setNotice] = useState("");
  const shape = shapes.find(s=>s.name===formation) ?? shapes[0];
  const activeSlots = useMemo(()=>shape.slots.map((slot,i)=>({...slot,...roles[slot.name+"-"+i]})),[shape,roles]);
  const blueprint = useMemo(()=>[
    "NairobiDrift Tactics Blueprint",
    "Formation: "+formation,
    "Build-up: "+buildUp,
    "Defensive approach: "+defence,
    "Line height: "+line,
    "Player roles:",
    ...activeSlots.map(s=>s.name+": "+s.role+" / "+s.focus)
  ].join("\n"),[formation,buildUp,defence,line,activeSlots]);
  function updateSlot(index:number,key:"role"|"focus",value:string) {
    const slot=shape.slots[index], id=slot.name+"-"+index;
    setRoles(old=>({...old,[id]:{role:old[id]?.role??slot.role,focus:old[id]?.focus??slot.focus,[key]:value}}));
  }
  async function copyBlueprint() {
    try { await navigator.clipboard.writeText(blueprint); setNotice("Tactics blueprint copied."); }
    catch { setNotice("Clipboard access is unavailable in this browser."); }
  }
  function reset() { setRoles({});setBuildUp("Balanced");setDefence("Balanced");setLine(60);setNotice("Builder reset to its starting setup."); }
  return <section className="nd-tactics-lab">
    <div className="nd-lab-intro"><div><span className="eyebrow">NAIROBIDRIFT ORIGINAL</span><h2>Build your game plan.</h2><p>Explore a formation, tune its tactical identity and assign roles. This is your editable blueprint, not an imported third-party tactic code.</p></div><span className="nd-lab-mark"><Sparkles size={22}/> TACTICS LAB</span></div>
    <div className="nd-lab-layout">
      <div className="nd-lab-main">
        <section className="panel nd-pitch-panel">
          <div className="nd-lab-heading"><div><span className="eyebrow">FORMATION EXPLORER</span><h3>{formation}</h3><p>{shape.note}</p></div><select aria-label="Choose formation" value={formation} onChange={e=>{setFormation(e.target.value);setRoles({});}}>{shapes.map(s=><option key={s.name}>{s.name}</option>)}</select></div>
          <div className="nd-pitch"><div className="nd-pitch-lines"><span className="nd-halfway"/><span className="nd-centre-circle"/><span className="nd-box nd-box-top"/><span className="nd-box nd-box-bottom"/><span className="nd-six nd-six-top"/><span className="nd-six nd-six-bottom"/><span className="nd-spot nd-spot-top"/><span className="nd-spot nd-spot-bottom"/></div>{activeSlots.map((slot,i)=><div className="nd-player-dot" key={slot.name+"-"+i} style={{left:slot.x+"%",top:slot.y+"%"}} title={slot.name+" · "+slot.role}><b>{slot.name}</b></div>)}</div>
          <div className="nd-pitch-legend"><span><i/> 11-player shape</span><span>Tap a position below to edit its role</span></div>
        </section>
        <section className="panel nd-role-panel"><div className="nd-lab-heading"><div><span className="eyebrow">PLAYER INSTRUCTIONS</span><h3>Roles & focuses</h3><p>Adjust the job assigned to each position in your setup.</p></div><span className="nd-role-count">{activeSlots.length} positions</span></div><div className="nd-role-grid">{activeSlots.map((slot,i)=><div className="nd-role-row" key={slot.name+"-"+i}><div className="nd-role-position">{slot.name}</div><label><span>Role</span><select value={slot.role} onChange={e=>updateSlot(i,"role",e.target.value)}>{roleOptions.map(role=><option key={role}>{role}</option>)}</select></label><label><span>Focus</span><select value={slot.focus} onChange={e=>updateSlot(i,"focus",e.target.value)}>{focusOptions.map(focus=><option key={focus}>{focus}</option>)}</select></label></div>)}</div></section>
      </div>
      <aside className="nd-lab-side">
        <section className="panel nd-settings-panel"><span className="eyebrow">TEAM INSTRUCTIONS</span><h3>Set your approach</h3><label className="nd-setting-field"><span>Build-up style</span><select value={buildUp} onChange={e=>setBuildUp(e.target.value)}><option>Balanced</option><option>Short Passing</option><option>Counter</option><option>Long Ball</option></select></label><label className="nd-setting-field"><span>Defensive approach</span><select value={defence} onChange={e=>setDefence(e.target.value)}><option>Balanced</option><option>High Press</option><option>Aggressive</option><option>Deep Block</option></select></label><label className="nd-setting-field"><span>Line height <strong>{line}</strong></span><input type="range" min="1" max="100" value={line} onChange={e=>setLine(Number(e.target.value))}/><small>Lower values keep your defensive shape deeper. Higher values move the line up.</small></label><div className="nd-lab-actions"><button className="primary-button compact" onClick={()=>void copyBlueprint()}><ClipboardCopy size={15}/> Copy blueprint</button><button className="secondary-button" onClick={reset}><RotateCcw size={14}/> Reset</button></div>{notice&&<p className="nd-lab-notice" role="status">{notice}</p>}</section>
        <section className="panel nd-blueprint-panel"><span className="eyebrow">YOUR GAME PLAN</span><h3>{formation}</h3><div className="nd-blueprint-stat"><span>Build-up</span><b>{buildUp}</b></div><div className="nd-blueprint-stat"><span>Defence</span><b>{defence}</b></div><div className="nd-blueprint-stat"><span>Line height</span><b>{line}</b></div><div className="nd-blueprint-stat"><span>Custom roles</span><b>{Object.keys(roles).length}</b></div><p><ShieldCheck size={14}/> Blueprint is generated locally. It does not claim to be a valid EA share code.</p></section>
      </aside>
    </div>
  </section>;
}
