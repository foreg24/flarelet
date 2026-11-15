import { useEffect, useState, type FormEvent } from "react";
import { ArrowRight, ChevronRight, Compass, Eye, EyeOff, LogOut, Siren } from "lucide-react";
import { finishGoogleRedirect, loadProfile, resetPassword, signIn, signInWithGoogle, signUp } from "../account";
import { auth, authMessage } from "../firebase";
import { go, href, nextRoute, useApp, type Role } from "../state";

const GoogleMark = () => (
  <svg width="16" height="16" viewBox="0 0 48 48" aria-hidden><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" /><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" /><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" /><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" /></svg>
);

type Mode = "signin" | "signup" | "reset";

/** Sign in / create account / reset. When someone is already signed in it shows a "continue" card instead. */
export function AuthCard({ initial = "signin" }: { initial?: Mode }) {
  const { session, setSession, refreshSession, authReady } = useApp();
  const [mode, setMode] = useState<Mode>(initial);
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [name, setName] = useState("");
  const [show, setShow] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const home = (role?: Role) => go(nextRoute() ?? (role === "emergency" ? "ops" : "overview"));
  const afterSignIn = async () => {
    await refreshSession();
    const p = auth.currentUser ? await loadProfile(auth.currentUser) : null;
    home(p?.role);
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setMsg(null); setBusy(true);
    try {
      if (mode === "reset") {
        await resetPassword(email);
        setMsg({ ok: true, text: "If that email has an account, a reset link is on its way." });
      } else if (mode === "signup") {
        await signUp(email, pw, name.trim() || email.split("@")[0], "kit");
        await refreshSession();
        go(nextRoute() ?? "overview");
      } else {
        await signIn(email, pw);
        await afterSignIn();
      }
    } catch (err) { setMsg({ ok: false, text: authMessage(err) }); } finally { setBusy(false); }
  };

  const google = async () => {
    setMsg(null); setBusy(true);
    try { if (await signInWithGoogle()) await afterSignIn(); }
    catch (err) { if ((err as { code?: string }).code !== "auth/popup-closed-by-user") setMsg({ ok: false, text: authMessage(err) }); }
    finally { setBusy(false); }
  };

  // Coming back from Google on iPhone (redirect sign-in): finish it and continue.
  useEffect(() => {
    finishGoogleRedirect().then((u) => { if (u) { setBusy(true); return afterSignIn(); } })
      .catch((err) => setMsg({ ok: false, text: authMessage(err) })).finally(() => setBusy(false));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const switchTo = (m: Mode) => (e: React.MouseEvent) => { e.preventDefault(); setMode(m); setMsg(null); };

  if (!authReady) return <div className="card ld-auth"><div className="loading"><span className="spinner" /> Checking your session…</div></div>;

  if (session?.uid) {
    return (
      <div className="card ld-auth">
        <span className="label">Signed in</span>
        <h2>Welcome back, {session.name.split(" ")[0]}</h2>
        <p className="muted" style={{ fontSize: 13 }}>{session.email} · {session.role === "emergency" ? "Emergency services" : "Personal account"}</p>
        <button className="btn primary lg block" onClick={() => home(session.role)}>Open dashboard <ArrowRight /></button>
        <a className="btn lg block" href={href("settings")}>Settings</a>
        <button className="btn lg block ghost" onClick={() => setSession(null)}><LogOut /> Sign out</button>
      </div>
    );
  }

  return (
    <form className="card ld-auth" onSubmit={submit}>
      <h2>{mode === "signup" ? "Create your account" : mode === "reset" ? "Reset password" : "Sign in to Flarelet"}</h2>
      <p className="muted" style={{ fontSize: 13 }}>{mode === "reset" ? "We'll email you a reset link." : "Access your monitoring, alerts and analysis tools."}</p>
      {mode === "signup" && <input className="input lg" placeholder="Name" value={name} onChange={(e) => setName(e.target.value)} aria-label="Name" autoComplete="name" />}
      <input id="signin-email" className="input lg" type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} aria-label="Email" autoComplete="email" required />
      {mode !== "reset" && (
        <div style={{ position: "relative" }}>
          <input className="input lg" type={show ? "text" : "password"} placeholder="Password" value={pw} onChange={(e) => setPw(e.target.value)} aria-label="Password"
            autoComplete={mode === "signup" ? "new-password" : "current-password"} required minLength={6} style={{ paddingRight: 40 }} />
          <button type="button" className="btn icon ghost" style={{ position: "absolute", right: 4, top: 4 }} onClick={() => setShow((s) => !s)} aria-label={show ? "Hide password" : "Show password"}>
            {show ? <EyeOff /> : <Eye />}
          </button>
        </div>
      )}
      {msg && <p role="alert" style={{ fontSize: 13, color: msg.ok ? "var(--success)" : "var(--danger)" }}>{msg.text}</p>}
      <button className="btn primary lg block" type="submit" disabled={busy}>
        {busy ? <span className="spinner" /> : mode === "signup" ? "Create account" : mode === "reset" ? "Send reset link" : "Sign in"}
      </button>
      {mode !== "reset" && <button type="button" className="btn lg block" onClick={google} disabled={busy}><GoogleMark /> Continue with Google</button>}
      <div className="row" style={{ justifyContent: "space-between", fontSize: 12.5 }}>
        {mode === "signin" ? <>
          <a className="fx-link" href={href("signup")} onClick={switchTo("signup")}>Create account</a>
          <a className="fx-link" href={href("signin")} onClick={switchTo("reset")}>Forgot password?</a>
        </> : <a className="fx-link" href={href("signin")} onClick={switchTo("signin")}>Back to sign in</a>}
      </div>
      <div className="or">or</div>
      <button type="button" className="btn lg block" onClick={() => { setSession({ role: "guest", name: "Guest" }); go("overview"); }}>
        <Compass /> Continue as guest <span className="spacer" /><ChevronRight />
      </button>
      <a className="btn lg block danger" href={href("ops-access")}><Siren /> Emergency services access <span className="spacer" /><ChevronRight /></a>
      <p className="faint" style={{ fontSize: 11.5, textAlign: "center" }}>
        By continuing you agree to the <a className="fx-link" href={href("terms")}>Terms</a> and <a className="fx-link" href={href("privacy")}>Privacy notice</a>.
      </p>
    </form>
  );
}
