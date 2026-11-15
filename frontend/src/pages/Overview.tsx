import { useState } from "react";
import { ArrowRight, CalendarDays, Flame, Layers, LogIn } from "lucide-react";
import { AdvancedButton, AreaPicker, RangePicker } from "../components/Filters";
import { FireLegend, MapView } from "../components/MapView";
import { compact } from "../format";
import { areaKm2 } from "../geo";
import { Shell } from "../layout/Shell";
import { hasHistory, href, useApp, useCalendar, useForecast, useHotspots } from "../state";
import { recentLevel, seasonMonths } from "./common";

const w = (v: number) => `${v < 0 ? "W" : "E"} ${Math.abs(v).toFixed(2)}`;
const s = (v: number) => `${v < 0 ? "S" : "N"} ${Math.abs(v).toFixed(2)}`;

export default function Overview() {
  const { aoi, range, session } = useApp();
  const [advanced, setAdvanced] = useState(false);
  const [risk, setRisk] = useState(false);
  const history = hasHistory(aoi.bbox);
  const cal = useCalendar(history ? aoi.bbox : null);
  const hs = useHotspots(aoi.bbox, range.start, range.end, 8000);
  const fc = useForecast(risk ? aoi.bbox : null);
  const status = recentLevel(cal.data?.recent);
  const season = seasonMonths(cal.data);
  const days = Math.round((Date.parse(range.end) - Date.parse(range.start)) / 864e5) + 1;
  const firstYear = cal.data?.years.complete[0];
  const lastYear = cal.data?.years.complete[cal.data.years.complete.length - 1];
  const ratio = cal.data?.recent?.ratio;

  return (
    <Shell route="overview" title="Overview" actions={<><AreaPicker /><RangePicker /><AdvancedButton open={advanced} onClick={() => setAdvanced((a) => !a)} /></>}>
      {advanced && (
        <div className="card row" style={{ padding: "10px 16px" }}>
          <label className="check"><input type="checkbox" checked={risk} onChange={(e) => setRisk(e.target.checked)} /> Show forecast risk for next month (probabilities, not fires)</label>
        </div>
      )}
      <div className="g12">
        <div className="c8">
          <MapView className="tall" hotspots={hs.data} tiles={risk ? fc.data?.tiles : null} tools="full">
            <div className="map-ov tl mcard">
              <b>{aoi.name}</b><br />
              <span className="mono">{w(aoi.bbox[0])}  {s(aoi.bbox[1])}</span>
            </div>
            <div className="map-ov legend-br"><FireLegend risk={risk} /></div>
          </MapView>
        </div>

        <div className="c4 stack">
          <section className="card">
            <div className="label">Last 30 days</div>
            {!history ? (
              <p className="muted" style={{ marginTop: 8 }}>No historical record here. Full history covers Brazil, Colombia, Mexico, the USA and Australia.</p>
            ) : status ? (
              <div className="row" style={{ marginTop: 12, alignItems: "flex-start", flexWrap: "nowrap", gap: 14 }}>
                <span style={{ width: 34, height: 34, borderRadius: "50%", flexShrink: 0, display: "grid", placeItems: "center",
                  background: `color-mix(in srgb, ${status.level.color} 18%, transparent)` }}>
                  <span style={{ width: 12, height: 12, borderRadius: "50%", background: status.level.color }} />
                </span>
                <div>
                  <div style={{ fontSize: 22, fontWeight: 600, letterSpacing: "-0.02em" }}>{status.level.label}</div>
                  <div className="faint mono" style={{ fontSize: 12.5, marginTop: 2 }}>
                    {cal.data?.recent?.percentile != null && `${Math.round(cal.data.recent.percentile * 100)}th percentile`}
                    {firstYear && <><br />vs. historical ({firstYear}–{lastYear})</>}
                  </div>
                </div>
              </div>
            ) : cal.loading ? (
              <div className="loading" style={{ marginTop: 10 }}><span className="spinner" /> Comparing with 25 years… (a new area can take 1–2 min)</div>
            ) : <p className="muted" style={{ marginTop: 8 }}>Not enough data for this area.</p>}
          </section>

          <section className="card">
            <div className="label" style={{ marginBottom: 14 }}>Fire season</div>
            {season ? (
              <div className="timeline">
                <div><i /><span>Start</span><b>{season.start}</b></div>
                <div className="peak"><i /><span>Peak</span><b>{season.peak}</b></div>
                <div><i /><span>End</span><b>{season.end}</b></div>
              </div>
            ) : cal.loading ? <div className="skel" style={{ height: 52 }} /> : <p className="muted">No clear season for this area.</p>}
          </section>
        </div>

        <div className="c8 g12" style={{ gap: 16 }}>
          <section className="card c4 row" style={{ flexWrap: "nowrap", gap: 14 }}>
            <Flame size={22} color="var(--ember)" />
            <div className="kpi">
              <span className="v">{hs.data ? compact(hs.data.total) : "–"}</span>
              <span className="d">Hotspots (last {days === 1 ? "day" : `${days} days`})</span>
              {ratio != null && <span className={`delta ${ratio >= 1 ? "delta-up" : "delta-down"}`}>{ratio >= 1 ? "▲" : "▼"} {Math.abs(Math.round((ratio - 1) * 100))}% vs. baseline (30 d)</span>}
            </div>
          </section>
          <section className="card c4 row" style={{ flexWrap: "nowrap", gap: 14 }}>
            <CalendarDays size={22} color="var(--ember)" />
            <div className="kpi">
              <span className="v">{cal.data ? cal.data.years.complete.length : history ? "–" : "0"}</span>
              <span className="d">Years of data{firstYear ? ` (${firstYear}–${lastYear})` : ""}</span>
            </div>
          </section>
          <section className="card c4 row" style={{ flexWrap: "nowrap", gap: 14 }}>
            <Layers size={22} color="var(--ember)" />
            <div className="kpi">
              <span className="v">{compact(areaKm2(aoi.ring))}<small>km²</small></span>
              <span className="d">Area analyzed</span>
            </div>
          </section>
        </div>
        <div className="c4 stack" style={{ gap: 10, justifyContent: "center" }}>
          <a className="btn lg block" href={href("forecast")} style={{ justifyContent: "space-between" }}>View forecast <ArrowRight /></a>
          <a className="btn lg block" href={href("analysis")} style={{ justifyContent: "space-between" }}>Go to analysis <ArrowRight /></a>
          <a className="btn lg block" href={href("map")} style={{ justifyContent: "space-between" }}>Explore map <ArrowRight /></a>
        </div>

        {(!session || session.role === "guest") && (
          <div className="ds-banner c12">
            <span>You're exploring as a guest. Sign in to save your area, register a kit and get alerts.</span>
            <span className="spacer" />
            <a className="btn sm primary" href={href("landing")}><LogIn /> Sign in</a>
          </div>
        )}
      </div>
    </Shell>
  );
}
