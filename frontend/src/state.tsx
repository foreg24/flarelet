// App-wide state for the redesigned UI: hash routing, the demo session (role),
// the selected region, and data hooks shared by the pages.
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { api } from "./api";
import { loadProfile, myKits, saveKit, signOut } from "./account";
import { auth } from "./firebase";
import type { BBox, CalendarResponse, ForecastResponse, Hotspots, Status } from "./types";

// ---------- routing (hash based: works on any static host) ----------

export type Route =
  | "landing" | "overview" | "map" | "forecast" | "analysis" | "kit" | "kit-register"
  | "emergency" | "ops-access" | "calendar" | "admin" | "about" | "explorer";

const ROUTES: Route[] = ["landing", "overview", "map", "forecast", "analysis", "kit", "kit-register",
  "emergency", "ops-access", "calendar", "admin", "about", "explorer"];

function parse(): Route {
  const r = window.location.hash.replace(/^#\/?/, "").split("?")[0] as Route;
  return ROUTES.includes(r) ? r : "landing";
}

export function useRoute(): Route {
  const [route, setRoute] = useState<Route>(parse);
  useEffect(() => {
    const on = () => { setRoute(parse()); window.scrollTo(0, 0); };
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);
  return route;
}

export const go = (r: Route) => { window.location.hash = `/${r}`; };
export const href = (r: Route) => `#/${r}`;

// ---------- browser storage (never required to work) ----------

function load<T>(key: string, fallback: T): T {
  try {
    const v = localStorage.getItem(key);
    return v ? (JSON.parse(v) as T) : fallback;
  } catch { return fallback; }
}

function save(key: string, value: unknown) {
  try {
    if (value == null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch { /* private mode etc. */ }
}

// ---------- regions ----------

export interface Region { id: string; name: string; country: string; bbox: BBox }

/** Areas with full real history (the five countries loaded from FIRMS). */
export const REGIONS: Region[] = [
  { id: "rondonia", name: "Amazon – Rondônia", country: "Brazil", bbox: [-66, -13.7, -60, -7.9] },
  { id: "mato-grosso", name: "Mato Grosso", country: "Brazil", bbox: [-61.6, -18, -50.2, -7.3] },
  { id: "orinoquia", name: "Orinoquía", country: "Colombia", bbox: [-73.5, 3, -67.5, 7.5] },
  { id: "south-mexico", name: "Southern Mexico", country: "Mexico", bbox: [-105, 16, -95, 22] },
  { id: "california", name: "California", country: "USA", bbox: [-124.5, 32.5, -114, 42] },
  { id: "nsw", name: "New South Wales", country: "Australia", bbox: [141, -37.6, 153.7, -28.1] },
  { id: "north-australia", name: "Northern Territory", country: "Australia", bbox: [129, -18, 138, -11] },
];

/** Large areas for the emergency view (forecast + last-24h hotspots only). */
export const OPS_AREAS: Region[] = [
  { id: "south-america", name: "South America", country: "Brazil · Colombia", bbox: [-82, -34, -34, 13] },
  { id: "north-america", name: "North America", country: "USA · Mexico", bbox: [-125, 14, -66, 50] },
  { id: "australia", name: "Australia", country: "Australia", bbox: [112, -44, 154, -10] },
];

// ---------- session (demo only: nothing leaves the browser) ----------

export type Role = "guest" | "kit" | "emergency";

/** Guests live only in this browser; kit owners and emergency services are Firebase accounts (uid set). */
export interface Session { role: Role; name: string; email?: string; uid?: string; admin?: boolean; verified?: boolean }

export interface Kit {
  id: string;
  nickname: string;
  owner: string;
  email: string;
  lat: number;
  lon: number;
  areaName: string;
  useCase: "citizen" | "research" | "emergency";
  alerts: { fire: boolean; high: boolean; system: boolean };
  registered: string;
}

/** Default demo kit so "My Kit" works before anyone registers one. */
export const DEMO_KIT: Kit = {
  id: "FLK-2026-0042", nickname: "Rondônia Field Kit", owner: "Demo user", email: "demo@flarelet.app",
  lat: -10.88, lon: -61.95, areaName: "Ji-Paraná, Rondônia, Brazil", useCase: "research",
  alerts: { fire: true, high: true, system: false }, registered: "2026-11-14",
};

interface AppState {
  session: Session | null;
  setSession: (s: Session | null) => void;
  region: Region;
  setRegion: (r: Region) => void;
  kit: Kit | null;
  setKit: (k: Kit | null) => Promise<void>;
  /** False until Firebase has said whether someone is signed in. */
  authReady: boolean;
  /** Re-read the signed-in profile (after creating an account, its profile is written a moment later). */
  refreshSession: () => Promise<void>;
  status: Status | null;
  statusError: string | null;
}

const Ctx = createContext<AppState | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [session, setSessionState] = useState<Session | null>(() => {
    const s = load<Session | null>("flarelet-session", null);
    return s?.role === "guest" ? s : null; // accounts come back through Firebase below
  });
  const [regionId, setRegionId] = useState<string>(() => load("flarelet-region", REGIONS[0].id));
  const [kit, setKitState] = useState<Kit | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const syncUser = async (user: typeof auth.currentUser) => {
    if (user) {
      try {
        const p = await loadProfile(user);
        setSessionState({ role: p.role, name: p.name, email: p.email, uid: p.uid, admin: p.admin, verified: p.verified });
        setKitState((await myKits(p.uid))[0] ?? null);
      } catch {
        setSessionState({ role: "kit", name: user.email ?? "User", email: user.email ?? undefined, uid: user.uid });
      }
    } else {
      setSessionState((s) => (s?.role === "guest" ? s : null));
      setKitState(null);
    }
    setAuthReady(true);
  };
  useEffect(() => onAuthStateChanged(auth, syncUser), []);
  const [status, setStatus] = useState<Status | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);

  useEffect(() => {
    api.status().then(setStatus).catch((e) => setStatusError(e.message));
  }, []);

  const value = useMemo<AppState>(() => ({
    session,
    setSession: (s) => {
      if (!s && auth.currentUser) signOut();
      setSessionState(s);
      save("flarelet-session", s?.role === "guest" ? s : null);
    },
    region: REGIONS.find((r) => r.id === regionId) ?? REGIONS[0],
    setRegion: (r) => { setRegionId(r.id); save("flarelet-region", r.id); },
    kit,
    setKit: async (k) => {
      if (k && session?.uid) await saveKit(session.uid, k);
      setKitState(k);
    },
    authReady,
    refreshSession: () => syncUser(auth.currentUser),
    status,
    statusError,
  }), [session, regionId, kit, authReady, status, statusError]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useApp(): AppState {
  const v = useContext(Ctx);
  if (!v) throw new Error("useApp outside AppProvider");
  return v;
}

// ---------- data hooks ----------

interface Async<T> { data: T | null; loading: boolean; error: string | null }

function useAsync<T>(key: string | null, fn: (signal: AbortSignal) => Promise<T>): Async<T> {
  const [state, setState] = useState<Async<T>>({ data: null, loading: !!key, error: null });
  useEffect(() => {
    if (!key) { setState({ data: null, loading: false, error: null }); return; }
    const ctrl = new AbortController();
    setState((s) => ({ data: s.data, loading: true, error: null }));
    fn(ctrl.signal)
      .then((data) => setState({ data, loading: false, error: null }))
      .catch((e) => { if (e.name !== "AbortError") setState({ data: null, loading: false, error: e.message }); });
    return () => ctrl.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return state;
}

/** Last day with data in the real dataset (UTC ISO), falling back to today. */
export function useLastDay(): string {
  const { status } = useApp();
  return status?.datasets.real.last ?? new Date().toISOString().slice(0, 10);
}

export function useCalendar(bbox: BBox | null): Async<CalendarResponse> {
  const { status } = useApp();
  const key = status && bbox ? `cal:${bbox.join(",")}` : null;
  return useAsync(key, (signal) => api.calendar({ dataset: "real", bbox: bbox!, reference: "VIIRS", minConf: "n" }, signal));
}

export function useForecast(bbox: BBox | null): Async<ForecastResponse> {
  const key = bbox ? `fc:${bbox.join(",")}` : null;
  return useAsync(key, (signal) => api.forecast(bbox!, signal));
}

export function useHotspots(bbox: BBox | null, start: string, end: string, limit = 6000): Async<Hotspots> {
  const { status } = useApp();
  const key = status && bbox ? `hs:${bbox.join(",")}:${start}:${end}:${limit}` : null;
  return useAsync(key, (signal) => api.hotspots("real", bbox!, start, end, "n", limit, signal));
}

export function addDaysIso(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
