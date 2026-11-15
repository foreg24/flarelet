import { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { dailyCalendarOption, dailyPoints, yearMonthOption, type HeatMode } from "../charts/options";
import { EChart } from "../components/EChart";
import { RiskMap } from "../components/RiskMap";
import { MONTHS, fmt, longDate } from "../format";
import { AppShell, PageTitle, RegionSelect } from "../layout/AppShell";
import { addDaysIso, useApp, useCalendar, useHotspots } from "../state";
import { useTheme } from "../theme";
import type { MonthRow } from "../types";
import { Loading, nf } from "./common";

const pad = (n: number) => String(n).padStart(2, "0");

export default function Calendar() {
  const { region } = useApp();
  const [theme] = useTheme();
  const cal = useCalendar(region.bbox);
  const res = cal.data;
  const points = useMemo(() => (res ? dailyPoints(res) : []), [res]);
  const years = useMemo(() => [...new Set(points.map((p) => Number(p.date.slice(0, 4))))], [points]);
  const [year, setYear] = useState<number | null>(null);
  const [mode, setMode] = useState<HeatMode>("absolute");
  const [day, setDay] = useState<string | null>(null);
  const [month, setMonth] = useState<{ y: number; m: number } | null>(null);

  useEffect(() => { if (years.length && (year == null || !years.includes(year))) setYear(years[years.length - 1]); }, [years, year]);
  useEffect(() => { setDay(null); setMonth(null); }, [region.id]);

  const y = year ?? new Date().getUTCFullYear();
  const vmax = useMemo(() => {
    // Colour scale of the shown year, so quiet years still show their pattern.
    const v = points.filter((p) => p.date.startsWith(`${y}-`)).map((p) => p.value ?? 0).filter((x) => x > 0).sort((a, b) => a - b);
    return v.length ? v[Math.floor(0.98 * (v.length - 1))] : 1;
  }, [points, y]);

  // Map: the clicked day, else the clicked month.
  const span = day ? [day, day] : month ? [`${month.y}-${pad(month.m)}-01`, addDaysIso(`${month.m === 12 ? month.y + 1 : month.y}-${pad(month.m === 12 ? 1 : month.m + 1)}-01`, -1)] : null;
  const hs = useHotspots(span ? region.bbox : null, span?.[0] ?? "", span?.[1] ?? "", 8000);
  const dayValue = day ? points.find((p) => p.date === day)?.value : null;
  const monthRow: MonthRow | undefined = month ? res?.monthly.find((r) => r.year === month.y && r.month === month.m) : undefined;

  return (
    <AppShell route="calendar" tools={<RegionSelect />}>
      <PageTitle title="Burning calendar" subtitle="Hover a day to see its activity; click a day or a month to see those fires on the map." />
      {!res ? <Loading what="Building the harmonized calendar…" slow /> : (
        <>
          <section className="fx-panel">
            <div className="fx-panel-head">
              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <button className="mn-icon" aria-label="Previous year" disabled={y <= years[0]} onClick={() => setYear(y - 1)}><ChevronLeft size={16} /></button>
                <h2 style={{ minWidth: 56, justifyContent: "center" }}>{y}</h2>
                <button className="mn-icon" aria-label="Next year" disabled={y >= years[years.length - 1]} onClick={() => setYear(y + 1)}><ChevronRight size={16} /></button>
              </div>
              <span className="fx-muted">Daily harmonized activity · {res.unit}</span>
            </div>
            <EChart option={dailyCalendarOption(points, y, vmax, theme, "cell-days")} height={210} ariaLabel={`Daily calendar ${y}`}
              onClick={(p) => { const d = (p.data as { value?: [string, number] } | [string, number]); const date = Array.isArray(d) ? d[0] : d?.value?.[0]; if (date) { setDay(String(date)); setMonth(null); } }} />
          </section>

          <div className="fx-grid-overview">
            <section className="fx-panel">
              <div className="fx-panel-head">
                <h2>Every month since {years[0]}</h2>
                <div className="mn-seg small" role="tablist">
                  <button aria-selected={mode === "absolute"} onClick={() => setMode("absolute")}>Activity</button>
                  <button aria-selected={mode === "anomaly"} onClick={() => setMode("anomaly")}>vs. normal</button>
                </div>
              </div>
              <EChart option={yearMonthOption(res.monthly, mode, theme, y, "cell-days")} height={Math.max(360, years.length * 17 + 80)} ariaLabel="Year by month"
                onClick={(p) => { const r = (p.data as { row?: MonthRow }).row; if (r) { setMonth({ y: r.year, m: r.month }); setYear(r.year); setDay(null); } }} />
            </section>

            <div className="fx-stack">
              <section className="fx-panel">
                <h2>{day ? longDate(day) : month ? `${MONTHS[month.m - 1]} ${month.y}` : "Pick a day or a month"}</h2>
                {day && <p className="sub">{dayValue != null ? `${fmt(dayValue, 1)} cell-days (harmonized)` : "No observation"} · {hs.data ? `${nf.format(hs.data.total)} hotspots` : "…"}</p>}
                {monthRow && (
                  <p className="sub">
                    {fmt(monthRow.value)} cell-days{monthRow.ratio != null && ` · ${monthRow.ratio >= 1 ? "+" : ""}${Math.round((monthRow.ratio - 1) * 100)}% vs. a typical ${MONTHS[monthRow.month - 1]}`}
                    {hs.data && ` · ${nf.format(hs.data.total)} hotspots`}
                  </p>
                )}
                {!span && <p className="sub">The map shows the fires of what you select.</p>}
              </section>
              <RiskMap bbox={region.bbox} hotspots={span ? hs.data : null} outline className="tall" padding={16} />
            </div>
          </div>
        </>
      )}
    </AppShell>
  );
}
