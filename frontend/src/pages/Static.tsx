import { LangSelect } from "../components/LangSelect";
import type { ReactNode } from "react";
import { href, useApp } from "../state";

function Page({ title, updated, children }: { title: string; updated?: string; children: ReactNode }) {
  const { theme } = useApp();
  return (
    <div className="ld">
      <header className="ld-nav">
        <a href={href("home")} aria-label="Flarelet home">
          <img src={theme === "dark" ? "/brand/logo_compuesto_oscuro.svg" : "/brand/logo_compuesto_claro.svg"} alt="Flarelet" height={30} />
        </a>
        <span className="spacer" />
        <LangSelect compact />
        <a className="btn ghost" href={href("home")}>Home</a>
      </header>
      <main className="ld-section" style={{ maxWidth: 760 }}>
        <h1 style={{ fontSize: 34, letterSpacing: "-0.03em" }}>{title}</h1>
        {updated && <p className="faint mono" style={{ fontSize: 12 }}>Last updated {updated}</p>}
        <div className="muted" style={{ lineHeight: 1.75, fontSize: 14.5, marginTop: 18 }}>{children}</div>
      </main>
    </div>
  );
}

export function Privacy() {
  return (
    <Page title="Privacy notice" updated="2026-11-15">
      <p>Flarelet is a prototype built for the NASA Space Apps Challenge 2026 by team Aphelion Flux Overdrive. This notice explains what we keep.</p>
      <h3 style={{ color: "var(--text)", marginTop: 24 }}>Accounts</h3>
      <p>If you create an account we store your name, email, account type, linked kits and preferences in Google Firebase. Emergency organisations
        also provide organisation details so the team can verify them. You can delete your account at any time from Settings → Security.</p>
      <h3 style={{ color: "var(--text)", marginTop: 24 }}>Location</h3>
      <p>With your permission the browser shares your approximate position once, to centre the map near you. It is not sent to our servers
        or stored; only an area around it is used for the map, and it is not remembered between visits.</p>
      <h3 style={{ color: "var(--text)", marginTop: 24 }}>This device</h3>
      <p>Preferences, your last selected area and read notifications are saved in your browser's storage. There are no advertising or tracking cookies.
        You can clear this from Settings → Privacy &amp; data.</p>
      <h3 style={{ color: "var(--text)", marginTop: 24 }}>Third parties</h3>
      <p>Maps load from NASA GIBS and OpenFreeMap; place search uses OpenStreetMap Nominatim; fire data comes from NASA FIRMS through our own API.</p>
    </Page>
  );
}

export function Terms() {
  return (
    <Page title="Terms of use" updated="2026-11-15">
      <p>Flarelet provides information derived from NASA satellite active-fire detections and a statistical forecast. It is a prototype.</p>
      <ul>
        <li>Detections can be missed (clouds, small fires) or false (hot surfaces). Forecasts are probabilities, not predictions of specific fires.</li>
        <li>Flarelet is not an emergency service. In an emergency, contact your local authorities.</li>
        <li>Emergency organisation access is granted for operational use and may be suspended if registration details can't be verified.</li>
        <li>The service is provided as is, without warranties. Data sources: NASA FIRMS, NASA GIBS, NOAA CPC, OpenStreetMap contributors.</li>
      </ul>
    </Page>
  );
}

export function NotFound() {
  return (
    <Page title="Page not found">
      <p>The page you're looking for doesn't exist or has moved.</p>
      <p style={{ marginTop: 16 }}><a className="btn primary" href={href("overview")}>Go to the dashboard</a> <a className="btn ghost" href={href("home")}>Home</a></p>
    </Page>
  );
}
