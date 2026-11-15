// Accounts and kits in Firebase (Auth + Firestore).
//   users/{uid}   profile: name, email, role ("kit" | "emergency"), created
//   admins/{uid}  exists -> admin (created by hand in the Firebase console)
//   kits/{code}   a registered kit, ownerUid = its owner
import {
  GoogleAuthProvider, createUserWithEmailAndPassword, deleteUser, signInWithPopup, sendEmailVerification, sendPasswordResetEmail, signInWithEmailAndPassword,
  signOut as fbSignOut, updateProfile, type User,
} from "firebase/auth";
import { collection, deleteDoc, doc, getDoc, getDocs, query, serverTimestamp, setDoc, where } from "firebase/firestore";
import { auth, db } from "./firebase";
import type { Kit, Prefs } from "./state";

export type AccountRole = "kit" | "emergency";

export interface Profile { uid: string; name: string; email: string; role: AccountRole; admin: boolean; verified: boolean; prefs?: Partial<Prefs> }

export async function signUp(email: string, password: string, name: string, role: AccountRole): Promise<User> {
  const { user } = await createUserWithEmailAndPassword(auth, email.trim(), password);
  await updateProfile(user, { displayName: name });
  await setDoc(doc(db, "users", user.uid), { name, email: user.email, role, created: serverTimestamp() });
  await sendEmailVerification(user).catch(() => { /* the account works; the email can be re-sent */ });
  return user;
}

export async function signIn(email: string, password: string): Promise<User> {
  return (await signInWithEmailAndPassword(auth, email.trim(), password)).user;
}

/** Google sign-in; the first time, the account gets a kit-owner profile. */
export async function signInWithGoogle(): Promise<User> {
  const { user } = await signInWithPopup(auth, new GoogleAuthProvider());
  const ref = doc(db, "users", user.uid);
  if (!(await getDoc(ref)).exists()) {
    await setDoc(ref, { name: user.displayName ?? user.email?.split("@")[0] ?? "User", email: user.email, role: "kit", created: serverTimestamp() });
  }
  return user;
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
    prefs: d.prefs,
  };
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
