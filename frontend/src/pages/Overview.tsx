import { useState } from "react";
import { BarChart3, CalendarDays, ChevronRight, Flame, Layers, Map as MapIcon, TrendingUp, Users } from "lucide-react";
import { RiskMap } from "../components/RiskMap";
import { compact } from "../format";
import { bboxAreaKm2 } from "../insights";
import { AppShell, PageTitle, RegionSelect } from "../layout/AppShell";
import { addDaysIso, href, useApp, useCalendar, useHotspots, useLastDay } from "../state";
import { Loading, nf, recentLevel, seasonMonths } from "./common";

const RANGES = [
  { id: "7", label: "Last 7 days", days: 7 },
  { id: "30", label: "Last 30 days", days: 30 },
  { id: "90", label: "Last 90 days", days: 90 },
  { id: "365", label: "Last 12 months", days: 365 },
];

export default function Overview() {
  const { region, session } = useApp();
  const last = useLastDay();
  const [rangeId, setRangeId] = useState("30");
  const range = RANGES.find((r) => r.id === rangeId)!;
  const start = addDaysIso(last, -(range.days - 1));
  const cal = useCalendar(region.bbox);
  const hs = useHotspots(region.bbox, start, last, 8000);
  const status = recentLevel(cal.data?.recent);
  const season = seasonMonths(cal.data);

  const tools = (
    <>
      <RegionSelect />
      <label className="fx-select">
        <span>Date range</span>
        <select value={rangeId} onChange={(e) => setRangeId(e.target.value)} style={{ minWidth: 180 }}>
          {RANGES.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
        </select>
      </label>
    </>
  );

  return (
    <AppShell route="overview" tools={tools}>
      <PageTitle italic title="Monitor wildfire activity in" accent="near real time."
        subtitle="Explore satellite data, see fire trends, and understand risk in key regions around the world." />

      <div className="fx-grid-overview">
        <RiskMap bbox={region.bbox} hotspots={hs.data} outline className="tall" padding={30}>
          <div className="fx-map-title">
            <Flame size={30} />
            <div><b>Burning activity</b><span>{region.name}, {region.country}</span></div>
          </div>
          <span className="fx-chip fx-map-chip">NASA FIRMS · {range.label.toLowerCase()}</span>
          <div className="fx-map-legend">
            <span><i className="pt" style={{ background: "#ff3b3b" }} />High intensity · &gt;50 MW</span>
            <span><i className="pt" style={{ background: "#ff8a1a" }} />Medium · 10–50 MW</span>
            <span><i className="pt" style={{ background: "#ffd23f" }} />Low · &lt;10 MW</span>
          </div>
          {hs.data && hs.data.total > hs.data.returned && (
            <span className="fx-map-note">Showing {nf.format(hs.data.returned)} of {nf.format(hs.data.total)} hotspots</span>
          )}
        </RiskMap>

        <div className="fx-stack">
          <section className={`fx-panel ${status?.level.panel ?? ""}`}>
            <div className="fx-muted" style={{ fontSize: 15, color: "var(--fx-text)" }}>Last 30 days</div>
            {status ? (
              <>
                <div className="fx-status">
                  <span className="dot" style={{ background: status.level.color, boxShadow: `0 0 18px ${status.level.color}` }} />
                  <b style={{ color: status.level.color }}>{status.level.label}</b>
                </div>
                <p className="fx-status-text">{status.text}</p>
              </>
            ) : cal.loading ? <Loading what="Comparing with 20+ years of history…" slow /> : <p className="fx-muted">Not enough history for this area.</p>}
          </section>

          <section className="fx-panel">
            <h2 style={{ fontSize: 18 }}>Fire season ({region.name})</h2>
            {season ? (
              <div className="fx-season">
                <div><i /><span>Start</span><strong>{season.start}</strong></div>
                <div className="peak"><i /><span>Peak</span><strong>{season.peak}</strong></div>
                <div><i /><span>End</span><strong>{season.end}</strong></div>
              </div>
            ) : cal.loading ? <Loading what="Computing the typical season…" /> : <p className="fx-muted">No clear season in this area.</p>}
          </section>

          <section className="fx-panel">
            <h2 style={{ fontSize: 18 }}>Key numbers <small>(selected region)</small></h2>
            <div className="fx-kpis">
              <div><Flame size={22} /><b>{hs.data ? nf.format(hs.data.total) : "…"}</b><span>Hotspots<br />({range.label.toLowerCase()})</span></div>
              <div><CalendarDays size={22} /><b>{cal.data ? cal.data.years.complete.length : "…"}</b><span>Years of data<br />(MODIS + VIIRS)</span></div>
              <div><Layers size={22} /><b>{compact(bboxAreaKm2(region.bbox))} km²</b><span>Area analyzed<br />({region.name})</span></div>
            </div>
          </section>
        </div>
      </div>

      <div className="fx-row3">
        <a className="fx-action" href={href("forecast")}>
          <span className="ico"><TrendingUp size={28} /></span>
          <div><b>View forecast</b><span>See where fire activity may increase.</span></div><ChevronRight className="chev" />
        </a>
        <a className="fx-action" href={href("analysis")}>
          <span className="ico"><BarChart3 size={28} /></span>
          <div><b>See full analysis</b><span>Harmonization, trends, anomalies and seasons.</span></div><ChevronRight className="chev" />
        </a>
        <a className="fx-action" href={href("map")}>
          <span className="ico"><MapIcon size={28} /></span>
          <div><b>Explore map</b><span>Interact with satellite data and hotspots.</span></div><ChevronRight className="chev" />
        </a>
      </div>

      {(!session || session.role === "guest") && (
        <div className="fx-panel fx-banner guest">
          <Users size={26} color="var(--fx-orange-2)" />
          <span><b>Guest access:</b> explore fire activity, maps, forecasts, and key insights without signing in.</span>
        </div>
      )}
    </AppShell>
  );
}
