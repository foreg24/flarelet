import { useState } from "react";
import { Check, TrendingUp } from "lucide-react";
import { AdvancedButton, AreaPicker } from "../components/Filters";
import { MapView, RISK_LEVELS } from "../components/MapView";
import { Shell } from "../layout/Shell";
import { addDaysIso, useApp, useForecast, useHotspots } from "../state";
import type { ForecastResponse } from "../types";
import { horizonLabel } from "./common";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const short = (ym: string) => { const [y, m] = ym.split("-").map(Number); return `${MONTHS[m - 1]} ${y}`; };

export function ForecastCards({ fc, selected, onSelect }: { fc: ForecastResponse; selected?: number; onSelect?: (i: number) => void }) {
  return (
    <div className="g12" style={{ gap: 10 }}>
      {fc.horizons.map((h, i) => {
        const tone = h.p_above >= 0.75 ? "var(--danger)" : h.p_above >= 0.6 ? "var(--ember)" : h.p_above >= 0.45 ? "var(--warning)" : undefined;
        return (
          <button key={h.h} className="c4" onClick={() => onSelect?.(i)} aria-pressed={selected === i}
            style={{ textAlign: "left", padding: 14, borderRadius: "var(--r)", cursor: "pointer", background: "var(--surface-2)",
              border: `1px solid ${selected === i ? "var(--ember-line)" : "var(--line)"}` }}>
            <div style={{ fontSize: 13, fontWeight: 500 }}>{short(h.month)}</div>
            <div className="mono" style={{ fontSize: 36, fontWeight: 500, letterSpacing: "-0.03em", margin: "8px 0 6px", color: tone }}>{Math.round(h.p_above * 100)}%</div>
            {h.ratio != null && (
              <div className="row faint" style={{ fontSize: 12, gap: 6, flexWrap: "nowrap" }}>
                <Check size={13} color={h.ratio < 1 ? "var(--success)" : "var(--danger)"} />
                <span className="mono">{h.ratio >= 1 ? "+" : ""}{Math.round((h.ratio - 1) * 100)}% vs. typical</span>
              </div>
            )}
          </button>
        );
      })}
    </div>
  );
}

export default function Forecast() {
  const { aoi, coverage } = useApp();
  const [h, setH] = useState(0);
  const [advanced, setAdvanced] = useState(false);
  const [fires, setFires] = useState(false);
  const fc = useForecast(aoi.bbox);
  const recent = useHotspots(fires ? aoi.bbox : null, addDaysIso(coverage.last, -6), coverage.last, 6000);
  const d = fc.data;
  const s1 = d?.skill["1"];

  const actions = (
    <>
      <AreaPicker />
      {d && <div className="seg">{d.horizons.map((x, i) => <button key={x.h} aria-pressed={h === i} onClick={() => setH(i)}>{x.h === 1 ? "1 month" : `${x.h} months`}</button>)}</div>}
      <AdvancedButton open={advanced} onClick={() => setAdvanced((a) => !a)} />
    </>
  );

  return (
    <Shell route="forecast" title="Forecast" actions={actions}>
      {advanced && (
        <div className="card row" style={{ padding: "10px 16px" }}>
          <label className="check"><input type="checkbox" checked={fires} onChange={(e) => setFires(e.target.checked)} /> Also show fires detected in the last 7 days</label>
        </div>
      )}
      {!d ? (
        fc.loading ? <div className="card" data-tour-placeholder="forecast"><div className="loading"><span className="spinner" /> Loading the forecast…</div></div>
          : <div className="card empty" data-tour-placeholder="forecast"><b>No forecast for this area</b>The model covers areas with a long fire record (Brazil, Colombia, Mexico, USA, Australia).</div>
      ) : d.horizons.length === 0 ? (
        <div className="card empty" data-tour-placeholder="forecast"><b>No forecast cells in this area</b>Choose a larger area or one inside the covered countries.</div>
      ) : (
        <div className="g12">
          <section className="card c6" data-tour-target="forecast-months">
            <div className="card-h" style={{ flexDirection: "column", alignItems: "flex-start", gap: 2 }}>
              <h3 style={{ fontSize: 16 }}>Next 3 months</h3>
              <span className="sub">Chance of above-normal burning</span>
            </div>
            <ForecastCards fc={d} selected={h} onSelect={setH} />
            <p className="faint" style={{ fontSize: 12, marginTop: 12 }}>
              A typical month has roughly an even chance of being above its own normal; values well above 50% mean elevated risk.
            </p>
          </section>

          <section className="card c6 flush" style={{ display: "flex", flexDirection: "column" }}>
            <div className="card-h" style={{ padding: "16px 18px 0" }}>
              <h3>Forecasted risk ({short(d.horizons[0].month).split(" ")[0]} – {short(d.horizons[d.horizons.length - 1].month).split(" ")[0]})</h3>
              <span className="spacer" />
              <span className="mono faint" style={{ fontSize: 12 }}>{horizonLabel(d.horizons[h])}</span>
            </div>
            <div style={{ flex: 1, padding: 12, minHeight: 300 }}>
              <MapView className="" tiles={d.tiles} horizon={h} hotspots={fires ? recent.data : null} tools="nav">
                <div className="map-ov legend-br mcard legend">
                  <span className="label">Risk</span>
                  {RISK_LEVELS.map(([, c, l]) => <span key={l}><i style={{ background: c }} /> {l.split(" ")[0]}</span>)}
                </div>
              </MapView>
            </div>
          </section>

          <section className="card c12">
            <div className="g12" style={{ alignItems: "center" }}>
              <div className="c4 row" style={{ flexWrap: "nowrap", gap: 14 }}>
                <TrendingUp size={26} color="var(--ember)" />
                <div>
                  <b>Model performance</b>
                  <div className="muted" style={{ fontSize: 13 }}>
                    Tested on unseen years: {s1 ? `${Math.round(s1.skill_vs_climatology * 100)}% less error` : "–"} than the seasonal average.
                  </div>
                </div>
              </div>
              <div className="c8">
                <table className="table">
                  <thead><tr><th>Method</th><th>Baseline</th><th>Metric</th><th className="r">1 mo</th><th className="r">2 mo</th><th className="r">3 mo</th></tr></thead>
                  <tbody>
                    <tr>
                      <td><b>LightGBM on harmonized MODIS + VIIRS</b></td><td>Seasonal average (climatology)</td><td>Error reduction</td>
                      {["1", "2", "3"].map((k) => <td key={k} className="r mono">{d.skill[k] ? `${Math.round(d.skill[k].skill_vs_climatology * 100)}%` : "–"}</td>)}
                    </tr>
                    <tr>
                      <td></td><td>Historical frequency</td><td>Brier skill ("above normal")</td>
                      {["1", "2", "3"].map((k) => <td key={k} className="r mono">{d.skill[k] ? `${Math.round(d.skill[k].brier_skill * 100)}%` : "–"}</td>)}
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
            <p className="faint" style={{ fontSize: 12, marginTop: 14, lineHeight: 1.6 }}>
              {d.weather
                ? <>Inputs per {d.tile_deg}° cell: last three months, same month last year, harmonized climatology, season, ENSO (NOAA ONI) and observed weather: rainfall anomaly over the last 1, 3 and 6 months, temperature anomaly and how dry the target month usually is (NOAA PSL PREC/L and GHCN-CAMS).</>
                : <>Inputs per {d.tile_deg}° cell: last three months, same month last year, harmonized climatology, season and ENSO (NOAA ONI).</>}{" "}
              Trained on 2002–2021, scored on 2022 onward; data through {d.issued}. Limitations: it predicts how much burning, not where a fire starts; skill drops with lead time;
              {d.weather ? " it uses observed weather, not a weather forecast." : " no weather data is used yet."} Risk dots are probabilities, not detected fires.
            </p>
          </section>
        </div>
      )}
    </Shell>
  );
}
