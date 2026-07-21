"use client";

import { FormEvent, useEffect, useState } from "react";
import { GoogleAuthProvider, createUserWithEmailAndPassword, onAuthStateChanged, signInWithEmailAndPassword, signInWithPopup, signOut, updateProfile, type User } from "firebase/auth";
import Dashboard from "./dashboard";
import { auth } from "./firebase";

function friendlyError(error: unknown) {
  const code = typeof error === "object" && error && "code" in error ? String(error.code) : "";
  if (code.includes("invalid-credential")) return "The email or password is incorrect.";
  if (code.includes("email-already-in-use")) return "An account already uses this email. Try signing in.";
  if (code.includes("weak-password")) return "Use a password with at least 6 characters.";
  if (code.includes("popup-closed")) return "Google sign-in was closed before it finished.";
  if (code.includes("operation-not-allowed")) return "Enable this login method in Firebase Authentication.";
  if (code.includes("unauthorized-domain")) return "Add this website to Firebase Authentication authorized domains.";
  return "We could not sign you in. Please try again.";
}

export default function AuthShell() {
  const [user, setUser] = useState<User | null>(null);
  const [checking, setChecking] = useState(true);
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [name, setName] = useState(""); const [email, setEmail] = useState(""); const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false); const [error, setError] = useState("");
  useEffect(() => onAuthStateChanged(auth, current => { setUser(current); setChecking(false); }), []);

  async function submit(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError("");
    try {
      if (mode === "signup") { const result = await createUserWithEmailAndPassword(auth, email, password); if (name.trim()) await updateProfile(result.user, { displayName: name.trim() }); setUser(auth.currentUser); }
      else await signInWithEmailAndPassword(auth, email, password);
    } catch (err) { setError(friendlyError(err)); } finally { setBusy(false); }
  }
  async function googleSignIn() { setBusy(true); setError(""); try { await signInWithPopup(auth, new GoogleAuthProvider()); } catch (err) { setError(friendlyError(err)); } finally { setBusy(false); } }

  if (checking) return <main className="login-page"><div className="auth-loader"><span /></div></main>;
  if (user) return <Dashboard user={{ name: user.displayName || user.email?.split("@")[0] || "User", email: user.email || "", authenticated: true }} onSignOut={() => signOut(auth)} />;
  return <main className="login-page"><div className="login-glow" /><section className="login-card">
    <div className="login-brand"><span>⌁</span><strong>Pulse<span>Budget</span></strong></div><p className="login-kicker">Personal expense manager</p>
    <h1>{mode === "signin" ? "Welcome back" : "Create your account"}</h1><p>{mode === "signin" ? "Sign in to continue to your budget dashboard." : "Start with a clean ₹0 budget and add only what you need."}</p>
    <button className="google-button" onClick={googleSignIn} disabled={busy}><b>G</b> Continue with Google</button><div className="auth-divider"><span>or use email</span></div>
    <form className="auth-form" onSubmit={submit}>{mode === "signup" && <label><span>Your name</span><input value={name} onChange={e=>setName(e.target.value)} placeholder="Your name" required /></label>}
      <label><span>Email address</span><input type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com" required /></label>
      <label><span>Password</span><input type="password" minLength={6} value={password} onChange={e=>setPassword(e.target.value)} placeholder="At least 6 characters" required /></label>
      {error && <p className="auth-error" role="alert">{error}</p>}<button className="login-button" type="submit" disabled={busy}>{busy ? "Please wait…" : mode === "signin" ? "Sign in" : "Create account"}</button>
    </form><button className="auth-switch" onClick={()=>{setMode(mode === "signin" ? "signup" : "signin");setError("")}}>{mode === "signin" ? "New here? Create a free account" : "Already have an account? Sign in"}</button>
  </section></main>;
}
