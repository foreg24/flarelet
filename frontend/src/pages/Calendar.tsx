import { useEffect, useMemo, useState } from "react";
import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import { dailyCalendarOption, dailyPoints, yearMonthOption, type HeatMode } from "../charts/options";
import { EChart } from "../components/EChart";
import { AreaPicker } from "../components/Filters";
import { MapView } from "../components/MapView";
import { MONTHS, fmt, longDate } from "../format";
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
  const res = cal.data;
  const points = useMemo(() => (res ? dailyPoints(res) : []), [res]);
  const years = useMemo(() => [...new Set(points.map((p) => Number(p.date.slice(0, 4))))], [points]);
  const [year, setYear] = useState<number | null>(null);
  const [mode, setMode] = useState<HeatMode>("absolute");
  const [day, setDay] = useState<string | null>(null);
  const [month, setMonth] = useState<{ y: number; m: number } | null>(null);

  useEffect(() => { if (years.length && (year == null || !years.includes(year))) setYear(years[years.length - 1]); }, [years, year]);
  useEffect(() => { setDay(null); setMonth(null); }, [aoi.id]);

  const y = year ?? Number(coverage.last.slice(0, 4));
  const vmax = useMemo(() => {
    const v = points.filter((p) => p.date.startsWith(`${y}-`)).map((p) => p.value ?? 0).filter((x) => x > 0).sort((a, b) => a - b);
    return v.length ? v[Math.floor(0.98 * (v.length - 1))] : 1;
  }, [points, y]);
  const span: [string, string] | null = day ? [day, day] : month ? [`${month.y}-${pad(month.m)}-01`, monthEnd(month.y, month.m)] : null;
  const hs = useHotspots(span ? aoi.bbox : null, span?.[0] ?? "", span?.[1] ?? "", 6000);
  const dayPoint = day ? points.find((p) => p.date === day) : null;
  const monthRow: MonthRow | undefined = month ? res?.monthly.find((r) => r.year === month.y && r.month === month.m) : undefined;
  const season = seasonMonths(res);
  const partial = y === Number(coverage.last.slice(0, 4));

  const openOnMap = () => { if (span) { setRange({ preset: "custom", start: span[0], end: span[1] }); go("map"); } };

  return (
    <Shell route="calendar" title="Calendar" actions={<AreaPicker />}>
      {!history ? (
        <div className="card empty"><b>No historical record for this area</b>
          The 25-year calendar covers Brazil, Colombia, Mexico, the USA and Australia. Choose an area there.</div>
      ) : !res ? (
        <div className="card"><div className="loading"><span className="spinner" /> Building the harmonized calendar for {aoi.name}… (a new area can take 1–2 min)</div>
          <div className="skel" style={{ height: 180, marginTop: 14 }} /></div>
      ) : (
        <div className="g12">
          <section className="card c12">
            <div className="card-h">
              <button className="btn icon" aria-label="Previous year" disabled={y <= years[0]} onClick={() => setYear(y - 1)}><ChevronLeft /></button>
              <h3 className="mono" style={{ fontSize: 16, minWidth: 48, textAlign: "center" }}>{y}</h3>
              <button className="btn icon" aria-label="Next year" disabled={y >= years[years.length - 1]} onClick={() => setYear(y + 1)}><ChevronRight /></button>
              <span className="sub">Daily activity{partial ? ` · year in progress, data to ${coverage.last}` : ""}</span>
              <span className="spacer" />
              <span className="faint" style={{ fontSize: 12 }}>Hover a day · click to inspect</span>
            </div>
            <EChart option={dailyCalendarOption(points, y, vmax, theme, "cell-days")} height={200} ariaLabel={`Daily activity in ${y}`}
              onClick={(p) => { const d = p.data as { value?: [string, number] }; if (d?.value?.[0]) { setDay(String(d.value[0])); setMonth(null); } }} />
          </section>

          <section className="card c8">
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
            <section className="card dayinfo">
              <div className="card-h"><h3>{day ? longDate(day) : month ? `${MONTHS[month.m - 1]} ${month.y}` : "Selection"}</h3></div>
              {!span && <p className="muted">Click a day above or a month on the left.</p>}
              {day && (
                <>
                  <div className="big">{dayPoint?.value != null ? fmt(dayPoint.value, 1) : "—"}</div>
                  <p className="faint">{dayPoint?.value != null ? `harmonized fire cell-days${dayPoint.flag === "c" ? " (converted from MODIS)" : ""}` : "no satellite observation this day"}</p>
                </>
              )}
              {monthRow && (
                <>
                  <div className="big">{fmt(monthRow.value)}</div>
                  <p className="faint">cell-days{monthRow.ratio != null && ` · ${monthRow.ratio >= 1 ? "+" : ""}${Math.round((monthRow.ratio - 1) * 100)}% vs. a typical ${MONTHS[monthRow.month - 1]}`}{!monthRow.complete && " · incomplete month"}</p>
                </>
              )}
              {span && (
                <>
                  <p className="muted" style={{ marginTop: 8 }}>{hs.data ? <><span className="mono">{nf.format(hs.data.total)}</span> fire detections</> : "Loading detections…"}</p>
                  <button className="btn sm" style={{ marginTop: 10 }} onClick={openOnMap}>View on map <ArrowRight /></button>
                </>
              )}
            </section>
            {span && <MapView className="" hotspots={hs.data} tools="nav" />}
            <section className="card">
              <div className="card-h"><h3>Fire season</h3><span className="sub">typical</span></div>
              {season ? (
                <div className="timeline">
                  <div><i /><span>Start</span><b>{season.start}</b></div>
                  <div className="peak"><i /><span>Peak</span><b>{season.peak}</b></div>
                  <div><i /><span>End</span><b>{season.end}</b></div>
                </div>
              ) : <p className="muted">No clear season here.</p>}
            </section>
          </div>
        </div>
      )}
    </Shell>
  );
}
