import { useCallback, useEffect, useMemo, useState } from "react";
import { api, type CalendarParams } from "./api";
import { dailyPoints, smooth } from "./charts/options";
import {
  CalendarCard, ForecastCard, HarmonizationCard, InsightsCard, MethodCard, SeasonTimingCard, SeasonalCard, SummaryCard,
} from "./components/Cards";
import { MapPanel } from "./components/MapPanel";
import { Header, PRESETS, Sidebar, type Filters, type View } from "./components/Shell";
import { MONTHS } from "./format";
import { buildInsights, periodRange, periodVsBaseline } from "./insights";
import { useTheme } from "./theme";
import type { BBox, CalendarResponse, ForecastResponse, Hotspots, Status } from "./types";

const today = new Date();
const DEFAULTS: Filters = {
  bbox: PRESETS[0].bbox, dataset: "demo", reference: "VIIRS", minConf: "n", baseline: null,
  year: today.getUTCFullYear(), period: "year", month: today.getUTCMonth() + 1,
};
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

export default function App() {
  const [theme, toggleTheme] = useTheme();
  const [status, setStatus] = useState<Status | null>(null);
  const [view, setView] = useState<View>("home");
  const [applied, setApplied] = useState<Filters>(DEFAULTS);
  const [draft, setDraft] = useState<Filters>(DEFAULTS);
  const [res, setRes] = useState<CalendarResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [viewport, setViewport] = useState<BBox | null>(null);
  const [mapHotspots, setMapHotspots] = useState<Hotspots | null>(null);
  const [aoiHotspots, setAoiHotspots] = useState<Hotspots | null>(null);
  const [drawing, setDrawing] = useState(false);
  const [focus, setFocus] = useState<{ key: number; bbox?: BBox; center?: [number, number] }>({ key: 0 });
  const [fetching, setFetching] = useState(false);
  const [forecast, setForecast] = useState<ForecastResponse | null>(null);

  useEffect(() => {
    api.status().then((s) => {
      setStatus(s);
      // Real data becomes the default once it has enough history for a climatology.
      const real = s.datasets.real;
      const span = real.first && real.last ? (Date.parse(real.last) - Date.parse(real.first)) / 3.156e10 : 0;
      if (real.available && span >= 3) {
        // Start on a region with full history; the data extent includes global NRT files (the whole world).
        const start = PRESETS.find((p) => p.name.startsWith("Amazon"))?.bbox ?? DEFAULTS.bbox;
        const f = { ...DEFAULTS, dataset: "real" as const, bbox: start };
        setFocus((x) => ({ key: x.key + 1, bbox: start }));
        setApplied(f); setDraft(f);
      }
    }).catch((e) => setError(`Cannot reach the API (${e.message}). Is the backend running on port 8000?`));
  }, []);

  // Analysis for the area of interest.
  const params: CalendarParams = useMemo(() => ({
    dataset: applied.dataset, bbox: applied.bbox, reference: applied.reference, minConf: applied.minConf, baseline: applied.baseline,
  }), [applied.dataset, applied.bbox, applied.reference, applied.minConf, applied.baseline]);

  useEffect(() => {
    if (!status) return;
    const ctrl = new AbortController();
    setLoading(true);
    api.calendar(params, ctrl.signal)
      .then((r) => {
        setRes(r); setError(null);
        const years = r.annual.map((a) => a.year);
        const fix = (f: Filters) => (years.includes(f.year) ? f : { ...f, year: years[years.length - 1] });
        setApplied(fix); setDraft(fix);
      })
      .catch((e) => { if (e.name !== "AbortError") setError(e.message); })
      .finally(() => { if (!ctrl.signal.aborted) setLoading(false); });
    return () => ctrl.abort();
  }, [params, status]);

  const [start, end] = periodRange(applied.period, applied.year, applied.month, res);
  const periodLabel = applied.period === "all" ? "All years"
    : applied.period === "month" ? `${MONTHS[applied.month - 1]} ${applied.year}` : String(applied.year);

  // Hotspots in the visible map area (debounced while panning).
  useEffect(() => {
    if (!status || !viewport) return;
    const ctrl = new AbortController();
    const t = setTimeout(() => {
      api.hotspots(applied.dataset, viewport, start, end, applied.minConf, 8000, ctrl.signal).then(setMapHotspots).catch(() => {});
    }, 250);
    return () => { clearTimeout(t); ctrl.abort(); };
  }, [status, viewport, applied.dataset, applied.minConf, start, end]);

  // Hotspots inside the area of interest (summary + "most affected zone").
  useEffect(() => {
    if (!status) return;
    const ctrl = new AbortController();
    api.hotspots(applied.dataset, applied.bbox, start, end, applied.minConf, 4000, ctrl.signal).then(setAoiHotspots).catch(() => {});
    return () => ctrl.abort();
  }, [status, applied.dataset, applied.bbox, applied.minConf, start, end]);

  // Model forecast (real data only).
  useEffect(() => {
    setForecast(null);
    if (!status || applied.dataset !== "real") return;
    const ctrl = new AbortController();
    api.forecast(applied.bbox, ctrl.signal).then(setForecast).catch(() => {});
    return () => ctrl.abort();
  }, [status, applied.dataset, applied.bbox]);

  const points = useMemo(() => (res ? dailyPoints(res) : []), [res]);
  const smoothed = useMemo(() => smooth(points), [points]);
  const dailyMax = useMemo(() => {
    const v = points.map((p) => p.value ?? 0).filter((x) => x > 0).sort((a, b) => a - b);
    return v.length ? v[Math.floor(0.99 * (v.length - 1))] : 1;
  }, [points]);
  const insights = useMemo(() => (res ? buildInsights(res, applied.year, aoiHotspots) : []), [res, applied.year, aoiHotspots]);
  const change = useMemo(() => (res ? periodVsBaseline(points, res, applied.period, applied.year, applied.month) : null),
    [res, points, applied.period, applied.year, applied.month]);
  const years = res?.annual.map((a) => a.year) ?? [applied.year];

  const setYear = (year: number) => { setApplied((f) => ({ ...f, year })); setDraft((f) => ({ ...f, year })); };
  const showMonth = (year: number, month: number) => {
    const patch = { year, month, period: "month" as const };
    setApplied((f) => ({ ...f, ...patch })); setDraft((f) => ({ ...f, ...patch }));
  };
  const ensureMap = () => { if (view !== "home" && view !== "map") setView("home"); };

  const onDrawDone = useCallback((b: BBox | null) => {
    setDrawing(false);
    if (b) setDraft((f) => ({ ...f, bbox: b }));
  }, []);

  function apply() {
    if (!same(draft.bbox, applied.bbox)) setFocus((f) => ({ key: f.key + 1, bbox: draft.bbox }));
    setApplied(draft);
  }

  async function fetchRecent() {
    setFetching(true);
    try {
      const r = await api.ingestRecent(applied.bbox);
      const added = Object.values(r.inserted).reduce<number>((a, v) => a + (typeof v === "number" ? v : 0), 0);
      alert(`Imported ${added.toLocaleString("en-US")} new detections via ${r.method}.`);
      setStatus(await api.status());
      setApplied((f) => ({ ...f, dataset: "real" })); setDraft((f) => ({ ...f, dataset: "real" }));
    } catch (e) {
      alert((e as Error).message);
    } finally {
      setFetching(false);
    }
  }

  const map = (tall = false) => (
    <MapPanel aoi={draft.bbox} hotspots={mapHotspots} theme={theme} drawing={drawing} onDrawDone={onDrawDone}
      onViewportChange={setViewport} focus={focus} tall={tall} periodLabel={periodLabel}
      title="Global Burning Activity" subtitle="Explore fire hotspots and patterns across the world" />
  );

  return (
    <>
      <Header dark={theme.dark} onToggleTheme={toggleTheme} alerts={insights.filter((i) => i.tone === "warning")} />
      <div className="shell">
        <Sidebar
          view={view} onView={setView} draft={draft} setDraft={setDraft} dirty={!same(draft, applied)}
          onApply={apply} onReset={() => { setDraft({ ...DEFAULTS, year: years[years.length - 1] }); }}
          drawing={drawing} onDraw={() => { ensureMap(); setDrawing((d) => !d); }}
          onZoomToArea={() => { ensureMap(); setFocus((f) => ({ key: f.key + 1, bbox: draft.bbox })); }}
          years={years} completeYears={res?.years.complete ?? []} status={status}
          csv={{ monthly: api.csvUrl(params, "monthly"), daily: api.csvUrl(params, "daily") }}
          onFetchRecent={fetchRecent} fetching={fetching}
        />

        <main className="stack" style={{ minWidth: 0 }}>
          {error && <div className="banner error"><strong>Error:</strong> {error}</div>}
          {applied.dataset === "demo" && (
            <div className="banner"><strong>Demo mode:</strong> synthetic detections to demonstrate the method — not real fires. Choose “NASA FIRMS” in Dataset for real data.</div>
          )}
          {res && res.notes.length > 0 && <div className="banner"><ul className="notes">{res.notes.map((n) => <li key={n}>{n}</li>)}</ul></div>}

          {view === "home" && (
            <div className={`home${loading ? " loading" : ""}`}>
              <div className="area-map" style={{ display: "flex", flexDirection: "column" }}>{map()}</div>
              {res && (
                <>
                  <SummaryCard className="area-summary" res={res} aoiHotspots={aoiHotspots} change={change} bbox={applied.bbox} periodLabel={periodLabel} />
                  <InsightsCard className="area-insights" insights={insights}
                    onFlyTo={(c) => setFocus((f) => ({ key: f.key + 1, center: c }))} />
                  <CalendarCard className="area-cal" res={res} points={points} year={applied.year} years={years} onYear={setYear}
                    dailyMax={dailyMax} theme={theme} onMonthClick={showMonth} />
                  <SeasonalCard className="area-season" res={res} points={points} smoothed={smoothed} year={applied.year} theme={theme} />
                  <HarmonizationCard className="area-harm" res={res} year={applied.year} theme={theme} />
                  <ForecastCard className="area-promo" forecast={forecast} />
                </>
              )}
            </div>
          )}

          {view === "map" && map(true)}

          {view === "calendar" && res && (
            <div className={`stack${loading ? " loading" : ""}`}>
              <CalendarCard res={res} points={points} year={applied.year} years={years} onYear={setYear}
                dailyMax={dailyMax} theme={theme} onMonthClick={showMonth} />
              <CalendarCard res={res} points={points} year={applied.year} years={years} onYear={setYear}
                dailyMax={dailyMax} theme={theme} onMonthClick={showMonth} defaultMode="month" />
              <SeasonTimingCard res={res} year={applied.year} theme={theme} />
            </div>
          )}

          {view === "analytics" && res && (
            <div className={`stack${loading ? " loading" : ""}`}>
              <SeasonalCard res={res} points={points} smoothed={smoothed} year={applied.year} theme={theme} height={320} />
              <HarmonizationCard res={res} year={applied.year} theme={theme} detailed />
              <HarmonizationCard res={res} year={applied.year} theme={theme} title={`Raw vs. harmonized by month — ${applied.year}`} />
              <SeasonTimingCard res={res} year={applied.year} theme={theme} />
            </div>
          )}

          {view === "about" && <MethodCard res={res} />}
        </main>
      </div>
    </>
  );
}
