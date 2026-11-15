// Accounts and kits in Firebase (Auth + Firestore).
//   users/{uid}   profile: name, email, role ("kit" | "emergency"), created
//   admins/{uid}  exists -> admin (created by hand in the Firebase console)
//   kits/{code}   a registered kit, ownerUid = its owner
import {
  GoogleAuthProvider, createUserWithEmailAndPassword, deleteUser, getRedirectResult, signInWithPopup, signInWithRedirect, sendEmailVerification, sendPasswordResetEmail, signInWithEmailAndPassword,
  signOut as fbSignOut, updateProfile, type User,
} from "firebase/auth";
import { collection, deleteDoc, doc, getDoc, getDocs, query, serverTimestamp, setDoc, where } from "firebase/firestore";
import { auth, db } from "./firebase";
import type { Kit, Prefs } from "./state";

export type AccountRole = "kit" | "emergency";

export interface Profile { uid: string; name: string; email: string; role: AccountRole; admin: boolean; verified: boolean; prefs?: Partial<Prefs>; tutorialPending?: boolean }

export async function signUp(email: string, password: string, name: string, role: AccountRole): Promise<User> {
  const { user } = await createUserWithEmailAndPassword(auth, email.trim(), password);
  await updateProfile(user, { displayName: name });
  await setDoc(doc(db, "users", user.uid), { name, email: user.email, role, created: serverTimestamp(), tutorialPending: true }, { merge: true });
  await sendEmailVerification(user).catch(() => { /* the account works; the email can be re-sent */ });
  return user;
}

export async function signIn(email: string, password: string): Promise<User> {
  return (await signInWithEmailAndPassword(auth, email.trim(), password)).user;
}

async function ensureProfile(user: User) {
  const ref = doc(db, "users", user.uid);
  if (!(await getDoc(ref)).exists()) {
    await setDoc(ref, { name: user.displayName ?? user.email?.split("@")[0] ?? "User", email: user.email, role: "kit", created: serverTimestamp(), tutorialPending: true });
  }
}

/** iPhone/iPad and installed apps: popups are unreliable there, so Google sign-in goes by full-page redirect. */
const useRedirect = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
  || window.matchMedia?.("(display-mode: standalone)").matches;

/** Google sign-in; the first time, the account gets a kit-owner profile. With a redirect the page reloads,
 *  and finishGoogleRedirect() completes it on return. */
export async function signInWithGoogle(): Promise<User | null> {
  const provider = new GoogleAuthProvider();
  if (useRedirect()) { await signInWithRedirect(auth, provider); return null; }
  const { user } = await signInWithPopup(auth, provider);
  await ensureProfile(user);
  return user;
}

export async function finishGoogleRedirect(): Promise<User | null> {
  const res = await getRedirectResult(auth);
  if (res?.user) await ensureProfile(res.user);
  return res?.user ?? null;
}

export const signOut = () => fbSignOut(auth);
export const resetPassword = (email: string) => sendPasswordResetEmail(auth, email.trim());
export const resendVerification = () => (auth.currentUser ? sendEmailVerification(auth.currentUser) : Promise.resolve());

export async function loadProfile(user: User): Promise<Profile> {
  const [snap, admin] = await Promise.all([
    getDoc(doc(db, "users", user.uid)),
    getDoc(doc(db, "admins", user.uid)).then((s) => s.exists()).catch(() => false),
  ]);
  const d = snap.data() ?? {};
  return {
    uid: user.uid, name: d.name ?? user.displayName ?? user.email?.split("@")[0] ?? "User",
    email: user.email ?? "", role: d.role === "emergency" ? "emergency" : "kit", admin, verified: user.emailVerified,
    prefs: d.prefs, tutorialPending: d.tutorialPending === true,
  };
}

export async function finishTutorial(uid: string): Promise<void> {
  await setDoc(doc(db, "users", uid), { tutorialPending: false }, { merge: true });
}

export async function savePrefs(uid: string, prefs: Prefs): Promise<void> {
  await setDoc(doc(db, "users", uid), { prefs }, { merge: true });
}

export async function updateName(name: string): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;
  await updateProfile(user, { displayName: name });
  await setDoc(doc(db, "users", user.uid), { name }, { merge: true });
}

/** Deletes the profile, kits and the sign-in account (Firebase may ask to sign in again first). */
export async function deleteAccount(kitIds: string[]): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;
  await Promise.all(kitIds.map((k) => deleteDoc(doc(db, "kits", k)).catch(() => {})));
  await deleteDoc(doc(db, "users", user.uid)).catch(() => {});
  await deleteUser(user);
}

export async function myKits(uid: string): Promise<Kit[]> {
  const snap = await getDocs(query(collection(db, "kits"), where("ownerUid", "==", uid)));
  return snap.docs.map((d) => d.data() as Kit);
}

export const deleteKit = (code: string) => deleteDoc(doc(db, "kits", code));

export async function saveKit(uid: string, kit: Kit): Promise<void> {
  await setDoc(doc(db, "kits", kit.id), { ...kit, ownerUid: uid, updated: serverTimestamp() });
}

// ---------- kit codes (manufacturing registry, admins only) ----------
//   kitcodes/{code}  a code printed on a real kit; pairing only accepts codes that exist here.
const CODE_CHARS = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";   // no 0/O, 1/I/L
export const KIT_CODE_RE = /^FLK-[2-9A-HJKMNP-Z]{4}-[2-9A-HJKMNP-Z]{4}-[2-9A-HJKMNP-Z]{4}$/;

export function newKitCode(): string {
  const r = crypto.getRandomValues(new Uint32Array(12));
  const s = Array.from(r, (n) => CODE_CHARS[n % CODE_CHARS.length]).join("");
  return `FLK-${s.slice(0, 4)}-${s.slice(4, 8)}-${s.slice(8)}`;
}

export interface KitCode { code: string; created: string; batch: string }

export async function createKitCodes(n: number, batch: string): Promise<KitCode[]> {
  const created = new Date().toISOString().slice(0, 10);
  const codes = Array.from({ length: n }, () => ({ code: newKitCode(), created, batch }));
  await Promise.all(codes.map((c) => setDoc(doc(db, "kitcodes", c.code), { ...c, createdBy: auth.currentUser?.uid ?? null })));
  return codes;
}

export async function listKitCodes(): Promise<KitCode[]> {
  const snap = await getDocs(collection(db, "kitcodes"));
  return snap.docs.map((d) => d.data() as KitCode).sort((a, b) => b.created.localeCompare(a.created));
}

export const deleteKitCode = (code: string) => deleteDoc(doc(db, "kitcodes", code));

/** True when the code was issued for a real kit (exists in the registry). */
export async function kitCodeExists(code: string): Promise<boolean> {
  return (await getDoc(doc(db, "kitcodes", code))).exists();
}

// ---------- admin listings ----------
export interface UserRow { uid: string; name: string; email: string; role: AccountRole; created?: string }
export async function listUsers(): Promise<UserRow[]> {
  const snap = await getDocs(collection(db, "users"));
  return snap.docs.map((d) => {
    const v = d.data() as Record<string, unknown>;
    const c = v.created as { toDate?: () => Date } | undefined;
    return { uid: d.id, name: String(v.name ?? ""), email: String(v.email ?? ""), role: (v.role as AccountRole) ?? "kit", created: c?.toDate?.().toISOString().slice(0, 10) };
  });
}
export async function listAllKits(): Promise<(Kit & { ownerUid: string })[]> {
  const snap = await getDocs(collection(db, "kits"));
  return snap.docs.map((d) => d.data() as Kit & { ownerUid: string });
}

export interface ErrorRow { id: string; message: string; path: string; ua: string; at?: string }
export async function listErrors(): Promise<ErrorRow[]> {
  const snap = await getDocs(collection(db, "errors"));
  return snap.docs.map((d) => {
    const v = d.data() as Record<string, unknown>;
    const at = (v.at as { toDate?: () => Date } | undefined)?.toDate?.().toISOString();
    return { id: d.id, message: String(v.message ?? ""), path: String(v.path ?? ""), ua: String(v.ua ?? ""), at };
  }).sort((a, b) => (b.at ?? "").localeCompare(a.at ?? ""));
}
export const deleteError = (id: string) => deleteDoc(doc(db, "errors", id));
