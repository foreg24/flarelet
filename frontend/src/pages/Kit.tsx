import { useEffect, useMemo, useState } from "react";
import {
  BatteryWarning, Bell, CircleCheck, Cpu, MapPin, QrCode, Radio, RefreshCw, Satellite, ShieldAlert, ShieldCheck, WifiOff,
} from "lucide-react";
import { EChart, type Option } from "../components/EChart";
import { MapView } from "../components/MapView";
import { longDate } from "../format";
import { aoiFromBBox, boxAround } from "../geo";
import { Shell } from "../layout/Shell";
import { addDaysIso, go, href, useApp, useForecast, useHotspots, type Kit } from "../state";
import type { Hotspots } from "../types";
import { nf, riskLevel } from "./common";

const RADIUS_KM = 25;

function kmBetween(lat1: number, lon1: number, lat2: number, lon2: number) {
  const r = Math.PI / 180;
  const a = Math.sin(((lat2 - lat1) * r) / 2) ** 2 + Math.cos(lat1 * r) * Math.cos(lat2 * r) * Math.sin(((lon2 - lon1) * r) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(a));
}

function dailyCounts(h: Hotspots | null, k: Kit, end: string, days: number) {
  const dates = Array.from({ length: days }, (_, i) => addDaysIso(end, i - days + 1));
  const n = new Map(dates.map((d) => [d, 0]));
  for (const [lon, lat, date] of h?.points ?? []) if (n.has(date) && kmBetween(k.lat, k.lon, lat, lon) <= RADIUS_KM) n.set(date, n.get(date)! + 1);
  return { dates, counts: dates.map((d) => n.get(d)!) };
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

function Onboarding() {
  const { session } = useApp();
  return (
    <div className="g12">
      <section className="card c7" style={{ padding: 28 }}>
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
            : <a className="btn primary lg" href={href("landing")}>Sign in to pair a kit</a>}
          <a className="btn lg ghost" href={href("about")}>How it works</a>
        </div>
      </section>
      <section className="card flush c5" style={{ minHeight: 320 }}>
        <iframe className="fx-iframe" src={`${import.meta.env.BASE_URL}kit/flarelet-kit-3d.html`} title="Flarelet kit 3D preview" loading="lazy" style={{ minHeight: 320 }} />
      </section>
    </div>
  );
}

export default function KitPage() {
  const { kit, session, authReady, coverage, theme, setKit } = useApp();
  useEffect(() => { if (authReady && session?.role === "emergency") go("ops"); }, [authReady, session]);
  const box = useMemo(() => (kit ? boxAround(kit.lon, kit.lat, RADIUS_KM + 5) : null), [kit]);
  const kitAoi = useMemo(() => (kit ? aoiFromBBox(`kit-${kit.id}`, kit.nickname, "preset", boxAround(kit.lon, kit.lat, RADIUS_KM * 1.6)) : null), [kit]);
  const hs = useHotspots(box, addDaysIso(coverage.last, -29), coverage.last, 5000);
  const fc = useForecast(kit ? boxAround(kit.lon, kit.lat, 40) : null);
  const [span, setSpan] = useState(30);
  const [saving, setSaving] = useState(false);

  const { dates, counts } = useMemo(() => (kit ? dailyCounts(hs.data, kit, coverage.last, 30) : { dates: [], counts: [] }), [hs.data, kit, coverage.last]);
  if (!kit) return <Shell route="kit" title="My Kit"><Onboarding /></Shell>;

  const last24 = counts[counts.length - 1] ?? 0;
  const last7 = counts.slice(-7).reduce((a, b) => a + b, 0);
  const total = counts.reduce((a, b) => a + b, 0);
  const p = fc.data?.horizons[0]?.p_above;
  const risk = last24 > 0 ? "alert" : last7 > 3 || (p ?? 0) >= 0.6 ? "watch" : "normal";
  const history = dates.map((d, i) => ({ d, n: counts[i] })).filter((x) => x.n > 0).reverse().slice(0, 5);
  const toggleAlert = async (k: keyof Kit["alerts"]) => { setSaving(true); try { await setKit({ ...kit, alerts: { ...kit.alerts, [k]: !kit.alerts[k] } }); } finally { setSaving(false); } };

  return (
    <Shell route="kit" title="My Kit" actions={<span className="mono faint">{kit.id}</span>}>
      <section className="card row" style={{ gap: 24 }}>
        <div className="row" style={{ flexWrap: "nowrap" }}><Cpu size={20} className="faint" /><div><b>{kit.nickname}</b><div className="faint" style={{ fontSize: 12 }}>Flarelet Kit · registered {kit.registered}</div></div></div>
        <span className="pill"><WifiOff size={12} /> Never connected</span>
        <span className="row faint" style={{ fontSize: 12.5 }}><BatteryWarning size={15} /> Battery: no data</span>
        <span className="row faint" style={{ fontSize: 12.5 }}><RefreshCw size={15} /> Last sync: —</span>
        <span className="spacer" />
        <span className="row faint" style={{ fontSize: 12.5 }}><MapPin size={15} /> {kit.areaName} · {RADIUS_KM} km</span>
      </section>

      <div className="g12">
        <section className="card c4">
          <div className="card-h"><Satellite size={16} className="faint" /><h3>Local status</h3><span className="sub">from satellites</span></div>
          <div className="status">
            {risk === "normal" ? <ShieldCheck size={22} color="var(--success)" /> : <ShieldAlert size={22} color={risk === "alert" ? "var(--danger)" : "var(--warning)"} />}
            <b>{risk === "alert" ? "Fire nearby" : risk === "watch" ? "Watch" : "Normal"}</b>
          </div>
          <p className="muted" style={{ marginTop: 8, fontSize: 13 }}>
            {hs.loading ? "Checking detections…" : last24 > 0 ? `${last24} detection${last24 > 1 ? "s" : ""} within ${RADIUS_KM} km on ${coverage.last}.`
              : `${last7} detection${last7 === 1 ? "" : "s"} within ${RADIUS_KM} km in the last 7 days.`}
            {p != null && ` Next month: ${riskLevel(p).label.toLowerCase()} risk (${Math.round(p * 100)}% chance above normal).`}
          </p>
        </section>

        <section className="card c4">
          <div className="card-h"><Radio size={16} className="faint" /><h3>Kit readings</h3><span className="sub">from the device</span></div>
          <div className="empty" style={{ padding: "12px 0" }}>
            <WifiOff />
            <b>No readings received yet</b>
            Temperature, humidity, smoke and wind appear here once the kit connects and uploads its first measurement.
          </div>
        </section>

        <section className="card c4">
          <div className="card-h"><Bell size={16} className="faint" /><h3>Alerts</h3>{saving && <span className="spinner" />}</div>
          <div className="stack" style={{ gap: 10 }}>
            <label className="check"><input type="checkbox" checked={kit.alerts.fire} onChange={() => toggleAlert("fire")} /> Fire detected within {RADIUS_KM} km</label>
            <label className="check"><input type="checkbox" checked={kit.alerts.high} onChange={() => toggleAlert("high")} /> High-risk forecast for the area</label>
            <label className="check"><input type="checkbox" checked={kit.alerts.system} onChange={() => toggleAlert("system")} /> Kit status (offline, low battery)</label>
          </div>
          <p className="faint" style={{ fontSize: 12, marginTop: 10 }}>Shown in your notifications. Email delivery is not enabled yet.</p>
        </section>

        <section className="card c8">
          <div className="card-h">
            <h3>Local fire activity</h3><span className="sub">satellite detections within {RADIUS_KM} km</span><span className="spacer" />
            <div className="seg">{[7, 30].map((d) => <button key={d} aria-pressed={span === d} onClick={() => setSpan(d)}>{d}D</button>)}</div>
          </div>
          <EChart option={activityOption(dates.slice(-span), counts.slice(-span), theme === "dark")} height={220} ariaLabel="Daily detections near the kit" />
        </section>

        <section className="card c4">
          <div className="card-h"><h3>History</h3><span className="sub">last 30 days</span></div>
          {history.length === 0 ? <div className="empty" style={{ padding: "12px 0" }}><CircleCheck /><b>No detections near the kit</b></div> : (
            <div className="list">
              {history.map((x) => (
                <div key={x.d}><span style={{ width: 8, height: 8, borderRadius: "50%", background: "var(--danger)", flexShrink: 0 }} />
                  <div className="t"><b>{x.n} detection{x.n > 1 ? "s" : ""} nearby</b><span className="mono">{x.d}</span></div></div>
              ))}
            </div>
          )}
        </section>

        <div className="c8">
          <MapView aoi={kitAoi!} onAoiChange={() => {}} hotspots={hs.data} circle={{ lon: kit.lon, lat: kit.lat, km: RADIUS_KM }} tools="nav" clipToAoi={false}>
            <div className="map-ov tl mcard"><b>Monitoring area</b><br /><span className="mono">{kit.lat.toFixed(3)}, {kit.lon.toFixed(3)}</span> · {RADIUS_KM} km</div>
          </MapView>
        </div>
        <section className="card c4">
          <div className="card-h"><h3>Device</h3></div>
          <table className="table"><tbody>
            <tr><td>Kit code</td><td className="r mono">{kit.id}</td></tr>
            <tr><td>Use</td><td className="r">{kit.useCase}</td></tr>
            <tr><td>Owner</td><td className="r">{kit.owner}</td></tr>
            <tr><td>Detections (30 d)</td><td className="r mono">{hs.data ? nf.format(total) : "…"}</td></tr>
          </tbody></table>
          <div className="row" style={{ marginTop: 14 }}>
            <a className="btn sm" href={href("kit-register")}>Replace kit</a>
            <button className="btn sm danger" onClick={() => { if (confirm("Unlink this kit from your account?")) setKit(null); }}>Unlink</button>
          </div>
        </section>
      </div>
    </Shell>
  );
}
