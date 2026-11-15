import type { ReactNode } from "react";
import { useState } from "react";
import { Flame, LogOut } from "lucide-react";
import { resendVerification } from "../account";
import { REGIONS, go, href, useApp, type Role, type Route } from "../state";

interface NavItem { route: Route; label: string }

const COMMON: NavItem[] = [
  { route: "overview", label: "Overview" },
  { route: "map", label: "Map" },
  { route: "calendar", label: "Calendar" },
  { route: "forecast", label: "Forecast" },
  { route: "analysis", label: "Analysis" },
];

const NAV: Record<Role, NavItem[]> = {
  guest: COMMON,
  kit: [{ route: "kit", label: "My Kit" }, ...COMMON],
  emergency: [{ route: "emergency", label: "Operations" }, ...COMMON],
};

export function Logo({ size = 22 }: { size?: number; tagline?: boolean }) {
  return (
    <a className="mn-logo" href={href("landing")} aria-label="Flarelet home">
      <Flame size={size} strokeWidth={2.4} /> <b>Flarelet</b>
    </a>
  );
}

/** Region picker shared by the data pages (the choice persists across pages). */
export function RegionSelect() {
  const { region, setRegion } = useApp();
  return (
    <select className="mn-select" aria-label="Region" value={region.id}
      onChange={(e) => setRegion(REGIONS.find((r) => r.id === e.target.value)!)}>
      {REGIONS.map((r) => <option key={r.id} value={r.id}>{r.name}, {r.country}</option>)}
    </select>
  );
}

export function AppShell({ route, tools, children }: { route: Route; tools?: ReactNode; children: ReactNode }) {
  const { session, setSession, statusError } = useApp();
  const role: Role = session?.role ?? "guest";
  const signedIn = session && session.role !== "guest";
  const [sent, setSent] = useState(false);
  return (
    <div className="mn-app">
      <header className="mn-top">
        <Logo />
        <nav aria-label="Sections">
          {NAV[role].map(({ route: r, label }) => (
            <a key={r} href={href(r)} className={route === r ? "active" : ""} aria-current={route === r ? "page" : undefined}>{label}</a>
          ))}
          {role === "kit" && <a href={href("kit-register")} className={route === "kit-register" ? "active" : ""}>Register kit</a>}
          {session?.admin && <a href={href("admin")} className={route === "admin" ? "active" : ""}>Admin</a>}
        </nav>
        <div className="mn-user">
          {signedIn ? (
            <>
              <span className="mn-muted">{session.name}</span>
              <button className="mn-icon" onClick={() => { setSession(null); go("landing"); }} aria-label="Sign out" title="Sign out"><LogOut size={16} /></button>
            </>
          ) : (
            <>
              <span className="mn-muted">Guest</span>
              <a className="mn-btn primary" href={href("landing")} onClick={() => setSession(null)}>Sign in</a>
            </>
          )}
        </div>
      </header>
      {session?.uid && session.verified === false && (
        <div className="mn-banner" style={{ borderColor: "var(--line-2)", color: "var(--text-2)" }}>
          Confirm your email: we sent a link to {session.email}.{" "}
          {sent ? "Sent again." : <a className="fx-link" href="#/" onClick={(e) => { e.preventDefault(); resendVerification().then(() => setSent(true)); }}>Resend</a>}
        </div>
      )}
      {statusError && <div className="mn-banner">Cannot reach the data service ({statusError}). The free server may be waking up; try again in a minute.</div>}
      <main className="mn-main">
        {tools && <div className="mn-toolbar">{tools}</div>}
        {children}
      </main>
      <footer className="mn-foot">
        <span>NASA FIRMS · MODIS 2000– · VIIRS 2012–</span>
        <a href={href("about")}>About</a>
        <a href={href("explorer")}>Classic dashboard</a>
        <a href={href("admin")}>Admin</a>
      </footer>
    </div>
  );
}

export function PageTitle({ title, accent, subtitle }: { title: string; accent?: string; subtitle: string; italic?: boolean }) {
  return (
    <div className="mn-title">
      <h1>{title}{accent && <> <em>{accent}</em></>}</h1>
      <p>{subtitle}</p>
    </div>
  );
}
