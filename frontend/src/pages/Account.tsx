import { useState } from "react";
import { LogOut, Mail, ShieldCheck } from "lucide-react";
import { resendVerification, resetPassword } from "../account";
import { Shell } from "../layout/Shell";
import { useNotifications } from "../notifications";
import { go, href, useApp } from "../state";

export function Alerts() {
  const { notes, isRead, markRead } = useNotifications();
  const { kit } = useApp();
  const tone = { critical: "danger", warning: "warning", info: "info" } as const;
  return (
    <Shell route="alerts" title="Alerts" actions={<button className="btn" onClick={() => markRead(notes.map((n) => n.id))}>Mark all read</button>}>
      <div className="g12">
        <section className="card c8">
          <div className="list">
            {notes.map((n) => (
              <div key={n.id} style={{ alignItems: "flex-start", opacity: isRead(n.id) ? 0.65 : 1 }}>
                <span className={`pill ${tone[n.severity]}`}>{n.severity}</span>
                <div className="t"><b style={{ whiteSpace: "normal" }}>{n.title}</b><span>{n.body}</span><span className="mono">{n.time} · {n.region}</span></div>
                {n.action && <a className="btn sm" href={href(n.action.route)} onClick={() => markRead([n.id])}>{n.action.label}</a>}
              </div>
            ))}
          </div>
        </section>
        <section className="card c4">
          <div className="card-h"><h3>What you get alerts about</h3></div>
          <ul className="muted" style={{ margin: 0, paddingLeft: 18, lineHeight: 1.8, fontSize: 13 }}>
            <li>High forecast risk for your selected area</li>
            {kit && <li>Fire detections within 25 km of {kit.nickname}</li>}
            <li>New satellite data</li>
          </ul>
          <p className="faint" style={{ fontSize: 12, marginTop: 10 }}>Change kit alerts in <a className="fx-link" href={href("kit")}>My Kit</a>. Email delivery is not enabled yet.</p>
        </section>
      </div>
    </Shell>
  );
}

export default function Account() {
  const { session, setSession, kit } = useApp();
  const [msg, setMsg] = useState<string | null>(null);
  if (!session?.uid) {
    return (
      <Shell route="account" title="Account">
        <div className="card empty"><b>You're not signed in</b><a className="btn primary" href={href("landing")}>Sign in</a></div>
      </Shell>
    );
  }
  return (
    <Shell route="account" title="Account">
      <div className="g12">
        <section className="card c6">
          <div className="card-h"><h3>Profile</h3></div>
          <table className="table"><tbody>
            <tr><td>Name</td><td className="r">{session.name}</td></tr>
            <tr><td>Email</td><td className="r mono">{session.email}</td></tr>
            <tr><td>Account type</td><td className="r">{session.role === "emergency" ? "Emergency services" : "Personal"}{session.admin && " · Admin"}</td></tr>
            <tr><td>Email verified</td><td className="r">{session.verified ? <span className="pill success"><ShieldCheck size={12} /> Yes</span> : <span className="pill warning">Not yet</span>}</td></tr>
            <tr><td>Linked kit</td><td className="r mono">{kit?.id ?? "—"}</td></tr>
          </tbody></table>
        </section>
        <section className="card c6">
          <div className="card-h"><h3>Security</h3></div>
          <div className="stack" style={{ gap: 8 }}>
            {!session.verified && <button className="btn" onClick={() => resendVerification().then(() => setMsg("Verification email sent."))}><Mail /> Resend verification email</button>}
            <button className="btn" onClick={() => session.email && resetPassword(session.email).then(() => setMsg(`Password reset link sent to ${session.email}.`))}>Send password reset link</button>
            <button className="btn danger" onClick={() => { setSession(null); go("landing"); }}><LogOut /> Sign out</button>
          </div>
          {msg && <p className="muted" style={{ marginTop: 10, fontSize: 13 }}>{msg}</p>}
        </section>
      </div>
    </Shell>
  );
}
