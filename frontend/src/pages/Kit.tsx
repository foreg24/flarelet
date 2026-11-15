import { useEffect, useMemo, useState } from "react";
import {
  Activity, BatteryFull, Bell, ChevronRight, Cpu, Droplets, Info, Layers, MapPin, Mountain, RefreshCw, Settings,
  ShieldAlert, ShieldCheck, Thermometer, TriangleAlert, Users, Wind, Wrench,
} from "lucide-react";
import { EChart, type Option } from "../components/EChart";
import { RiskMap } from "../components/RiskMap";
import { AppShell, PageTitle } from "../layout/AppShell";
import { DEMO_KIT, addDaysIso, go, href, useApp, useForecast, useHotspots, useLastDay, type Kit } from "../state";
import type { BBox, Hotspots } from "../types";
import { longDate } from "../format";
import { nf, riskLevel } from "./common";

const RADIUS_KM = 25;
const BRIDGE = "http://127.0.0.1:8765/metrics"; // optional local bridge (kit-flarelet/pc_bridge.py)

function kmBetween(lat1: number, lon1: number, lat2: number, lon2: number) {
  const r = Math.PI / 180;
  const a = Math.sin(((lat2 - lat1) * r) / 2) ** 2 + Math.cos(lat1 * r) * Math.cos(lat2 * r) * Math.sin(((lon2 - lon1) * r) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(a));
}

function around(k: Kit, km: number): BBox {
  const dLat = km / 110.57;
  const dLon = km / (111.32 * Math.cos((k.lat * Math.PI) / 180));
  return [+(k.lon - dLon).toFixed(3), +(k.lat - dLat).toFixed(3), +(k.lon + dLon).toFixed(3), +(k.lat + dLat).toFixed(3)];
}

interface Readings { temp: number; hum: number; pm: number; wind: number; dry: string; battery: number; source: string }

/** Simulated field readings (smooth daily cycle + noise); CPU load from the local bridge when it runs. */
function useReadings(): Readings {
  const [tick, setTick] = useState(0);
  const [bridge, setBridge] = useState<{ cpu: number | null; temp: number | null; battery: number | null } | null>(null);
  useEffect(() => {
    const id = window.setInterval(() => setTick((t) => t + 1), 5000);
    return () => window.clearInterval(id);
  }, []);
  useEffect(() => {
    const ctrl = new AbortController();
    const to = window.setTimeout(() => ctrl.abort(), 1200);
    fetch(BRIDGE, { signal: ctrl.signal, cache: "no-store" }).then((r) => r.json()).then(setBridge).catch(() => setBridge(null))
      .finally(() => window.clearTimeout(to));
    return () => ctrl.abort();
  }, [tick]);
  const h = new Date().getHours() + new Date().getMinutes() / 60;
  const day = Math.sin(((h - 9) / 24) * 2 * Math.PI);
  const noise = (k: number) => Math.sin(tick * 1.7 + k) * 0.5;
  const temp = bridge?.temp ?? 27 + 6 * day + noise(1);
  const hum = 58 - 18 * day + 2 * noise(2);
  return {
    temp, hum,
    pm: Math.max(2, 9 + 4 * noise(3) + (bridge?.cpu ?? 0) / 5),
    wind: 11 + 4 * noise(4),
    dry: hum < 45 ? "High" : hum < 60 ? "Moderate" : "Low",
    battery: bridge?.battery ?? 87,
    source: bridge ? "Local bridge (pc_bridge.py)" : "Simulated (prototype kit)",
  };
}

function activityOption(days: string[], counts: number[]): Option {
  return {
    grid: { left: 40, right: 12, top: 12, bottom: 28 },
    tooltip: { trigger: "axis", backgroundColor: "#141925", borderColor: "#2a3040", textStyle: { color: "#eee" } },
    xAxis: { type: "category", data: days.map((d) => longDate(d).replace(/ \d{4}$/, "")), axisLabel: { color: "#7f8796", interval: 6 },
      axisTick: { show: false }, axisLine: { lineStyle: { color: "#2a3040" } } },
    yAxis: { type: "value", minInterval: 1, name: "hotspots", nameTextStyle: { color: "#7f8796" }, axisLabel: { color: "#7f8796" },
      splitLine: { lineStyle: { color: "#1c2130" } } },
    series: [{ type: "line", data: counts, smooth: true, showSymbol: false, lineStyle: { color: "#ff7a1a", width: 2.4 },
      areaStyle: { color: { type: "linear", x: 0, y: 0, x2: 0, y2: 1, colorStops: [{ offset: 0, color: "rgba(255,122,26,0.45)" }, { offset: 1, color: "rgba(255,122,26,0)" }] } } }],
  };
}

function dailyCounts(h: Hotspots | null, k: Kit, end: string, days: number) {
  const dates = Array.from({ length: days }, (_, i) => addDaysIso(end, i - days + 1));
  const n = new Map(dates.map((d) => [d, 0]));
  for (const [lon, lat, date] of h?.points ?? []) {
    if (n.has(date) && kmBetween(k.lat, k.lon, lat, lon) <= RADIUS_KM) n.set(date, n.get(date)! + 1);
  }
  return { dates, counts: dates.map((d) => n.get(d)!) };
}

export default function KitPage() {
  const { kit: saved, session, authReady } = useApp();
  const kit = saved ?? DEMO_KIT;
  useEffect(() => { if (authReady && session?.role === "emergency") go("emergency"); }, [authReady, session]);
  const last = useLastDay();
  const [span, setSpan] = useState(30);
  const box = useMemo(() => around(kit, RADIUS_KM + 5), [kit]);
  const hs = useHotspots(box, addDaysIso(last, -29), last, 5000);
  const fc = useForecast(useMemo(() => around(kit, 40), [kit]));
  const r = useReadings();

  const { dates, counts } = useMemo(() => dailyCounts(hs.data, kit, last, 30), [hs.data, kit, last]);
  const recent = counts.slice(-span);
  const last24 = counts[counts.length - 1] ?? 0;
  const last7 = counts.slice(-7).reduce((a, b) => a + b, 0);
  const p = fc.data?.horizons[0]?.p_above;
  const risk = last24 > 0 ? "alert" : last7 > 3 || (p ?? 0) >= 0.6 ? "watch" : "normal";

  const history = useMemo(() => {
    const items = dates.map((d, i) => ({ d, n: counts[i] })).filter((x) => x.n > 0).reverse().slice(0, 3)
      .map((x) => ({ icon: TriangleAlert, warn: true, title: `Fire activity: ${x.n} hotspot${x.n > 1 ? "s" : ""} within ${RADIUS_KM} km`, text: "Satellite detections (NASA FIRMS) in your monitored area.", when: longDate(x.d) }));
    items.push({ icon: Info, warn: false, title: "Kit sync completed", text: "Readings uploaded to your account (simulated).", when: "Today" });
    return items.slice(0, 3);
  }, [dates, counts]);

  return (
    <AppShell route="kit">
      <PageTitle title="My Flarelet Kit" subtitle="Your personal wildfire monitoring kit: live data, local risk, and alerts for your area." />
      {!saved && (
        <div className="fx-panel" style={{ padding: "12px 16px", fontSize: 14, color: "var(--text-2)" }}>
          This is a demo kit. <a className="fx-link" href={href(session?.uid ? "kit-register" : "landing")}>{session?.uid ? "Register your kit" : "Sign in to register yours"}</a>
        </div>
      )}

      <section className="fx-panel fx-kitbar">
        <div><Layers size={34} /><div><b style={{ fontSize: 22 }}>{kit.nickname}</b><span>Flarelet Kit v2 · {kit.id}</span></div></div>
        <div><i style={{ width: 12, height: 12, borderRadius: "50%", background: "#3ddc74", boxShadow: "0 0 10px #3ddc74" }} />
          <div><b style={{ color: "#3ddc74" }}>Connected</b><span>{r.source}</span></div></div>
        <div><BatteryFull size={28} color="#3ddc74" /><div><b>{Math.round(r.battery)}%</b><span>Solar charging</span></div></div>
        <div><RefreshCw size={26} /><div><b>Last sync</b><span>{new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span></div></div>
        <div><MapPin size={26} /><div><b>Monitored region</b><span>{kit.areaName} (≈ {RADIUS_KM} km)</span></div></div>
      </section>

      <div className="fx-row3">
        <section className="fx-panel" style={{ padding: 0, overflow: "hidden", minHeight: 280 }}>
          <iframe className="fx-iframe" src={`${import.meta.env.BASE_URL}kit/flarelet-kit-3d.html`} title="Flarelet kit 3D viewer" loading="lazy" />
        </section>
        <section className={`fx-panel ${risk === "alert" ? "alert" : risk === "watch" ? "warn" : "good"}`}>
          <h2>Local Risk Status</h2>
          <div className="fx-status" style={{ marginTop: 18 }}>
            {risk === "normal" ? <ShieldCheck size={64} color="#3ddc74" /> : <ShieldAlert size={64} color={risk === "alert" ? "#ff4d4d" : "#ffb02e"} />}
            <div>
              <b style={{ color: risk === "alert" ? "#ff6b6b" : risk === "watch" ? "#ffb02e" : "#3ddc74" }}>
                {risk === "alert" ? "Fire nearby" : risk === "watch" ? "Watch" : "Normal"}
              </b>
              <p style={{ margin: "6px 0 0", color: "var(--fx-text-2)" }}>
                {last24 > 0 ? `${last24} satellite hotspot${last24 > 1 ? "s" : ""} within ${RADIUS_KM} km on ${last}.`
                  : `${last7} hotspot${last7 === 1 ? "" : "s"} within ${RADIUS_KM} km in the last 7 days.`}
                {p != null && ` Next month: ${riskLevel(p).label.toLowerCase()} risk (${Math.round(p * 100)}% chance above normal).`}
              </p>
            </div>
          </div>
        </section>
        <section className="fx-panel">
          <div className="fx-panel-head"><h2>Live Readings</h2><span className="fx-tag demo">{r.source.startsWith("Local") ? "Bridge" : "Simulated"}</span></div>
          <div className="fx-readings" style={{ gridTemplateColumns: "repeat(3, 1fr)" }}>
            <div><Thermometer size={22} /><b>{r.temp.toFixed(1)} °C</b><span>Temperature</span></div>
            <div><Droplets size={22} /><b>{Math.round(r.hum)} %</b><span>Humidity</span></div>
            <div><Activity size={22} /><b>{Math.round(r.pm)} µg/m³</b><span>PM2.5 (smoke)</span></div>
            <div><Wind size={22} /><b>{Math.round(r.wind)} km/h</b><span>Wind (NW)</span></div>
            <div><Mountain size={22} /><b>{r.dry}</b><span>Ground dryness</span></div>
            <div><Cpu size={22} /><b>v2.4.1</b><span>Firmware</span></div>
          </div>
        </section>
      </div>

      <div className="fx-row2">
        <section className="fx-panel">
          <div className="fx-panel-head">
            <h2>Local Activity <small>(satellite hotspots within {RADIUS_KM} km)</small></h2>
            <div style={{ display: "flex", gap: 6 }}>
              {[7, 30].map((d) => <button key={d} className={span === d ? "fx-btn small" : "fx-chip"} onClick={() => setSpan(d)}>{d}D</button>)}
            </div>
          </div>
          <EChart option={activityOption(dates.slice(-span), recent)} height={230} ariaLabel="Daily hotspots near the kit" />
        </section>
        <section className="fx-panel">
          <div className="fx-panel-head"><h2><Bell size={22} color="var(--fx-orange-2)" /> Alerts &amp; History</h2></div>
          <div className="fx-list">
            {history.map((x) => (
              <div key={x.title + x.when}>
                <x.icon size={22} color={x.warn ? "#ff6b6b" : "var(--fx-orange-2)"} />
                <div className="t"><b style={{ color: x.warn ? "#ff8a6b" : undefined }}>{x.title}</b><span>{x.text}</span></div>
                <span className="fx-muted">{x.when}</span>
              </div>
            ))}
          </div>
        </section>
      </div>

      <div className="fx-row3">
        <section className="fx-panel">
          <div className="fx-panel-head"><h2><MapPin size={22} color="var(--fx-orange-2)" /> Monitored Region</h2><span className="fx-muted">{kit.areaName}</span></div>
          <RiskMap bbox={around(kit, RADIUS_KM * 1.6)} hotspots={hs.data} circle={{ lon: kit.lon, lat: kit.lat, km: RADIUS_KM }} interactive={false} padding={8} className="mini" />
          <table className="fx-table" style={{ marginTop: 8 }}>
            <tbody>
              <tr><td>Radius</td><td>≈ {RADIUS_KM} km</td></tr>
              <tr><td>Location</td><td>{kit.lat.toFixed(3)}°, {kit.lon.toFixed(3)}°</td></tr>
              <tr><td>Hotspots, last 30 days</td><td>{hs.data ? nf.format(counts.reduce((a, b) => a + b, 0)) : "…"}</td></tr>
            </tbody>
          </table>
        </section>
        <section className="fx-panel">
          <div className="fx-panel-head"><h2><Users size={22} color="var(--fx-orange-2)" /> Linked Accounts</h2><span className="fx-tag demo">Demo</span></div>
          <div className="fx-list">
            <div><Users size={22} /><div className="t"><b>You (owner)</b><span>{kit.email}</span></div><span className="fx-pill normal">Full access</span></div>
            <div><Users size={22} /><div className="t"><b>Family / team</b><span>Share alerts with up to 5 people</span></div><span className="fx-pill elevated">Invite</span></div>
          </div>
        </section>
        <section className="fx-panel">
          <div className="fx-panel-head"><h2><Settings size={22} color="var(--fx-orange-2)" /> Device Management</h2></div>
          <p className="sub">Configure your kit, update settings, and maintain your monitoring coverage.</p>
          <a className="fx-btn" style={{ width: "100%" }} href={href("kit-register")}>Register or replace a kit <ChevronRight size={18} /></a>
          <div className="fx-list" style={{ marginTop: 10 }}>
            <div><RefreshCw size={18} /><div className="t"><b>Firmware v2.4.1</b><span>Up to date</span></div></div>
            <div><Wrench size={18} /><div className="t"><b>Alerts</b><span>{[kit.alerts.fire && "fire detection", kit.alerts.high && "high activity", kit.alerts.system && "system status"].filter(Boolean).join(", ") || "none"}</span></div></div>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
