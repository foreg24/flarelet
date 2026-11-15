import { useEffect, useState, type FormEvent } from "react";
import { AppShell, PageTitle } from "../layout/AppShell";
import { adminLogin, listOrgs, reviewOrg, type Org, type OrgStatus } from "../orgs";
import { useApp } from "../state";

const STATUS_PILL: Record<OrgStatus, string> = { pending: "elevated", approved: "normal", suspended: "extreme" };

export default function Admin() {
  const { session, setSession } = useApp();
  const [key, setKey] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [orgs, setOrgs] = useState<Org[]>([]);
  const [filter, setFilter] = useState<OrgStatus | "all">("pending");
  const [open, setOpen] = useState<string | null>(null);

  const refresh = () => listOrgs().then(setOrgs);
  useEffect(() => { if (session?.admin) refresh(); }, [session?.admin]);

  const login = async (e: FormEvent) => {
    e.preventDefault();
    if (await adminLogin(key)) setSession({ role: session?.role ?? "guest", name: session?.name ?? "Admin", ...session, admin: true });
    else setError("Wrong admin key.");
  };

  const act = async (o: Org, status: OrgStatus) => { await reviewOrg(o.id, status); refresh(); };
  const shown = orgs.filter((o) => filter === "all" || o.status === filter);

  return (
    <AppShell route="admin">
      <PageTitle title="Admin" subtitle="Review emergency organisations. New ones get access right away; approve or suspend them here." />
      {!session?.admin ? (
        <form className="mn-card" style={{ maxWidth: 380 }} onSubmit={login}>
          <h2>Admin sign-in</h2>
          <input type="password" placeholder="Admin key" value={key} onChange={(e) => setKey(e.target.value)} aria-label="Admin key" />
          {error && <p style={{ color: "var(--red)" }}>{error}</p>}
          <button className="mn-btn primary" type="submit">Sign in</button>
        </form>
      ) : (
        <section className="fx-panel">
          <div className="fx-panel-head">
            <h2>Organisations <small>({orgs.length})</small></h2>
            <div className="mn-seg small">
              {(["pending", "approved", "suspended", "all"] as const).map((s) => (
                <button key={s} aria-selected={filter === s} onClick={() => setFilter(s)}>
                  {s[0].toUpperCase() + s.slice(1)} ({s === "all" ? orgs.length : orgs.filter((o) => o.status === s).length})
                </button>
              ))}
            </div>
          </div>
          {shown.length === 0 && <p className="fx-muted">Nothing here.</p>}
          <div className="fx-list">
            {shown.map((o) => (
              <div key={o.id} style={{ flexDirection: "column", alignItems: "stretch" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  <div className="t" style={{ cursor: "pointer" }} onClick={() => setOpen(open === o.id ? null : o.id)}>
                    <b>{o.name}</b><span>{o.kind} · {o.country} · {o.email} · {new Date(o.created).toLocaleDateString()}</span>
                  </div>
                  <span className={`fx-pill ${STATUS_PILL[o.status]}`}>{o.status.toUpperCase()}</span>
                  {o.status !== "approved" && <button className="mn-btn" onClick={() => act(o, "approved")}>Approve</button>}
                  {o.status !== "suspended" && <button className="mn-btn" onClick={() => act(o, "suspended")}>Suspend</button>}
                </div>
                {open === o.id && (
                  <table className="fx-table" style={{ marginTop: 10 }}>
                    <tbody>
                      <tr><td>ID</td><td>{o.id}</td></tr>
                      <tr><td>Registration number</td><td>{o.registration}</td></tr>
                      <tr><td>Contact</td><td>{o.contact} · {o.phone || "no phone"}</td></tr>
                      <tr><td>Website</td><td>{o.website || "–"}</td></tr>
                      <tr><td>Area of operation</td><td>{o.area}</td></tr>
                      <tr><td>Use</td><td>{o.reason || "–"}</td></tr>
                    </tbody>
                  </table>
                )}
              </div>
            ))}
          </div>
        </section>
      )}
    </AppShell>
  );
}
