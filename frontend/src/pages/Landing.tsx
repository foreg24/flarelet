import { useEffect, useState, type FormEvent } from "react";
import { ChevronRight, Compass, Layers, Siren } from "lucide-react";
import { RiskMap } from "../components/RiskMap";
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
  const { setSession, status } = useApp();
  const last = useLastDay();
  const fc = useForecast(WORLD);
  const hs = useHotspots(status ? WORLD : null, addDaysIso(last, -6), last, 12000);
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const y = useScrollTurn();
  const lon = -58 + y * 0.12; // ~ one full turn over 3000 px of scroll

  const enter = (role: Exclude<Role, "emergency">) => {
    setSession({ role, name: role === "guest" ? "Guest" : email.split("@")[0] || "Kit owner", email: email || undefined });
    go(role === "guest" ? "overview" : "kit");
  };

  const signIn = (e: FormEvent) => {
    e.preventDefault();
    enter("kit"); // demo sign-in: no account is created and nothing is sent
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
        <button className="mn-btn" onClick={() => enter("guest")}>Explore as guest</button>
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

        <form className="mn-card" onSubmit={signIn}>
          <h2>Sign in</h2>
          <p>Access your kit, alerts and analysis tools.</p>
          <input type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} aria-label="Email" autoComplete="off" />
          <input type="password" placeholder="Password" value={pw} onChange={(e) => setPw(e.target.value)} aria-label="Password" autoComplete="off" />
          <button className="mn-btn primary" type="submit">Sign in</button>
          <p className="mn-note">Demo: any email works. No account is created and nothing is sent.</p>
          <div className="mn-or">or</div>
          <button type="button" className="mn-role" onClick={() => enter("guest")}>
            <Compass size={18} /><div><b>Continue as guest</b><span>Explore without an account; sign in any time</span></div><ChevronRight className="chev" size={16} />
          </button>
          <a className="mn-role" href={href("ops-access")}>
            <Siren size={18} /><div><b>Emergency services</b><span>Organisations sign in or register here</span></div><ChevronRight className="chev" size={16} />
          </a>
          <p className="mn-note" style={{ fontSize: 13 }}>
            Have a kit? <a className="fx-link" href={href("kit-register")} onClick={() => setSession({ role: "kit", name: "New kit owner" })}>Register it</a>
          </p>
        </form>
      </section>

      <section className="mn-section">
        <h3>Choose your experience</h3>
        <p>One platform, three ways in.</p>
        <div className="fx-row3">
          <button className="fx-action" onClick={() => enter("guest")}>
            <span className="ico"><Compass /></span><div><b>Explore</b><span>Fire activity, trends and insights. No account needed.</span></div><ChevronRight className="chev" size={16} />
          </button>
          <button className="fx-action" onClick={() => enter("kit")}>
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
