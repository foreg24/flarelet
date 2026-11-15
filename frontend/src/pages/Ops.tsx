// Emergency operations workspace (verified emergency accounts only).
import { useEffect, useMemo, useState } from "react";
import { ChevronRight, Download, FileText, Lock, Navigation, Share2, Siren } from "lucide-react";
import { FireLegend, MapView, type Tile } from "../components/MapView";
import { aoiFromBBox } from "../geo";
import { Shell } from "../layout/Shell";
import { useNotifications } from "../notifications";
import { getOrg, type Org } from "../orgs";
import { OPS_AREAS, REGIONS, addDaysIso, go, load, save, useApp, useForecast, useHotspots, type Route } from "../state";
import type { Hotspots } from "../types";
import { horizonLabel, nf, riskLevel, useToast } from "./common";

export type OpsSection = "ops" | "ops-fires" | "ops-risk" | "ops-incidents" | "ops-alerts" | "ops-reports";

const TITLES: Record<OpsSection, string> = {
  ops: "Operations overview", "ops-fires": "Active fires", "ops-risk": "Extreme risk",
  "ops-incidents": "Incidents", "ops-alerts": "Alerts", "ops-reports": "Reports",
};

const placeOf = (lon: number, lat: number) =>
  REGIONS.find((r) => lon >= r.bbox[0] && lon <= r.bbox[2] && lat >= r.bbox[1] && lat <= r.bbox[3])?.name ?? "";
const coord = (t: Tile) => `${Math.abs(t[1]).toFixed(1)}°${t[1] < 0 ? "S" : "N"} ${Math.abs(t[0]).toFixed(1)}°${t[0] < 0 ? "W" : "E"}`;

function download(name: string, rows: (string | number)[][], header: string) {
  const blob = new Blob([`# ${header}\n${rows.map((r) => r.join(",")).join("\n")}`], { type: "text/csv" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = name; a.click(); URL.revokeObjectURL(a.href);
}

function Unavailable({ title, text }: { title: string; text: string }) {
  return (
    <section className="card empty" style={{ padding: 40 }}>
      <Lock />
      <b>{title}</b>
      <span style={{ maxWidth: 520 }}>{text}</span>
      <span className="pill" style={{ marginTop: 6 }}>Not available yet</span>
    </section>
  );
}

export default function Ops({ section }: { section: OpsSection }) {
  const { session, authReady, coverage } = useApp();
  const [org, setOrg] = useState<Org | null>(null);
  useEffect(() => {
    if (!authReady) return;
    if (session?.role !== "emergency" || !session.uid) { go("ops-access"); return; }
    getOrg(session.uid).then((o) => { if (!o || o.status === "suspended") go("ops-access"); else setOrg(o); }).catch(() => go("ops-access"));
  }, [session, authReady]);

  const [areaId, setAreaIdState] = useState<string>(() => load("flarelet-ops-area", OPS_AREAS[0].id));
  const setAreaId = (id: string) => { setAreaIdState(id); save("flarelet-ops-area", id); };
  const area = OPS_AREAS.find((a) => a.id === areaId) ?? OPS_AREAS[0];
  const aoi = useMemo(() => aoiFromBBox(`ops-${area.id}`, area.name, "preset", area.bbox), [area]);
  const [days, setDays] = useState(1);
  // The newest day is still filling in: "active" means the last complete day(s).
  const end = addDaysIso(coverage.last, -1);
  const start = addDaysIso(end, -(days - 1));
  const fires = useHotspots(section === "ops" || section === "ops-fires" || section === "ops-reports" ? area.bbox : null, start, end, 15000);
  const prev = useHotspots(section === "ops" ? area.bbox : null, addDaysIso(start, -days), addDaysIso(start, -1), 1);
  const fc = useForecast(area.bbox);
  const [toast, showToast] = useToast();
  const [focus, setFocus] = useState<Tile | null>(null);
  const notes = useNotifications();

  const tiles = fc.data?.tiles ?? [];
  const priority = useMemo(() => tiles.filter((t) => t[2] >= 0.6).sort((a, b) => b[2] * Math.max(b[5] ?? 0, 1) - a[2] * Math.max(a[5] ?? 0, 1)), [tiles]);
  const extreme = tiles.filter((t) => t[2] >= 0.75);
  const next = fc.data?.horizons[0];
  const delta = fires.data && prev.data ? fires.data.total - prev.data.total : null;
  const focusAoi = focus ? aoiFromBBox(`focus-${focus[0]}-${focus[1]}`, coord(focus), "preset", [focus[0] - 1.5, focus[1] - 1.5, focus[0] + 1.5, focus[1] + 1.5]) : null;

  const exportBrief = () => download(`flarelet-brief-${area.id}-${end}.csv`,
    [["cell", "place", "lat", "lon", "p_above_next_month", "expected", "normal"], ...priority.map((t) => [coord(t), placeOf(t[0], t[1]), t[1], t[0], t[2], t[5] ?? "", t[6] ?? ""])],
    `Flarelet priority areas · ${area.name} · forecast issued ${fc.data?.issued ?? ""} (probabilities, not detected fires)`);
  const exportFires = (h: Hotspots | null) => h && download(`flarelet-detections-${area.id}-${start}_${end}.csv`,
    [["lon", "lat", "date", "sensor", "frp_mw"], ...h.points.map((q) => [q[0], q[1], q[2], q[3], q[4] ?? ""])],
    `NASA FIRMS detections · ${area.name} · ${start} to ${end}${h.total > h.returned ? ` · sample of ${h.returned} of ${h.total}` : ""}`);
  const share = async () => {
    const text = `Flarelet · ${area.name}: ${fires.data ? nf.format(fires.data.total) : "–"} fire detections on ${end}; ${priority.length} cells at high risk next month.`;
    try { await navigator.clipboard.writeText(`${text} ${window.location.origin}`); showToast("Summary copied to the clipboard."); } catch { showToast(text); }
  };

  const areaSelect = (
    <select className="input" value={area.id} onChange={(e) => { setAreaId(e.target.value); setFocus(null); }} aria-label="Operations area">
      {OPS_AREAS.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
    </select>
  );
  const daysSeg = (
    <div className="seg">{[1, 3, 7].map((d) => <button key={d} aria-pressed={days === d} onClick={() => setDays(d)}>{d === 1 ? "24 h" : `${d} days`}</button>)}</div>
  );

  const priorityList = (n: number) => (
    <div className="list">
      {!fc.data && <div className="loading"><span className="spinner" /> Loading forecast…</div>}
      {fc.data && priority.length === 0 && <div className="empty"><b>No high-risk cells</b>Nothing above 60% for next month in this area.</div>}
      {priority.slice(0, n).map((t, i) => {
        const lvl = riskLevel(t[2]);
        return (
          <button key={coord(t)} onClick={() => setFocus(t)}>
            <span className="mono faint" style={{ width: 20 }}>{i + 1}</span>
            <div className="t"><b>{placeOf(t[0], t[1]) || coord(t)}</b><span className="mono">{coord(t)} · {Math.round(t[2] * 100)}% · exp. {Math.round(t[5] ?? 0)} vs {Math.round(t[6] ?? 0)}</span></div>
            <span className={`pill ${lvl.key === "extreme" ? "danger" : lvl.key === "high" ? "ember" : "warning"}`}>{lvl.label}</span>
            <ChevronRight />
          </button>
        );
      })}
    </div>
  );

  const opsMap = (showFires: boolean, showRisk: boolean) => (
    <MapView className="tall" aoi={focusAoi ?? aoi} onAoiChange={() => {}} hotspots={showFires ? fires.data : null} tiles={showRisk ? tiles : null}
      tools="nav" clipToAoi={false} onTileClick={setFocus}>
      <div className="map-ov bl"><FireLegend risk={showRisk} /></div>
      {focus && <button className="btn sm map-ov tl" onClick={() => setFocus(null)}>← Back to {area.name}</button>}
    </MapView>
  );

  const s = section;
  return (
    <Shell route={s as Route} title={TITLES[s]} actions={<>{areaSelect}{(s === "ops" || s === "ops-fires") && daysSeg}</>}>
      {org?.status === "pending" && (
        <div className="ds-banner warn"><span className="pill warning">Pending review</span> {org.name} has full access while the Flarelet team verifies the registration.</div>
      )}

      {s === "ops" && (
        <div className="g12">
          {[
            { k: "Outlook · next month", v: next ? riskLevel(next.p_above).label : "…", d: next ? `${Math.round(next.p_above * 100)}% chance above normal` : "", tone: next && next.p_above >= 0.6 ? "var(--ember)" : undefined },
            { k: `Fire detections · ${days === 1 ? end : `${start} → ${end}`}`, v: fires.data ? nf.format(fires.data.total) : "…",
              d: delta != null ? `${delta >= 0 ? "▲" : "▼"} ${nf.format(Math.abs(delta))} vs previous period` : "", tone: undefined },
            { k: "Extreme-risk cells", v: fc.data ? nf.format(extreme.length) : "…", d: `${priority.length} cells ≥ 60%`, tone: extreme.length ? "var(--danger)" : undefined },
            { k: "Organisation", v: org ? (org.status === "approved" ? "Verified" : "Pending") : "…", d: org?.name ?? "", tone: undefined },
          ].map((x) => (
            <section key={x.k} className="card c3"><div className="kpi"><span className="label">{x.k}</span><span className="v" style={{ color: x.tone, fontSize: 28 }}>{x.v}</span><span className="d">{x.d}</span></div></section>
          ))}
          <div className="c8">{opsMap(true, true)}</div>
          <div className="c4 stack">
            <section className="card"><div className="card-h"><Siren size={16} className="faint" /><h3>Priority areas</h3><span className="sub">next month</span></div>{priorityList(6)}</section>
            <section className="card">
              <div className="card-h"><h3>Actions</h3></div>
              <div className="stack" style={{ gap: 8 }}>
                <button className="btn primary block" onClick={share}><Share2 /> Share alert</button>
                <button className="btn block" onClick={exportBrief} disabled={!priority.length}><FileText /> Export brief</button>
                <button className="btn block" onClick={() => { const t = focus ?? priority[0]; if (t) window.open(`https://www.openstreetmap.org/directions?route=%3B${t[1]}%2C${t[0]}`, "_blank", "noopener"); }} disabled={!priority.length}><Navigation /> Directions to top area</button>
                <button className="btn block" disabled title="Needs a dispatch integration">Dispatch team · not available</button>
              </div>
            </section>
          </div>
          {fc.data?.horizons.map((h) => (
            <section key={h.h} className="card c4">
              <div className="row"><span className="label">{h.h === 1 ? "Next month" : `Month ${h.h}`}</span><span className="spacer" /><span className="mono faint">{horizonLabel(h)}</span></div>
              <div className="kpi" style={{ marginTop: 8 }}><span className="v" style={{ fontSize: 28 }}>{Math.round(h.p_above * 100)}<small>%</small></span>
                <span className="d">{riskLevel(h.p_above).label} · {h.ratio != null ? `${h.ratio >= 1 ? "+" : ""}${Math.round((h.ratio - 1) * 100)}% vs typical` : ""}</span></div>
            </section>
          ))}
        </div>
      )}

      {s === "ops-fires" && (
        <div className="g12">
          <div className="c8">{opsMap(true, false)}</div>
          <section className="card c4">
            <div className="card-h"><h3>Detections</h3><span className="sub mono">{start === end ? end : `${start} → ${end}`}</span></div>
            <div className="kpi"><span className="v">{fires.data ? nf.format(fires.data.total) : "…"}</span><span className="d">NASA FIRMS detections in {area.name}</span></div>
            <table className="table" style={{ marginTop: 14 }}><tbody>
              {(() => {
                const byDay = new Map<string, number>();
                fires.data?.points.forEach((q) => byDay.set(q[2], (byDay.get(q[2]) ?? 0) + 1));
                return [...byDay.entries()].sort((a, b) => b[0].localeCompare(a[0])).map(([d, n]) => <tr key={d}><td className="mono">{d}</td><td className="r mono">{nf.format(n)}{fires.data && fires.data.total > fires.data.returned ? "*" : ""}</td></tr>);
              })()}
            </tbody></table>
            {fires.data && fires.data.total > fires.data.returned && <p className="faint" style={{ fontSize: 11.5, marginTop: 6 }}>* counts from a sample of {nf.format(fires.data.returned)}</p>}
            <button className="btn block" style={{ marginTop: 12 }} onClick={() => exportFires(fires.data)} disabled={!fires.data}><Download /> Export detections (CSV)</button>
          </section>
        </div>
      )}

      {s === "ops-risk" && (
        <div className="g12">
          <div className="c8">{opsMap(false, true)}</div>
          <section className="card c4"><div className="card-h"><h3>Cells at high or extreme risk</h3><span className="sub">{priority.length}</span></div>
            <div style={{ maxHeight: 520, overflow: "auto" }}>{priorityList(50)}</div>
            <p className="faint" style={{ fontSize: 11.5, marginTop: 8 }}>Forecast probabilities for next month, not detected fires.</p>
          </section>
        </div>
      )}

      {s === "ops-incidents" && (
        <Unavailable title="Incident management needs an operations backend"
          text="Creating, confirming and assigning incidents requires your agency's dispatch or incident system. Flarelet does not simulate incidents or resources. Use Active fires and Extreme risk for the satellite picture." />
      )}

      {s === "ops-alerts" && (
        <div className="g12">
          <section className="card c8">
            <div className="card-h"><h3>Alerts for {area.name}</h3></div>
            <div className="list">
              {notes.notes.map((n) => (
                <div key={n.id}><span className={`pill ${n.severity === "critical" ? "danger" : n.severity === "warning" ? "warning" : "info"}`}>{n.severity}</span>
                  <div className="t"><b>{n.title}</b><span>{n.body}</span></div><span className="mono faint">{n.time}</span></div>
              ))}
            </div>
          </section>
          <section className="card c4">
            <div className="card-h"><h3>Distribute an alert</h3></div>
            <p className="muted" style={{ fontSize: 13 }}>Copy a summary to share through your own channels. Sending to teams by SMS or email needs a messaging integration.</p>
            <button className="btn primary block" style={{ marginTop: 12 }} onClick={share}><Share2 /> Copy alert summary</button>
            <button className="btn block" style={{ marginTop: 8 }} disabled>Send to team · not available</button>
          </section>
        </div>
      )}

      {s === "ops-reports" && (
        <div className="g12">
          <section className="card c6">
            <div className="card-h"><FileText size={16} className="faint" /><h3>Priority brief</h3></div>
            <p className="muted" style={{ fontSize: 13 }}>Ranked forecast cells for next month in {area.name}, with expected vs. typical activity.</p>
            <button className="btn primary" style={{ marginTop: 12 }} onClick={exportBrief} disabled={!priority.length}><Download /> Download CSV</button>
          </section>
          <section className="card c6">
            <div className="card-h"><FileText size={16} className="faint" /><h3>Fire detections</h3></div>
            <p className="muted" style={{ fontSize: 13 }}>NASA FIRMS detections for {area.name} on <span className="mono">{end}</span>.</p>
            <button className="btn primary" style={{ marginTop: 12 }} onClick={() => exportFires(fires.data)} disabled={!fires.data}><Download /> Download CSV</button>
          </section>
        </div>
      )}
      {toast && <div className="toast" role="status">{toast}</div>}
    </Shell>
  );
}
