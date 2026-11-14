import { useState } from "react";
import { Flame } from "lucide-react";
import { RISK_STOPS, RiskMap } from "../components/RiskMap";
import { AppShell, RegionSelect } from "../layout/AppShell";
import { addDaysIso, useApp, useForecast, useHotspots, useLastDay } from "../state";
import { nf } from "./common";

const RANGES = [
  { days: 1, label: "Last 24 hours" },
  { days: 7, label: "Last 7 days" },
  { days: 30, label: "Last 30 days" },
  { days: 365, label: "Last 12 months" },
];

export default function MapPage() {
  const { region } = useApp();
  const last = useLastDay();
  const [days, setDays] = useState(30);
  const [risk, setRisk] = useState(false);
  const hs = useHotspots(region.bbox, addDaysIso(last, -(days - 1)), last, 15000);
  const fc = useForecast(risk ? region.bbox : null);

  const tools = (
    <>
      <RegionSelect />
      <label className="fx-select">
        <span>Period</span>
        <select value={days} onChange={(e) => setDays(Number(e.target.value))} style={{ minWidth: 170 }}>
          {RANGES.map((r) => <option key={r.days} value={r.days}>{r.label}</option>)}
        </select>
      </label>
      <label className="fx-select" style={{ cursor: "pointer" }}>
        <input type="checkbox" checked={risk} onChange={(e) => setRisk(e.target.checked)} style={{ accentColor: "#ff7a1a", width: 18, height: 18 }} />
        <span>Forecast risk layer</span>
      </label>
    </>
  );

  return (
    <AppShell route="map" tools={tools}>
      <RiskMap bbox={region.bbox} hotspots={hs.data} tiles={risk ? fc.data?.tiles : null} tileDeg={fc.data?.tile_deg} outline className="full" padding={30}>
        <div className="fx-map-title">
          <Flame size={28} />
          <div><b>{region.name}</b><span>NASA FIRMS hotspots · {RANGES.find((r) => r.days === days)?.label.toLowerCase()} (to {last})</span></div>
        </div>
        <div className="fx-map-legend">
          <span><i className="pt" style={{ background: "#ff3b3b" }} />High intensity · &gt;50 MW</span>
          <span><i className="pt" style={{ background: "#ff8a1a" }} />Medium · 10–50 MW</span>
          <span><i className="pt" style={{ background: "#ffd23f" }} />Low · &lt;10 MW</span>
          {risk && RISK_STOPS.map(([, color, label]) => <span key={label}><i style={{ background: color }} />{label}</span>)}
        </div>
        <span className="fx-map-note">
          {hs.loading ? "Loading hotspots…" : hs.data ? `${nf.format(hs.data.returned)} of ${nf.format(hs.data.total)} hotspots shown` : ""}
        </span>
      </RiskMap>
    </AppShell>
  );
}
