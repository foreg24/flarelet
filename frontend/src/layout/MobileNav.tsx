// Phone navigation: an iOS-style floating Liquid Glass tab bar plus a "More" sheet with the rest of the app.
import { useState } from "react";
import { GlassNav, GlassSheet, haptic } from "@zakisheriff/liquid-glass";
import "@zakisheriff/liquid-glass/styles.css";
import {
  Accessibility, Bell, Gamepad2, CalendarDays, ChartColumn, Ellipsis, FileText, Flame, Home, Info, Layers, LayoutDashboard, LogIn, LogOut,
  Map as MapIcon, Moon, Settings, Share2, X, ShieldCheck, Siren, Sun, TrendingUp, TriangleAlert, User,
} from "lucide-react";
import { LangSelect } from "../components/LangSelect";
import { InstallApp } from "../components/InstallApp";
import { go, href, useApp, type Role, type Route } from "../state";

type Item = { route: Route; label: string; icon: typeof Home };

const TABS: Record<Role, Item[]> = {
  guest: [
    { route: "overview", label: "Overview", icon: Home }, { route: "map", label: "Map", icon: MapIcon },
    { route: "calendar", label: "Calendar", icon: CalendarDays }, { route: "forecast", label: "Forecast", icon: TrendingUp },
  ],
  kit: [
    { route: "overview", label: "Overview", icon: Home }, { route: "map", label: "Map", icon: MapIcon },
    { route: "forecast", label: "Forecast", icon: TrendingUp }, { route: "kit", label: "My Kit", icon: Layers },
  ],
  emergency: [
    { route: "ops", label: "Operations", icon: LayoutDashboard }, { route: "ops-fires", label: "Active fires", icon: Flame },
    { route: "ops-risk", label: "Extreme risk", icon: TriangleAlert }, { route: "map", label: "Map", icon: MapIcon },
  ],
};

const MORE: Record<Role, Item[]> = {
  guest: [{ route: "analysis", label: "Analysis", icon: ChartColumn }],
  kit: [{ route: "calendar", label: "Calendar", icon: CalendarDays }, { route: "analysis", label: "Analysis", icon: ChartColumn },
    { route: "alerts", label: "Alerts", icon: Bell }],
  emergency: [{ route: "ops-incidents", label: "Incidents", icon: Siren }, { route: "ops-alerts", label: "Alerts", icon: Bell },
    { route: "ops-reports", label: "Reports", icon: FileText }],
};

export function MobileNav({ route }: { route: Route }) {
  const { session, setSession, theme, setTheme } = useApp();
  const role: Role = session?.role ?? "guest";
  const [more, setMore] = useState(false);
  const tabs = TABS[role];
  const i = tabs.findIndex((t) => t.route === route);
  const active = i >= 0 ? i : tabs.length;   // anything else lives under "More"
  const close = (r?: Route) => { setMore(false); if (r) go(r); };

  return (
    <>
      <div className="tabbar">
        <GlassNav aria-label="Main" activeIndex={more ? tabs.length : active} intensity={6}
          items={[...tabs.map((t) => ({ label: t.label, icon: <t.icon size={22} /> })), { label: "More", icon: <Ellipsis size={22} /> }]}
          onChange={(n) => { haptic(); if (n === tabs.length) setMore(true); else go(tabs[n].route); }} />
      </div>
      <GlassSheet open={more} onClose={() => setMore(false)} aria-label="More"
        container={typeof document !== "undefined" ? document.querySelector<HTMLElement>(".ds") : null}>
        <div className="more-sheet">
          <div className="more-user">
            <button className="btn icon ghost more-close" onClick={() => setMore(false)} aria-label="Close"><X /></button>
            <span className="ds-avatar">{(session?.name ?? "G").split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase()}</span>
            <div><b>{session?.name ?? "Guest"}</b><span>{session?.email ?? "Not signed in"}</span></div>
          </div>
          <nav className="more-list">
            <a href="/juego/" onClick={() => close()}><Gamepad2 /> Play Rancho Guardián</a>
            {MORE[role].map((m) => <a key={m.route} href={href(m.route)} onClick={() => close()} className={route === m.route ? "on" : ""}><m.icon /> {m.label}</a>)}
            {session?.uid && <a href={href("settings")} onClick={() => close()} className={route === "settings" ? "on" : ""}><Settings /> Settings</a>}
            <a href={href("settings")} onClick={() => close()}><Accessibility /> Accessibility</a>
            {session?.uid && role !== "emergency" && <a href={href("ops-access")} onClick={() => close()}><Siren /> Emergency organisation</a>}
            {session?.admin && <a href={href("admin")} onClick={() => close()}><ShieldCheck /> Admin</a>}
            <a href={href("about")} onClick={() => close()}><Info /> About</a>
            {typeof navigator !== "undefined" && "share" in navigator && (
              <a href="/" onClick={(e) => { e.preventDefault(); navigator.share({ title: "Flarelet", text: "Wildfire intelligence from 25 years of NASA satellite data", url: "https://flarelet.vercel.app/" }).catch(() => {}); }}><Share2 /> Share Flarelet</a>
            )}
          </nav>
          <div className="more-row">
            <LangSelect />
            <button className="btn" onClick={() => setTheme(theme === "dark" ? "light" : "dark")}>{theme === "dark" ? <Sun /> : <Moon />} {theme === "dark" ? "Light mode" : "Dark mode"}</button>
            <InstallApp />
          </div>
          <div className="more-row">
            {session?.uid
              ? <button className="btn block danger" onClick={() => { setSession(null); close("home"); }}><LogOut /> Sign out</button>
              : <><button className="btn primary" onClick={() => { setMore(false); go("signin", route); }}><LogIn /> Sign in</button>
                  <button className="btn" onClick={() => { setMore(false); go("signup", route); }}><User /> Create account</button></>}
          </div>
          <div className="faint more-legal"><a href={href("privacy")} onClick={() => close()}>Privacy</a> · <a href={href("terms")} onClick={() => close()}>Terms</a></div>
        </div>
      </GlassSheet>
    </>
  );
}
