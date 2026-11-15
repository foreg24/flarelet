import { useEffect, useState } from "react";
import { AppShell, PageTitle } from "../layout/AppShell";
import { authMessage } from "../firebase";
import { listOrgs, reviewOrg, type Org, type OrgStatus } from "../orgs";
import { href, useApp } from "../state";

const STATUS_PILL: Record<OrgStatus, string> = { pending: "elevated", approved: "normal", suspended: "extreme" };

export default function Admin() {
  const { session, authReady } = useApp();
  const [orgs, setOrgs] = useState<Org[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<OrgStatus | "all">("pending");
  const [open, setOpen] = useState<string | null>(null);

  const refresh = () => listOrgs().then(setOrgs).catch((e) => setError(authMessage(e)));
  useEffect(() => { if (session?.admin) refresh(); }, [session?.admin]);

  const act = async (o: Org, status: OrgStatus) => { await reviewOrg(o.id, status); refresh(); };
  const shown = orgs.filter((o) => filter === "all" || o.status === filter);

  return (
    <AppShell route="admin">
      <PageTitle title="Admin" subtitle="Review emergency organisations. New ones get access right away; approve or suspend them here." />
      {!authReady ? <p className="fx-muted">Checking your account…</p> : !session?.uid ? (
        <div className="mn-card" style={{ maxWidth: 420 }}>
          <h2>Admins only</h2>
          <p>Sign in with your admin account first.</p>
          <a className="mn-btn primary" href={href("landing")}>Go to sign in</a>
        </div>
      ) : !session.admin ? (
        <div className="mn-card" style={{ maxWidth: 520 }}>
          <h2>This account is not an admin</h2>
          <p>To make it one, in the Firebase console open Firestore, create a collection <b>admins</b> and add a document whose ID is:</p>
          <code style={{ padding: "8px 10px", borderRadius: 8, background: "var(--bg)", border: "1px solid var(--line-2)", userSelect: "all" }}>{session.uid}</code>
          <p>Then reload this page.</p>
        </div>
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
          {error && <p style={{ color: "var(--red)" }}>{error}</p>}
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
