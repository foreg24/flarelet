import { useState, type FormEvent } from "react";
import {
  ArrowRight, CloudUpload, Flame, MapPin, QrCode, ScanLine, Shield, Siren, Sun, TrendingUp, Users, Wifi, Layers,
} from "lucide-react";
import { AppShell, PageTitle } from "../layout/AppShell";
import { authMessage } from "../firebase";
import { REGIONS, go, href, useApp, type Kit } from "../state";

type UseCase = Kit["useCase"];

const USE_CASES: { id: UseCase; label: string; text: string; icon: typeof Users }[] = [
  { id: "citizen", label: "Citizen", text: "Community monitoring", icon: Users },
  { id: "research", label: "Research", text: "Data for studies and analysis", icon: Layers },
  { id: "emergency", label: "Emergency", text: "Rapid detection and response", icon: Siren },
];

const centre = (b: [number, number, number, number]) => ({ lon: +((b[0] + b[2]) / 2).toFixed(3), lat: +((b[1] + b[3]) / 2).toFixed(3) });

export default function RegisterKit() {
  const { setKit, session, authReady } = useApp();
  const [saveError, setSaveError] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [scanning, setScanning] = useState(false);
  const [name, setName] = useState(session?.name && session.name !== "New kit owner" ? session.name : "");
  const [email, setEmail] = useState(session?.email ?? "");
  const [nickname, setNickname] = useState("");
  const [regionId, setRegionId] = useState(REGIONS[0].id);
  const [useCase, setUseCase] = useState<UseCase>("research");
  const [alerts, setAlerts] = useState({ fire: true, high: true, system: false });

  const verified = /^FLK-\d{4}-\d{4}$/.test(code);
  const formOk = verified && name.trim() && email.includes("@") && nickname.trim();
  const step = !verified ? 1 : !formOk ? 3 : 3;

  const scan = () => {
    // No camera access in the demo: "scanning" yields a demo kit code.
    setScanning(true);
    window.setTimeout(() => {
      setCode(`FLK-2026-${String(Math.floor(1000 + Math.random() * 9000))}`);
      setScanning(false);
    }, 1400);
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!formOk) return;
    const region = REGIONS.find((r) => r.id === regionId)!;
    try {
      await setKit({
        id: code, nickname: nickname.trim(), owner: name.trim(), email: email.trim(), ...centre(region.bbox),
        areaName: `${region.name}, ${region.country}`, useCase, alerts, registered: new Date().toISOString().slice(0, 10),
      });
      go("kit");
    } catch (err) {
      setSaveError(authMessage(err) === "You don't have access to this." ? "This kit code is already registered to another account." : authMessage(err));
    }
  };

  if (authReady && !session?.uid) {
    return (
      <AppShell route="kit-register">
        <div className="mn-card" style={{ maxWidth: 440 }}>
          <h2>Sign in to register a kit</h2>
          <p>Kits are linked to your account so their alerts and readings follow you.</p>
          <a className="mn-btn primary" href={href("landing")}>Sign in or create an account</a>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell route="kit-register">
      <PageTitle title="Register your Flarelet Kit" subtitle="Connect your physical Flarelet monitoring kit to your account in three simple steps." />
      <div className="fx-steps">
        <div className={verified ? "done" : "on"}><i>1</i><b>Scan QR code</b><span>Scan or enter the kit's code</span></div>
        <div className={verified ? "done" : ""}><i>2</i><b>Verify device</b><span>Confirm the kit details</span></div>
        <div className={step === 3 && verified ? "on" : ""}><i>3</i><b>Choose area and role</b><span>Set up your monitoring area and use case</span></div>
      </div>

      <form className="fx-grid-overview" onSubmit={submit}>
        <section className="fx-panel" style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) minmax(0,1fr)", gap: 18 }}>
          <div>
            <h2 style={{ fontSize: 26 }}>Your Flarelet Kit</h2>
            <p className="sub" style={{ lineHeight: 1.5 }}>A rugged, solar-powered node that adds local readings to the satellite picture of your area.</p>
            <div className="fx-list">
              <div><Wifi size={20} color="var(--fx-orange-2)" /><div className="t"><b>Real-time detection</b></div></div>
              <div><Sun size={20} color="var(--fx-orange-2)" /><div className="t"><b>Solar powered</b></div></div>
              <div><Shield size={20} color="var(--fx-orange-2)" /><div className="t"><b>Rugged &amp; field-ready</b></div></div>
              <div><CloudUpload size={20} color="var(--fx-orange-2)" /><div className="t"><b>Automatic data upload</b></div></div>
            </div>
          </div>
          <div className="fx-panel" style={{ background: "rgba(5,7,12,0.6)" }}>
            <div style={{ display: "flex", gap: 8 }}>
              <span className="fx-chip" style={{ borderColor: "var(--fx-orange)" }}><ScanLine size={16} /> Scan QR</span>
            </div>
            <div className="fx-qr">
              {verified ? <div style={{ textAlign: "center" }}><QrCode size={70} color="#3ddc74" /><b style={{ display: "block", marginTop: 8 }}>{code}</b></div>
                : <QrCode size={110} color={scanning ? "#ff9a3c" : "#3a4152"} />}
            </div>
            {verified ? (
              <table className="fx-table">
                <tbody>
                  <tr><td>Kit ID</td><td>{code}</td></tr>
                  <tr><td>Model</td><td>Flarelet Kit v2</td></tr>
                  <tr><td>Firmware</td><td>v2.4.1</td></tr>
                  <tr><td>Status</td><td style={{ color: "#3ddc74" }}>Verified (demo)</td></tr>
                </tbody>
              </table>
            ) : (
              <>
                <p className="fx-muted" style={{ textAlign: "center" }}>Point your camera at the QR code on your Flarelet kit.</p>
                <button type="button" className="fx-btn" style={{ width: "100%" }} onClick={scan} disabled={scanning}>
                  <ScanLine size={18} /> {scanning ? "Scanning…" : "Scan QR (demo)"}
                </button>
                <input className="fx-input" style={{ width: "100%", marginTop: 10 }} placeholder="or type the code, e.g. FLK-2026-0042"
                  value={code} onChange={(e) => setCode(e.target.value.toUpperCase().trim())} />
              </>
            )}
          </div>
        </section>

        <section className="fx-panel">
          <h2>Your profile &amp; monitoring setup</h2>
          <p className="sub">Saved to your Flarelet account.</p>
          <div className="fx-form">
            <label>Full name *<input className="fx-input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" /></label>
            <label>Email *<input className="fx-input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.org" /></label>
            <label className="full">Device nickname *<input className="fx-input" value={nickname} onChange={(e) => setNickname(e.target.value)} placeholder='e.g. "Ridge Kit"' /></label>
            <label className="full">Monitored area *
              <span style={{ display: "flex", gap: 8, alignItems: "center" }}>
                <MapPin size={18} color="var(--fx-orange-2)" />
                <select className="fx-input" style={{ flex: 1 }} value={regionId} onChange={(e) => setRegionId(e.target.value)}>
                  {REGIONS.map((r) => <option key={r.id} value={r.id}>{r.name}, {r.country}</option>)}
                </select>
              </span>
            </label>
            <div className="full">
              <label>Role / use case *</label>
              <div className="fx-choice" style={{ marginTop: 6 }}>
                {USE_CASES.map(({ id, label, text, icon: Icon }) => (
                  <button key={id} type="button" aria-pressed={useCase === id} onClick={() => setUseCase(id)}>
                    <Icon size={20} color="var(--fx-orange-2)" /><b>{label}</b><span>{text}</span>
                  </button>
                ))}
              </div>
            </div>
            <div className="full">
              <label>Alert preferences</label>
              <div className="fx-choice" style={{ marginTop: 6 }}>
                <label className="fx-check"><input type="checkbox" checked={alerts.fire} onChange={(e) => setAlerts({ ...alerts, fire: e.target.checked })} /><Flame size={16} /> Fire detection</label>
                <label className="fx-check"><input type="checkbox" checked={alerts.high} onChange={(e) => setAlerts({ ...alerts, high: e.target.checked })} /><TrendingUp size={16} /> High activity</label>
                <label className="fx-check"><input type="checkbox" checked={alerts.system} onChange={(e) => setAlerts({ ...alerts, system: e.target.checked })} /> System status</label>
              </div>
            </div>
          </div>
          <div style={{ display: "flex", gap: 12, marginTop: 18 }}>
            <button type="button" className="fx-btn ghost" style={{ flex: 1 }} onClick={() => go("kit")}>Cancel</button>
            <button type="submit" className="fx-btn" style={{ flex: 2 }} disabled={!formOk}>Register kit <ArrowRight size={18} /></button>
          </div>
          {!verified && <p className="fx-muted" style={{ marginTop: 8 }}>Scan or enter the kit code first.</p>}
          {saveError && <p style={{ color: "var(--red)", marginTop: 8 }}>{saveError}</p>}
        </section>
      </form>
    </AppShell>
  );
}
