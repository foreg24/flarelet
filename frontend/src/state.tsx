// App-wide state: hash routing, session (Firebase accounts / local guests), the shared
// area of interest (AOI) and date range used by every map and analysis, theme, and data hooks.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { api } from "./api";
import { deleteKit, loadProfile, myKits, saveKit, signOut } from "./account";
import { auth } from "./firebase";
import { aoiFromBBox, aoiFromRing, boxAround, type Aoi } from "./geo";
import type { BBox, CalendarResponse, ForecastResponse, Hotspots, Status } from "./types";

// ---------- routing (hash based: works on any static host) ----------

export type Route =
  | "landing" | "overview" | "map" | "calendar" | "forecast" | "analysis"
  | "kit" | "kit-register" | "alerts" | "account"
  | "ops" | "ops-fires" | "ops-risk" | "ops-incidents" | "ops-alerts" | "ops-reports" | "ops-access"
  | "admin" | "about" | "explorer";

const ROUTES: Route[] = ["landing", "overview", "map", "calendar", "forecast", "analysis", "kit", "kit-register",
  "alerts", "account", "ops", "ops-fires", "ops-risk", "ops-incidents", "ops-alerts", "ops-reports", "ops-access",
  "admin", "about", "explorer"];

function parse(): Route {
  const r = window.location.hash.replace(/^#\/?/, "").split("?")[0];
  if (r === "emergency") return "ops"; // old links
  return ROUTES.includes(r as Route) ? (r as Route) : "landing";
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

export function load<T>(key: string, fallback: T): T {
  try {
    const v = localStorage.getItem(key);
    return v ? (JSON.parse(v) as T) : fallback;
  } catch { return fallback; }
}

export function save(key: string, value: unknown) {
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

/** Large areas for emergency operations (forecast + recent hotspots). */
export const OPS_AREAS: Region[] = [
  { id: "south-america", name: "South America", country: "Brazil · Colombia", bbox: [-82, -34, -34, 13] },
  { id: "north-america", name: "North America", country: "USA · Mexico", bbox: [-125, 14, -66, 50] },
  { id: "australia", name: "Australia", country: "Australia", bbox: [112, -44, 154, -10] },
];

/** Countries with a full historical record in the dataset (others only have recent global NRT data). */
export const COVERED: BBox[] = [
  [-74, -33.8, -34.8, 5.3], [-79.1, -4.3, -66.8, 12.5], [-118.5, 14.5, -86.7, 32.8], [-125, 24.5, -66.9, 49.5],
  [-170, 51, -130, 71.5], [112.9, -43.7, 153.7, -10.6],
];
export const hasHistory = (b: BBox) => COVERED.some((c) => b[0] < c[2] && b[2] > c[0] && b[1] < c[3] && b[3] > c[1]);

export const regionAoi = (r: Region): Aoi => aoiFromBBox(r.id, `${r.name}, ${r.country}`, "preset", r.bbox);
export const DEFAULT_AOI = regionAoi(REGIONS[0]);
const GEO_KM = 150; // half-width of the box drawn around the user's location

// ---------- dates ----------

export type RangePreset = "day" | "week" | "month" | "year" | "custom";
export interface DateRange { preset: RangePreset; start: string; end: string }
const PRESET_DAYS: Record<Exclude<RangePreset, "custom">, number> = { day: 1, week: 7, month: 30, year: 365 };

export const todayIso = () => new Date().toISOString().slice(0, 10);

export function addDaysIso(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function presetRange(preset: Exclude<RangePreset, "custom">, end: string): DateRange {
  return { preset, start: addDaysIso(end, -(PRESET_DAYS[preset] - 1)), end };
}

// ---------- session ----------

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

export type GeoStatus = "idle" | "pending" | "granted" | "denied" | "unavailable";
export type Theme = "dark" | "light";

interface AppState {
  session: Session | null;
  setSession: (s: Session | null) => void;
  kit: Kit | null;
  setKit: (k: Kit | null) => Promise<void>;
  authReady: boolean;
  refreshSession: () => Promise<void>;
  status: Status | null;
  statusError: string | null;
  /** First and last day with data. */
  coverage: { first: string; last: string };
  // shared area of interest
  aoi: Aoi;
  setAoi: (a: Aoi) => void;
  resetAoi: () => void;
  locate: () => void;
  geo: GeoStatus;
  myLocation: [number, number] | null;
  // shared date range
  range: DateRange;
  setRange: (r: DateRange) => void;
  setPreset: (p: Exclude<RangePreset, "custom">) => void;
  // ui
  theme: Theme;
  setTheme: (t: Theme) => void;
  collapsed: boolean;
  setCollapsed: (c: boolean) => void;
}

const Ctx = createContext<AppState | null>(null);

type SavedAoi = { kind: "geolocation" } | { kind: "aoi"; aoi: Aoi };

export function AppProvider({ children }: { children: ReactNode }) {
  // --- session ---
  const [session, setSessionState] = useState<Session | null>(() => {
    const s = load<Session | null>("flarelet-session", null);
    return s?.role === "guest" ? s : null; // accounts come back through Firebase below
  });
  const [kit, setKitState] = useState<Kit | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const syncUser = useCallback(async (user: typeof auth.currentUser) => {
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
  }, []);
  useEffect(() => onAuthStateChanged(auth, syncUser), [syncUser]);

  // --- data status ---
  const [status, setStatus] = useState<Status | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);
  useEffect(() => { api.status().then(setStatus).catch((e) => setStatusError(e.message)); }, []);
  const coverage = useMemo(() => {
    const r = status?.datasets.real;
    const today = todayIso();
    return { first: r?.first ?? "2000-11-01", last: r?.last && r.last < today ? r.last : today };
  }, [status]);

  // --- area of interest ---
  const saved = useRef(load<SavedAoi | null>("flarelet-aoi", null));
  const [aoi, setAoiState] = useState<Aoi>(() => (saved.current?.kind === "aoi" ? saved.current.aoi : DEFAULT_AOI));
  const [geo, setGeo] = useState<GeoStatus>("idle");
  const [myLocation, setMyLocation] = useState<[number, number] | null>(null);

  const setAoi = useCallback((a: Aoi) => {
    setAoiState(a);
    // Never store precise location: a geolocated area is re-requested on the next visit instead.
    save("flarelet-aoi", a.source === "geolocation" ? { kind: "geolocation" } : { kind: "aoi", aoi: a });
  }, []);

  const locate = useCallback((initial = false) => {
    if (!("geolocation" in navigator)) { setGeo("unavailable"); return; }
    if (initial && load("flarelet-geo-denied", false)) { setGeo("denied"); return; }
    setGeo("pending");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { longitude: lon, latitude: lat } = pos.coords;
        setMyLocation([lon, lat]);
        setGeo("granted");
        save("flarelet-geo-denied", null);
        setAoi(aoiFromBBox("my-location", "Around your location", "geolocation", boxAround(lon, lat, GEO_KM)));
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) { setGeo("denied"); save("flarelet-geo-denied", true); }
        else setGeo("unavailable");
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 600000 },
    );
  }, [setAoi]);

  // First visit (or a geolocated area last time): ask for the location once; the default area stays meanwhile.
  useEffect(() => {
    if (!saved.current || saved.current.kind === "geolocation") locate(true);
  }, [locate]);

  // --- date range: last 7 days on entry, ending on the last day with data ---
  const [range, setRangeState] = useState<DateRange>(() => presetRange("week", todayIso()));
  const touched = useRef(false);
  useEffect(() => {
    if (!touched.current && status) setRangeState(presetRange("week", coverage.last));
  }, [status, coverage.last]);
  const clamp = useCallback((d: string) => (d < coverage.first ? coverage.first : d > coverage.last ? coverage.last : d), [coverage]);
  const setRange = useCallback((r: DateRange) => {
    touched.current = true;
    const start = clamp(r.start), end = clamp(r.end);
    setRangeState({ ...r, start: start <= end ? start : end, end });
  }, [clamp]);
  const setPreset = useCallback((p: Exclude<RangePreset, "custom">) => setRange(presetRange(p, coverage.last)), [setRange, coverage.last]);

  // --- ui ---
  const [theme, setThemeState] = useState<Theme>(() => load<Theme>("flarelet-theme-v2", "dark"));
  const [collapsed, setCollapsedState] = useState<boolean>(() => load("flarelet-side-collapsed", false));

  const value = useMemo<AppState>(() => ({
    session,
    setSession: (s) => {
      if (!s && auth.currentUser) signOut();
      setSessionState(s);
      save("flarelet-session", s?.role === "guest" ? s : null);
    },
    kit,
    setKit: async (k) => {
      if (k && session?.uid) await saveKit(session.uid, k);
      if (!k && kit && session?.uid) await deleteKit(kit.id);
      setKitState(k);
    },
    authReady,
    refreshSession: () => syncUser(auth.currentUser),
    status, statusError, coverage,
    aoi, setAoi,
    resetAoi: () => setAoi(DEFAULT_AOI),
    locate: () => { save("flarelet-geo-denied", null); locate(false); },
    geo, myLocation,
    range, setRange, setPreset,
    theme, setTheme: (t) => { setThemeState(t); save("flarelet-theme-v2", t); },
    collapsed, setCollapsed: (c) => { setCollapsedState(c); save("flarelet-side-collapsed", c); },
  }), [session, kit, authReady, syncUser, status, statusError, coverage, aoi, setAoi, locate, geo, myLocation,
    range, setRange, setPreset, theme, collapsed]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useApp(): AppState {
  const v = useContext(Ctx);
  if (!v) throw new Error("useApp outside AppProvider");
  return v;
}

export { aoiFromBBox, aoiFromRing };

// ---------- data hooks ----------

export interface Async<T> { data: T | null; loading: boolean; error: string | null }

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

/** Last day with data in the real dataset. */
export function useLastDay(): string {
  return useApp().coverage.last;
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
  const key = status && bbox && start && end ? `hs:${bbox.join(",")}:${start}:${end}:${limit}` : null;
  return useAsync(key, (signal) => api.hotspots("real", bbox!, start, end, "n", limit, signal));
}
