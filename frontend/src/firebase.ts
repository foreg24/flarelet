// Firebase: accounts (Auth) and app records (Firestore). The web config is public by design;
// access is controlled by the Firestore security rules in /firestore.rules.
import { initializeApp } from "firebase/app";
import { browserLocalPersistence, browserPopupRedirectResolver, indexedDBLocalPersistence, initializeAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyBPCSvK7i952itqB3JEaF5xWPTeHXFM7VE",
  // On the live site the sign-in handler is served from our own domain (Vercel proxies /__/auth to Firebase),
  // so Safari on iPhone keeps the sign-in state (it blocks third-party storage on firebaseapp.com).
  authDomain: typeof location !== "undefined" && location.hostname === "flarelet.vercel.app" ? "flarelet.vercel.app" : "flarelet-d154b.firebaseapp.com",
  projectId: "flarelet-d154b",
  storageBucket: "flarelet-d154b.firebasestorage.app",
  messagingSenderId: "485380887285",
  appId: "1:485380887285:web:4d9a6f45d39e636bd8abbc",
};

export const app = initializeApp(firebaseConfig);
// Keep the sign-in on this device until the person signs out: IndexedDB first, localStorage as a fallback
// (some iPhone web views and installed apps block IndexedDB).
export const auth = initializeAuth(app, {
  persistence: [indexedDBLocalPersistence, browserLocalPersistence],
  popupRedirectResolver: browserPopupRedirectResolver,
});
export const db = getFirestore(app);

/** Firebase error codes -> short messages people can act on. */
export function authMessage(e: unknown): string {
  const code = (e as { code?: string }).code ?? "";
  const map: Record<string, string> = {
    "auth/invalid-credential": "Wrong email or password.",
    "auth/invalid-email": "That email address is not valid.",
    "auth/email-already-in-use": "There is already an account with this email. Sign in instead.",
    "auth/weak-password": "Use a password with at least 6 characters.",
    "auth/too-many-requests": "Too many attempts. Wait a moment and try again.",
    "auth/network-request-failed": "No connection. Check your internet and try again.",
    "permission-denied": "You don't have access to this.",
  };
  return map[code] ?? (e as Error).message ?? "Something went wrong.";
}
