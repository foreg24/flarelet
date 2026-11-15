import { useState, type FormEvent } from "react";
import { Siren } from "lucide-react";
import { Logo } from "../layout/AppShell";
import { loadProfile, signIn as fbSignIn, signOut } from "../account";
import { authMessage } from "../firebase";
import { getOrg, registerOrg } from "../orgs";
import { OPS_AREAS, go, useApp } from "../state";

const KINDS = ["Fire department", "Civil protection", "Forestry / park service", "Government agency", "NGO / humanitarian", "Other"];

/** Emergency organisations: sign in, or register (reviewed later by an admin). */
export default function OpsAccess() {
  const { refreshSession } = useApp();
  const [tab, setTab] = useState<"signin" | "register">("signin");
  const [error, setError] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [busy, setBusy] = useState(false);
  const [f, setF] = useState({
    name: "", kind: KINDS[0], country: "", area: OPS_AREAS[0].name, contact: "", email: "", phone: "",
    website: "", registration: "", reason: "",
  });
  const [agree, setAgree] = useState(false);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });

  const signIn = async (e: FormEvent) => {
    e.preventDefault();
    setError(null); setBusy(true);
    try {
      const user = await fbSignIn(email, pw);
      const [profile, org] = await Promise.all([loadProfile(user), getOrg(user.uid)]);
      if (profile.role !== "emergency" || !org) { await signOut(); throw new Error("This account is not an emergency organisation. Register it here first."); }
      if (org.status === "suspended") { await signOut(); throw new Error("This organisation's access is suspended. Contact the Flarelet team."); }
      go("emergency");
    } catch (err) { setError(authMessage(err)); } finally { setBusy(false); }
  };

  const register = async (e: FormEvent) => {
    e.preventDefault();
    setError(null); setBusy(true);
    try {
      await registerOrg(f, pw);
      await refreshSession();
      go("emergency");
    } catch (err) { setError(authMessage(err)); } finally { setBusy(false); }
  };

  const ok = f.name && f.country && f.contact && f.email.includes("@") && f.registration && pw.length >= 6 && agree && !busy;

  return (
    <div className="mn-landing">
      <header className="mn-landing-nav"><Logo /><span className="mn-spacer" /><a className="mn-btn" href="#/">Back</a></header>
      <section className="mn-section" style={{ maxWidth: 760 }}>
        <div className="mn-title" style={{ marginBottom: 24 }}>
          <h1><Siren size={26} style={{ color: "var(--red)", verticalAlign: -3, marginRight: 10 }} />Emergency services</h1>
          <p>Access for fire departments, civil protection and other response organisations. New registrations get access right
            away and are reviewed by the Flarelet team.</p>
        </div>
        <div className="fx-tabs" role="tablist" style={{ marginBottom: 20 }}>
          <button role="tab" aria-selected={tab === "signin"} onClick={() => { setTab("signin"); setError(null); }}>Sign in</button>
          <button role="tab" aria-selected={tab === "register"} onClick={() => { setTab("register"); setError(null); }}>Register organisation</button>
        </div>
        {error && <div className="mn-banner" style={{ margin: "0 0 16px" }}>{error}</div>}

        {tab === "signin" ? (
          <form className="mn-card" onSubmit={signIn} style={{ maxWidth: 420 }}>
            <h2>Organisation sign-in</h2>
            <input type="email" placeholder="Organisation email" value={email} onChange={(e) => setEmail(e.target.value)} aria-label="Organisation email" autoComplete="email" />
            <input type="password" placeholder="Password" value={pw} onChange={(e) => setPw(e.target.value)} aria-label="Password" autoComplete="current-password" />
            <button className="mn-btn primary" type="submit" disabled={!email.includes("@") || !pw || busy}>{busy ? "…" : "Sign in"}</button>
          </form>
        ) : (
          <form className="fx-panel" onSubmit={register}>
            <div className="fx-form">
              <label className="full">Organisation name *<input className="fx-input" value={f.name} onChange={set("name")} /></label>
              <label>Type *<select className="fx-input" value={f.kind} onChange={set("kind")}>{KINDS.map((k) => <option key={k}>{k}</option>)}</select></label>
              <label>Country *<input className="fx-input" value={f.country} onChange={set("country")} /></label>
              <label>Official registration / ID number *<input className="fx-input" value={f.registration} onChange={set("registration")} /></label>
              <label>Website<input className="fx-input" value={f.website} onChange={set("website")} placeholder="https://" /></label>
              <label>Area of operation<select className="fx-input" value={f.area} onChange={set("area")}>{OPS_AREAS.map((a) => <option key={a.id}>{a.name}</option>)}</select></label>
              <label>Contact person *<input className="fx-input" value={f.contact} onChange={set("contact")} /></label>
              <label>Work email *<input className="fx-input" type="email" value={f.email} onChange={set("email")} /></label>
              <label>Phone<input className="fx-input" value={f.phone} onChange={set("phone")} /></label>
              <label>Password * (6+ characters)<input className="fx-input" type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" /></label>
              <label className="full">How will you use Flarelet?<textarea className="fx-input" style={{ height: 80, paddingTop: 10 }} value={f.reason} onChange={set("reason")} /></label>
              <label className="full fx-check"><input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
                I confirm I represent this organisation and accept that the account will be reviewed.</label>
            </div>
            <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 18 }}>
              <button className="mn-btn primary" type="submit" disabled={!ok}>{busy ? "…" : "Register and continue"}</button>
            </div>
          </form>
        )}
      </section>
    </div>
  );
}
