import { useEffect, useMemo, useState } from "react";
import {
  BatteryFull, BatteryWarning, Bell, FlaskConical, CircleCheck, Cpu, Droplets, Gauge, QrCode, Radio, RefreshCw, ShieldAlert, ShieldCheck, Thermometer, WifiOff, Wind,
} from "lucide-react";
import { EChart, type Option } from "../components/EChart";
import { useConfirm } from "../components/Feedback";
import { KitModal } from "../components/KitModal";
import { MapView } from "../components/MapView";
import { longDate } from "../format";
import { aoiFromBBox, boxAround } from "../geo";
import { Shell } from "../layout/Shell";
import { DEMO_KIT, addDaysIso, go, href, useApp, useForecast, useHotspots, type Kit } from "../state";
import type { Hotspots } from "../types";
import { nf } from "./common";

const RADIUS_KM = 25;
const DEMO_RADIUS_KM = 1;   // the demo kit is a single field sensor: it only reports what is within 1 km

function kmBetween(lat1: number, lon1: number, lat2: number, lon2: number) {
  const r = Math.PI / 180;
  const a = Math.sin(((lat2 - lat1) * r) / 2) ** 2 + Math.cos(lat1 * r) * Math.cos(lat2 * r) * Math.sin(((lon2 - lon1) * r) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(a));
}

function dailyCounts(h: Hotspots | null, k: Kit, end: string, days: number, radius: number) {
  const dates = Array.from({ length: days }, (_, i) => addDaysIso(end, i - days + 1));
  const n = new Map(dates.map((d) => [d, 0]));
  for (const [lon, lat, date] of h?.points ?? []) if (n.has(date) && kmBetween(k.lat, k.lon, lat, lon) <= radius) n.set(date, n.get(date)! + 1);
  return { dates, counts: dates.map((d) => n.get(d)!) };
}

/** Simulated readings for the demonstration kit only: a smooth daily cycle for a warm valley (Aipe, Huila). */
function demoReadings(k: Kit) {
  if (!k.demo) return null;
  const now = new Date(), h = now.getUTCHours() - 5 + now.getMinutes() / 60;   // Colombia time
  const day = Math.sin(((h - 9) / 24) * 2 * Math.PI);                              // peaks mid-afternoon
  const wobble = Math.sin(now.getTime() / 7.3e5) * 0.5;
  return { t: 26.5 + 5.5 * day + wobble, h: 64 - 16 * day + wobble * 3, pm: 11 + 4 * Math.max(0, day) + wobble * 2, w: 2.6 + 1.4 * Math.max(0, day) + wobble,
    battery: 86 + Math.round(Math.max(0, day) * 8), ago: 1 + (now.getMinutes() % 5) };
}

function activityOption(dates: string[], counts: number[], dark: boolean): Option {
  const axis = dark ? "#71717A" : "#8A8A92", grid = dark ? "#222" : "#E7E5E1";
  return {
    grid: { left: 32, right: 8, top: 10, bottom: 24 },
    tooltip: { trigger: "axis", backgroundColor: dark ? "#19191C" : "#fff", borderColor: grid, textStyle: { color: dark ? "#F5F5F5" : "#121214", fontFamily: "Geist Mono" } },
    xAxis: { type: "category", data: dates.map((d) => longDate(d).replace(/ \d{4}$/, "")), axisLabel: { color: axis, interval: 6, fontFamily: "Geist Mono", fontSize: 10 },
      axisTick: { show: false }, axisLine: { lineStyle: { color: grid } } },
    yAxis: { type: "value", minInterval: 1, axisLabel: { color: axis, fontFamily: "Geist Mono", fontSize: 10 }, splitLine: { lineStyle: { color: grid } } },
    series: [{ type: "bar", data: counts, itemStyle: { color: "#FF6A1A", borderRadius: [3, 3, 0, 0] }, barMaxWidth: 10 }],
  };
}

function Onboarding({ onView, onDemo }: { onView: () => void; onDemo: () => void }) {
  const { session } = useApp();
  return (
    <div className="g12">
      <section className="card c7" data-tour-target="kit-details" style={{ padding: 28 }}>
        <span className="pill ember"><span className="dot" />No kit linked yet</span>
        <h2 style={{ fontSize: 26, marginTop: 14 }}>Pair your Flarelet Kit</h2>
        <p className="muted" style={{ marginTop: 8, fontSize: 14, lineHeight: 1.6, maxWidth: 520 }}>
          The kit is a solar-powered field node. Once paired, this page shows its connection, battery and ground readings next to the
          satellite picture of the area around it.
        </p>
        <ol className="muted" style={{ marginTop: 18, paddingLeft: 18, lineHeight: 2, fontSize: 13.5 }}>
          <li><b style={{ color: "var(--text)" }}>Scan the QR code</b> on the kit, or type its code.</li>
          <li><b style={{ color: "var(--text)" }}>Verify the device</b> details.</li>
          <li><b style={{ color: "var(--text)" }}>Choose the area</b> it watches and your alerts.</li>
        </ol>
        <div className="row" style={{ marginTop: 20 }}>
          {session?.uid ? <a className="btn primary lg" href={href("kit-register")}><QrCode /> Pair a kit</a>
            : <a className="btn primary lg" href={href("signin")}>Sign in to pair a kit</a>}
          <a className="btn lg ghost" href={href("about")}>How it works</a>
          {session?.admin && <button className="btn lg" onClick={onDemo}><FlaskConical /> Use demo kit</button>}
        </div>
      </section>
      <section className="card c5" style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 14, minHeight: 320, textAlign: "center" }}>
        <img src="/brand/app_icon_oscuro.svg" alt="" width={88} height={88} />
        <b style={{ fontSize: 16 }}>Flarelet Kit</b>
        <p className="muted" style={{ fontSize: 13, maxWidth: 320 }}>Solar field node with thermal, smoke, air, wind and soil sensors.</p>
        <button className="btn" onClick={onView}>View the kit in 3D</button>
      </section>
    </div>
  );
}

export default function KitPage() {
  const { kit: storedKit, session, authReady, coverage, theme, setKit } = useApp();
  // The demo kit always shows the current demo placement, whatever was saved when it was linked.
  const kit = useMemo(() => (storedKit?.demo ? { ...storedKit, nickname: DEMO_KIT.nickname, lat: DEMO_KIT.lat, lon: DEMO_KIT.lon, areaName: DEMO_KIT.areaName } : storedKit), [storedKit]);
  const RADIUS = kit?.demo ? DEMO_RADIUS_KM : RADIUS_KM;
  useEffect(() => { if (authReady && session?.role === "emergency") go("ops"); }, [authReady, session]);
  const box = useMemo(() => (kit ? boxAround(kit.lon, kit.lat, RADIUS + (kit.demo ? 2 : 5)) : null), [kit]);
  const kitAoi = useMemo(() => (kit ? aoiFromBBox(`kit-${kit.id}`, kit.nickname, "preset", boxAround(kit.lon, kit.lat, RADIUS * (kit.demo ? 3 : 1.6))) : null), [kit]);
  const hs = useHotspots(box, addDaysIso(coverage.last, -29), coverage.last, 5000);
  const fc = useForecast(kit ? boxAround(kit.lon, kit.lat, 40) : null);
  const [span, setSpan] = useState(30);
  const [saving, setSaving] = useState(false);
  const [viewKit, setViewKit] = useState(false);
  const confirm = useConfirm();

  const { dates, counts } = useMemo(() => (kit ? dailyCounts(hs.data, kit, coverage.last, 30, RADIUS) : { dates: [], counts: [] }), [hs.data, kit, coverage.last, RADIUS]);
  const useDemo = async () => {
    if (!session?.uid) return;
    if (kit) await setKit(null);
    await setKit({ ...DEMO_KIT, owner: session.name, email: session.email ?? "", registered: new Date().toISOString().slice(0, 10) });
  };
  const modal = viewKit && <KitModal onClose={() => setViewKit(false)} />;
  if (!kit) return <Shell route="kit" title="My Kit"><Onboarding onView={() => setViewKit(true)} onDemo={useDemo} />{modal}</Shell>;

  const last24 = counts[counts.length - 1] ?? 0;
  const last7 = counts.slice(-7).reduce((a, b) => a + b, 0);
  const total = counts.reduce((a, b) => a + b, 0);
  const p = fc.data?.horizons[0]?.p_above;
  const risk = last24 > 0 ? "alert" : last7 > 3 || (p ?? 0) >= 0.6 ? "watch" : "normal";
  const history = dates.map((d, i) => ({ d, n: counts[i] })).filter((x) => x.n > 0).reverse().slice(0, 5);
  const toggleAlert = async (k: keyof Kit["alerts"]) => { setSaving(true); try { await setKit({ ...kit, alerts: { ...kit.alerts, [k]: !kit.alerts[k] } }); } finally { setSaving(false); } };

  const seg = <div className="seg">{[7, 30].map((d) => <button key={d} aria-pressed={span === d} onClick={() => setSpan(d)}>Last {d} days</button>)}</div>;
  const demo = demoReadings(kit);
  const readings: [typeof Radio, string, string][] = [[Thermometer, "Temperature", demo ? `${demo.t.toFixed(1)} °C` : "—"], [Droplets, "Humidity", demo ? `${Math.round(demo.h)}%` : "—"],
    [Wind, "PM2.5 (smoke)", demo ? `${Math.round(demo.pm)} µg/m³` : "—"], [Gauge, "Wind", demo ? `${demo.w.toFixed(1)} m/s` : "—"]];

  return (
    <Shell route="kit" title="My Kit" actions={<><span className="btn mono" style={{ cursor: "default" }}><Cpu /> {kit.id}</span>{seg}</>}>
      <div className="g12">
        {session?.admin && !kit.demo && (
          <div className="ds-banner c12"><FlaskConical size={16} color="var(--ember)" /><span>Admin: switch to the demonstration kit in Aipe, Huila.</span>
            <span className="spacer" /><button className="btn sm" onClick={useDemo}>Use demo kit</button></div>
        )}
        <section className="card c4 row" data-tour-target="kit-details" style={{ flexWrap: "nowrap", gap: 16, alignItems: "center" }}>
          <button onClick={() => setViewKit(true)} title="View the kit in 3D" aria-label="View the kit in 3D"
            style={{ width: 84, height: 84, borderRadius: 14, background: "var(--surface-3)", display: "grid", placeItems: "center", flexShrink: 0, border: "1px solid var(--line-2)", cursor: "pointer" }}>
            <img src="/brand/isotipo_naranja.svg" alt="" width={40} height={40} />
          </button>
          <div style={{ minWidth: 0 }}>
            <div className="mono" style={{ fontSize: 18, fontWeight: 500 }}>{kit.id}</div>
            <div style={{ fontSize: 13 }}>{kit.nickname}</div>
            <div className="row" style={{ marginTop: 8, gap: 8 }}>
              {demo ? <span className="pill success"><Radio size={12} /> Online · demo</span> : <span className="pill"><WifiOff size={12} /> Not connected</span>}
              <span className="row faint" style={{ fontSize: 12, gap: 4 }}>{demo ? <><BatteryFull size={14} /> {demo.battery}%</> : <><BatteryWarning size={14} /> —</>}</span>
            </div>
            <div className="faint" style={{ fontSize: 11.5, marginTop: 4 }}><RefreshCw size={11} /> Last sync: {demo ? `${demo.ago} min ago` : "never"}</div>
          </div>
        </section>

        <section className="card c3">
          <div className="label">Local risk · satellite</div>
          <div className="status" style={{ marginTop: 10 }}>
            {risk === "normal" ? <ShieldCheck size={22} color="var(--success)" /> : <ShieldAlert size={22} color={risk === "alert" ? "var(--danger)" : "var(--warning)"} />}
            <b>{risk === "alert" ? "Fire nearby" : risk === "watch" ? "Watch" : "Normal"}</b>
          </div>
          <p className="faint" style={{ marginTop: 6, fontSize: 12.5 }}>
            {hs.loading ? "Checking detections…" : last24 > 0 ? `${last24} detection${last24 > 1 ? "s" : ""} within ${RADIUS} km on ${coverage.last}`
              : `${last7} detection${last7 === 1 ? "" : "s"} within ${RADIUS} km, last 7 days`}
            {p != null && ` · next month ${Math.round(p * 100)}% above normal`}
          </p>
        </section>

        <section className="card c5">
          <div className="card-h"><h3>Live readings</h3><span className="spacer" />{demo ? <span className="pill ember">Demo kit · simulated</span> : <span className="pill">Waiting for the kit</span>}</div>
          <div className="g12" style={{ gap: 8 }}>
            {readings.map(([Icon, label, value]) => (
              <div key={label} className="c3" style={{ textAlign: "center", padding: "10px 4px", border: "1px solid var(--line)", borderRadius: "var(--r)" }}>
                <Icon size={18} className="faint" />
                <div style={{ fontSize: 18, fontWeight: 650, marginTop: 4 }}>{value}</div>
                <div className="faint" style={{ fontSize: 11 }}>{label}</div>
              </div>
            ))}
          </div>
          <p className="faint" style={{ fontSize: 11.5, marginTop: 8 }}>{demo ? "This is the team's demonstration kit: readings are simulated so the screen can be shown. Real kits show their own uploads here."
            : "Device measurements appear once the kit uploads its first reading. Nothing here is simulated."}</p>
        </section>

        <section className="card c5">
          <div className="card-h"><h3>Local activity</h3><span className="sub">last {span} days · detections within {RADIUS} km</span></div>
          <EChart option={activityOption(dates.slice(-span), counts.slice(-span), theme === "dark")} height={200} ariaLabel="Daily detections near the kit" />
        </section>

        <div className="c3">
          <MapView aoi={kitAoi!} onAoiChange={() => {}} hotspots={hs.data} circle={{ lon: kit.lon, lat: kit.lat, km: RADIUS }} tools="nav" clipToAoi={false}>
            <span className="map-ov tl mcard mono">{RADIUS} km radius</span>
          </MapView>
        </div>

        <section className="card c4">
          <div className="card-h"><Bell size={16} className="faint" /><h3>Alerts (recent)</h3></div>
          {history.length === 0 ? <div className="empty" style={{ padding: "12px 0" }}><CircleCheck /><b>No detections near the kit</b>in the last 30 days</div> : (
            <div className="list">
              {history.map((x) => (
                <div key={x.d}><span className="mono faint" style={{ fontSize: 12, width: 52 }}>{longDate(x.d).replace(/ \d{4}$/, "")}</span>
                  <div className="t"><b>{x.n} detection{x.n > 1 ? "s" : ""} nearby</b><span>within {RADIUS} km · NASA FIRMS</span></div></div>
              ))}
            </div>
          )}
        </section>

        <section className="card c6">
          <div className="card-h"><h3>Alert preferences</h3>{saving && <span className="spinner" />}</div>
          <div className="stack" style={{ gap: 10 }}>
            <label className="check"><input type="checkbox" checked={kit.alerts.fire} onChange={() => toggleAlert("fire")} /> Fire detected within {RADIUS} km</label>
            <label className="check"><input type="checkbox" checked={kit.alerts.high} onChange={() => toggleAlert("high")} /> High-risk forecast for the area</label>
            <label className="check"><input type="checkbox" checked={kit.alerts.system} onChange={() => toggleAlert("system")} /> Kit status (offline, low battery)</label>
          </div>
          <p className="faint" style={{ fontSize: 12, marginTop: 10 }}>Shown in your notifications. Email delivery is not enabled yet.</p>
        </section>

        <section className="card c6">
          <div className="card-h"><h3>Device</h3></div>
          <table className="table"><tbody>
            <tr><td>Monitored area</td><td className="r">{kit.areaName}</td></tr>
            <tr><td>Location</td><td className="r mono">{kit.lat.toFixed(3)}, {kit.lon.toFixed(3)}</td></tr>
            <tr><td>Use</td><td className="r">{kit.useCase}</td></tr>
            <tr><td>Detections (30 d)</td><td className="r mono">{hs.data ? nf.format(total) : "…"}</td></tr>
          </tbody></table>
          <div className="row" style={{ marginTop: 14 }}>
            <a className="btn sm" href={href("kit-register")}>Replace kit</a>
            <button className="btn sm" onClick={() => setViewKit(true)}>View kit</button>
            <button className="btn sm danger" onClick={async () => { if (await confirm({ title: "Unlink this kit?", body: `${kit.nickname} (${kit.id}) will be removed from your account. You can pair it again later.`, action: "Unlink", danger: true })) setKit(null); }}>Unlink</button>
          </div>
        </section>
      </div>
      {modal}
    </Shell>
  );
}
