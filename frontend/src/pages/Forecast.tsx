import { useState } from "react";
import { TrendingUp } from "lucide-react";
import { RISK_STOPS, RiskMap } from "../components/RiskMap";
import { AppShell, PageTitle, RegionSelect } from "../layout/AppShell";
import { useApp, useForecast } from "../state";
import type { ForecastResponse } from "../types";
import { Loading, horizonLabel, riskLevel } from "./common";

export function ForecastCards({ fc }: { fc: ForecastResponse }) {
  return (
    <div className="fx-row3">
      {fc.horizons.map((h) => {
        const lvl = riskLevel(h.p_above);
        const cls = lvl.key === "normal" ? (h.p_above <= 0.35 ? "low" : "normal") : lvl.key === "elevated" ? "high" : lvl.key;
        const label = lvl.key === "normal" ? (h.p_above <= 0.35 ? "Below normal" : "Near normal") : lvl.label;
        return (
          <div key={h.h} className={`fx-fc ${cls}`}>
            <small>{h.h === 1 ? "Next month" : `In ${h.h} months`} · {horizonLabel(h)}</small>
            <b>{label}</b>
            <p>
              {Math.round(h.p_above * 100)}% chance of above-normal burning
              {h.ratio != null && ` · expected ${h.ratio >= 1 ? "+" : ""}${Math.round((h.ratio - 1) * 100)}% vs. typical`}
            </p>
          </div>
        );
      })}
    </div>
  );
}

export default function Forecast() {
  const { region } = useApp();
  const [h, setH] = useState(0);
  const fc = useForecast(region.bbox);
  const skill = fc.data?.skill;

  return (
    <AppShell route="forecast" tools={<RegionSelect />}>
      <PageTitle title="Forecast" subtitle="Machine-learning outlook for the next three months, trained on the harmonized MODIS + VIIRS record." />
      {!fc.data ? (fc.loading ? <Loading what="Loading the forecast…" /> : <p className="fx-muted">No forecast for this area.</p>) : (
        <>
          <ForecastCards fc={fc.data} />
          <div className="fx-grid-overview">
            <RiskMap bbox={region.bbox} tiles={fc.data.tiles} tileDeg={fc.data.tile_deg} horizon={h} outline className="tall" padding={30}>
              <div className="fx-map-title">
                <TrendingUp size={28} />
                <div><b>Where burning may be above normal</b><span>{horizonLabel(fc.data.horizons[h])} · {fc.data.tile_deg}° cells · click a cell</span></div>
              </div>
              <div className="fx-map-chip" style={{ display: "flex", gap: 8 }}>
                {fc.data.horizons.map((x, i) => (
                  <button key={x.h} className={i === h ? "fx-btn small" : "fx-chip"} onClick={() => setH(i)}>{horizonLabel(x)}</button>
                ))}
              </div>
              <div className="fx-map-legend">
                {RISK_STOPS.map(([, color, label]) => <span key={label}><i style={{ background: color }} />{label}</span>)}
              </div>
            </RiskMap>
            <div className="fx-stack">
              <section className="fx-panel">
                <h2>How the model works</h2>
                <p className="sub" style={{ lineHeight: 1.55 }}>
                  A gradient-boosted model (LightGBM) looks at each {fc.data.tile_deg}° cell: its last three months,
                  the same month last year, its harmonized climatology, the season and El Niño / La Niña (NOAA ONI).
                  It predicts activity 1–3 months ahead and the chance that the month is above the cell's normal.
                  Data up to {fc.data.issued}.
                </p>
              </section>
              {skill && (
                <section className="fx-panel">
                  <h2>Tested on years it never saw</h2>
                  <p className="sub">Trained on 2002–2021, scored on 2022 onward, against the "same as usual" forecast.</p>
                  <table className="fx-table">
                    <tbody>
                      <tr><td><b>Horizon</b></td><td><b>Error reduction · Hit skill</b></td></tr>
                      {Object.entries(skill).map(([k, s]) => (
                        <tr key={k}><td>{k} month{k === "1" ? "" : "s"} ahead</td>
                          <td>{Math.round(s.skill_vs_climatology * 100)}% · {Math.round(s.brier_skill * 100)}%</td></tr>
                      ))}
                    </tbody>
                  </table>
                </section>
              )}
            </div>
          </div>
        </>
      )}
    </AppShell>
  );
}
