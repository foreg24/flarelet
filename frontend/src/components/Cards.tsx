import { useMemo, useState } from "react";
import {
  AlertTriangle, CalendarDays, ChartSpline, ChevronLeft, ChevronRight, Clock, Flame, Globe, Layers, Leaf,
  Network, Search, TrendingDown, TrendingUp,
} from "lucide-react";
import {
  annualOption, climatologyOption, dailyCalendarOption, harmMonthlyOption, ratioOption, seasonsOption,
  yearMonthOption, type DailyPoint,
} from "../charts/options";
import { CATEGORY, MONTHS, compact, fmt, longDate, pct } from "../format";
import { bboxAreaKm2, type Insight } from "../insights";
import type { Theme } from "../theme";
import type { BBox, CalendarResponse, ForecastResponse, Hotspots } from "../types";
import { ChartCard, DataTable, Segmented } from "./ChartCard";
import { EChart } from "./EChart";

// ---------- Summary ----------

export function SummaryCard({ res, aoiHotspots, change, bbox, periodLabel, className }: {
  res: CalendarResponse; aoiHotspots: Hotspots | null; change: { ratio: number; label: string } | null;
  bbox: BBox; periodLabel: string; className?: string;
}) {
  const total = Object.values(res.raw_detections).reduce((a, b) => a + b, 0);
  const area = bboxAreaKm2(bbox);
  const up = change && change.ratio >= 1;
  return (
    <section className={`card ${className ?? ""}`}>
      <div className="panel-head">
        <h2><Flame size={18} color="var(--accent-2)" /> Area summary</h2>
        <span className="year-pill">{periodLabel}</span>
      </div>
      <div className="stat-grid">
        <div className="stat">
          <Flame size={18} className="ico" />
          <div>
            <div className="v">{aoiHotspots ? compact(aoiHotspots.total) : "–"}</div>
            <div className="k">Hotspots ({periodLabel})</div>
            {change && (
              <div className="delta" style={{ color: up ? "var(--status-serious)" : "var(--series-modis)" }}>
                {up ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
                {up ? "+" : ""}{Math.round((change.ratio - 1) * 100)}%
                <small>{change.label}</small>
              </div>
            )}
          </div>
        </div>
        <div className="stat">
          <CalendarDays size={18} className="ico" />
          <div>
            <div className="v">{res.years.complete.length}</div>
            <div className="k">Years of data</div>
            <div className="s">Multi-sensor harmonized</div>
          </div>
        </div>
        <div className="stat">
          <Layers size={18} className="ico" />
          <div>
            <div className="v">{compact(area)}</div>
            <div className="k">km² selected</div>
            <div className="s">Custom region</div>
          </div>
        </div>
        <div className="stat">
          <Search size={18} className="ico" />
          <div>
            <div className="v">{compact(total)}</div>
            <div className="k">Total records</div>
            <div className="s">All years, all satellites</div>
          </div>
        </div>
      </div>
    </section>
  );
}

// ---------- Insights ----------

const INSIGHT_ICON = { flame: Flame, alert: AlertTriangle, leaf: Leaf, globe: Globe, clock: Clock, trend: TrendingUp };
const TONE_COLOR = { fire: "var(--accent-2)", warning: "var(--status-serious)", good: "var(--status-good)", info: "var(--series-modis)" };

export function InsightsCard({ insights, onFlyTo, className }: {
  insights: Insight[]; onFlyTo: (c: [number, number]) => void; className?: string;
}) {
  const [all, setAll] = useState(false);
  const shown = all ? insights : insights.slice(0, 4);
  return (
    <section className={`card ${className ?? ""}`}>
      <div className="panel-head">
        <h2><span style={{ color: "var(--accent-2)", display: "grid" }}><Flame size={18} /></span> Key insights</h2>
        {insights.length > 4 && <button className="link-btn" onClick={() => setAll((v) => !v)}>{all ? "Show less" : "View all"}</button>}
      </div>
      <div className="insights">
        {shown.length === 0 && <p className="hint">Not enough history yet to derive insights for this area.</p>}
        {shown.map((i) => {
          const Icon = INSIGHT_ICON[i.icon];
          return (
            <div key={i.title} className="insight">
              <span className="ico" style={{ color: TONE_COLOR[i.tone] }}><Icon size={17} /></span>
              <div>
                <b>{i.title}</b>
                <span>{i.text}</span>
                {i.flyTo && <div><button className="link-btn" onClick={() => onFlyTo(i.flyTo!)}>Show on map →</button></div>}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

// ---------- Promo (pure SVG illustration, no external image) ----------

export function PromoCard({ className }: { className?: string }) {
  const trees = useMemo(() => {
    const out: string[] = [];
    let x = -10;
    let i = 0;
    while (x < 420) {
      const h = 70 + ((i * 37) % 60);
      const w = 22 + ((i * 13) % 14);
      const base = 250;
      out.push(`M${x},${base} L${x + w / 2},${base - h} L${x + w},${base} Z`);
      x += w * 0.7;
      i++;
    }
    return out.join(" ");
  }, []);
  return (
    <section className={`card promo ${className ?? ""}`}>
      <svg className="art" viewBox="0 0 400 260" preserveAspectRatio="xMidYMid slice" aria-hidden>
        <defs>
          <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#1a0b08" />
            <stop offset="0.55" stopColor="#6b1d08" />
            <stop offset="0.85" stopColor="#e8590c" />
            <stop offset="1" stopColor="#ffb347" />
          </linearGradient>
          <radialGradient id="glow" cx="0.55" cy="0.95" r="0.6">
            <stop offset="0" stopColor="#ffd08a" stopOpacity="0.95" />
            <stop offset="0.4" stopColor="#ff7a1a" stopOpacity="0.55" />
            <stop offset="1" stopColor="#ff7a1a" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="shade" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0.35" stopColor="#000" stopOpacity="0" />
            <stop offset="1" stopColor="#000" stopOpacity="0.75" />
          </linearGradient>
        </defs>
        <rect width="400" height="260" fill="url(#sky)" />
        <ellipse cx="220" cy="250" rx="260" ry="120" fill="url(#glow)" />
        <path d={trees} fill="#120604" opacity="0.92" transform="translate(0,6)" />
        <path d={trees} fill="#0a0302" transform="translate(-14,22) scale(1.05)" />
        {Array.from({ length: 26 }, (_, i) => (
          <circle key={i} cx={(i * 53) % 400} cy={60 + ((i * 29) % 150)} r={i % 3 === 0 ? 1.6 : 1} fill="#ffc46b" opacity={0.5 + (i % 4) * 0.12} />
        ))}
        <rect width="400" height="260" fill="url(#shade)" />
      </svg>
      <div className="txt">
        <h3>Early detection.<br />Better decisions.</h3>
        <p>Harmonized data for a safer planet.</p>
        <div className="bar" />
      </div>
    </section>
  );
}

// ---------- Forecast ----------

function chance(p: number) {
  if (p >= 0.65) return { label: "Likely above normal", color: "var(--status-serious)" };
  if (p <= 0.35) return { label: "Likely below normal", color: "var(--status-good)" };
  return { label: "Near normal", color: "var(--muted)" };
}

export function ForecastCard({ forecast, className }: { forecast: ForecastResponse | null; className?: string }) {
  const skill = forecast?.skill["1"];
  return (
    <section className={`card ${className ?? ""}`}>
      <div className="panel-head">
        <h2><ChartSpline size={18} color="var(--accent-2)" /> Next 3 months</h2>
        {forecast && <span className="year-pill">AI forecast</span>}
      </div>
      {!forecast || forecast.horizons.length === 0 ? (
        <p className="hint">No forecast for this area yet. It covers regions with a long real FIRMS history.</p>
      ) : (
        <div className="insights">
          {forecast.horizons.map((h) => {
            const c = chance(h.p_above);
            const [y, m] = h.month.split("-").map(Number);
            return (
              <div key={h.h} className="insight">
                <span className="ico" style={{ color: c.color }}><Flame size={17} /></span>
                <div>
                  <b>{MONTHS[m - 1]} {y}: {c.label}</b>
                  <span>
                    {Math.round(h.p_above * 100)}% chance of above-normal burning
                    {h.ratio != null && ` · expected ${h.ratio >= 1 ? "+" : ""}${Math.round((h.ratio - 1) * 100)}% vs. typical`}
                  </span>
                </div>
              </div>
            );
          })}
          {skill && (
            <p className="hint">
              Model trained on harmonized MODIS + VIIRS history; on unseen years it is{" "}
              {Math.round(skill.skill_vs_climatology * 100)}% more accurate than the seasonal average.
            </p>
          )}
        </div>
      )}
    </section>
  );
}

// ---------- Calendar ----------

export function CalendarCard({ res, points, year, years, onYear, dailyMax, theme, onMonthClick, className, defaultMode = "year" }: {
  res: CalendarResponse; points: DailyPoint[]; year: number; years: number[]; onYear: (y: number) => void;
  dailyMax: number; theme: Theme; onMonthClick: (y: number, m: number) => void; className?: string;
  defaultMode?: "year" | "month";
}) {
  const [mode, setMode] = useState<"year" | "month" | "table">(defaultMode);
  const [heat, setHeat] = useState<"absolute" | "anomaly">("absolute");
  const unit = `${res.query.reference}-eq. cell-days`;
  const dayOpt = useMemo(() => dailyCalendarOption(points, year, dailyMax, theme, unit), [points, year, dailyMax, theme, unit]);
  const monthOpt = useMemo(() => yearMonthOption(res.monthly, heat, theme, year, unit), [res, heat, theme, year, unit]);
  const idx = years.indexOf(year);

  return (
    <section className={`card ${className ?? ""}`}>
      <div className="card-head">
        <div className="card-title">
          <span className="card-icon"><CalendarDays size={18} /></span>
          <div>
            <h2>Burning activity calendar</h2>
            <p>{mode === "month"
              ? (heat === "absolute" ? "Monthly harmonized activity for every year. Click a month to see it on the map."
                : "Each month vs. the same month in the baseline years. Red = more burning than usual.")
              : "Daily distribution of fire hotspots (harmonized)."}</p>
          </div>
        </div>
        <div className="card-tools">
          {mode === "month" && (
            <Segmented inline label="Heatmap mode" value={heat} onChange={setHeat}
              options={[{ value: "absolute", label: "Activity" }, { value: "anomaly", label: "Anomaly" }]} />
          )}
          <Segmented inline label="Calendar view" value={mode} onChange={setMode}
            options={[{ value: "year", label: "Year" }, { value: "month", label: "Month" }, { value: "table", label: "Table" }]} />
        </div>
      </div>

      {mode !== "month" && (
        <div className="year-nav" style={{ marginBottom: 4 }}>
          <button aria-label="Previous year" disabled={idx <= 0} onClick={() => onYear(years[idx - 1])}><ChevronLeft size={18} /></button>
          {year}
          <button aria-label="Next year" disabled={idx >= years.length - 1} onClick={() => onYear(years[idx + 1])}><ChevronRight size={18} /></button>
        </div>
      )}

      {mode === "year" && <EChart option={dayOpt} height={210} ariaLabel={`Daily burning activity calendar for ${year}`} />}
      {mode === "month" && (
        <EChart option={monthOpt} height={Math.max(160, years.length * 17 + 80)} ariaLabel="Monthly burning activity by year"
          onClick={(p) => { const r = (p.data as { row: { year: number; month: number } }).row; onMonthClick(r.year, r.month); }} />
      )}
      {mode === "table" && (
        <DataTable data={{
          columns: ["Month", "Value", "Typical", "Ratio", "Percentile", "Status"],
          rows: res.monthly.filter((r) => r.year === year).map((r) => [
            `${MONTHS[r.month - 1]} ${r.year}`, fmt(r.value, 1), fmt(r.baseline_mean, 1), r.ratio?.toFixed(2) ?? null,
            pct(r.percentile), r.category ? CATEGORY[r.category].label : r.complete ? null : "partial month",
          ]),
        }} />
      )}
    </section>
  );
}

// ---------- Seasonal cycle ----------

export function SeasonalCard({ res, points, smoothed, year, theme, className, height = 230 }: {
  res: CalendarResponse; points: DailyPoint[]; smoothed: (number | null)[]; year: number; theme: Theme;
  className?: string; height?: number;
}) {
  const opt = useMemo(() => res.climatology ? climatologyOption(res, points, smoothed, year, theme) : null,
    [res, points, smoothed, year, theme]);
  return (
    <ChartCard className={className} icon={<ChartSpline size={18} />} title="Seasonal cycle vs. normal"
      subtitle="15-day mean. Band = range seen in 80% of baseline years."
      table={res.climatology ? () => ({
        columns: ["Day of year", "p10", "Mean", "p90"],
        rows: res.climatology!.doy.map((d, i) => [d, fmt(res.climatology!.p10[i], 1), fmt(res.climatology!.mean[i], 1), fmt(res.climatology!.p90[i], 1)]),
      }) : undefined}>
      {opt ? <EChart option={opt} height={height} ariaLabel={`Seasonal cycle of ${year} against the baseline`} />
        : <p className="hint">Needs at least 3 complete baseline years of data for this area.</p>}
    </ChartCard>
  );
}

// ---------- Sensor harmonization ----------

export function HarmonizationCard({ res, year, theme, detailed, className, title = "Sensor harmonization" }: {
  res: CalendarResponse; year: number; theme: Theme; detailed?: boolean; className?: string; title?: string;
}) {
  const c = res.calibration;
  const monthly = useMemo(() => harmMonthlyOption(res, year, theme), [res, year, theme]);
  const annual = useMemo(() => annualOption(res, theme), [res, theme]);
  const ratio = useMemo(() => ratioOption(res, theme), [res, theme]);
  return (
    <ChartCard className={className} icon={<Network size={18} />} title={title}
      subtitle={<>Raw MODIS and VIIRS counts differ by a factor of ~{c.pooled_ratio ? (1 / c.pooled_ratio).toFixed(1) : "–"}.
        The harmonized series stitches them into one consistent record.
        {detailed && c.monthly_r != null && <> Check on the {c.years.join("–")} overlap: r = {c.monthly_r}, monthly error {pct(c.monthly_nmae)} vs {pct(c.naive_nmae)} without harmonization.</>}</>}
      table={() => ({
        columns: ["Year", "MODIS raw", "VIIRS raw", "Harmonized"],
        rows: res.annual.map((a) => [a.complete ? a.year : `${a.year} (partial)`, fmt(a.modis), fmt(a.viirs), fmt(a.harmonized)]),
      })}>
      {detailed ? (
        <div className="two">
          <div><span className="hint">Yearly totals</span><EChart option={annual} height={260} ariaLabel="Annual totals, raw and harmonized" /></div>
          <div><span className="hint">Calibration factor by month (MODIS per VIIRS cell-day)</span><EChart option={ratio} height={260} ariaLabel="Monthly calibration ratios" /></div>
        </div>
      ) : <EChart option={monthly} height={230} ariaLabel={`Monthly raw and harmonized counts for ${year}`} />}
    </ChartCard>
  );
}

// ---------- Season timing ----------

export function SeasonTimingCard({ res, year, theme }: { res: CalendarResponse; year: number; theme: Theme }) {
  const opt = useMemo(() => res.seasons && res.season ? seasonsOption(res.seasons, res.season, theme, year) : null, [res, theme, year]);
  if (!opt || !res.seasons) return null;
  return (
    <ChartCard icon={<Clock size={18} />} title="Fire season timing by year"
      subtitle={`Bar = season start to end (10% → 90% of the year's activity), dot = peak. Shaded = typical critical window. Fire year starts in ${MONTHS[res.season!.start_month - 1]}.`}
      table={() => ({
        columns: ["Season", "Start", "Peak", "End", "Days", "Total"],
        rows: res.seasons!.map((s) => [s.season, longDate(s.start), longDate(s.peak), longDate(s.end), s.length_days, fmt(s.total)]),
      })}>
      <EChart option={opt} height={res.seasons.length * 18 + 40} ariaLabel="Fire season timing by year" />
    </ChartCard>
  );
}

// ---------- About / method ----------

export function MethodCard({ res }: { res: CalendarResponse | null }) {
  return (
    <section className="card method">
      <div className="card-head"><div className="card-title"><span className="card-icon"><Globe size={18} /></span>
        <div><h2>About Flareonix</h2><p>NASA Space Apps Challenge 2026 · Burning activity calendar from active fire hotspots</p></div></div></div>
      <p>
        Satellites have tracked active fires for more than two decades, but MODIS (2000–, ~1 km pixels) and VIIRS (2012–, 375 m)
        cannot be compared directly. Flareonix harmonizes both records into one consistent calendar so responders, scientists and
        land managers can see when burning usually happens, what is unusual, and which periods are critical.
      </p>
      <h3>Method</h3>
      <ol>
        <li><b>Filter</b>: keep nominal/high-confidence vegetation fires; drop volcanoes, static industrial sources and offshore detections.</li>
        <li><b>Common unit</b>: snap detections to a {res?.query.cell_deg ?? 0.01}° grid and count each cell once per day (“fire cell-days”), so several 375 m VIIRS pixels of one fire don't count as several fires.</li>
        <li><b>Constant constellation</b>: one satellite per family per day (Terra → Aqua; S-NPP → NOAA-20 → NOAA-21), so counts don't jump when a satellite joins.</li>
        <li><b>Calibrate</b>: month-specific MODIS/VIIRS ratios on {res?.calibration.years.join("–") ?? "2012–2019"} (before Terra/Aqua orbit drift); everything is expressed in one reference unit.</li>
        <li><b>Calendar</b>: climatology, anomalies (percentile vs. baseline), season start/peak/end, critical windows and a 30-day early-warning status.</li>
      </ol>
      <h3>Data & credits</h3>
      <ul>
        <li>Active fires: NASA FIRMS, MODIS C6.1 and VIIRS 375 m (S-NPP, NOAA-20, NOAA-21).</li>
        <li>Basemaps: NASA GIBS (Blue Marble, Black Marble) and OpenFreeMap / OpenStreetMap.</li>
        {res && <li>Coverage: {Object.entries(res.coverage).map(([k, [a, b]]) => `${k} ${longDate(a)} – ${longDate(b)}`).join(" · ")}.</li>}
      </ul>
    </section>
  );
}
