import { useState, type ReactNode } from "react";
import {
  Bell, CalendarDays, ChartColumn, ChevronsLeft, ChevronsRight, FileText, Flame, Home, LayoutDashboard, LogIn, LogOut,
  Map as MapIcon, Menu, Moon, ShieldCheck, Siren, Sun, TrendingUp, TriangleAlert, User, Layers, X, Info,
} from "lucide-react";
import { resendVerification } from "../account";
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
      { route: "account", label: "Account", icon: User },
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
    <a className="ds-brand" href={href("landing")} aria-label="Flarelet home">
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
  const { session, setSession, statusError, theme, setTheme, collapsed, setCollapsed } = useApp();
  const role: Role = session?.role ?? "guest";
  const [drawer, setDrawer] = useState(false);
  const [mobileNav, setMobileNav] = useState(false);
  const [sent, setSent] = useState(false);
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
        <div className="ds-side-foot">
          <nav className="ds-nav">
            <a href={href("about")} className={route === "about" ? "active" : ""} title={collapsed ? "About" : undefined}><Info /><span>About</span></a>
            <button onClick={() => setTheme(theme === "dark" ? "light" : "dark")} title={collapsed ? "Theme" : undefined}>
              {theme === "dark" ? <Sun /> : <Moon />}<span>{theme === "dark" ? "Light mode" : "Dark mode"}</span>
            </button>
          </nav>
          <div className="ds-user">
            <span className="ds-avatar">{initials}</span>
            <div className="ds-user-meta"><b>{session?.name ?? "Guest"}</b><span>{ROLE_LABEL[role]}</span></div>
            <span className="spacer" />
            {signedIn ? (
              <button className="btn icon ghost hide-c" onClick={() => { setSession(null); go("landing"); }} aria-label="Sign out" title="Sign out"><LogOut /></button>
            ) : (
              <a className="btn sm primary hide-c" href={href("landing")} onClick={() => setSession(null)}><LogIn /> Sign in</a>
            )}
          </div>
        </div>
      </aside>
      {mobileNav && <div className="scrim" style={{ zIndex: 61 }} onClick={() => setMobileNav(false)} />}

      <div className="ds-main">
        <div className="ds-mobile-bar">
          <button className="btn icon ghost" onClick={() => setMobileNav(true)} aria-label="Open menu"><Menu /></button>
          <Brand />
          <span className="spacer" />
          <button className="btn icon ghost" style={{ position: "relative" }} onClick={() => setDrawer(true)} aria-label={`Notifications (${unread} unread)`}>
            <Bell />{unread > 0 && <span className="badge">{unread}</span>}
          </button>
        </div>
        <header className="ds-top">
          <h1>{title}</h1>
          <div className="ds-top-actions">
            {actions}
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
      {drawer && <Notifications onClose={() => setDrawer(false)} n={notifications} />}
    </div>
  );
}
