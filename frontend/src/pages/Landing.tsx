import { useEffect, useState, type FormEvent } from "react";
import { BellRing, ChevronRight, Compass, Eye, EyeOff, Moon, Radar, Siren, Sun, TrendingUp } from "lucide-react";
import { loadProfile, resetPassword, signIn, signInWithGoogle, signUp } from "../account";
import { MapView } from "../components/MapView";
import { auth, authMessage } from "../firebase";
import { addDaysIso, go, href, useApp, useForecast, useHotspots, type Role } from "../state";
import type { BBox } from "../types";

const WORLD: BBox = [-179, -60, 179, 75];

/** The globe turns only while the page scrolls: no motion otherwise. */
function useScrollY() {
  const [y, setY] = useState(0);
  useEffect(() => {
    const on = () => setY(window.scrollY);
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  return y;
}

const GoogleMark = () => (
  <svg width="16" height="16" viewBox="0 0 48 48" aria-hidden><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" /><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" /><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" /><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" /></svg>
);

export default function Landing() {
  const { setSession, status, refreshSession, coverage, theme, setTheme } = useApp();
  const fc = useForecast(WORLD);
  const hs = useHotspots(status ? WORLD : null, addDaysIso(coverage.last, -6), coverage.last, 12000);
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [show, setShow] = useState(false);
  const [name, setName] = useState("");
  const [mode, setMode] = useState<"signin" | "signup" | "reset">("signin");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const y = useScrollY();
  const lon = (((-58 + y * 0.12) + 180) % 360 + 360) % 360 - 180;

  const guest = () => { setSession({ role: "guest" as Role, name: "Guest" }); go("overview"); };
  const afterSignIn = async () => {
    await refreshSession();
    const p = auth.currentUser ? await loadProfile(auth.currentUser) : null;
    go(p?.role === "emergency" ? "ops" : "overview");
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
        go("kit");
      } else {
        await signIn(email, pw);
        await afterSignIn();
      }
    } catch (err) {
      setMsg({ ok: false, text: authMessage(err) });
    } finally { setBusy(false); }
  };

  const google = async () => {
    setMsg(null); setBusy(true);
    try { await signInWithGoogle(); await afterSignIn(); }
    catch (err) { if ((err as { code?: string }).code !== "auth/popup-closed-by-user") setMsg({ ok: false, text: authMessage(err) }); }
    finally { setBusy(false); }
  };

  const years = status?.datasets.real.first ? Number(coverage.last.slice(0, 4)) - Number(status.datasets.real.first.slice(0, 4)) - 1 : 25;
  const scrollTo = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });

  return (
    <div className="ld">
      <div className="ld-globe" aria-hidden>
        <MapView globe interactive={false} tools="none" camera={{ center: [lon, -8], zoom: 1.85 }} tiles={fc.data?.tiles} hotspots={hs.data} clipToAoi={false} />
      </div>

      <header className="ld-nav">
        <a href={href("landing")} aria-label="Flarelet"><img src={theme === "dark" ? "/brand/logo_compuesto_oscuro.svg" : "/brand/logo_compuesto_claro.svg"} alt="Flarelet" height={30} /></a>
        <nav>
          {[["product", "Product"], ["data", "Data"], ["kit", "Kit"], ["emergencies", "For emergencies"]].map(([id, l]) => (
            <a key={id} href="#/" onClick={(e) => { e.preventDefault(); scrollTo(id); }}>{l}</a>
          ))}
        </nav>
        <button className="btn icon ghost" onClick={() => setTheme(theme === "dark" ? "light" : "dark")} aria-label="Toggle theme">{theme === "dark" ? <Sun /> : <Moon />}</button>
        <button className="btn sm primary" onClick={() => { window.scrollTo({ top: 0, behavior: "smooth" }); document.getElementById("signin-email")?.focus(); }}>Sign in</button>
      </header>

      <section className="ld-hero">
        <div>
          <h1>Better data.<br /><em>Safer tomorrow.</em></h1>
          <p className="ld-lead">
            Wildfire intelligence from {years}+ years of NASA satellite detections (MODIS + VIIRS), harmonized into one record to
            understand, anticipate and respond to burning activity.
          </p>
          <div className="ld-feats">
            <div><span className="ic"><Radar /></span><div><b>Monitor</b><span>Real fire activity and how it compares with history.</span></div></div>
            <div><span className="ic"><TrendingUp /></span><div><b>Anticipate</b><span>A forecast of where burning may rise in the next 3 months.</span></div></div>
            <div><span className="ic"><BellRing /></span><div><b>Respond</b><span>Priority areas and alerts for verified emergency services.</span></div></div>
          </div>
        </div>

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
              <a className="fx-link" href="#/" onClick={(e) => { e.preventDefault(); setMode("signup"); setMsg(null); }}>Create account</a>
              <a className="fx-link" href="#/" onClick={(e) => { e.preventDefault(); setMode("reset"); setMsg(null); }}>Forgot password?</a>
            </> : <a className="fx-link" href="#/" onClick={(e) => { e.preventDefault(); setMode("signin"); setMsg(null); }}>Back to sign in</a>}
          </div>
          <div className="or">or</div>
          <button type="button" className="btn lg block" onClick={guest}><Compass /> Continue as guest <span className="spacer" /><ChevronRight /></button>
          <a className="btn lg block danger" href={href("ops-access")}><Siren /> Emergency services access <span className="spacer" /><ChevronRight /></a>
        </form>
      </section>

      <section className="ld-section" id="product">
        <h3>Product</h3>
        <div className="ld-cols">
          <div><h4>Fire calendar</h4><p>MODIS (1 km, since 2000) and VIIRS (375 m, since 2012) can't be compared directly. Flarelet calibrates them into one consistent daily record per area.</p></div>
          <div><h4>Anomalies and seasons</h4><p>See when burning usually starts, peaks and ends, and whether the last 30 days are unusual for your area.</p></div>
          <div><h4>Forecast</h4><p>A machine-learning outlook for the next three months, tested on years it never saw.</p></div>
        </div>
      </section>
      <section className="ld-section" id="data">
        <h3>Data</h3>
        <div className="ld-cols">
          <div><h4>NASA FIRMS</h4><p>{status?.datasets.real.rows ? `${(status.datasets.real.rows / 1e6).toFixed(1)} million` : "Millions of"} active-fire detections, updated through <span className="mono">{coverage.last}</span>.</p></div>
          <div><h4>Coverage</h4><p>Full history for Brazil, Colombia, Mexico, the USA and Australia; recent detections worldwide.</p></div>
          <div><h4>Sources</h4><p>NASA FIRMS, NASA GIBS imagery, NOAA CPC (ENSO), OpenStreetMap / OpenFreeMap.</p></div>
        </div>
      </section>
      <section className="ld-section" id="kit">
        <h3>Flarelet Kit</h3>
        <div className="ld-cols">
          <div><h4>Local readings</h4><p>A solar-powered field node that adds ground measurements to the satellite picture of your area.</p></div>
          <div><h4>Pair in a minute</h4><p>Scan the kit's code, choose your area and start receiving alerts.</p></div>
          <div><h4>Status</h4><p>The kit is a prototype; live readings appear once a device is connected.</p></div>
        </div>
      </section>
      <section className="ld-section" id="emergencies">
        <h3>For emergencies</h3>
        <div className="ld-cols">
          <div><h4>Verified access</h4><p>Organisations register and are reviewed by the Flarelet team.</p></div>
          <div><h4>Operational view</h4><p>Recent detections, extreme-risk areas and priority lists for your region.</p></div>
          <div><h4>Reports</h4><p>Export briefs and share alerts with your team.</p></div>
        </div>
      </section>
      <footer className="ld-foot">
        <span>© 2026 Flarelet · Aphelion Flux Overdrive · NASA Space Apps Challenge</span>
        <a href={href("about")}>About</a><a href={href("overview")} onClick={guest}>Explore</a>
      </footer>
    </div>
  );
}
