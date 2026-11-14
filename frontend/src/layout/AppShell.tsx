import type { ReactNode } from "react";
import {
  BarChart3, Flame, Home, Info, Layers, LogOut, Map as MapIcon, Siren, TrendingUp, User, UserPlus,
} from "lucide-react";
import { REGIONS, go, href, useApp, type Role, type Route } from "../state";

interface NavItem { route: Route; label: string; icon: typeof Home }

const NAV: Record<Role, NavItem[]> = {
  guest: [
    { route: "overview", label: "Overview", icon: Home },
    { route: "map", label: "Map", icon: MapIcon },
    { route: "forecast", label: "Forecast", icon: TrendingUp },
    { route: "analysis", label: "Analysis", icon: BarChart3 },
    { route: "about", label: "About", icon: Info },
  ],
  kit: [
    { route: "overview", label: "Overview", icon: Home },
    { route: "kit", label: "My Kit", icon: Layers },
    { route: "map", label: "Map", icon: MapIcon },
    { route: "forecast", label: "Forecast", icon: TrendingUp },
    { route: "analysis", label: "Analysis", icon: BarChart3 },
    { route: "about", label: "About", icon: Info },
  ],
  emergency: [
    { route: "emergency", label: "Operations", icon: Siren },
    { route: "map", label: "Map", icon: MapIcon },
    { route: "forecast", label: "Forecast", icon: TrendingUp },
    { route: "analysis", label: "Analysis", icon: BarChart3 },
    { route: "about", label: "About", icon: Info },
  ],
};

const ROLE_LABEL: Record<Role, string> = { guest: "Guest mode", kit: "Kit owner", emergency: "Emergency services" };

export function Logo({ size = 30, tagline = true }: { size?: number; tagline?: boolean }) {
  return (
    <a className="fx-logo" href={href("landing")} aria-label="Flarelet home">
      <Flame size={size} strokeWidth={2.4} />
      <span>
        <b>Flarelet</b>
        {tagline && <small>Wildfire intelligence platform</small>}
      </span>
    </a>
  );
}

/** Region picker shared by the data pages (the choice persists across pages). */
export function RegionSelect() {
  const { region, setRegion } = useApp();
  return (
    <label className="fx-select">
      <span>Region</span>
      <select value={region.id} onChange={(e) => setRegion(REGIONS.find((r) => r.id === e.target.value)!)}>
        {REGIONS.map((r) => <option key={r.id} value={r.id}>{r.name}, {r.country}</option>)}
      </select>
    </label>
  );
}

export function AppShell({ route, tools, children }: { route: Route; tools?: ReactNode; children: ReactNode }) {
  const { session, setSession, statusError } = useApp();
  const role: Role = session?.role ?? "guest";
  const emergency = role === "emergency";
  return (
    <div className={`fx-app${emergency ? " fx-emergency" : ""}`}>
      <aside className="fx-side">
        {emergency ? (
          <div className="fx-side-title">
            <Siren size={34} />
            <div><b>Emergency Services</b><small>Wildfire response &amp; operations</small></div>
          </div>
        ) : <Logo />}
        <nav aria-label="Sections">
          {NAV[role].map(({ route: r, label, icon: Icon }) => (
            <a key={r} href={href(r)} className={route === r ? "active" : ""} aria-current={route === r ? "page" : undefined}>
              <Icon size={20} /> {label}
            </a>
          ))}
          {role === "kit" && (
            <a href={href("kit-register")} className={route === "kit-register" ? "active" : ""}><UserPlus size={20} /> Register kit</a>
          )}
        </nav>
        <div className="fx-side-foot">
          <div className="fx-side-status">
            <i className={statusError ? "bad" : "ok"} />
            <div>
              <b>{statusError ? "Data service unreachable" : "NASA FIRMS data"}</b>
              <small>{statusError ? "Retrying when you reload" : "MODIS 2000– · VIIRS 2012–"}</small>
            </div>
          </div>
          <a className="fx-link" href={href("explorer")}>Classic dashboard →</a>
        </div>
      </aside>

      <div className="fx-main">
        <header className="fx-top">
          <div className="fx-top-tools">{tools}</div>
          <div className="fx-user">
            <span className="fx-chip"><User size={16} /> {session ? session.name : ROLE_LABEL.guest}</span>
            {session ? (
              <button className="fx-chip ghost" onClick={() => { setSession(null); go("landing"); }} aria-label="Sign out">
                <LogOut size={16} />
              </button>
            ) : (
              <a className="fx-btn small" href={href("landing")}>Sign in</a>
            )}
          </div>
        </header>
        {statusError && (
          <div className="fx-banner error">
            Cannot reach the data API ({statusError}). The free server may be waking up; try again in a minute.
          </div>
        )}
        <main className="fx-content">{children}</main>
      </div>
    </div>
  );
}

export function PageTitle({ title, accent, subtitle, italic }: { title: string; accent?: string; subtitle: string; italic?: boolean }) {
  return (
    <div className={`fx-title${italic ? " italic" : ""}`}>
      <h1>{title}{accent && <> <em>{accent}</em></>}</h1>
      <p>{subtitle}</p>
    </div>
  );
}
