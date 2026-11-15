import { useEffect, useState, type FormEvent } from "react";
import { ArrowRight, Camera, CheckCircle2, Crosshair, FlaskConical, Layers, Power, QrCode, Siren, Users } from "lucide-react";
import { KIT_CODE_RE, kitCodeExists } from "../account";
import { QrScanner } from "../components/QrScanner";
import { authMessage } from "../firebase";
import { Shell } from "../layout/Shell";
import { DEMO_KIT, go, href, useApp, type Kit } from "../state";

type UseCase = Kit["useCase"];
const USE_CASES: { id: UseCase; label: string; text: string; icon: typeof Users }[] = [
  { id: "citizen", label: "Citizen", text: "Community monitoring", icon: Users },
  { id: "research", label: "Research", text: "Data for studies and analysis", icon: Layers },
  { id: "emergency", label: "Emergency", text: "Rapid detection and response", icon: Siren },
];

/** A kit's QR holds its code, alone or inside a link (…?kit=FLK-2026-0042). */
const codeFrom = (text: string) => text.toUpperCase().match(/FLK-([2-9A-HJKMNP-Z]{4}-[2-9A-HJKMNP-Z]{4}-[2-9A-HJKMNP-Z]{4}|DEMO-\d{4})/)?.[0] ?? null;

export default function RegisterKit() {
  const { setKit, session, authReady, myLocation, locate } = useApp();
  const [code, setCode] = useState("");
  const [camera, setCamera] = useState(false);
  const [scanMsg, setScanMsg] = useState<string | null>(null);
  const [nickname, setNickname] = useState("");
  const [lat, setLat] = useState("");
  const [lon, setLon] = useState("");
  const [areaName, setAreaName] = useState("");
  const [useCase, setUseCase] = useState<UseCase>("citizen");
  const [alerts, setAlerts] = useState({ fire: true, high: true, system: true });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [poweredOn, setPoweredOn] = useState(false);
  const [known, setKnown] = useState<boolean | null>(null);   // code found in the registry of issued kits

  const admin = !!session?.admin;
  const demoCode = /^FLK-DEMO-/.test(code);
  const wellFormed = KIT_CODE_RE.test(code);
  useEffect(() => {
    setKnown(null);
    if (!wellFormed) return;
    let live = true;
    kitCodeExists(code).then((ok) => live && setKnown(ok)).catch(() => live && setKnown(false));
    return () => { live = false; };
  }, [code, wellFormed]);
  const valid = (wellFormed && known === true) || (demoCode && admin);
  const latN = Number(lat), lonN = Number(lon);
  const placed = lat !== "" && lon !== "" && Math.abs(latN) <= 90 && Math.abs(lonN) <= 180;
  const ready = valid && poweredOn && nickname.trim() && placed;

  const onScan = (text: string) => {
    setCamera(false);
    const c = codeFrom(text);
    if (!c) { setScanMsg("That QR code isn't from a Flarelet kit."); return; }
    setScanMsg(null); setCode(c);
  };

  const useHere = () => {
    if (myLocation) { setLat(myLocation[1].toFixed(5)); setLon(myLocation[0].toFixed(5)); return; }
    locate();
    navigator.geolocation?.getCurrentPosition((p) => { setLat(p.coords.latitude.toFixed(5)); setLon(p.coords.longitude.toFixed(5)); },
      () => setError("Location permission was denied. Type the coordinates instead."));
  };

  const save = async (k: Kit) => {
    setBusy(true); setError(null);
    try { await setKit(k); go("kit"); }
    catch (err) { setError(authMessage(err) === "You don't have access to this." ? "This kit is already registered to another account." : authMessage(err)); }
    finally { setBusy(false); }
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!ready || !session?.uid) return;
    save({ id: code, nickname: nickname.trim(), owner: session.name, email: session.email ?? "", lat: +latN.toFixed(5), lon: +lonN.toFixed(5),
      areaName: areaName.trim() || `${latN.toFixed(3)}, ${lonN.toFixed(3)}`, useCase, alerts, registered: new Date().toISOString().slice(0, 10) });
  };

  const useDemo = () => session?.uid && save({ ...DEMO_KIT, owner: session.name, email: session.email ?? "", registered: new Date().toISOString().slice(0, 10) });

  if (authReady && !session?.uid) {
    return (
      <Shell route="kit-register" title="Pair a kit">
        <div className="card empty" style={{ maxWidth: 460 }}>
          <b>Sign in to pair a kit</b>Kits are linked to your account so their alerts and readings follow you.
          <a className="btn primary" href={href("signin")}>Sign in or create an account</a>
        </div>
      </Shell>
    );
  }

  return (
    <Shell route="kit-register" title="Pair a kit">
      <div className="steps">
        <div className={poweredOn ? "done" : "on"}><i>{poweredOn ? <CheckCircle2 /> : 1}</i><b>Turn the kit on</b><span>Pairing mode: blue light blinking</span></div>
        <div className={valid ? "done" : poweredOn ? "on" : ""}><i>{valid ? <CheckCircle2 /> : 2}</i><b>Scan the QR code</b><span>Or type the kit's code</span></div>
        <div className={valid && placed ? "done" : valid ? "on" : ""}><i>{valid && placed ? <CheckCircle2 /> : 3}</i><b>Place it</b><span>Where the kit is installed</span></div>
        <div className={ready ? "on" : ""}><i>4</i><b>Name and alerts</b><span>How you want to be notified</span></div>
      </div>

      <form className="g12" onSubmit={submit}>
        <section className="card c5">
          <div className="power-step">
            <span className="ico"><Power /></span>
            <div style={{ flex: 1 }}>
              <b>Turn the kit on</b>
              <p className="muted">Hold the button on the kit for 3 seconds until the light blinks blue. The kit stays in pairing mode for 5 minutes.</p>
              <label className="check" style={{ marginTop: 8 }}><input type="checkbox" checked={poweredOn} onChange={(e) => setPoweredOn(e.target.checked)} /> The light is blinking blue</label>
            </div>
          </div>
          <div className="card-h" style={{ marginTop: 16 }}><QrCode size={16} className="faint" /><h3>Kit code</h3></div>
          {camera ? <QrScanner onCode={onScan} onClose={() => setCamera(false)} /> : (
            <div className="qr-idle">
              {valid ? <><CheckCircle2 size={40} color="var(--success)" /><b className="mono" style={{ fontSize: 18 }}>{code}</b>
                <span className="faint">{demoCode ? "Demonstration kit (admin)" : "Flarelet Kit · code verified"}</span></>
                : <><QrCode size={56} className="faint" /><span className="muted">Scan the QR code on the side of the kit.</span></>}
              <button type="button" className={`btn ${valid ? "" : "primary"} lg`} onClick={() => { setScanMsg(null); setCamera(true); }}><Camera /> {valid ? "Scan again" : "Open camera"}</button>
            </div>
          )}
          {scanMsg && <p role="alert" style={{ color: "var(--danger)", fontSize: 13, marginTop: 8 }}>{scanMsg}</p>}
          <label className="field" style={{ marginTop: 14 }}>Or type the code
            <input className="input mono" placeholder="FLK-7KQ2-M9XD-4HPA" value={code} onChange={(e) => setCode(e.target.value.toUpperCase().trim())} aria-label="Kit code" />
          </label>
          {code && !valid && <p className="faint" style={{ fontSize: 12.5, marginTop: 6 }}>
            {demoCode ? "Demo kits are reserved for the Flarelet team." : !wellFormed ? "The code has 12 letters and numbers, e.g. FLK-7KQ2-M9XD-4HPA (printed under the QR)."
              : known === null ? "Checking the code…" : "This code doesn't belong to an issued Flarelet kit. Check it and try again."}</p>}
          {admin && (
            <div className="ds-banner" style={{ marginTop: 16 }}>
              <FlaskConical size={16} color="var(--ember)" />
              <span>Admin: link the demonstration kit installed in Campoalegre, Huila.</span><span className="spacer" />
              <button type="button" className="btn sm" onClick={useDemo} disabled={busy}>Use demo kit</button>
            </div>
          )}
        </section>

        <section className="card c7">
          <div className="card-h"><h3>Where is it installed?</h3></div>
          <div className="g12" style={{ gap: 12 }}>
            <label className="field c4">Latitude<input className="input mono" inputMode="decimal" value={lat} onChange={(e) => setLat(e.target.value)} placeholder="2.6856" /></label>
            <label className="field c4">Longitude<input className="input mono" inputMode="decimal" value={lon} onChange={(e) => setLon(e.target.value)} placeholder="-75.3398" /></label>
            <div className="c4" style={{ alignSelf: "end" }}><button type="button" className="btn block" onClick={useHere}><Crosshair /> Use my location</button></div>
            <label className="field c12">Place name (optional)<input className="input" value={areaName} onChange={(e) => setAreaName(e.target.value)} placeholder="e.g. Finca La Esperanza, Campoalegre" /></label>
            <label className="field c12">Kit nickname<input className="input" value={nickname} onChange={(e) => setNickname(e.target.value)} placeholder='e.g. "North pasture"' /></label>
          </div>

          <p className="label" style={{ marginTop: 18 }}>Use</p>
          <div className="choice">
            {USE_CASES.map(({ id, label, text, icon: Icon }) => (
              <button key={id} type="button" aria-pressed={useCase === id} onClick={() => setUseCase(id)}>
                <Icon /><b>{label}</b><span>{text}</span>
              </button>
            ))}
          </div>

          <p className="label" style={{ marginTop: 18 }}>Alerts</p>
          <div className="stack" style={{ gap: 8, marginTop: 6 }}>
            <label className="check"><input type="checkbox" checked={alerts.fire} onChange={(e) => setAlerts({ ...alerts, fire: e.target.checked })} /> Fire detected near the kit</label>
            <label className="check"><input type="checkbox" checked={alerts.high} onChange={(e) => setAlerts({ ...alerts, high: e.target.checked })} /> High-risk forecast for the area</label>
            <label className="check"><input type="checkbox" checked={alerts.system} onChange={(e) => setAlerts({ ...alerts, system: e.target.checked })} /> Kit status (offline, low battery)</label>
          </div>

          {error && <p role="alert" style={{ color: "var(--danger)", fontSize: 13, marginTop: 12 }}>{error}</p>}
          <div className="row" style={{ marginTop: 20, justifyContent: "flex-end" }}>
            <button type="button" className="btn ghost" onClick={() => go("kit")}>Cancel</button>
            <button type="submit" className="btn primary lg" disabled={!ready || busy}>{busy ? <span className="spinner" /> : <>Pair kit <ArrowRight /></>}</button>
          </div>
        </section>
      </form>
    </Shell>
  );
}
