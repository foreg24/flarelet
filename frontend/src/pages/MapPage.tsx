import { useMemo, useState } from "react";
import { AdvancedButton, AreaPicker, RangePicker } from "../components/Filters";
import { FireLegend, MapView } from "../components/MapView";
import { inRing } from "../geo";
import { Shell } from "../layout/Shell";
import { useApp, useForecast, useHotspots } from "../state";
import type { Hotspots } from "../types";
import { nf } from "./common";

const INTENSITY = [{ min: 0, label: "All" }, { min: 10, label: "≥ 10 MW" }, { min: 50, label: "≥ 50 MW" }];

export default function MapPage() {
  const { aoi, range } = useApp();
  const [advanced, setAdvanced] = useState(false);
  const [risk, setRisk] = useState(false);
  const [minFrp, setMinFrp] = useState(0);
  const [family, setFamily] = useState<"all" | "MODIS" | "VIIRS">("all");
  const hs = useHotspots(aoi.bbox, range.start, range.end, 20000);
  const fc = useForecast(risk ? aoi.bbox : null);

  const shown = useMemo<Hotspots | null>(() => {
    if (!hs.data) return null;
    const pts = hs.data.points.filter(([lon, lat, , fam, frp]) =>
      inRing(lon, lat, aoi.ring) && (frp ?? 0) >= minFrp && (family === "all" || fam === family));
    return { ...hs.data, points: pts, returned: pts.length };
  }, [hs.data, aoi, minFrp, family]);

  return (
    <Shell route="map" title="Map" actions={<><AreaPicker /><RangePicker /><AdvancedButton open={advanced} onClick={() => setAdvanced((a) => !a)} /></>}>
      {advanced && (
        <div className="card row" style={{ gap: 20, padding: "12px 16px" }}>
          <label className="check"><input type="checkbox" checked={risk} onChange={(e) => setRisk(e.target.checked)} /> Forecast risk layer (next month)</label>
          <span className="row"><span className="label">Intensity</span>
            <span className="seg">{INTENSITY.map((i) => <button key={i.min} aria-pressed={minFrp === i.min} onClick={() => setMinFrp(i.min)}>{i.label}</button>)}</span>
          </span>
          <span className="row"><span className="label">Sensor</span>
            <span className="seg">{(["all", "MODIS", "VIIRS"] as const).map((f) => <button key={f} aria-pressed={family === f} onClick={() => setFamily(f)}>{f === "all" ? "All" : f}</button>)}</span>
          </span>
        </div>
      )}
      <MapView className="full" data-tour-target="hotspot-map" hotspots={shown} tiles={risk ? fc.data?.tiles : null} tools="full">
        <div className="map-ov tl mcard">
          {hs.loading ? <span className="row"><span className="spinner" /> Loading detections…</span>
            : hs.error ? <span style={{ color: "var(--danger)" }}>Could not load detections.</span>
              : shown ? <><b className="mono">{nf.format(shown.returned)}</b> fire detections in <b>{aoi.name}</b>
                {hs.data && hs.data.total > hs.data.returned && <><br /><span className="faint">sample of {nf.format(hs.data.total)} in the box</span></>}</> : null}
          {shown && shown.returned === 0 && !hs.loading && <><br /><span className="faint">No detections for these dates. Try a longer range.</span></>}
        </div>
        <div className="map-ov legend-br"><FireLegend risk={risk} /></div>
      </MapView>
      <p className="faint" style={{ fontSize: 12 }}>
        Active-fire detections from NASA FIRMS (MODIS and VIIRS). Each dot is a satellite detection, not a confirmed fire perimeter. Click one for details.
      </p>
    </Shell>
  );
}
