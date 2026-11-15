import { useState } from "react";
import { AreaPicker } from "../components/Filters";
import { FireLegend, MapView } from "../components/MapView";
import { Shell } from "../layout/Shell";
import { addDaysIso, useApp, useForecast, useHotspots } from "../state";
import type { ForecastResponse } from "../types";
import { horizonLabel, riskLevel } from "./common";

export function ForecastCards({ fc, selected, onSelect }: { fc: ForecastResponse; selected?: number; onSelect?: (i: number) => void }) {
  return (
    <div className="g12">
      {fc.horizons.map((h, i) => {
        const lvl = riskLevel(h.p_above);
        const tone = h.p_above >= 0.75 ? "danger" : h.p_above >= 0.6 ? "ember" : h.p_above >= 0.45 ? "warning" : h.p_above <= 0.35 ? "info" : "";
        const label = lvl.key === "normal" ? (h.p_above <= 0.35 ? "Likely below normal" : "Near normal") : `${lvl.label} chance`;
        return (
          <button key={h.h} className="card hover c4" style={{ textAlign: "left", outline: selected === i ? "1px solid var(--ember-line)" : undefined }}
            onClick={() => onSelect?.(i)} aria-pressed={selected === i}>
            <div className="row"><span className="label">{h.h === 1 ? "Next month" : `In ${h.h} months`}</span><span className="spacer" /><span className="mono faint">{horizonLabel(h)}</span></div>
            <div className="kpi" style={{ marginTop: 10 }}>
              <span className="v" style={{ color: tone && tone !== "info" ? `var(--${tone === "ember" ? "ember" : tone})` : undefined }}>{Math.round(h.p_above * 100)}<small>%</small></span>
              <span className="d">chance of above-normal burning</span>
            </div>
            <div className="row" style={{ marginTop: 10 }}>
              <span className={`pill ${tone}`}><span className="dot" />{label}</span>
              {h.ratio != null && <span className="mono faint" style={{ fontSize: 12 }}>expected {h.ratio >= 1 ? "+" : ""}{Math.round((h.ratio - 1) * 100)}% vs. typical</span>}
            </div>
          </button>
        );
      })}
    </div>
  );
}

export default function Forecast() {
  const { aoi, coverage } = useApp();
  const [h, setH] = useState(0);
  const [fires, setFires] = useState(false);
  const fc = useForecast(aoi.bbox);
  const recent = useHotspots(fires ? aoi.bbox : null, addDaysIso(coverage.last, -6), coverage.last, 6000);
  const d = fc.data;

  return (
    <Shell route="forecast" title="Forecast" actions={<AreaPicker />}>
      {!d ? (
        fc.loading ? <div className="card"><div className="loading"><span className="spinner" /> Loading the forecast…</div></div>
          : <div className="card empty"><b>No forecast for this area</b>The model covers areas with a long fire record (Brazil, Colombia, Mexico, USA, Australia).</div>
      ) : d.horizons.length === 0 ? (
        <div className="card empty"><b>No forecast cells in this area</b>Choose a larger area or one inside the covered countries.</div>
      ) : (
        <>
          <ForecastCards fc={d} selected={h} onSelect={setH} />
          <div className="g12">
            <div className="c8">
              <MapView className="tall" tiles={d.tiles} horizon={h} hotspots={fires ? recent.data : null} tools="full">
                <div className="map-ov tl mcard">
                  <b>Forecast risk · {horizonLabel(d.horizons[h])}</b><br />
                  <span className="faint">{d.tile_deg}° cells · probabilities, not detected fires</span>
                </div>
                <div className="map-ov bl"><FireLegend risk /></div>
              </MapView>
              <label className="check" style={{ marginTop: 10 }}><input type="checkbox" checked={fires} onChange={(e) => setFires(e.target.checked)} /> Show fires detected in the last 7 days</label>
            </div>
            <div className="c4 stack">
              <section className="card">
                <div className="card-h"><h3>Model validation</h3><span className="sub">years it never saw (2022→)</span></div>
                <table className="table">
                  <thead><tr><th>Horizon</th><th className="r">Less error*</th><th className="r">Hit skill†</th></tr></thead>
                  <tbody>
                    {Object.entries(d.skill).map(([k, s]) => (
                      <tr key={k}><td>{k} month{k === "1" ? "" : "s"}</td>
                        <td className="r mono">{Math.round(s.skill_vs_climatology * 100)}%</td><td className="r mono">{Math.round(s.brier_skill * 100)}%</td></tr>
                    ))}
                  </tbody>
                </table>
                <p className="faint" style={{ fontSize: 11.5, marginTop: 8 }}>* vs. the seasonal average. † Brier skill for "above normal" vs. its historical frequency.</p>
              </section>
              <section className="card">
                <div className="card-h"><h3>How to read it</h3></div>
                <p className="muted" style={{ fontSize: 13, lineHeight: 1.6 }}>
                  For each {d.tile_deg}° cell, a LightGBM model uses the last three months, the same month last year, the cell's harmonized
                  climatology, the season and ENSO (NOAA ONI). A typical month has roughly an even chance of being above its own normal,
                  so values well above 50% signal elevated risk. Forecast issued from data through {d.issued}.
                </p>
              </section>
              <section className="card">
                <div className="card-h"><h3>Limitations</h3></div>
                <ul className="muted" style={{ margin: 0, paddingLeft: 18, fontSize: 12.5, lineHeight: 1.7 }}>
                  <li>It predicts how much burning, not where a specific fire will start.</li>
                  <li>Skill drops with lead time; three months ahead is a weak signal.</li>
                  <li>No weather forecast is used yet; droughts can change the picture fast.</li>
                </ul>
              </section>
            </div>
          </div>
        </>
      )}
    </Shell>
  );
}
