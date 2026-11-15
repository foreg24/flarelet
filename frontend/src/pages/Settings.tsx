import { useState, type ReactNode } from "react";
import { Accessibility, Bell, Database, KeyRound, Map as MapIcon, Palette, Siren, User } from "lucide-react";
import { deleteAccount, resendVerification, resetPassword, updateName } from "../account";
import { useConfirm, useToaster } from "../components/Feedback";
import { authMessage } from "../firebase";
import { Shell } from "../layout/Shell";
import { REGIONS, go, href, useApp, type Prefs } from "../state";

const SECTIONS = [
  { id: "profile", label: "Profile", icon: User },
  { id: "appearance", label: "Appearance", icon: Palette },
  { id: "accessibility", label: "Accessibility", icon: Accessibility },
  { id: "map", label: "Map & data", icon: MapIcon },
  { id: "notifications", label: "Notifications", icon: Bell },
  { id: "security", label: "Security", icon: KeyRound },
  { id: "privacy", label: "Privacy & data", icon: Database },
] as const;

function Row({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <div className="row" style={{ justifyContent: "space-between", padding: "14px 0", borderTop: "1px solid var(--line)", gap: 16 }}>
      <div style={{ minWidth: 200, flex: 1 }}><div style={{ fontWeight: 500 }}>{title}</div>{hint && <div className="faint" style={{ fontSize: 12.5 }}>{hint}</div>}</div>
      <div className="row">{children}</div>
    </div>
  );
}

function Switch({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)}
      style={{ width: 42, height: 24, borderRadius: 999, border: "1px solid var(--line-2)", cursor: "pointer", position: "relative",
        background: on ? "var(--ember)" : "var(--surface-3)", transition: "background .15s" }}>
      <span style={{ position: "absolute", top: 2, left: on ? 20 : 2, width: 18, height: 18, borderRadius: "50%", background: "#fff", transition: "left .15s" }} />
    </button>
  );
}

function Seg<T extends string>({ value, options, onChange }: { value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return <div className="seg">{options.map(([v, l]) => <button key={v} aria-pressed={value === v} onClick={() => onChange(v)}>{l}</button>)}</div>;
}

export default function Settings() {
  const { session, setSession, prefs, setPrefs, kit } = useApp();
  const [name, setName] = useState(session?.name ?? "");
  const [section, setSection] = useState<(typeof SECTIONS)[number]["id"]>("profile");
  const confirm = useConfirm();
  const toast = useToaster();
  const signed = !!session?.uid;
  const set = <K extends keyof Prefs>(k: K) => (v: Prefs[K]) => setPrefs({ [k]: v } as Partial<Prefs>);

  const content: Record<typeof section, ReactNode> = {
    profile: (
      <>
        <Row title="Name" hint={signed ? "Shown in the app and to your team." : "Sign in to keep a profile."}>
          <input className="input" style={{ width: 220 }} value={name} disabled={!signed} onChange={(e) => setName(e.target.value)} aria-label="Name" />
          <button className="btn" disabled={!signed || !name.trim() || name === session?.name}
            onClick={() => updateName(name.trim()).then(() => { setSession({ ...session!, name: name.trim() }); toast("Name updated."); }).catch((e) => toast(authMessage(e)))}>Save</button>
        </Row>
        <Row title="Email"><span className="mono">{session?.email ?? "—"}</span></Row>
        <Row title="Account type" hint="Emergency organisations get the operations workspace after registering.">
          <span className="pill">{session?.role === "emergency" ? "Emergency services" : signed ? "Personal" : "Guest"}{session?.admin ? " · Admin" : ""}</span>
          {signed && session?.role !== "emergency" && <a className="btn" href={href("ops-access")}><Siren /> Register an emergency organisation</a>}
          {!signed && <a className="btn primary" href={href("signin")}>Sign in</a>}
        </Row>
      </>
    ),
    appearance: (
      <>
        <Row title="Theme"><Seg value={prefs.themeMode} options={[["dark", "Dark"], ["light", "Light"], ["system", "System"]]} onChange={set("themeMode")} /></Row>
        <Row title="Text size"><Seg value={prefs.textSize} options={[["s", "Small"], ["m", "Default"], ["l", "Large"]]} onChange={set("textSize")} /></Row>
      </>
    ),
    accessibility: (
      <>
        <Row title="Reduce motion" hint="Turns off the cursor flame, the turning globe and animations."><Switch label="Reduce motion" on={prefs.reduceMotion} onChange={set("reduceMotion")} /></Row>
        <Row title="High contrast" hint="Stronger text and borders."><Switch label="High contrast" on={prefs.highContrast} onChange={set("highContrast")} /></Row>
        <Row title="Colour-blind-safe map colours" hint="Fire intensity uses the Okabe–Ito palette."><Switch label="Colour-blind-safe colours" on={prefs.colorSafe} onChange={set("colorSafe")} /></Row>
      </>
    ),
    map: (
      <>
        <Row title="Default region" hint="Used when you don't share your location, and by “Default region”.">
          <select className="input" value={prefs.defaultRegion} onChange={(e) => set("defaultRegion")(e.target.value)} aria-label="Default region">
            {REGIONS.map((r) => <option key={r.id} value={r.id}>{r.name}, {r.country}</option>)}
          </select>
        </Row>
        <Row title="Location" hint="Flarelet asks once to centre the map near you; it never stores your exact position.">
          <span className="faint">Managed by your browser's site settings</span>
        </Row>
      </>
    ),
    notifications: (
      <>
        <Row title="Forecast risk for my area"><Switch label="Forecast alerts" on={prefs.notify.forecast} onChange={(v) => setPrefs({ notify: { ...prefs.notify, forecast: v } })} /></Row>
        <Row title="Fires near my kit"><Switch label="Kit alerts" on={prefs.notify.kit} onChange={(v) => setPrefs({ notify: { ...prefs.notify, kit: v } })} /></Row>
        <Row title="New satellite data"><Switch label="Data alerts" on={prefs.notify.data} onChange={(v) => setPrefs({ notify: { ...prefs.notify, data: v } })} /></Row>
        <p className="faint" style={{ fontSize: 12, marginTop: 10 }}>Alerts appear in the bell. Email delivery is not enabled yet.</p>
      </>
    ),
    security: signed ? (
      <>
        <Row title="Email verification">{session?.verified ? <span className="pill success">Verified</span>
          : <button className="btn" onClick={() => resendVerification().then(() => toast("Verification email sent."))}>Resend email</button>}</Row>
        <Row title="Password" hint="We'll email you a secure link to set a new one.">
          <button className="btn" onClick={() => session?.email && resetPassword(session.email).then(() => toast(`Reset link sent to ${session.email}.`))}>Change password</button>
        </Row>
        <Row title="Sign out" hint="Your session stays on this device until you sign out."><button className="btn" onClick={() => { setSession(null); go("landing"); }}>Sign out</button></Row>
        <Row title="Delete account" hint="Removes your profile, kits and sign-in. This can't be undone.">
          <button className="btn danger" onClick={async () => {
            if (!(await confirm({ title: "Delete your account?", body: "Your profile, linked kits and sign-in will be removed permanently.", action: "Delete account", danger: true }))) return;
            try { await deleteAccount(kit ? [kit.id] : []); setSession(null); go("landing"); }
            catch (e) { toast((e as { code?: string }).code === "auth/requires-recent-login" ? "For security, sign out and sign in again, then delete." : authMessage(e)); }
          }}>Delete account</button>
        </Row>
      </>
    ) : <p className="muted">Sign in to manage security.</p>,
    privacy: (
      <>
        <Row title="Data on this device" hint="Preferences, your last area and read notifications.">
          <button className="btn" onClick={async () => {
            if (!(await confirm({ title: "Clear local data?", body: "Preferences and recent choices saved in this browser will be reset. You stay signed in.", action: "Clear" }))) return;
            ["flarelet-prefs", "flarelet-aoi", "flarelet-read-notes", "flarelet-ops-area", "flarelet-geo-denied", "flarelet-side-collapsed"].forEach((k) => { try { localStorage.removeItem(k); } catch { /* ignore */ } });
            window.location.reload();
          }}>Clear local data</button>
        </Row>
        <Row title="Privacy notice"><a className="btn ghost" href={href("privacy")}>Read</a></Row>
        <Row title="Terms of use"><a className="btn ghost" href={href("terms")}>Read</a></Row>
      </>
    ),
  };

  return (
    <Shell route="settings" title="Settings">
      <div className="g12">
        <nav className="card c3" style={{ padding: 8, alignSelf: "start" }} aria-label="Settings sections">
          <div className="ds-nav">
            {SECTIONS.map(({ id, label, icon: Icon }) => (
              <button key={id} className={section === id ? "active" : ""} onClick={() => setSection(id)} aria-current={section === id}
                style={section === id ? { background: "var(--surface-2)", color: "var(--text)" } : undefined}><Icon /><span>{label}</span></button>
            ))}
          </div>
        </nav>
        <section className="card c9">
          <h3 style={{ fontSize: 16, marginBottom: 6 }}>{SECTIONS.find((x) => x.id === section)!.label}</h3>
          {content[section]}
        </section>
      </div>
    </Shell>
  );
}
