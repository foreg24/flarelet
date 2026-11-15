import { useEffect, useMemo, useState } from "react";
import { Bug, Building2, Cpu, KeyRound, Plus, Printer, RefreshCw, Trash2, Users } from "lucide-react";
import QRCode from "qrcode";
import { createKitCodes, deleteError, deleteKitCode, listAllKits, listErrors, listKitCodes, listUsers, type ErrorRow, type KitCode, type UserRow } from "../account";
import { useConfirm, useToaster } from "../components/Feedback";
import { authMessage } from "../firebase";
import { Shell } from "../layout/Shell";
import { listOrgs, reviewOrg, type Org, type OrgStatus } from "../orgs";
import { href, useApp, type Kit } from "../state";

type Tab = "orgs" | "users" | "kits" | "codes" | "errors";
const STATUS_PILL: Record<OrgStatus, string> = { pending: "warning", approved: "success", suspended: "danger" };

function Qr({ text, size = 96 }: { text: string; size?: number }) {
  const [src, setSrc] = useState("");
  useEffect(() => { QRCode.toDataURL(text, { margin: 1, width: size * 2, color: { dark: "#0B0B0C", light: "#FFFFFF" } }).then(setSrc); }, [text, size]);
  return src ? <img src={src} width={size} height={size} alt={`QR code ${text}`} style={{ borderRadius: 6, background: "#fff" }} /> : <span className="skel" style={{ width: size, height: size, display: "block" }} />;
}

export default function Admin() {
  const { session, authReady } = useApp();
  const confirm = useConfirm();
  const toast = useToaster();
  const [tab, setTab] = useState<Tab>("orgs");
  const [orgs, setOrgs] = useState<Org[]>([]);
  const [users, setUsers] = useState<UserRow[]>([]);
  const [kits, setKits] = useState<(Kit & { ownerUid: string })[]>([]);
  const [codes, setCodes] = useState<KitCode[]>([]);
  const [errors, setErrors] = useState<ErrorRow[]>([]);
  const [filter, setFilter] = useState<OrgStatus | "all">("all");
  const [open, setOpen] = useState<string | null>(null);
  const [n, setN] = useState(4);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = async () => {
    setError(null);
    try {
      const [o, u, k, c, er] = await Promise.all([listOrgs(), listUsers(), listAllKits(), listKitCodes(), listErrors().catch(() => [])]);
      setOrgs(o); setUsers(u); setKits(k); setCodes(c); setErrors(er);
    } catch (e) { setError(authMessage(e)); }
  };
  useEffect(() => { if (session?.admin) refresh(); }, [session?.admin]); // eslint-disable-line react-hooks/exhaustive-deps

  const userName = useMemo(() => new Map(users.map((u) => [u.uid, u.name || u.email])), [users]);
  const paired = useMemo(() => new Set(kits.map((k) => k.id)), [kits]);
  const act = async (o: Org, status: OrgStatus) => { await reviewOrg(o.id, status); toast(status === "approved" ? `${o.name} approved.` : `${o.name} suspended.`); refresh(); };
  const shownOrgs = orgs.filter((o) => filter === "all" || o.status === filter);

  const generate = async () => {
    setBusy(true);
    try { const made = await createKitCodes(n, new Date().toISOString().slice(0, 10)); toast(`${made.length} kit codes created.`); await refresh(); }
    catch (e) { toast(authMessage(e)); } finally { setBusy(false); }
  };

  if (!authReady) return <Shell route="admin" title="Admin"><div className="loading"><span className="spinner" /> Checking your account…</div></Shell>;
  if (!session?.uid) return (
    <Shell route="admin" title="Admin">
      <div className="card empty" style={{ maxWidth: 420 }}><b>Admins only</b>Sign in with your admin account first.<a className="btn primary" href={href("signin")}>Go to sign in</a></div>
    </Shell>
  );
  if (!session.admin) return (
    <Shell route="admin" title="Admin">
      <div className="card" style={{ maxWidth: 560 }}>
        <h3>This account is not an admin</h3>
        <p className="muted" style={{ marginTop: 8 }}>To make it one, in the Firebase console open Firestore, create a collection <b>admins</b> and add a document whose ID is:</p>
        <code className="mono" style={{ display: "block", marginTop: 10, padding: "8px 10px", borderRadius: 8, border: "1px solid var(--line-2)", userSelect: "all" }}>{session.uid}</code>
        <p className="muted" style={{ marginTop: 10 }}>Then reload this page.</p>
      </div>
    </Shell>
  );

  const TABS: [Tab, string, typeof Users, number][] = [
    ["orgs", "Organisations", Building2, orgs.length], ["users", "Users", Users, users.length], ["kits", "Kits", Cpu, kits.length], ["codes", "Kit codes", KeyRound, codes.length], ["errors", "Error reports", Bug, errors.length],
  ];

  return (
    <Shell route="admin" title="Admin" actions={<button className="btn" onClick={refresh}><RefreshCw /> Refresh</button>}>
      <div className="admin-stats">
        {TABS.map(([id, label, Icon, count]) => (
          <button key={id} className={`card hover admin-stat${tab === id ? " on" : ""}`} onClick={() => setTab(id)}>
            <span className="ico"><Icon /></span><span><b>{count}</b><small>{label}</small></span>
          </button>
        ))}
      </div>
      {error && <div className="ds-banner danger">{error}</div>}

      {tab === "orgs" && (
        <section className="card">
          <div className="card-h"><h3>Emergency organisations</h3><span className="spacer" />
            <div className="seg">{(["all", "pending", "approved", "suspended"] as const).map((s) => (
              <button key={s} aria-pressed={filter === s} onClick={() => setFilter(s)}>{s[0].toUpperCase() + s.slice(1)}</button>))}</div>
          </div>
          {shownOrgs.length === 0 ? <div className="empty"><b>Nothing here.</b></div> : (
            <div className="list">
              {shownOrgs.map((o) => (
                <div key={o.id} style={{ flexDirection: "column", alignItems: "stretch" }}>
                  <div className="row" style={{ flexWrap: "nowrap" }}>
                    <button className="t" style={{ background: "none", border: 0, textAlign: "left", cursor: "pointer", color: "inherit", padding: 0 }} onClick={() => setOpen(open === o.id ? null : o.id)}>
                      <b>{o.name}</b><span>{o.kind} · {o.country} · {o.email} · {o.created.slice(0, 10)}</span>
                    </button>
                    <span className={`pill ${STATUS_PILL[o.status]}`}>{o.status}</span>
                    {o.status !== "approved" && <button className="btn sm" onClick={() => act(o, "approved")}>Approve</button>}
                    {o.status !== "suspended" && <button className="btn sm danger" onClick={() => act(o, "suspended")}>Suspend</button>}
                  </div>
                  {open === o.id && (
                    <table className="table" style={{ marginTop: 10 }}><tbody>
                      <tr><td>Registration number</td><td className="r">{o.registration}</td></tr>
                      <tr><td>Contact</td><td className="r">{o.contact} · {o.phone || "—"}</td></tr>
                      <tr><td>Website</td><td className="r">{o.website || "—"}</td></tr>
                      <tr><td>Area of operation</td><td className="r">{o.area}</td></tr>
                    </tbody></table>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {tab === "users" && (
        <section className="card">
          <div className="card-h"><h3>Accounts</h3><span className="sub">Profiles stored in Firestore. Deleting a sign-in needs the Firebase console.</span></div>
          <table className="table"><thead><tr><th>Name</th><th>Email</th><th>Type</th><th>Kits</th><th className="r">Created</th></tr></thead><tbody>
            {users.map((u) => (
              <tr key={u.uid}><td><b>{u.name || "—"}</b></td><td>{u.email}</td><td><span className={`pill ${u.role === "emergency" ? "danger" : ""}`}>{u.role === "emergency" ? "Emergency services" : "Personal"}</span></td>
                <td>{kits.filter((k) => k.ownerUid === u.uid).length}</td><td className="r mono">{u.created ?? "—"}</td></tr>
            ))}
          </tbody></table>
        </section>
      )}

      {tab === "kits" && (
        <section className="card">
          <div className="card-h"><h3>Paired kits</h3></div>
          {kits.length === 0 ? <div className="empty"><b>No kits paired yet</b></div> : (
            <table className="table"><thead><tr><th>Code</th><th>Nickname</th><th>Owner</th><th>Location</th><th className="r">Paired</th></tr></thead><tbody>
              {kits.map((k) => (
                <tr key={k.id}><td className="mono">{k.id}{k.demo && <span className="pill ember" style={{ marginLeft: 6 }}>demo</span>}</td><td><b>{k.nickname}</b></td>
                  <td>{userName.get(k.ownerUid) ?? k.owner}</td><td>{k.areaName}</td><td className="r mono">{k.registered}</td></tr>
              ))}
            </tbody></table>
          )}
        </section>
      )}

      {tab === "codes" && (
        <section className="card">
          <div className="card-h"><h3>Kit codes</h3><span className="sub">Each manufactured kit gets a random code and its QR label. Only issued codes can be paired.</span></div>
          <div className="row" style={{ marginBottom: 14 }}>
            <label className="field" style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>New codes
              <input className="input" type="number" min={1} max={50} value={n} onChange={(e) => setN(Math.max(1, Math.min(50, +e.target.value || 1)))} style={{ width: 80 }} />
            </label>
            <button className="btn primary" onClick={generate} disabled={busy}>{busy ? <span className="spinner" /> : <Plus />} Generate</button>
            <span className="spacer" />
            <button className="btn" onClick={() => window.print()} disabled={!codes.length}><Printer /> Print QR labels</button>
          </div>
          {codes.length === 0 ? <div className="empty"><b>No codes issued yet</b>Generate codes before building kits.</div> : (
            <div className="code-grid print-labels">
              {codes.map((c) => (
                <div key={c.code} className="code-card">
                  <Qr text={c.code} />
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <b className="mono">{c.code}</b>
                    <span className="faint">Issued {c.created}</span>
                    {paired.has(c.code) ? <span className="pill success">Paired</span> : <span className="pill">Available</span>}
                  </div>
                  {!paired.has(c.code) && (
                    <button className="btn icon ghost no-print" aria-label={`Delete ${c.code}`} onClick={async () => {
                      if (await confirm({ title: "Delete this code?", body: `${c.code} will no longer pair a kit.`, action: "Delete", danger: true })) { await deleteKitCode(c.code); refresh(); }
                    }}><Trash2 /></button>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {tab === "errors" && (
        <section className="card">
          <div className="card-h"><h3>Error reports</h3><span className="sub">Uncaught errors from people's browsers (max. 5 per visit). Page views are in Vercel → Analytics.</span></div>
          {errors.length === 0 ? <div className="empty"><b>No errors reported</b></div> : (
            <div className="list">
              {errors.map((e) => (
                <div key={e.id}>
                  <div className="t"><b className="mono" style={{ whiteSpace: "normal" }}>{e.message}</b><span>{e.at?.replace("T", " ").slice(0, 16)} · {e.path} · {e.ua}</span></div>
                  <button className="btn icon ghost" aria-label="Delete report" onClick={async () => { await deleteError(e.id); refresh(); }}><Trash2 /></button>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </Shell>
  );
}
