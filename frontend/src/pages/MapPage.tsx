import { useMemo, useState } from "react";
import { PenLine, SlidersHorizontal, X } from "lucide-react";
import { RISK_STOPS, RiskMap } from "../components/RiskMap";
import { AppShell } from "../layout/AppShell";
import { REGIONS, addDaysIso, useApp, useForecast, useHotspots, useLastDay } from "../state";
import type { BBox, Hotspots } from "../types";
import { nf } from "./common";

const RANGES = [
  { id: "1", label: "Day", days: 1 },
  { id: "7", label: "Week", days: 7 },
  { id: "30", label: "Month", days: 30 },
  { id: "365", label: "Year", days: 365 },
  { id: "custom", label: "Custom", days: 0 },
];

const INTENSITY = [
  { min: 0, label: "All" },
  { min: 10, label: "≥ 10 MW" },
  { min: 50, label: "≥ 50 MW" },
];

export default function MapPage() {
  const { region } = useApp();
  const last = useLastDay();
  const [box, setBox] = useState<BBox>(region.bbox);
  const [drawing, setDrawing] = useState(false);
  const [rangeId, setRangeId] = useState("7");
  const [from, setFrom] = useState(addDaysIso(last, -13));
  const [to, setTo] = useState(last);
  const [advanced, setAdvanced] = useState(false);
  const [risk, setRisk] = useState(false);
  const [minFrp, setMinFrp] = useState(0);

  const range = RANGES.find((r) => r.id === rangeId)!;
  const start = range.id === "custom" ? from : addDaysIso(last, -(range.days - 1));
  const end = range.id === "custom" ? to : last;
  const hs = useHotspots(box, start, end, 15000);
  const fc = useForecast(risk ? box : null);

  // Only what is inside the box, the dates and (optionally) the intensity filter.
  const shown = useMemo<Hotspots | null>(() => {
    if (!hs.data) return null;
    const pts = hs.data.points.filter(([lon, lat, , , frp]) =>
      lon >= box[0] && lon <= box[2] && lat >= box[1] && lat <= box[3] && (frp ?? 0) >= minFrp);
    return { ...hs.data, points: pts, returned: pts.length };
  }, [hs.data, box, minFrp]);

  return (
    <AppShell route="map">
      <div className="mn-toolbar">
        <div className="mn-seg" role="tablist" aria-label="Period">
          {RANGES.map((r) => (
            <button key={r.id} role="tab" aria-selected={rangeId === r.id} onClick={() => setRangeId(r.id)}>{r.label}</button>
          ))}
        </div>
        {range.id === "custom" && (
          <span className="mn-dates">
            <input type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} aria-label="From" />
            <span>→</span>
            <input type="date" value={to} min={from} max={last} onChange={(e) => setTo(e.target.value)} aria-label="To" />
          </span>
        )}
        <select className="mn-select" value={REGIONS.find((r) => r.bbox.join() === box.join())?.id ?? ""} aria-label="Area"
          onChange={(e) => { const r = REGIONS.find((x) => x.id === e.target.value); if (r) setBox(r.bbox); }}>
          <option value="" disabled>Custom box</option>
          {REGIONS.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
        </select>
        <button className={`mn-btn${drawing ? " on" : ""}`} onClick={() => setDrawing((d) => !d)}>
          {drawing ? <><X size={16} /> Cancel</> : <><PenLine size={16} /> Draw box</>}
        </button>
        <span className="mn-spacer" />
        <button className={`mn-btn${advanced ? " on" : ""}`} onClick={() => setAdvanced((a) => !a)} aria-expanded={advanced}>
          <SlidersHorizontal size={16} /> Advanced
        </button>
      </div>

      {advanced && (
        <div className="mn-advanced">
          <label className="mn-check"><input type="checkbox" checked={risk} onChange={(e) => setRisk(e.target.checked)} /> Forecast risk (next month)</label>
          <span className="mn-label">Intensity</span>
          <div className="mn-seg small">
            {INTENSITY.map((i) => <button key={i.min} aria-selected={minFrp === i.min} onClick={() => setMinFrp(i.min)}>{i.label}</button>)}
          </div>
        </div>
      )}

      <RiskMap bbox={box} hotspots={shown} tiles={risk ? fc.data?.tiles : null} outline className="full" padding={30}
        drawing={drawing} onDraw={(b) => { setDrawing(false); if (b) setBox(b); }}>
        <div className="mn-map-info">
          {drawing ? "Drag on the map to draw the area"
            : hs.loading ? "Loading…"
              : shown ? <><b>{nf.format(hs.data!.total)}</b> fires · {start === end ? end : `${start} → ${end}`}
                {hs.data!.total > hs.data!.returned && <span> · showing {nf.format(shown.returned)}</span>}</> : ""}
        </div>
        <div className="mn-legend">
          <span><i style={{ background: "#ff3b3b" }} />&gt;50 MW</span>
          <span><i style={{ background: "#ff8a1a" }} />10–50</span>
          <span><i style={{ background: "#ffd23f" }} />&lt;10</span>
          {risk && RISK_STOPS.map(([, color, label]) => <span key={label}><i style={{ background: color, boxShadow: `0 0 6px ${color}` }} />{label.split(" · ")[0]}</span>)}
        </div>
      </RiskMap>
    </AppShell>
  );
}
