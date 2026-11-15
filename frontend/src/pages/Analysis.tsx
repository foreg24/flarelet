import { useMemo, useState } from "react";
import {
  ArrowDown, ArrowUp, BarChart3, CalendarDays, Database, Download, Flag, Flame, Layers, Link2, Play, Scale, Siren, TrendingUp,
} from "lucide-react";
import { annualOption, climatologyOption, dailyPoints, seasonsOption, smooth, yearMonthOption } from "../charts/options";
import { EChart, type Option } from "../components/EChart";
import { MONTHS, fmt, monthDay } from "../format";
import { AdvancedButton, AreaPicker } from "../components/Filters";
import { isRect } from "../geo";
import { Shell } from "../layout/Shell";
import { api } from "../api";
import { hasHistory, useApp, useCalendar } from "../state";
import { useTheme, type Theme } from "../theme";
import type { CalendarResponse, Confidence, MonthRow, Reference } from "../types";
import { Loading, nf } from "./common";

type Tab = "harmonization" | "patterns" | "anomalies" | "data";
const TABS: { id: Tab; label: string; icon: typeof Layers }[] = [
  { id: "harmonization", label: "Harmonization", icon: Layers },
  { id: "patterns", label: "Patterns", icon: TrendingUp },
  { id: "anomalies", label: "Anomalies", icon: Siren },
  { id: "data", label: "Data", icon: Database },
];

/** Monthly MODIS (raw), VIIRS (raw) and the harmonized series on one time axis. */
function beforeAfterOption(res: CalendarResponse, t: Theme): Option {
  const harm = new Map(res.monthly.map((r) => [`${r.year}-${r.month}`, r.value]));
  const labels = res.monthly_raw.map((r) => `${r.year}-${String(r.month).padStart(2, "0")}`);
  const line = (name: string, data: (number | null)[], color: string, dashed: boolean, width: number) => ({
    name, type: "line", data, showSymbol: false, connectNulls: false,
    lineStyle: { color, width, type: dashed ? "dashed" : "solid" }, itemStyle: { color },
    ...(dashed ? {} : { areaStyle: { color: "rgba(255,122,26,0.12)" } }),
  });
  return {
    grid: { left: 54, right: 16, top: 16, bottom: 56 },
    legend: { bottom: 0, textStyle: { color: t["text-2"] }, itemWidth: 22 },
    tooltip: { trigger: "axis", backgroundColor: "#141925", borderColor: "#2a3040", textStyle: { color: "#eee", fontSize: 12 },
      valueFormatter: (v: number | null) => (v == null ? "–" : fmt(v)) },
    xAxis: { type: "category", data: labels, axisLabel: { color: t.muted, formatter: (v: string) => v.slice(0, 4),
      interval: (_: number, v: string) => v.endsWith("-01") && Number(v.slice(0, 4)) % 4 === 0 }, axisTick: { show: false }, axisLine: { lineStyle: { color: t.axis } } },
    yAxis: { type: "value", name: "fire cell-days / month", nameTextStyle: { color: t.muted }, axisLabel: { color: t.muted },
      splitLine: { lineStyle: { color: t.grid } } },
    series: [
      line("MODIS (raw)", res.monthly_raw.map((r) => r.modis), "#4da3ff", true, 1.2),
      line("VIIRS (raw)", res.monthly_raw.map((r) => r.viirs), "#c9ccd4", true, 1.2),
      line(`Harmonized (${res.query.reference}-equivalent)`, res.monthly_raw.map((r) => harm.get(`${r.year}-${r.month}`) ?? null), "#ff7a1a", false, 2.2),
    ],
  };
}

function extremes(rows: MonthRow[]) {
  const scored = rows.filter((r) => r.complete && r.ratio != null && r.baseline_mean != null && r.baseline_mean > 0);
  const byRatio = [...scored].sort((a, b) => (b.ratio ?? 0) - (a.ratio ?? 0));
  const meaningful = (r: MonthRow) => (r.baseline_mean ?? 0) >= 0.05 * Math.max(...scored.map((x) => x.baseline_mean ?? 0));
  return {
    high: byRatio.filter(meaningful).slice(0, 3),
    low: [...byRatio].reverse().filter(meaningful).slice(0, 3),
  };
}

const pctChange = (r: MonthRow) => `${(r.ratio ?? 1) >= 1 ? "+" : ""}${Math.round(((r.ratio ?? 1) - 1) * 100)}%`;

function HarmonizationPanels({ res, t }: { res: CalendarResponse; t: Theme }) {
  const c = res.calibration;
  const improvement = c.naive_nmae && c.monthly_nmae != null ? 1 - c.monthly_nmae / c.naive_nmae : null;
  return (
    <div className="fx-grid-overview">
      <section className="fx-panel">
        <h2>Before vs. after harmonization</h2>
        <p className="sub">Monthly burning activity from MODIS and VIIRS, and the harmonized series. VIIRS sees more, smaller fires: summed naively, the record jumps in 2012.</p>
        <EChart option={beforeAfterOption(res, t)} height={300} ariaLabel="Monthly MODIS, VIIRS and harmonized series" />
      </section>
      <section className="fx-panel">
        <h2>Harmonization results</h2>
        <p className="sub">Fit on overlapping months ({c.years[0]}–{c.years[1]}). Errors compare VIIRS estimates with observed MODIS totals.</p>
        <div className="stack" style={{ gap: 10 }}>
          <div className="fx-metric"><span><Link2 size={16} /> Overlap consistency</span><b>{c.monthly_r != null ? c.monthly_r.toFixed(2) : "–"}</b><small>(correlation of monthly totals)</small></div>
          <div className="fx-metric"><span><Scale size={16} /> Error reduction</span><b>{improvement != null ? `${Math.round(improvement * 100)}%` : "–"}</b><small>(vs. comparing raw sensor totals)</small></div>
        </div>
        <table className="fx-table" style={{ marginTop: 12 }}>
          <tbody>
            <tr><td>Calibration period</td><td>{c.years[0]} – {c.years[1]}</td></tr>
            <tr><td>Overlapping days</td><td>{nf.format(c.overlap_days)}</td></tr>
            <tr><td>Monthly error, naive</td><td>{c.naive_nmae != null ? `${Math.round(c.naive_nmae * 100)}%` : "–"}</td></tr>
            <tr><td>Monthly error, harmonized</td><td>{c.monthly_nmae != null ? `${Math.round(c.monthly_nmae * 100)}%` : "–"}</td></tr>
            <tr><td>VIIRS cell-days per MODIS cell-day</td><td>{c.pooled_ratio ? (1 / c.pooled_ratio).toFixed(1) : "–"}</td></tr>
          </tbody>
        </table>
      </section>
    </div>
  );
}

function AnomalyLists({ res }: { res: CalendarResponse }) {
  const { high, low } = useMemo(() => extremes(res.monthly), [res]);
  const base = res.years.baseline;
  return (
    <section className="fx-panel">
      <h2><Siren size={22} color="#ff6b6b" /> Anomalies</h2>
      <p className="sub">Months with unusually high or low burning vs. the {base[0]}–{base[base.length - 1]} normal for that month.</p>
      <div className="fx-anom up">
        <h4><ArrowUp size={16} color="#ff6b6b" /> Higher than normal</h4>
        <ul>{high.map((r) => <li key={`${r.year}-${r.month}`}><span>{MONTHS[r.month - 1]} {r.year}</span><span>{pctChange(r)}</span></li>)}</ul>
      </div>
      <div className="fx-anom down">
        <h4><ArrowDown size={16} color="#4da3ff" /> Lower than normal</h4>
        <ul>{low.map((r) => <li key={`${r.year}-${r.month}`}><span>{MONTHS[r.month - 1]} {r.year}</span><span>{pctChange(r)}</span></li>)}</ul>
      </div>
    </section>
  );
}

function SeasonTiming({ res }: { res: CalendarResponse }) {
  const s = res.season;
  const seasons = res.seasons ?? [];
  const lastS = seasons[seasons.length - 1];
  const prev = seasons.length > 1 ? seasons[seasons.length - 2] : null;
  const recent = prev ?? lastS; // the latest season may still be running
  if (!s?.start) return null;
  const typicalLen = (s.end_offset ?? 0) - (s.start_offset ?? 0);
  const delta = (a?: number, b?: number) => (a == null || b == null ? "" : `${a - b >= 0 ? "+" : ""}${a - b} days`);
  return (
    <section className="fx-panel">
      <h2><CalendarDays size={22} color="var(--fx-orange-2)" /> Harmonized season timing</h2>
      <p className="sub">Typical fire season and how the {recent?.season ?? "latest"} season compared.</p>
      <div className="fx-timing">
        <div><span><Play size={14} /> Start</span><b>{monthDay(s.start)}</b><small className="fx-muted">{delta(recent?.start_offset, s.start_offset)}</small></div>
        <div className="peak"><span><Flame size={14} /> Peak</span><b>{monthDay(s.peak)}</b><small className="fx-muted">{delta(recent?.peak_offset, s.peak_offset)}</small></div>
        <div><span><Flag size={14} /> End</span><b>{monthDay(s.end)}</b><small className="fx-muted">{delta(recent?.end_offset, s.end_offset)}</small></div>
      </div>
      <p className="fx-muted" style={{ marginTop: 12 }}>
        The typical season lasts about {typicalLen} days (10% to 90% of the year's activity).
        {recent && ` ${recent.season} lasted ${recent.length_days} days.`}
      </p>
    </section>
  );
}

export default function Analysis() {
  const { aoi } = useApp();
  const region = { name: aoi.name, country: "", bbox: aoi.bbox };
  const [theme] = useTheme();
  const [tab, setTab] = useState<Tab>("harmonization");
  const [advanced, setAdvanced] = useState(false);
  const [reference, setReference] = useState<Reference>("VIIRS");
  const [minConf, setMinConf] = useState<Confidence>("n");
  // Normal period for anomalies; null = every complete year in the record.
  const [baseline, setBaseline] = useState<[number, number] | null>(null);
  const history = hasHistory(region.bbox);
  const cal = useCalendar(history ? region.bbox : null, reference, minConf, baseline);
  const allYears = cal.data?.years.complete ?? [];
  const query = cal.data?.query;
  const res = history && query?.reference === reference && query.min_conf === minConf
    && query.bbox.every((v, i) => v === region.bbox[i]) ? cal.data : null;
  const points = useMemo(() => (res ? dailyPoints(res) : []), [res]);
  const smoothed = useMemo(() => smooth(points), [points]);
  const lastYear = res ? res.years.complete[res.years.complete.length - 1] ?? new Date().getUTCFullYear() : 0;
  const csv = (kind: "daily" | "monthly") => api.csvUrl({ dataset: "real", bbox: region.bbox, reference, minConf, baseline }, kind);

  return (
    <Shell route="analysis" title="Analysis" actions={<><AreaPicker />
      {history && <AdvancedButton open={advanced} onClick={() => setAdvanced((value) => !value)} />}
      {res && <a className="btn" href={csv("monthly")}><Download /> Export CSV</a>}
    </>}>
      {history && advanced && (
        <section className="card stack">
          <div className="row" style={{ gap: 16 }}>
            <label className="row"><span>Reference sensor</span>
              <select className="input" value={reference} onChange={(e) => setReference(e.target.value as Reference)}>
                <option>VIIRS</option><option>MODIS</option>
              </select>
            </label>
            <label className="row"><span>Minimum detection confidence</span>
              <select className="input" value={minConf} onChange={(e) => setMinConf(e.target.value as Confidence)}>
                <option value="l">All confidence levels</option>
                <option value="n">Nominal and high</option>
                <option value="h">High only</option>
              </select>
            </label>
            {allYears.length > 1 && (
              <label className="row"><span>Normal period</span>
                <select className="input" value={baseline ? baseline[0] : allYears[0]} aria-label="Normal period from"
                  onChange={(e) => { const a = +e.target.value; const b = Math.max(a, baseline ? baseline[1] : allYears[allYears.length - 1]); setBaseline([a, b]); }}>
                  {allYears.map((y) => <option key={y} value={y}>{y}</option>)}
                </select>
                <span>–</span>
                <select className="input" value={baseline ? baseline[1] : allYears[allYears.length - 1]} aria-label="Normal period to"
                  onChange={(e) => { const b = +e.target.value; const a = Math.min(b, baseline ? baseline[0] : allYears[0]); setBaseline([a, b]); }}>
                  {allYears.map((y) => <option key={y} value={y}>{y}</option>)}
                </select>
                {baseline && <button className="btn sm ghost" onClick={() => setBaseline(null)}>All years</button>}
              </label>
            )}
          </div>
          <p className="muted">The reference sets the scale of the harmonized series. Confidence changes which detections are used. The normal period is what anomalies, percentiles and the typical season are measured against (for example 2001–2010 to see how today compares with the 2000s). All settings apply to this analysis and its CSV exports.</p>
          {res?.notes.map((note) => <p key={note} className="faint">{note}</p>)}
        </section>
      )}
      {!isRect(aoi) && <p className="ds-banner">Historical analysis uses the rectangle that encloses your polygon.</p>}
      <div className="fx-tabs" role="tablist" data-tour-target="analysis-tabs">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)}><Icon size={20} /> {label}</button>
        ))}
      </div>
      <p className="faint mono" style={{ fontSize: 12, margin: "-4px 0 0" }}>
        {region.name} · record {res ? `${res.coverage.MODIS?.[0] ?? ""} → ${res.coverage.VIIRS?.[1] ?? res.coverage.MODIS?.[1] ?? ""}` : "…"}
        {res?.years.baseline.length ? ` · normal ${res.years.baseline[0]}–${res.years.baseline[res.years.baseline.length - 1]}` : ""}
      </p>

      {!history ? <div className="card empty">No historical record for this area</div>
        : cal.error ? <div className="card empty" role="alert">Could not load the historical analysis.</div>
        : !res ? <Loading what="Harmonizing MODIS and VIIRS for this region…" slow /> : (
        <>
          {tab === "harmonization" && (
            <>
              <HarmonizationPanels res={res} t={theme} />
              <div className="fx-row3">
                <section className="fx-panel">
                  <h2>Burning activity by year and month</h2>
                  <p className="sub">Harmonized monthly activity ({res.unit}).</p>
                  <EChart option={yearMonthOption(res.monthly, "absolute", theme, null, "cell-days")} height={340} ariaLabel="Year by month heatmap" />
                </section>
                <AnomalyLists res={res} />
                <SeasonTiming res={res} />
              </div>
            </>
          )}
          {tab === "patterns" && (
            <>
              {res.climatology && (
                <section className="fx-panel">
                  <h2>Seasonal cycle vs. normal</h2>
                  <p className="sub">{lastYear} against the range seen in 80% of baseline years (15-day mean).</p>
                  <EChart option={climatologyOption(res, points, smoothed, lastYear, theme)} height={320} ariaLabel="Seasonal cycle" />
                </section>
              )}
              <div className="fx-row2">
                {res.seasons && res.season && (
                  <section className="fx-panel">
                    <h2>Fire season timing by year</h2>
                    <p className="sub">Bar = start to end (10% → 90% of the year's activity), dot = peak.</p>
                    <EChart option={seasonsOption(res.seasons, res.season, theme, lastYear)} height={420} ariaLabel="Season timing by year" />
                  </section>
                )}
                <section className="fx-panel">
                  <h2>Annual totals</h2>
                  <p className="sub">Raw MODIS and VIIRS vs. the harmonized record.</p>
                  <EChart option={annualOption(res, theme)} height={420} ariaLabel="Annual totals" />
                </section>
              </div>
            </>
          )}
          {tab === "anomalies" && (
            <div className="fx-grid-overview">
              <section className="fx-panel">
                <h2>Anomaly by year and month</h2>
                <p className="sub">Red = more burning than normal for that month, blue = less.</p>
                <EChart option={yearMonthOption(res.monthly, "anomaly", theme, null, "cell-days")} height={420} ariaLabel="Anomaly heatmap" />
              </section>
              <AnomalyLists res={res} />
            </div>
          )}
          {tab === "data" && (
            <div className="fx-row2">
              <section className="fx-panel">
                <h2><BarChart3 size={22} color="var(--fx-orange-2)" /> Export</h2>
                <p className="sub">Harmonized series for {region.name} in {res.unit}.</p>
                <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
                  <a className="fx-btn" href={csv("monthly")}><Download size={18} /> Monthly CSV</a>
                  <a className="fx-btn ghost" href={csv("daily")}><Download size={18} /> Daily CSV</a>
                </div>
              </section>
              <section className="fx-panel">
                <h2>Archive detections before filtering</h2>
                <p className="sub">Sensor date ranges describe the full archive. Local satellite coverage varies by place and date.</p>
                <table className="fx-table">
                  <tbody>
                    {Object.entries(res.raw_detections).map(([s, n]) => <tr key={s}><td>{s.replace("_", " ")}</td><td>{nf.format(n)}</td></tr>)}
                    {Object.entries(res.coverage).map(([f, [a, b]]) => <tr key={f}><td>{f} coverage</td><td>{a} → {b}</td></tr>)}
                  </tbody>
                </table>
              </section>
            </div>
          )}
        </>
      )}
    </Shell>
  );
}
