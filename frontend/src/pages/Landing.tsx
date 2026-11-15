import { useEffect, useState, type FormEvent } from "react";
import { ChevronRight, Compass, Layers, Siren } from "lucide-react";
import { RiskMap } from "../components/RiskMap";
import { resetPassword, signIn, signInWithGoogle, signUp } from "../account";
import { authMessage } from "../firebase";
import { Logo } from "../layout/AppShell";
import { addDaysIso, go, href, useApp, useForecast, useHotspots, useLastDay, type Role } from "../state";
import type { BBox } from "../types";

const WORLD: BBox = [-179, -60, 179, 75];

const scrollTo = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });

/** The globe only turns while the page scrolls: no motion otherwise. */
function useScrollTurn() {
  const [y, setY] = useState(0);
  useEffect(() => {
    const on = () => setY(window.scrollY);
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  return y;
}

export default function Landing() {
  const { setSession, status, refreshSession } = useApp();
  const last = useLastDay();
  const fc = useForecast(WORLD);
  const hs = useHotspots(status ? WORLD : null, addDaysIso(last, -6), last, 12000);
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [name, setName] = useState("");
  const [mode, setMode] = useState<"signin" | "signup" | "reset">("signin");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const y = useScrollTurn();
  const lon = -58 + y * 0.12; // ~ one full turn over 3000 px of scroll

  const guest = () => { setSession({ role: "guest" as Role, name: "Guest" }); go("overview"); };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setMsg(null);
    setBusy(true);
    try {
      if (mode === "reset") {
        await resetPassword(email);
        setMsg({ ok: true, text: "If that email has an account, a reset link is on its way." });
      } else if (mode === "signup") {
        await signUp(email, pw, name.trim() || email.split("@")[0], "kit");
        await refreshSession();
        go("kit-register");
      } else {
        await signIn(email, pw);
        go("kit"); // emergency accounts are sent on to Operations by that page
      }
    } catch (err) {
      setMsg({ ok: false, text: authMessage(err) });
    } finally {
      setBusy(false);
    }
  };

  const years = status?.datasets.real.first ? new Date().getUTCFullYear() - Number(status.datasets.real.first.slice(0, 4)) - 1 : 25;

  return (
    <div className="mn-landing">
      <div className="mn-globe" aria-hidden>
        <RiskMap bbox={WORLD} globe interactive={false} camera={{ center: [((lon + 180) % 360 + 360) % 360 - 180, -8], zoom: 1.9 }}
          tiles={fc.data?.tiles} hotspots={hs.data} />
      </div>

      <header className="mn-landing-nav">
        <Logo />
        <nav>
          <a href="#/" onClick={(e) => { e.preventDefault(); scrollTo("about"); }}>About</a>
          <a href="#/" onClick={(e) => { e.preventDefault(); scrollTo("kit"); }}>Kit</a>
          <a href="#/" onClick={(e) => { e.preventDefault(); scrollTo("data"); }}>Data</a>
          <a href="#/" onClick={(e) => { e.preventDefault(); scrollTo("contact"); }}>Contact</a>
        </nav>
        <button className="mn-btn" onClick={guest}>Explore as guest</button>
      </header>

      <section className="mn-hero">
        <div>
          <h1>Better data.<br /><em>Safer tomorrow.</em></h1>
          <p className="lead">
            Flarelet turns {years}+ years of NASA satellite fire detections into one consistent calendar of burning
            activity, so you can see what is normal, what is unusual and what may come next.
          </p>
          <div className="mn-feats">
            <div><b>Fire calendar</b><span>MODIS and VIIRS harmonized into one record.</span></div>
            <div><b>AI forecast</b><span>Where burning may rise in the next three months.</span></div>
            <div><b>Early alerts</b><span>Unusual activity and critical periods for your area.</span></div>
          </div>
        </div>

        <form className="mn-card" onSubmit={submit}>
          <h2>{mode === "signup" ? "Create account" : mode === "reset" ? "Reset password" : "Sign in"}</h2>
          <p>{mode === "signup" ? "For kit owners and anyone who wants alerts." : mode === "reset" ? "We'll email you a link." : "Access your kit, alerts and analysis tools."}</p>
          {mode === "signup" && <input placeholder="Name" value={name} onChange={(e) => setName(e.target.value)} aria-label="Name" />}
          <input type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} aria-label="Email" autoComplete="email" required />
          {mode !== "reset" && <input type="password" placeholder="Password" value={pw} onChange={(e) => setPw(e.target.value)} aria-label="Password"
            autoComplete={mode === "signup" ? "new-password" : "current-password"} required minLength={6} />}
          {msg && <p style={{ color: msg.ok ? "var(--green)" : "var(--red)" }}>{msg.text}</p>}
          <button className="mn-btn primary" type="submit" disabled={busy}>
            {busy ? "…" : mode === "signup" ? "Create account" : mode === "reset" ? "Send reset link" : "Sign in"}
          </button>
          <p className="mn-note">
            {mode === "signin" ? <>
              <a className="fx-link" href="#/" onClick={(e) => { e.preventDefault(); setMode("signup"); setMsg(null); }}>Create an account</a>
              {" · "}
              <a className="fx-link" href="#/" onClick={(e) => { e.preventDefault(); setMode("reset"); setMsg(null); }}>Forgot password?</a>
            </> : <a className="fx-link" href="#/" onClick={(e) => { e.preventDefault(); setMode("signin"); setMsg(null); }}>Back to sign in</a>}
          </p>
          {mode !== "reset" && (
            <button type="button" className="mn-btn" disabled={busy} onClick={async () => {
              setMsg(null); setBusy(true);
              try { await signInWithGoogle(); await refreshSession(); go("kit"); }
              catch (err) { if ((err as { code?: string }).code !== "auth/popup-closed-by-user") setMsg({ ok: false, text: authMessage(err) }); }
              finally { setBusy(false); }
            }}>
              <svg width="16" height="16" viewBox="0 0 48 48" aria-hidden><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>
              Continue with Google
            </button>
          )}
          <div className="mn-or">or</div>
          <button type="button" className="mn-role" onClick={guest}>
            <Compass size={18} /><div><b>Continue as guest</b><span>Explore without an account; sign in any time</span></div><ChevronRight className="chev" size={16} />
          </button>
          <a className="mn-role" href={href("ops-access")}>
            <Siren size={18} /><div><b>Emergency services</b><span>Organisations sign in or register here</span></div><ChevronRight className="chev" size={16} />
          </a>
        </form>
      </section>

      <section className="mn-section">
        <h3>Choose your experience</h3>
        <p>One platform, three ways in.</p>
        <div className="fx-row3">
          <button className="fx-action" onClick={guest}>
            <span className="ico"><Compass /></span><div><b>Explore</b><span>Fire activity, trends and insights. No account needed.</span></div><ChevronRight className="chev" size={16} />
          </button>
          <button className="fx-action" onClick={() => { setMode("signup"); window.scrollTo({ top: 0, behavior: "smooth" }); }}>
            <span className="ico"><Layers /></span><div><b>Monitor with a kit</b><span>Your area, live kit readings and alerts.</span></div><ChevronRight className="chev" size={16} />
          </button>
          <a className="fx-action red" href={href("ops-access")}>
            <span className="ico"><Siren /></span><div><b>Respond</b><span>Verified emergency organisations.</span></div><ChevronRight className="chev" size={16} />
          </a>
        </div>
      </section>

      <section className="mn-section">
        <div className="mn-prose">
          <div id="about">
            <h4>About</h4>
            <p>Satellites have tracked active fires for over two decades, but MODIS (1 km, since 2000) and VIIRS (375 m, since 2012)
              cannot be compared directly. Flarelet harmonizes both into one burning-activity calendar. NASA Space Apps Challenge 2026,
              team Aphelion Flux Overdrive.</p>
          </div>
          <div id="kit">
            <h4>The Flarelet Kit</h4>
            <p>A solar-powered field node that adds local temperature, humidity, smoke and wind readings to the satellite picture.
              It is a prototype: the readings in the app are simulated.</p>
          </div>
          <div id="data">
            <h4>Data</h4>
            <p>NASA FIRMS (MODIS C6.1, VIIRS S-NPP and NOAA-20){status?.datasets.real.rows ? `, ${(status.datasets.real.rows / 1e6).toFixed(1)} million detections` : ""} for
              Brazil, Colombia, Mexico, the USA and Australia, to {last}. ENSO from NOAA CPC. Maps from NASA GIBS and OpenFreeMap.</p>
          </div>
        </div>
      </section>
      <section className="mn-section" id="contact" style={{ paddingTop: 0, minHeight: "60vh" }}>
        <div className="mn-prose"><div><h4>Contact</h4><p>Team Aphelion Flux Overdrive · NASA Space Apps Challenge 2026.</p></div></div>
      </section>
    </div>
  );
}
