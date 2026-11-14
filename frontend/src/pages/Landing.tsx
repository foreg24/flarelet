import { useState, type FormEvent } from "react";
import {
  Bell, CalendarDays, ChevronRight, Compass, Eye, EyeOff, Flame, Layers, Lock, Mail, Siren, TrendingUp, User,
} from "lucide-react";
import { RiskMap } from "../components/RiskMap";
import { Logo } from "../layout/AppShell";
import { addDaysIso, go, useApp, useForecast, useHotspots, useLastDay, type Role } from "../state";
import type { BBox } from "../types";

const WORLD: BBox = [-179, -60, 179, 75];
const VIEW: BBox = [-95, -38, -25, 18]; // the Americas first

const scrollTo = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });

export default function Landing() {
  const { setSession, status } = useApp();
  const last = useLastDay();
  const fc = useForecast(WORLD);
  const hs = useHotspots(status ? WORLD : null, addDaysIso(last, -6), last, 12000);
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [show, setShow] = useState(false);

  const enter = (role: Role, name?: string) => {
    setSession({ role, name: name ?? (role === "guest" ? "Guest" : role === "kit" ? "Kit owner" : "Operations"), email: email || undefined });
    go(role === "guest" ? "overview" : role === "kit" ? "kit" : "emergency");
  };

  const signIn = (e: FormEvent) => {
    e.preventDefault();
    // Demo sign-in: no accounts exist and nothing is sent anywhere.
    enter("kit", email.split("@")[0] || "Kit owner");
  };

  const years = status?.datasets.real.first ? new Date().getUTCFullYear() - Number(status.datasets.real.first.slice(0, 4)) - 1 : 25;

  return (
    <div className="fx-landing">
      <div className="globe">
        <RiskMap bbox={VIEW} globe interactive camera={{ center: [-62, -12], zoom: 2.3, padding: { left: 360, right: 420, top: 60, bottom: 0 } }}
          tiles={fc.data?.tiles} tileDeg={fc.data?.tile_deg} hotspots={hs.data} />
      </div>
      <div className="shade" />

      <header className="fx-nav">
        <Logo tagline={false} />
        <nav>
          <a href="#/" onClick={(e) => { e.preventDefault(); scrollTo("about"); }}>About</a>
          <a href="#/" onClick={(e) => { e.preventDefault(); scrollTo("kit"); }}>Kit</a>
          <a href="#/" onClick={(e) => { e.preventDefault(); scrollTo("data"); }}>Data</a>
          <a href="#/" onClick={(e) => { e.preventDefault(); scrollTo("contact"); }}>Contact</a>
        </nav>
        <button className="fx-btn small" onClick={() => enter("guest")}>Get started <ChevronRight size={16} /></button>
      </header>

      <section className="fx-hero">
        <div>
          <div className="fx-brand">
            <Flame size={96} strokeWidth={2.2} />
            <h1>Flarelet<small>Wildfire intelligence platform</small></h1>
          </div>
          <p className="fx-slogan">Better data. Safer tomorrow.</p>
          <p className="fx-lead">
            Flarelet helps understand, anticipate, and respond to burning activity using harmonized NASA
            MODIS and VIIRS satellite data.
          </p>
          <div className="fx-feats">
            <div><span className="ico"><CalendarDays size={28} /></span><b>Fire calendar</b><span>{years}+ years of NASA burning activity</span></div>
            <div><span className="ico"><TrendingUp size={28} /></span><b>AI forecast</b><span>Anticipate where and when fires may increase</span></div>
            <div><span className="ico"><Bell size={28} /></span><b>Early alerts</b><span>Detect unusual activity and critical periods</span></div>
          </div>
        </div>

        <form className="fx-signin" onSubmit={signIn}>
          <h2>Sign in to Flarelet</h2>
          <p>Access your monitoring, alerts, and analysis tools.</p>
          <label className="fx-field"><Mail size={18} /><input type="email" placeholder="Email address" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="off" /></label>
          <label className="fx-field">
            <Lock size={18} />
            <input type={show ? "text" : "password"} placeholder="Password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="off" />
            <button type="button" className="fx-chip ghost" style={{ border: 0, background: "none" }} onClick={() => setShow((v) => !v)} aria-label={show ? "Hide password" : "Show password"}>
              {show ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </label>
          <button className="fx-btn" type="submit">Sign in <ChevronRight size={18} /></button>
          <p className="fx-note">Demo sign-in: any email works, no account is created and nothing is sent.</p>
          <div className="fx-or">or</div>
          <button type="button" className="fx-role" onClick={() => enter("guest")}>
            <User size={26} /><div><b>Continue as guest</b><span>Explore fire activity and historical data</span></div><ChevronRight className="chev" />
          </button>
          <button type="button" className="fx-role red" onClick={() => enter("emergency")}>
            <Siren size={26} /><div><b>Emergency services</b><span>Rapid access for incident response</span></div><ChevronRight className="chev" />
          </button>
          <p className="fx-note" style={{ fontSize: 14 }}>
            New to Flarelet? <a className="fx-link" href="#/kit-register" onClick={() => setSession({ role: "kit", name: "New kit owner" })}>Register a kit</a>
          </p>
        </form>
      </section>

      <section className="fx-exp">
        <h3>Choose your experience</h3>
        <p>One platform, different needs. Explore, monitor, or respond.</p>
        <div className="fx-row3">
          <button className="fx-action" onClick={() => enter("guest")}>
            <span className="ico"><Compass size={28} /></span>
            <div><b>Guest exploration</b><span>Discover fire activity, trends, and key insights. No account needed.</span></div>
            <ChevronRight className="chev" />
          </button>
          <button className="fx-action" onClick={() => enter("kit")}>
            <span className="ico"><Layers size={28} /></span>
            <div><b>Personal monitoring (Kit)</b><span>Track your area, get alerts, and see live kit readings.</span></div>
            <ChevronRight className="chev" />
          </button>
          <button className="fx-action red" onClick={() => enter("emergency")}>
            <span className="ico"><Siren size={28} /></span>
            <div><b>Emergency access</b><span>Recent activity, forecast risk, and critical areas for rapid response.</span></div>
            <ChevronRight className="chev" />
          </button>
        </div>
      </section>

      <section className="fx-section" id="about">
        <h3>About</h3>
        <p>
          Satellites have tracked active-fire hotspots for more than two decades, but the record is split between
          sensors that cannot be compared directly: MODIS (1 km pixels, since 2000) and VIIRS (375 m, since 2012).
          Flarelet harmonizes both into one consistent burning-activity calendar, so anyone can see when burning
          usually happens, how unusual this season is, and what the next months may bring.
          Built for the NASA Space Apps Challenge 2026 by Aphelion Flux Overdrive.
        </p>
      </section>
      <section className="fx-section" id="kit">
        <h3>The Flarelet Kit</h3>
        <p>
          A solar-powered field node that adds local readings (temperature, humidity, smoke, wind) to the
          satellite picture of your area. The kit is a prototype: the readings shown in the app are simulated.
        </p>
      </section>
      <section className="fx-section" id="data">
        <h3>Data</h3>
        <p>
          NASA FIRMS active-fire detections (MODIS C6.1 and VIIRS S-NPP / NOAA-20), {status?.datasets.real.rows ? `${(status.datasets.real.rows / 1e6).toFixed(1)} million` : "millions of"} detections
          for Brazil, Colombia, Mexico, the United States and Australia, updated to {last}. ENSO index from NOAA CPC.
          Basemaps from NASA GIBS and OpenFreeMap.
        </p>
      </section>
      <section className="fx-section" id="contact">
        <h3>Contact</h3>
        <p>Team Aphelion Flux Overdrive · NASA Space Apps Challenge 2026.</p>
      </section>
    </div>
  );
}
