import { useEffect, useState, type FormEvent } from "react";
import { ArrowRight, ShieldCheck, Siren } from "lucide-react";
import { authMessage } from "../firebase";
import { Shell } from "../layout/Shell";
import { getOrg, registerOrgForCurrentUser, type Org } from "../orgs";
import { OPS_AREAS, go, href, useApp } from "../state";

const KINDS = ["Fire department", "Civil protection", "Forestry / park service", "Government agency", "NGO / humanitarian", "Other"];

/** Emergency services: an existing Flarelet account registers its organisation (reviewed later by an admin). */
export default function OpsAccess() {
  const { session, authReady, refreshSession } = useApp();
  const [org, setOrg] = useState<Org | null | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [agree, setAgree] = useState(false);
  const [f, setF] = useState({
    name: "", kind: KINDS[0], country: "", area: OPS_AREAS[0].name, contact: session?.name ?? "", email: session?.email ?? "", phone: "",
    website: "", registration: "", reason: "",
  });
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });

  useEffect(() => {
    if (!authReady) return;
    if (!session?.uid) { setOrg(null); return; }
    getOrg(session.uid).then(setOrg).catch(() => setOrg(null));
  }, [authReady, session?.uid]);

  const register = async (e: FormEvent) => {
    e.preventDefault();
    setError(null); setBusy(true);
    try {
      await registerOrgForCurrentUser(f);
      await refreshSession();
      go("ops");
    } catch (err) { setError(authMessage(err)); } finally { setBusy(false); }
  };
  const ok = f.name && f.country && f.contact && f.email.includes("@") && f.registration && agree && !busy;

  let body;
  if (!authReady || org === undefined) {
    body = <div className="card"><div className="loading"><span className="spinner" /> Checking your account…</div></div>;
  } else if (!session?.uid) {
    body = (
      <section className="card" style={{ maxWidth: 560 }}>
        <h3 style={{ fontSize: 18 }}>Sign in to register your organisation</h3>
        <p className="muted" style={{ marginTop: 8, lineHeight: 1.6 }}>
          Emergency access is linked to a Flarelet account. Sign in (or create an account), then register your organisation here.
          New organisations get access right away and are reviewed by the Flarelet team.
        </p>
        <div className="row" style={{ marginTop: 16 }}>
          <button className="btn primary" onClick={() => go("signin", "ops-access")}>Sign in</button>
          <button className="btn" onClick={() => go("signup", "ops-access")}>Create account</button>
        </div>
      </section>
    );
  } else if (org) {
    body = (
      <section className="card" style={{ maxWidth: 560 }}>
        <div className="row"><ShieldCheck size={20} color={org.status === "suspended" ? "var(--danger)" : "var(--success)"} /><h3 style={{ fontSize: 18 }}>{org.name}</h3></div>
        <p className="muted" style={{ marginTop: 8 }}>
          {org.status === "approved" ? "Verified by the Flarelet team." : org.status === "pending" ? "Registered · verification pending. You have full access meanwhile."
            : "Access suspended. Contact the Flarelet team."}
        </p>
        {org.status !== "suspended" && <a className="btn primary" style={{ marginTop: 16 }} href={href("ops")}>Open operations <ArrowRight /></a>}
      </section>
    );
  } else {
    body = (
      <form className="card" onSubmit={register}>
        <div className="fx-form">
          <label className="full">Organisation name *<input className="input" value={f.name} onChange={set("name")} /></label>
          <label>Type *<select className="input" style={{ width: "100%" }} value={f.kind} onChange={set("kind")}>{KINDS.map((k) => <option key={k}>{k}</option>)}</select></label>
          <label>Country *<input className="input" value={f.country} onChange={set("country")} /></label>
          <label>Official registration / ID number *<input className="input" value={f.registration} onChange={set("registration")} /></label>
          <label>Website<input className="input" value={f.website} onChange={set("website")} placeholder="https://" /></label>
          <label>Area of operation<select className="input" style={{ width: "100%" }} value={f.area} onChange={set("area")}>{OPS_AREAS.map((a) => <option key={a.id}>{a.name}</option>)}</select></label>
          <label>Contact person *<input className="input" value={f.contact} onChange={set("contact")} /></label>
          <label>Work email *<input className="input" type="email" value={f.email} onChange={set("email")} /></label>
          <label>Phone<input className="input" value={f.phone} onChange={set("phone")} /></label>
          <label className="full">How will you use Flarelet?<textarea className="input" value={f.reason} onChange={set("reason")} /></label>
          <label className="full check"><input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
            I represent this organisation and accept that the registration will be reviewed.</label>
        </div>
        {error && <p role="alert" style={{ color: "var(--danger)", marginTop: 12 }}>{error}</p>}
        <div className="row" style={{ justifyContent: "flex-end", marginTop: 18 }}>
          <a className="btn ghost" href={href("settings")}>Cancel</a>
          <button className="btn primary" type="submit" disabled={!ok}>{busy ? <span className="spinner" /> : "Register organisation"}</button>
        </div>
      </form>
    );
  }

  return (
    <Shell route="ops-access" title="Emergency services">
      <div className="row" style={{ gap: 10, alignItems: "flex-start", flexWrap: "nowrap" }}>
        <Siren size={20} color="var(--danger)" />
        <p className="muted" style={{ margin: 0, maxWidth: 720 }}>
          For fire departments, civil protection and other response organisations. Your account becomes an emergency account with the operations
          workspace; the Flarelet team reviews each registration.
        </p>
      </div>
      {body}
    </Shell>
  );
}
