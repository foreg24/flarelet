// Emergency organisations in Firestore: orgs/{uid of the account that registered it}.
// New organisations start "pending" with full access; an admin approves or suspends them.
import { collection, doc, getDoc, getDocs, orderBy, query, serverTimestamp, setDoc, updateDoc } from "firebase/firestore";
import { signUp } from "./account";
import { auth, db } from "./firebase";

export type OrgStatus = "pending" | "approved" | "suspended";

export interface OrgFields {
  name: string;
  kind: string;
  country: string;
  area: string;
  contact: string;
  email: string;
  phone: string;
  website: string;
  registration: string;
  reason: string;
}

export interface Org extends OrgFields {
  id: string;
  status: OrgStatus;
  created: string;
  reviewed?: string;
  reviewedBy?: string;
}

function fromDoc(id: string, d: Record<string, unknown>): Org {
  const ts = (v: unknown) => (v && typeof v === "object" && "toDate" in v ? (v as { toDate: () => Date }).toDate().toISOString() : (v as string) ?? "");
  return { ...(d as unknown as OrgFields), id, status: (d.status as OrgStatus) ?? "pending", created: ts(d.created), reviewed: ts(d.reviewed) || undefined, reviewedBy: d.reviewedBy as string | undefined };
}

/** Registers an organisation for the signed-in account (pending review) and makes it an emergency account. */
export async function registerOrgForCurrentUser(data: OrgFields): Promise<Org> {
  const user = auth.currentUser;
  if (!user) throw new Error("Sign in first.");
  await setDoc(doc(db, "orgs", user.uid), { ...data, status: "pending", created: serverTimestamp() });
  await setDoc(doc(db, "users", user.uid), { role: "emergency" }, { merge: true });
  return { ...data, id: user.uid, status: "pending", created: new Date().toISOString() };
}

/** Creates the account and the organisation (pending review). */
export async function registerOrg(data: OrgFields, password: string): Promise<Org> {
  const user = await signUp(data.email, password, data.name, "emergency");
  await setDoc(doc(db, "orgs", user.uid), { ...data, email: user.email, status: "pending", created: serverTimestamp() });
  return { ...data, id: user.uid, status: "pending", created: new Date().toISOString() };
}

export async function getOrg(uid: string): Promise<Org | null> {
  const snap = await getDoc(doc(db, "orgs", uid));
  return snap.exists() ? fromDoc(snap.id, snap.data()) : null;
}

/** Admins only (enforced by the security rules). */
export async function listOrgs(): Promise<Org[]> {
  const snap = await getDocs(query(collection(db, "orgs"), orderBy("created", "desc")));
  return snap.docs.map((d) => fromDoc(d.id, d.data()));
}

export async function reviewOrg(id: string, status: OrgStatus): Promise<void> {
  await updateDoc(doc(db, "orgs", id), { status, reviewed: serverTimestamp(), reviewedBy: auth.currentUser?.email ?? "" });
}
