import { useEffect, useMemo, useState } from "react";
import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import { dailyCalendarOption, dailyPoints, yearMonthOption, type HeatMode } from "../charts/options";
import { EChart } from "../components/EChart";
import { AreaPicker } from "../components/Filters";
import { MapView } from "../components/MapView";
import { MONTHS, doy365, longDate, monthDay } from "../format";
import { isRect } from "../geo";
import { Shell } from "../layout/Shell";
import { addDaysIso, go, hasHistory, useApp, useCalendar, useHotspots } from "../state";
import { useTheme } from "../theme";
import type { MonthRow } from "../types";
import { nf, seasonMonths } from "./common";

const pad = (n: number) => String(n).padStart(2, "0");
const monthEnd = (y: number, m: number) => addDaysIso(`${m === 12 ? y + 1 : y}-${pad(m === 12 ? 1 : m + 1)}-01`, -1);

export default function Calendar() {
  const { aoi, setRange, coverage } = useApp();
  const [theme] = useTheme();
  const history = hasHistory(aoi.bbox);
  const cal = useCalendar(history ? aoi.bbox : null);
  const res = cal.data?.query.bbox.every((v, i) => v === aoi.bbox[i]) ? cal.data : null;
  const points = useMemo(() => (res ? dailyPoints(res) : []), [res]);
  const years = useMemo(() => [...new Set(points.map((p) => Number(p.date.slice(0, 4))))], [points]);
  const [year, setYear] = useState<number | null>(null);
  const [mode, setMode] = useState<HeatMode>("absolute");
  const [day, setDay] = useState<string | null>(null);
  const [month, setMonth] = useState<{ y: number; m: number } | null>(null);

  useEffect(() => { if (years.length && (year == null || !years.includes(year))) setYear(years[years.length - 1]); }, [years, year]);
  useEffect(() => { setDay(null); setMonth(null); }, [aoi.id]);

  const y = year ?? Number(coverage.last.slice(0, 4));
  const yearPoints = useMemo(() => points.filter((p) => p.date.startsWith(`${y}-`)), [points, y]);
  const vmax = useMemo(() => {
    const v = yearPoints.map((p) => p.value ?? 0).filter((x) => x > 0).sort((a, b) => a - b);
    return v.length ? v[Math.floor(0.98 * (v.length - 1))] : 1;
  }, [yearPoints]);
  // Start with the last available full day in the displayed year.
  const defaultDay = [...yearPoints].reverse().find((p) => p.value != null && p.date !== coverage.last)?.date;
  const shownDay = month ? null : day ?? defaultDay ?? null;
  const span: [string, string] | null = month ? [`${month.y}-${pad(month.m)}-01`, monthEnd(month.y, month.m)] : shownDay ? [shownDay, shownDay] : null;
  const hs = useHotspots(month ? aoi.bbox : null, span?.[0] ?? "", span?.[1] ?? "", 6000);
  const dayHs = useHotspots(shownDay ? aoi.bbox : null, shownDay ?? "", shownDay ?? "", 6000);
  const shownPoint = shownDay ? points.find((p) => p.date === shownDay) : null;
  const doy = shownDay ? doy365(shownDay) : null;
  const typical = doy && res?.climatology ? res.climatology.mean[doy - 1] : null;
  const dayRatio = shownPoint?.value != null && typical ? shownPoint.value / typical : null;
  const monthRow: MonthRow | undefined = month ? res?.monthly.find((r) => r.year === month.y && r.month === month.m) : undefined;
  const season = seasonMonths(res);
  const partial = y === Number(coverage.last.slice(0, 4));

  const openOnMap = () => { if (span) { setRange({ preset: "custom", start: span[0], end: span[1] }); go("map"); } };
  const changeYear = (next: number) => { setYear(next); setDay(null); setMonth(null); };

  const yearNav = res && (
    <div className="row" style={{ gap: 4 }}>
      <button className="btn icon" aria-label="Previous year" disabled={y <= years[0]} onClick={() => changeYear(y - 1)}><ChevronLeft /></button>
      <span className="mono" style={{ minWidth: 48, textAlign: "center", fontWeight: 500 }}>{y}</span>
      <button className="btn icon" aria-label="Next year" disabled={y >= years[years.length - 1]} onClick={() => changeYear(y + 1)}><ChevronRight /></button>
    </div>
  );

  return (
    <Shell route="calendar" title="Calendar" actions={<><AreaPicker />{yearNav}</>}>
      {!isRect(aoi) && <p className="ds-banner">The calendar uses the rectangle that encloses your polygon.</p>}
      {!history ? (
        <div className="card empty" data-tour-placeholder="calendar"><b>No historical record for this area</b>
          The 25-year calendar covers Brazil, Colombia, Mexico, the USA and Australia. Choose an area there.</div>
      ) : cal.error ? (
        <div className="card empty" data-tour-placeholder="calendar" role="alert">Could not load the burning activity calendar.</div>
      ) : !res ? (
        <div className="card" data-tour-placeholder="calendar"><div className="loading"><span className="spinner" /> Building the harmonized calendar for {aoi.name}… (a new area can take 1–2 min)</div>
          <div className="skel" style={{ height: 180, marginTop: 14 }} /></div>
      ) : (
        <div className="g12">
          <section className="card c9" data-tour-target="calendar-daily">
            <div className="card-h">
              <h3>Daily activity ({y})</h3>
              <span className="sub">{partial ? `year in progress · data to ${coverage.last}` : "harmonized fire cell-days"}</span>
              <span className="spacer" />
              <span className="faint" style={{ fontSize: 12 }}>Hover a day · click to inspect</span>
            </div>
            <EChart option={dailyCalendarOption(points, y, vmax, theme, "cell-days")} height={210} ariaLabel={`Daily activity in ${y}`}
              onClick={(p) => { const d = p.data as { value?: [string, number] }; if (d?.value?.[0]) { setDay(String(d.value[0])); setMonth(null); } }} />
          </section>

          <section className="card c3 dayinfo" style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ fontWeight: 600 }}>{shownDay ? longDate(shownDay) : month ? `${MONTHS[month.m - 1]} ${month.y}` : "Selection"}</div>
            {month && monthRow ? (
              <>
                <div className="row" style={{ marginTop: 14, gap: 10, flexWrap: "nowrap" }}>
                  <span className="big">{hs.data ? nf.format(hs.data.total) : "…"}</span>
                </div>
                <span className="faint">hotspots</span>
                {monthRow.ratio != null && <span className={`mono ${monthRow.ratio >= 1 ? "delta-up" : "delta-down"}`} style={{ fontSize: 13, marginTop: 8 }}>
                  {monthRow.ratio >= 1 ? "▲" : "▼"} {Math.abs(Math.round((monthRow.ratio - 1) * 100))}%</span>}
                <span className="faint" style={{ fontSize: 12 }}>vs. a typical {MONTHS[monthRow.month - 1]}{!monthRow.complete && " (incomplete month)"}</span>
              </>
            ) : shownDay ? (
              <>
                <div className="row" style={{ marginTop: 14, gap: 10, flexWrap: "nowrap" }}>
                  <span className="big">{dayHs.data ? nf.format(dayHs.data.total) : "…"}</span>
                </div>
                <span className="faint">hotspots</span>
                {dayRatio != null && <span className={`mono ${dayRatio >= 1 ? "delta-up" : "delta-down"}`} style={{ fontSize: 13, marginTop: 8 }}>
                  {dayRatio >= 1 ? "▲" : "▼"} {Math.abs(Math.round((dayRatio - 1) * 100))}%</span>}
                <span className="faint" style={{ fontSize: 12 }}>{dayRatio != null ? "vs. typical for this date" : shownPoint?.value == null ? "no satellite observation this day" : ""}</span>
              </>
            ) : <p className="muted" style={{ marginTop: 10 }}>Click a day or a month.</p>}
            <span className="spacer" />
            {(shownDay || month) && <button className="btn block" style={{ marginTop: 14, justifyContent: "space-between" }} onClick={openOnMap}>View on map <ArrowRight /></button>}
          </section>

          <section className="card c8" data-tour-target="calendar-monthly">
            <div className="card-h">
              <h3>Every month since {years[0]}</h3>
              <span className="spacer" />
              <div className="seg">
                <button aria-pressed={mode === "absolute"} onClick={() => setMode("absolute")}>Activity</button>
                <button aria-pressed={mode === "anomaly"} onClick={() => setMode("anomaly")}>vs. normal</button>
              </div>
            </div>
            <EChart option={yearMonthOption(res.monthly, mode, theme, y, "cell-days")} height={Math.max(360, years.length * 17 + 80)} ariaLabel="Year by month heatmap"
              onClick={(p) => { const r = (p.data as { row?: MonthRow }).row; if (r) { setMonth({ y: r.year, m: r.month }); setYear(r.year); setDay(null); } }} />
          </section>

          <div className="c4 stack">
            <section className="card">
              <div className="label" style={{ marginBottom: 14 }}>Fire season · typical</div>
              {season ? (
                <div className="timeline">
                  <div><i /><span>Start</span><b>{season.start}</b></div>
                  <div className="peak"><i /><span>Peak</span><b>{season.peak}</b></div>
                  <div><i /><span>End</span><b>{season.end}</b></div>
                </div>
              ) : <p className="muted">No clear season here.</p>}
            </section>
            <section className="card" data-tour-target="calendar-critical">
              <h3>Critical periods</h3>
              <p className="muted">Dates when typical activity reaches at least half its seasonal peak.</p>
              {res.season?.critical_windows.length ? (
                <ul>
                  {res.season.critical_windows.map((window) => (
                    <li key={window.start_offset}>
                      <b>{monthDay(window.start)} – {monthDay(window.end)}</b>
                      <div className="faint">{Math.round(window.share * 100)}% <span>of typical annual activity</span></div>
                    </li>
                  ))}
                </ul>
              ) : <p className="faint">No critical periods identified.</p>}
            </section>
            <MapView hotspots={month ? hs.data : dayHs.data} tools="nav" />
          </div>
        </div>
      )}
    </Shell>
  );
}
