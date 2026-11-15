import { useEffect, useMemo, useState } from "react";
import {
  ChevronRight, CloudSun, FileText, Flame, HardHat, Navigation, Share2, Siren, TriangleAlert, Truck,
} from "lucide-react";
import { RISK_STOPS, RiskMap, type Tile } from "../components/RiskMap";
import { AppShell, PageTitle } from "../layout/AppShell";
import { getOrg, type Org } from "../orgs";
import { OPS_AREAS, REGIONS, addDaysIso, go, useApp, useForecast, useHotspots, useLastDay } from "../state";
import { horizonLabel, nf, riskLevel, useToast } from "./common";

/** Nearest named region (for labelling forecast cells). */
function placeOf(lon: number, lat: number) {
  const inside = REGIONS.find((r) => lon >= r.bbox[0] && lon <= r.bbox[2] && lat >= r.bbox[1] && lat <= r.bbox[3]);
  return inside ? `${inside.name}, ${inside.country}` : OPS_AREAS.find((a) => lon >= a.bbox[0] && lon <= a.bbox[2] && lat >= a.bbox[1] && lat <= a.bbox[3])?.name ?? "";
}

const cellId = (t: Tile) => `${t[1] < 0 ? "S" : "N"}${Math.abs(t[1]).toFixed(2)}·${t[0] < 0 ? "W" : "E"}${Math.abs(t[0]).toFixed(2)}`;

export default function Emergency() {
  const { session, authReady } = useApp();
  const [org, setOrg] = useState<Org | null>(null);
  // Only registered emergency organisations get here.
  useEffect(() => {
    if (!authReady) return;
    if (session?.role !== "emergency" || !session.uid) { go("ops-access"); return; }
    getOrg(session.uid).then((o) => { if (!o || o.status === "suspended") go("ops-access"); else setOrg(o); });
  }, [session, authReady]);
  const [areaId, setAreaId] = useState(OPS_AREAS[0].id);
  const area = OPS_AREAS.find((a) => a.id === areaId)!;
  // The newest day is still filling in (NRT files update through the day): use the last full day.
  const day = addDaysIso(useLastDay(), -1);
  const today = useHotspots(area.bbox, day, day, 8000);
  const yesterday = useHotspots(area.bbox, addDaysIso(day, -1), addDaysIso(day, -1), 1);
  const fc = useForecast(area.bbox);
  const [toast, showToast] = useToast();
  const [focus, setFocus] = useState<Tile | null>(null);

  const tiles = fc.data?.tiles ?? [];
  const alerts = useMemo(() => tiles
    .filter((t) => t[2] >= 0.6)
    .map((t) => ({ t, score: t[2] * Math.max(t[5] ?? 0, 1) }))
    .sort((a, b) => b.score - a.score), [tiles]);
  const extreme = tiles.filter((t) => t[2] >= 0.75).length;
  const next = fc.data?.horizons[0];
  const lvl = next ? riskLevel(next.p_above) : null;
  const level = { label: lvl?.label.toUpperCase() ?? "…",
    text: next ? `${Math.round(next.p_above * 100)}% chance of above-normal burning across the area` : "" };
  const delta = today.data && yesterday.data ? today.data.total - yesterday.data.total : null;

  const exportBrief = () => {
    const rows = [["cell", "place", "lat", "lon", "p_above_next_month", "expected_cell_days", "normal_cell_days"],
      ...alerts.map(({ t }) => [cellId(t), placeOf(t[0], t[1]), t[1], t[0], t[2], t[5] ?? "", t[6] ?? ""])];
    const blob = new Blob([`# Flarelet incident brief · ${area.name} · hotspots ${day} · forecast issued ${fc.data?.issued}\n`
      + rows.map((r) => r.join(",")).join("\n")], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `flarelet-brief-${area.id}-${day}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const share_ = async () => {
    const text = `Flarelet · ${area.name}: ${today.data ? nf.format(today.data.total) : "–"} hotspots on ${day}; ${alerts.length} forecast cells at high risk.`;
    try { await navigator.clipboard.writeText(`${text} ${window.location.href}`); showToast("Alert summary copied to the clipboard."); }
    catch { showToast(text); }
  };

  const tools = (
    <label className="fx-select">
      <span>Operations area</span>
      <select value={areaId} onChange={(e) => setAreaId(e.target.value)} style={{ minWidth: 200 }}>
        {OPS_AREAS.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
      </select>
    </label>
  );

  return (
    <AppShell route="emergency" tools={tools}>
      {org?.status === "pending" && (
        <div className="fx-panel" style={{ padding: "12px 16px", color: "var(--text-2)", fontSize: 14 }}>
          <span className="fx-pill elevated" style={{ marginRight: 10 }}>PENDING REVIEW</span>
          {org.name} has full access while the Flarelet team reviews the registration.
        </div>
      )}
      <PageTitle italic title="Emergency operations" subtitle="Satellite fire activity, forecast risk, and critical areas for response coordination." />

      <div className="fx-row4">
        <div className="fx-kpi alert">
          <Siren size={34} />
          <div><small>Outlook · next month</small><b style={{ fontSize: 26 }}>{fc.data ? level.label : "…"}</b><small>{level.text}</small></div>
        </div>
        <div className="fx-kpi">
          <Flame size={32} />
          <div><small>Active fires (hotspots, {day})</small><b>{today.data ? nf.format(today.data.total) : "…"}</b>
            {delta != null && <em style={{ color: delta > 0 ? "#ff6b6b" : "#3ddc74" }}>{delta > 0 ? "↑" : "↓"} {nf.format(Math.abs(delta))} vs. day before</em>}</div>
        </div>
        <div className="fx-kpi">
          <TriangleAlert size={32} />
          <div><small>Extreme-risk cells (≥75%)</small><b>{fc.data ? nf.format(extreme) : "…"}</b><em>{alerts.length} at high risk</em></div>
        </div>
        <div className="fx-kpi">
          <HardHat size={32} />
          <div><small>Deployed resources <span className="fx-tag demo">Demo</span></small><b>—</b><em>Connect a dispatch system</em></div>
        </div>
      </div>

      <div className="fx-grid-overview">
        <RiskMap bbox={focus ? [focus[0] - 2, focus[1] - 2, focus[0] + 2, focus[1] + 2] : area.bbox} tiles={tiles} tileDeg={fc.data?.tile_deg}
          hotspots={today.data} className="tall" padding={20}>
          <div className="fx-map-legend">
            <b>Legend</b>
            <span><i className="pt" style={{ background: "#ff8a1a" }} />Active fire (hotspot, last day)</span>
            {RISK_STOPS.map(([, color, label]) => <span key={label}><i style={{ background: color }} />{label.split(" · ")[0]} risk next month</span>)}
          </div>
          {focus && <button className="fx-chip fx-map-chip" onClick={() => setFocus(null)}>Back to {area.name}</button>}
        </RiskMap>

        <section className="fx-panel">
          <div className="fx-panel-head"><h2><Siren size={24} color="#ff6b6b" /> Priority areas ({alerts.length})</h2></div>
          <p className="sub">Forecast cells most likely to burn above normal next month, ranked by expected activity.</p>
          <div className="fx-list" style={{ maxHeight: 420, overflow: "auto" }}>
            {!fc.data && <p className="fx-muted">Loading forecast…</p>}
            {alerts.slice(0, 12).map(({ t }) => {
              const lvl = riskLevel(t[2]);
              return (
                <button key={cellId(t)} onClick={() => setFocus(t)}>
                  <span className="fx-thumb" />
                  <div className="t">
                    <b>{Math.abs(t[1]).toFixed(1)}°{t[1] < 0 ? "S" : "N"} {Math.abs(t[0]).toFixed(1)}°{t[0] < 0 ? "W" : "E"} · {placeOf(t[0], t[1])}</b>
                    <span>{Math.round(t[2] * 100)}% chance above normal · expected {Math.round(t[5] ?? 0)} vs. {Math.round(t[6] ?? 0)} typical</span>
                  </div>
                  <span className={`fx-pill ${lvl.key}`}>{lvl.label.toUpperCase()}</span>
                  <ChevronRight size={18} />
                </button>
              );
            })}
          </div>
        </section>
      </div>

      <div className="fx-row4">
        <button className="fx-btn danger" onClick={() => showToast("Demo: dispatch would connect to your agency's system.")}><Truck size={20} /> Dispatch team <span className="fx-tag demo" style={{ color: "#fff" }}>Demo</span></button>
        <button className="fx-btn ghost" onClick={() => {
          const t = focus ?? alerts[0]?.t;
          if (t) window.open(`https://www.openstreetmap.org/directions?route=%3B${t[1]}%2C${t[0]}`, "_blank", "noopener");
        }}><Navigation size={20} /> Open route</button>
        <button className="fx-btn ghost" onClick={share_}><Share2 size={20} /> Share alert</button>
        <button className="fx-btn ghost" onClick={exportBrief} disabled={!alerts.length}><FileText size={20} /> Export incident brief</button>
      </div>

      <section className="fx-panel" style={{ display: "grid", gridTemplateColumns: "minmax(240px, 0.9fr) minmax(0, 3fr)", gap: 20, alignItems: "center" }}>
        <div style={{ display: "flex", gap: 14 }}>
          <CloudSun size={44} color="#ff6b6b" />
          <div>
            <h2>Risk forecast</h2>
            <small className="fx-muted">Next 3 months</small>
            <p className="sub" style={{ margin: 0 }}>Chance of above-normal burning across {area.name}, from the harmonized-record model.</p>
          </div>
        </div>
        <div className="fx-row3">
          {fc.data?.horizons.map((h) => {
            const lvl = riskLevel(h.p_above);
            const cls = lvl.key === "elevated" ? "high" : lvl.key === "normal" ? "normal" : lvl.key;
            return (
              <div key={h.h} className={`fx-fc ${cls}`}>
                <small>{h.h === 1 ? "Next month" : `Month ${h.h}`} · {horizonLabel(h)}</small>
                <b>{lvl.label}</b>
                <p>{Math.round(h.p_above * 100)}% chance above normal{h.ratio != null && ` · ${h.ratio >= 1 ? "+" : ""}${Math.round((h.ratio - 1) * 100)}% vs. typical`}</p>
              </div>
            );
          })}
        </div>
      </section>
      {toast && <div className="fx-toast" role="status">{toast}</div>}
    </AppShell>
  );
}
