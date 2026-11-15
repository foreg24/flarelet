import { ArrowRight, ChartColumn, LogIn, Map as MapIcon, TrendingUp } from "lucide-react";
import { AreaPicker, RangePicker } from "../components/Filters";
import { FireLegend, MapView } from "../components/MapView";
import { compact } from "../format";
import { areaKm2 } from "../geo";
import { Shell } from "../layout/Shell";
import { hasHistory, href, useApp, useCalendar, useHotspots } from "../state";
import { nf, recentLevel, seasonMonths } from "./common";

export default function Overview() {
  const { aoi, range, session } = useApp();
  const history = hasHistory(aoi.bbox);
  const cal = useCalendar(history ? aoi.bbox : null);
  const hs = useHotspots(aoi.bbox, range.start, range.end, 8000);
  const status = recentLevel(cal.data?.recent);
  const season = seasonMonths(cal.data);
  const days = Math.round((Date.parse(range.end) - Date.parse(range.start)) / 864e5) + 1;

  return (
    <Shell route="overview" title="Overview" actions={<><AreaPicker /><RangePicker /></>}>
      <div className="g12">
        <div className="c8">
          <MapView className="tall" hotspots={hs.data} tools="full">
            <div className="map-ov tl mcard">
              <b>{aoi.name}</b><br />
              <span className="mono">{range.start === range.end ? range.end : `${range.start} → ${range.end}`}</span>
            </div>
            <div className="map-ov bl"><FireLegend /></div>
          </MapView>
        </div>

        <div className="c4 stack">
          <section className="card">
            <div className="card-h"><h3>Last 30 days</h3><span className="sub">vs. same dates in past years</span></div>
            {!history ? (
              <p className="muted">No historical record here. Full history covers Brazil, Colombia, Mexico, the USA and Australia.</p>
            ) : status ? (
              <>
                <div className="status"><span className="dot" style={{ background: status.level.color }} /><b>{status.level.label}</b></div>
                <p className="muted" style={{ marginTop: 6, fontSize: 13 }}>{status.text}</p>
              </>
            ) : cal.loading ? (
              <div className="loading"><span className="spinner" /> Comparing with 25 years of history… (a new area can take 1–2 min)</div>
            ) : <p className="muted">Not enough data for this area.</p>}
          </section>

          <section className="card">
            <div className="card-h"><h3>Fire season</h3><span className="sub">typical timing</span></div>
            {season ? (
              <div className="timeline">
                <div><i /><span>Start</span><b>{season.start}</b></div>
                <div className="peak"><i /><span>Peak</span><b>{season.peak}</b></div>
                <div><i /><span>End</span><b>{season.end}</b></div>
              </div>
            ) : cal.loading ? <div className="skel" style={{ height: 52 }} /> : <p className="muted">No clear season for this area.</p>}
          </section>

          <section className="card">
            <div className="card-h"><h3>Key numbers</h3></div>
            <div className="kpi-row" style={{ "--n": 3 } as React.CSSProperties}>
              <div className="kpi">
                <span className="v">{hs.data ? compact(hs.data.total) : "–"}</span>
                <span className="d">Fire detections, {days === 1 ? "1 day" : `${days} days`}</span>
              </div>
              <div className="kpi">
                <span className="v">{cal.data ? cal.data.years.complete.length : history ? "–" : "0"}</span>
                <span className="d">Years of record</span>
              </div>
              <div className="kpi">
                <span className="v">{compact(areaKm2(aoi.ring))}<small>km²</small></span>
                <span className="d">Area selected</span>
              </div>
            </div>
          </section>
        </div>

        {[
          { r: "forecast" as const, icon: TrendingUp, t: "Forecast", d: "Where burning may rise in the next 3 months" },
          { r: "map" as const, icon: MapIcon, t: "Map", d: "Explore every detection in your area and dates" },
          { r: "analysis" as const, icon: ChartColumn, t: "Analysis", d: "Harmonization, seasons and anomalies" },
        ].map(({ r, icon: Icon, t, d }) => (
          <a key={r} href={href(r)} className="card hover c4 row" style={{ flexWrap: "nowrap" }}>
            <Icon size={18} color="var(--ember)" />
            <div style={{ minWidth: 0 }}><b style={{ fontWeight: 600 }}>{t}</b><div className="faint" style={{ fontSize: 12.5 }}>{d}</div></div>
            <span className="spacer" /><ArrowRight size={16} className="faint" />
          </a>
        ))}

        {(!session || session.role === "guest") && (
          <div className="ds-banner c12">
            <span>You're exploring as a guest. Sign in to save your area, register a kit and get alerts.</span>
            <span className="spacer" />
            <a className="btn sm primary" href={href("landing")}><LogIn /> Sign in</a>
          </div>
        )}
        {hs.data && hs.data.total > hs.data.returned && (
          <p className="faint c12" style={{ fontSize: 12 }}>Map shows a sample of {nf.format(hs.data.returned)} of {nf.format(hs.data.total)} detections for speed.</p>
        )}
      </div>
    </Shell>
  );
}
