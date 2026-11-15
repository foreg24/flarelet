// Emergency organisations: registration, sign-in and admin review.
// Storage is behind these functions so it can move from this browser to a server
// without touching the pages.

export type OrgStatus = "pending" | "approved" | "suspended";

export interface Org {
  id: string;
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
  status: OrgStatus;
  created: string;
  reviewed?: string;
  note?: string;
}

const KEY = "flarelet-orgs";

function read(): Org[] {
  try { return JSON.parse(localStorage.getItem(KEY) ?? "[]") as Org[]; } catch { return []; }
}

function write(orgs: Org[]) {
  try { localStorage.setItem(KEY, JSON.stringify(orgs)); } catch { /* private mode */ }
}

export async function registerOrg(data: Omit<Org, "id" | "status" | "created">): Promise<Org> {
  const orgs = read();
  if (orgs.some((o) => o.email.toLowerCase() === data.email.toLowerCase())) throw new Error("An organisation with this email is already registered.");
  const org: Org = { ...data, id: `ORG-${Date.now().toString(36).toUpperCase()}`, status: "pending", created: new Date().toISOString() };
  write([...orgs, org]);
  return org;
}

export async function findOrg(email: string): Promise<Org | null> {
  return read().find((o) => o.email.toLowerCase() === email.trim().toLowerCase()) ?? null;
}

export async function listOrgs(): Promise<Org[]> {
  return read().sort((a, b) => b.created.localeCompare(a.created));
}

export async function reviewOrg(id: string, status: OrgStatus, note?: string): Promise<void> {
  write(read().map((o) => (o.id === id ? { ...o, status, note, reviewed: new Date().toISOString() } : o)));
}

/** Admin check. Prototype: a fixed demo key in this browser (a server-side key replaces it when deployed with storage). */
export async function adminLogin(key: string): Promise<boolean> {
  return key.trim() === (import.meta.env.VITE_ADMIN_KEY ?? "flarelet-admin");
}
