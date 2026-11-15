import { LangSelect } from "../components/LangSelect";
import { TourButton, TourPanel } from "../components/GuidedTour";
import { useState, type ReactNode } from "react";
import {
  Accessibility, Bell, CalendarDays, ChartColumn, ChevronsLeft, ChevronsRight, ChevronsUpDown, Settings, FileText, Flame, Home, LayoutDashboard, LogIn, LogOut,
  Gamepad2, Map as MapIcon, Moon, ShieldCheck, Siren, Sun, TrendingUp, TriangleAlert, User, Layers, X, Info,
} from "lucide-react";
import { resendVerification } from "../account";
import { MobileNav } from "./MobileNav";
import { useNotifications } from "../notifications";
import { go, href, useApp, type Role, type Route } from "../state";

interface NavItem { route: Route; label: string; icon: typeof Home }

const EXPLORE: NavItem[] = [
  { route: "overview", label: "Overview", icon: Home },
  { route: "map", label: "Map", icon: MapIcon },
  { route: "calendar", label: "Calendar", icon: CalendarDays },
  { route: "forecast", label: "Forecast", icon: TrendingUp },
  { route: "analysis", label: "Analysis", icon: ChartColumn },
];

const NAV: Record<Role, { title?: string; items: NavItem[] }[]> = {
  guest: [{ items: EXPLORE }],
  kit: [
    { items: EXPLORE },
    { title: "Personal", items: [
      { route: "kit", label: "My Kit", icon: Layers },
      { route: "alerts", label: "Alerts", icon: Bell },
      { route: "settings", label: "Settings", icon: Settings },
    ] },
  ],
  emergency: [
    { title: "Operations", items: [
      { route: "ops", label: "Operations overview", icon: LayoutDashboard },
      { route: "ops-fires", label: "Active fires", icon: Flame },
      { route: "ops-risk", label: "Extreme risk", icon: TriangleAlert },
      { route: "ops-incidents", label: "Incidents", icon: Siren },
      { route: "ops-alerts", label: "Alerts", icon: Bell },
      { route: "map", label: "Map", icon: MapIcon },
      { route: "ops-reports", label: "Reports", icon: FileText },
    ] },
  ],
};

const ROLE_LABEL: Record<Role, string> = { guest: "Guest", kit: "Personal", emergency: "Emergency services" };

export function Brand({ compact }: { compact?: boolean }) {
  return (
    <a className="ds-brand" href={href("home")} aria-label="Flarelet home">
      <img src="/brand/isotipo_naranja.svg" alt="" width={26} height={26} />
      {!compact && <b>Flarelet</b>}
    </a>
  );
}

function Notifications({ onClose, n: { notes, isRead, markRead } }: { onClose: () => void; n: ReturnType<typeof useNotifications> }) {
  const color = { critical: "danger", warning: "warning", info: "info" } as const;
  return (
    <>
      <div className="scrim" onClick={onClose} />
      <aside className="drawer" role="dialog" aria-label="Notifications">
        <div className="drawer-h">
          <h3>Notifications</h3>
          <button className="btn sm ghost" onClick={() => markRead(notes.map((n) => n.id))}>Mark all read</button>
          <button className="btn icon ghost" onClick={onClose} aria-label="Close"><X /></button>
        </div>
        <div className="drawer-b">
          <div className="list">
            {notes.map((n) => (
              <div key={n.id} style={{ alignItems: "flex-start" }}>
                <span className={`pill ${color[n.severity]}`} style={{ padding: 0, width: 8, height: 8, marginTop: 6, border: 0, background: isRead(n.id) ? "var(--line-2)" : "currentColor" }} />
                <div className="t">
                  <b style={{ whiteSpace: "normal" }}>{n.title}</b>
                  <span>{n.body}</span>
                  <span className="mono" style={{ marginTop: 4 }}>{n.time} · {n.region}</span>
                  {n.action && <a className="btn sm" style={{ marginTop: 8 }} href={href(n.action.route)} onClick={() => { markRead([n.id]); onClose(); }}>{n.action.label}</a>}
                </div>
                {!isRead(n.id) && <button className="btn sm ghost" onClick={() => markRead([n.id])}>Read</button>}
              </div>
            ))}
          </div>
        </div>
      </aside>
    </>
  );
}

export function Shell({ route, title, actions, children }: { route: Route; title: string; actions?: ReactNode; children: ReactNode }) {
  const { session, setSession, statusError, theme, setTheme, prefs, collapsed, setCollapsed } = useApp();
  const role: Role = session?.role ?? "guest";
  const [drawer, setDrawer] = useState(false);
  const [mobileNav, setMobileNav] = useState(false);
  const [sent, setSent] = useState(false);
  const [userMenu, setUserMenu] = useState(false);
  const notifications = useNotifications();
  const { unread } = notifications;
  const signedIn = !!session?.uid;
  const initials = (session?.name ?? "G").split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();

  const nav = (
    <>
      {NAV[role].map((group, gi) => (
        <div key={gi}>
          {group.title && <div className="ds-side-section label">{group.title}</div>}
          <nav className="ds-nav" aria-label={group.title ?? "Explore"}>
            {group.items.map(({ route: r, label, icon: Icon }) => (
              <a key={r} href={href(r)} className={route === r ? "active" : ""} aria-current={route === r ? "page" : undefined}
                title={collapsed ? label : undefined} onClick={() => setMobileNav(false)}>
                <Icon /><span>{label}</span>
              </a>
            ))}
          </nav>
        </div>
      ))}
      <nav className="ds-nav" style={{ marginTop: 8 }} aria-label="Game">
        <a href="/juego/" title={collapsed ? "Play" : undefined}><Gamepad2 /><span>Play</span><span className="count">Rancho Guardián</span></a>
      </nav>
      {session?.admin && (
        <nav className="ds-nav" style={{ marginTop: 8 }}>
          <a href={href("admin")} className={route === "admin" ? "active" : ""} title={collapsed ? "Admin" : undefined}><ShieldCheck /><span>Admin</span></a>
        </nav>
      )}
    </>
  );

  return (
    <div className={`ds-app${collapsed ? " collapsed" : ""}`}>
      <aside className={`ds-side${mobileNav ? " open" : ""}`} aria-label="Navigation">
        <div className="ds-side-head">
          <Brand />
          <button className="btn icon ghost hide-mobile" onClick={() => setCollapsed(!collapsed)} aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}>
            {collapsed ? <ChevronsRight /> : <ChevronsLeft />}
          </button>
        </div>
        {nav}
        <div className="ds-side-foot" style={{ position: "relative" }}>
          <nav className="ds-nav">
            <a href={href("about")} className={route === "about" ? "active" : ""} title={collapsed ? "About" : undefined}><Info /><span>About</span></a>
          </nav>
          <div className="faint hide-c" style={{ fontSize: 11, padding: "0 4px 0 10px", display: collapsed ? "none" : "flex", gap: 10, alignItems: "center" }}>
            <a href={href("privacy")}>Privacy</a><a href={href("terms")}>Terms</a>
            <span className="spacer" /><LangSelect compact />
          </div>
          <button className="ds-user" onClick={() => setUserMenu((o) => !o)} aria-haspopup="menu" aria-expanded={userMenu}
            style={{ border: 0, background: userMenu ? "var(--surface-2)" : "none", cursor: "pointer", width: "100%", textAlign: "left" }}>
            <span className="ds-avatar">{initials}</span>
            <span className="ds-user-meta"><b>{session?.name ?? "Guest"}</b><span>{ROLE_LABEL[role]}{session?.admin ? " · Admin" : ""}</span></span>
            <span className="spacer" /><ChevronsUpDown size={15} className="faint hide-c" />
          </button>
          {userMenu && (
            <>
              <div style={{ position: "fixed", inset: 0, zIndex: 39 }} onClick={() => setUserMenu(false)} />
              <div className="popover" role="menu" style={{ left: 0, bottom: 58, width: 248 }}>
                <div style={{ padding: "6px 10px 10px", borderBottom: "1px solid var(--line)", marginBottom: 4 }}>
                  <b style={{ display: "block" }}>{session?.name ?? "Guest"}</b>
                  <span className="faint mono" style={{ fontSize: 12 }}>{session?.email ?? "Not signed in"}</span>
                </div>
                <a className="menu-item" role="menuitem" href={href("settings")} onClick={() => setUserMenu(false)}><User /> Profile &amp; settings</a>
                <button className="menu-item" role="menuitem" onClick={() => setTheme(theme === "dark" ? "light" : "dark")}>
                  {theme === "dark" ? <Sun /> : <Moon />} {theme === "dark" ? "Light mode" : "Dark mode"}<small>{prefs.themeMode === "system" ? "system" : ""}</small>
                </button>
                <a className="menu-item" role="menuitem" href={href("settings")} onClick={() => setUserMenu(false)}><Accessibility /> Accessibility</a>
                {signedIn && role !== "emergency" && <a className="menu-item" role="menuitem" href={href("ops-access")} onClick={() => setUserMenu(false)}><Siren /> Emergency organisation</a>}
                {session?.admin && <a className="menu-item" role="menuitem" href={href("admin")} onClick={() => setUserMenu(false)}><ShieldCheck /> Admin</a>}
                <div style={{ height: 1, background: "var(--line)", margin: "4px 0" }} />
                {signedIn ? (
                  <button className="menu-item" role="menuitem" onClick={() => { setUserMenu(false); setSession(null); go("home"); }}><LogOut /> Sign out</button>
                ) : (
                  <>
                    <button className="menu-item" role="menuitem" onClick={() => { setUserMenu(false); go("signin", route); }}><LogIn /> Sign in</button>
                    <button className="menu-item" role="menuitem" onClick={() => { setUserMenu(false); go("signup", route); }}><User /> Create account</button>
                  </>
                )}
              </div>
            </>
          )}
        </div>
      </aside>
      {mobileNav && <div className="scrim" style={{ zIndex: 61 }} onClick={() => setMobileNav(false)} />}

      <div className="ds-main">
        <div className="ds-mobile-bar">
          <Brand />
          <span className="spacer" />
          <a className="btn sm" href="/juego/" aria-label="Play Rancho Guardián" title="Play Rancho Guardián">
            <Gamepad2 /><span>Play</span>
          </a>
          <TourButton mobile />
          <button className="btn icon ghost" style={{ position: "relative" }} onClick={() => setDrawer(true)} aria-label={`Notifications (${unread} unread)`}>
            <Bell />{unread > 0 && <span className="badge">{unread}</span>}
          </button>
        </div>
        <header className="ds-top">
          <h1>{title}</h1>
          <div className="ds-top-actions" data-tour-target="filters">
            {actions}
            <TourButton />
            <button className="btn icon hide-mobile" style={{ position: "relative" }} onClick={() => setDrawer(true)} aria-label={`Notifications (${unread} unread)`}>
              <Bell />{unread > 0 && <span className="badge">{unread}</span>}
            </button>
          </div>
        </header>
        <main className="ds-content">
          {statusError && <div className="ds-banner danger">Cannot reach the data service ({statusError}). The free server may be waking up; try again in a minute.</div>}
          {session?.uid && session.verified === false && (
            <div className="ds-banner warn">
              Confirm your email: we sent a link to <span className="mono">{session.email}</span>.
              {sent ? <span className="faint">Sent again.</span> : <button className="btn sm ghost" onClick={() => resendVerification().then(() => setSent(true))}>Resend</button>}
            </div>
          )}
          {children}
        </main>
      </div>
      <MobileNav route={route} />
      {drawer && <Notifications onClose={() => setDrawer(false)} n={notifications} />}
      <TourPanel route={route} />
    </div>
  );
}
