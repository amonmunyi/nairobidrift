import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { onAuthStateChanged, signInWithEmailAndPassword, createUserWithEmailAndPassword, signInWithPopup, signOut, type User } from "firebase/auth";
import { Activity, BarChart3, ChevronRight, Cloud, Database, Gamepad2, LockKeyhole, LogOut, ShieldCheck, Swords, Trophy, Upload } from "lucide-react";
import { auth, googleProvider, missingFirebaseConfig } from "./firebase";

type AuthMode = "signin" | "signup";
export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const [mode, setMode] = useState<AuthMode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!auth) { setReady(true); return; }
    return onAuthStateChanged(auth, (next) => { setUser(next); setReady(true); });
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!auth) return;
    setMessage("");
    try {
      if (mode === "signup") await createUserWithEmailAndPassword(auth, email, password);
      else await signInWithEmailAndPassword(auth, email, password);
    } catch (error) { setMessage(error instanceof Error ? error.message : "Authentication failed."); }
  }

  async function googleSignIn() {
    if (!auth) return;
    setMessage("");
    try { await signInWithPopup(auth, googleProvider); }
    catch (error) { setMessage(error instanceof Error ? error.message : "Google sign-in failed."); }
  }

  if (missingFirebaseConfig.length) return <SetupScreen />;
  if (!ready) return <main className="loading-screen">Loading NairobiDrift…</main>;
  if (!user) return <main className="auth-layout">
    <section className="auth-brand"><div className="brand-mark"><Gamepad2 size={25}/></div><span className="eyebrow">EAFC PERFORMANCE TRACKER</span><h1>Every match<br/><span>leaves a mark.</span></h1><p>Track your results. Understand your game. Know your rivals.</p><div className="auth-footnote"><ShieldCheck size={16}/> Private player data, protected by Firebase Authentication.</div></section>
    <section className="auth-panel"><div className="auth-card"><div className="mobile-brand"><Gamepad2/> NAIROBI<span>DRIFT</span></div><span className="eyebrow">{mode === "signin" ? "WELCOME BACK" : "CREATE YOUR ACCOUNT"}</span><h2>{mode === "signin" ? "Sign in" : "Join NairobiDrift"}</h2><p className="muted">Your match history, ratings and rival records in one place.</p><button className="google-button" onClick={googleSignIn}>Continue with Google</button><div className="separator"><span>or use email</span></div><form onSubmit={submit} className="auth-form"><label>Email address<input type="email" autoComplete="email" required value={email} onChange={e=>setEmail(e.target.value)}/></label><label>Password<input type="password" autoComplete={mode === "signin" ? "current-password" : "new-password"} minLength={6} required value={password} onChange={e=>setPassword(e.target.value)}/></label>{message && <p className="error-message">{message}</p>}<button className="primary-button" type="submit">{mode === "signin" ? "Sign in" : "Create account"} <ChevronRight size={17}/></button></form><p className="switch-mode">{mode === "signin" ? "New here?" : "Already registered?"} <button onClick={()=>{setMode(mode === "signin" ? "signup" : "signin");setMessage("");}}>{mode === "signin" ? "Create an account" : "Sign in"}</button></p></div></section>
  </main>;

  return <main className="app-shell"><aside className="sidebar"><div className="logo"><Gamepad2 size={23}/><strong>NAIROBI<span>DRIFT</span></strong></div><nav><a className="active"><Activity size={18}/> Dashboard</a><a><Swords size={18}/> Matches</a><a><BarChart3 size={18}/> Analytics</a><a><Trophy size={18}/> Opponents & rankings</a></nav><div className="sidebar-bottom"><div className="avatar">{(user.displayName ?? user.email ?? "N").slice(0,1).toUpperCase()}</div><div className="user-label"><strong>{user.displayName ?? "NairobiDrift"}</strong><small>{user.email}</small></div><button aria-label="Sign out" className="icon-button" onClick={()=>auth && signOut(auth)}><LogOut size={17}/></button></div></aside><section className="main-content"><header className="topbar"><div><span className="eyebrow">YOUR COMPETITIVE HUB</span><h1>Dashboard</h1></div><div className="cloud-status"><Cloud size={16}/> Firebase connected</div></header><section className="welcome-card"><div><span className="eyebrow">PLAYER PROFILE</span><h2>Welcome back, {user.displayName?.split(" ")[0] ?? "NairobiDrift"}.</h2><p>Your next match is another data point. Make it count.</p></div><div className="welcome-icon"><Gamepad2 size={38}/></div></section><div className="section-heading"><div><span className="eyebrow">MATCH CENTRE</span><h2>Build your record</h2></div></div><div className="action-grid"><article className="action-card featured"><div className="action-icon"><Upload/></div><h3>Record a match</h3><p>Upload your final match stats screenshot, review the extracted details, and save.</p><span className="coming-soon">MATCH RECORDING MILESTONE</span></article><article className="action-card"><div className="action-icon"><BarChart3/></div><h3>Performance analytics</h3><p>Track form, goals, possession, shot accuracy and your rating progression.</p><span className="coming-soon">COMING NEXT</span></article><article className="action-card"><div className="action-icon"><Trophy/></div><h3>Opponent intelligence</h3><p>Compare head-to-head records and estimate opponent strength using Elo.</p><span className="coming-soon">COMING NEXT</span></article></div><div className="integrity-note"><LockKeyhole size={17}/><div><strong>Owner-verified records</strong><p>OCR suggestions never become official until you review and confirm them. Only verified ranked matches affect Elo.</p></div></div><footer>NAIROBIDRIFT <span>•</span> Built for the long game.</footer></section></main>;
}
function SetupScreen() {
  return <main className="setup-screen"><div className="setup-card"><div className="brand-mark"><Gamepad2 size={25}/></div><span className="eyebrow">FIREBASE SETUP REQUIRED</span><h1>NairobiDrift is ready for its Firebase project.</h1><p>Connect the app to a Firebase project on the Spark plan by adding the web app configuration to the deployment environment.</p><div className="setup-list"><div><Database size={18}/><span>Cloud Firestore for match data</span></div><div><ShieldCheck size={18}/><span>Firebase Authentication</span></div><div><Cloud size={18}/><span>Firebase Hosting for the free web app</span></div></div><div className="config-note">The Firebase project ID and web app configuration have not been supplied yet. No billing account is required for the selected Spark features.</div><p className="small-muted">Screenshots will remain on the device in the free-plan version. Firebase Cloud Storage requires the Blaze billing plan.</p></div></main>;
}
