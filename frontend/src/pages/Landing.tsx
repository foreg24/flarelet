import { useEffect, useState } from "react";
import { FireFlow } from "../components/FireFlow";
import { BellRing, Moon, Radar, Sun, TrendingUp } from "lucide-react";
import { AuthCard } from "../components/AuthCard";
import { KitModal } from "../components/KitModal";
import { MapView } from "../components/MapView";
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


export default function Landing() {
  const { setSession, session, status, coverage, theme, setTheme, prefs } = useApp();
  const fc = useForecast(WORLD);
  const hs = useHotspots(status ? WORLD : null, addDaysIso(coverage.last, -6), coverage.last, 12000);
  const y = useScrollY();
  const [viewKit, setViewKit] = useState(false);
  const lon = (((-58 + (prefs.reduceMotion ? 0 : y * 0.12)) + 180) % 360 + 360) % 360 - 180;

  const guest = () => { setSession({ role: "guest" as Role, name: "Guest" }); go("overview"); };

  const years = status?.datasets.real.first ? Number(coverage.last.slice(0, 4)) - Number(status.datasets.real.first.slice(0, 4)) - 1 : 25;
  const scrollTo = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });

  return (
    <div className="ld">
      <FireFlow />
      <div className="ld-globe" aria-hidden>
        <MapView globe interactive={false} tools="none" camera={{ center: [lon, -8], zoom: 1.85 }} tiles={fc.data?.tiles} hotspots={hs.data} clipToAoi={false} />
      </div>

      <header className="ld-nav">
        <a href={href("landing")} aria-label="Flarelet"><img src={theme === "dark" ? "/brand/logo_compuesto_oscuro.svg" : "/brand/logo_compuesto_claro.svg"} alt="Flarelet" height={30} /></a>
        <nav>
          {[["product", "Product"], ["data", "Data"], ["kit", "Kit"], ["emergencies", "For emergencies"]].map(([id, l]) => (
            <a key={id} href={`#${id}`} onClick={(e) => { e.preventDefault(); scrollTo(id); }}>{l}</a>
          ))}
        </nav>
        <button className="btn icon ghost" onClick={() => setTheme(theme === "dark" ? "light" : "dark")} aria-label="Toggle theme">{theme === "dark" ? <Sun /> : <Moon />}</button>
        {session?.uid ? <a className="btn sm primary" href={href(session.role === "emergency" ? "ops" : "overview")}>Open dashboard</a>
          : <a className="btn sm primary" href={href("signin")}>Sign in</a>}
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

        <AuthCard />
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
          <div><h4>Status</h4><p>The kit is a prototype; live readings appear once a device is connected.</p>
            <button className="btn" style={{ marginTop: 12 }} onClick={() => setViewKit(true)}>View the kit in 3D</button></div>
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
      {viewKit && <KitModal onClose={() => setViewKit(false)} />}
      <footer className="ld-foot">
        <span>© 2026 Flarelet · Aphelion Flux Overdrive · NASA Space Apps Challenge</span>
        <a href={href("about")}>About</a><a href={href("privacy")}>Privacy</a><a href={href("terms")}>Terms</a><a href={href("overview")} onClick={guest}>Explore</a>
      </footer>
    </div>
  );
}
