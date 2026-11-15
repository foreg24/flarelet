import { useState } from "react";
import {
  ArrowRight, BellRing, Box, CalendarDays, ChevronRight, Compass, Flame, Globe2, Layers, Moon, Radar, Satellite, Siren, Sun, TrendingUp,
} from "lucide-react";
import { FireFlow } from "../components/FireFlow";
import { GameCard } from "../components/GameCard";
import { InstallApp } from "../components/InstallApp";
import { KitModal } from "../components/KitModal";
import { LangSelect } from "../components/LangSelect";
import { MapView } from "../components/MapView";
import { api } from "../api";
import { go, href, useApp, useAsync, type Role } from "../state";


/** Public home at "/". Signed-in accounts go straight to their workspace. */
export default function Home() {
  const { setSession, session, authReady, status, coverage, theme, setTheme } = useApp();
  // The globe shows the last 24 h worldwide from FIRMS' global files (our database keeps full history only for some countries).
  const hs = useAsync(status ? "global-fires" : null, () => api.globalFires());
  const [viewKit, setViewKit] = useState(false);

  const signedIn = authReady && !!session?.uid;
  const panel = session?.role === "emergency" ? "ops" : "overview";

  const guest = () => { if (!session) setSession({ role: "guest" as Role, name: "Guest" }); go("overview"); };
  const years = status?.datasets.real.first ? Number(coverage.last.slice(0, 4)) - Number(status.datasets.real.first.slice(0, 4)) : 25;
  const rows = status?.datasets.real.rows;
  const scrollTo = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });

  return (
    <div className="ld">
      <FireFlow />
      <header className="ld-nav">
        <a href={href("home")} aria-label="Flarelet"><img src={theme === "dark" ? "/brand/logo_compuesto_oscuro.svg" : "/brand/logo_compuesto_claro.svg"} alt="Flarelet" height={30} /></a>
        <nav>
          {[["product", "Product"], ["data", "Data"], ["kit", "Kit"], ["emergencies", "For emergencies"]].map(([id, l]) => (
            <a key={id} href={`#${id}`} onClick={(e) => { e.preventDefault(); scrollTo(id); }}>{l}</a>
          ))}
        </nav>
        <LangSelect compact />
        <button className="btn icon ghost" onClick={() => setTheme(theme === "dark" ? "light" : "dark")} aria-label="Toggle theme">{theme === "dark" ? <Sun /> : <Moon />}</button>
        {signedIn ? <a className="btn sm primary" href={href(panel)}>Go to dashboard <ChevronRight /></a> : <>
          <a className="btn sm ghost hide-mobile" href={href("signin")}>Sign in</a>
          <a className="btn sm primary" href={href("signup")}>Get started <ChevronRight /></a></>}
      </header>

      <section className="hm-hero">
        <div className="hm-copy">
          <span className="hm-eyebrow"><Satellite /> NASA Space Apps Challenge 2026</span>
          <h1>Better data.<br /><em>Safer tomorrow.</em></h1>
          <p className="ld-lead">
            Wildfire intelligence from {years}+ years of NASA satellite detections (MODIS + VIIRS), harmonized into one record to
            understand, anticipate and respond to burning activity.
          </p>
          <div className="row" style={{ gap: 10, marginTop: 28 }}>
            <button className="btn primary lg" onClick={guest}><Compass /> Explore the map</button>
            {signedIn ? <a className="btn lg" href={href(panel)}>Go to dashboard <ArrowRight /></a>
              : <a className="btn lg" href={href("signup")}>Create a free account <ArrowRight /></a>}
            <InstallApp className="btn lg ghost" />
          </div>
          <div className="hm-stats">
            <div><b>{rows ? `${(rows / 1e6).toFixed(0)}M` : "—"}</b><span>fire detections</span></div>
            <div><b>{years}+</b><span>years of data</span></div>
            <div><b>{hs.data ? hs.data.total.toLocaleString("en-US") : "—"}</b><span>fires detected worldwide in the last 24 hours</span></div>
          </div>
        </div>
        <div className="hm-globe">
          <div className="hm-globe-ring" aria-hidden />
          <MapView globe spin interactive tools="none" camera={{ center: [-62, -8], zoom: 2.05 }} hotspots={hs.data} clipToAoi={false} />
          <span className="hm-globe-note"><i /> Fires detected worldwide in the last 24 hours · drag to turn</span>
        </div>
      </section>

      <section className="ld-section" id="experience">
        <h2 className="hm-h2">Choose your experience</h2>
        <p className="muted" style={{ margin: "6px 0 20px" }}>One platform, different needs. Explore, monitor or respond.</p>
        <div className="hm-cards">
          <button className="card hover hm-choice" onClick={guest}>
            <span className="ico"><Compass /></span>
            <span><b>Guest exploration</b><small>Global fire activity, trends and the forecast. No account needed.</small></span><ChevronRight />
          </button>
          <a className="card hover hm-choice" href={href(signedIn ? "kit" : "signup")}>
            <span className="ico"><Layers /></span>
            <span><b>Personal monitoring</b><small>Save your area, pair a Flarelet Kit and get alerts.</small></span><ChevronRight />
          </a>
          <a className="card hover hm-choice danger" href={href("ops-access")}>
            <span className="ico"><Siren /></span>
            <span><b>Emergency services</b><small>Verified organisations get the operations workspace.</small></span><ChevronRight />
          </a>
        </div>
      </section>

      <section className="ld-section" id="game">
        <GameCard />
      </section>

      <section className="ld-section" id="product">
        <h2 className="hm-h2">Product</h2>
        <div className="hm-grid">
          <div className="card"><span className="ico"><CalendarDays /></span><h4>Fire calendar</h4><p>MODIS (1 km, since 2000) and VIIRS (375 m, since 2012) can't be compared directly. Flarelet calibrates them into one consistent daily record per area.</p></div>
          <div className="card"><span className="ico"><Radar /></span><h4>Anomalies and seasons</h4><p>See when burning usually starts, peaks and ends, and whether the last 30 days are unusual for your area.</p></div>
          <div className="card"><span className="ico"><TrendingUp /></span><h4>Forecast</h4><p>A machine-learning outlook for the next three months, tested on years it never saw.</p></div>
        </div>
      </section>

      <section className="ld-section" id="data">
        <h2 className="hm-h2">Data</h2>
        <div className="hm-grid">
          <div className="card"><span className="ico"><Flame /></span><h4>NASA FIRMS</h4><p>{rows ? `${(rows / 1e6).toFixed(1)} million` : "Millions of"} active-fire detections, updated through <span className="mono">{coverage.last}</span>.</p></div>
          <div className="card"><span className="ico"><Globe2 /></span><h4>Coverage</h4><p>Full history for Brazil, Colombia, Mexico, the USA and Australia; recent detections worldwide.</p></div>
          <div className="card"><span className="ico"><Satellite /></span><h4>Sources</h4><p>NASA FIRMS, NASA GIBS imagery, NOAA CPC (ENSO), OpenStreetMap / OpenFreeMap.</p></div>
        </div>
      </section>

      <section className="ld-section" id="kit">
        <div className="card hm-band">
          <span className="ico"><Box /></span>
          <div style={{ flex: 1, minWidth: 220 }}>
            <h4>Flarelet Kit</h4>
            <p>A solar-powered field node that adds ground readings to the satellite picture. Scan its QR code to pair it with your account.</p>
          </div>
          <button className="btn lg" onClick={() => setViewKit(true)}>View the kit in 3D</button>
        </div>
      </section>

      <section className="ld-section" id="emergencies">
        <div className="card hm-band">
          <span className="ico"><BellRing /></span>
          <div style={{ flex: 1, minWidth: 220 }}>
            <h4>For emergency services</h4>
            <p>Recent detections, extreme-risk areas and priority lists for your region. Organisations register from their account and are reviewed by the Flarelet team.</p>
          </div>
          <a className="btn lg" href={href("ops-access")}>Request access <ArrowRight /></a>
        </div>
      </section>

      {viewKit && <KitModal onClose={() => setViewKit(false)} />}
      <footer className="ld-foot">
        <span>© 2026 Flarelet · Aphelion Flux Overdrive · NASA Space Apps Challenge</span>
        <a href={href("about")}>About</a><a href={href("privacy")}>Privacy</a><a href={href("terms")}>Terms</a>
      </footer>
    </div>
  );
}
