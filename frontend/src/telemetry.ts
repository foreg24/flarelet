// Error reports: uncaught errors are written to Firestore (errors/{auto}) so admins can see what broke on
// someone's device. At most 5 reports per page load, no personal data beyond the account id.
import { addDoc, collection, serverTimestamp } from "firebase/firestore";
import { auth, db } from "./firebase";

let sent = 0;
const seen = new Set<string>();

export function reportError(message: string, stack?: string) {
  const key = message.slice(0, 200);
  if (sent >= 5 || seen.has(key) || /ResizeObserver loop|Load failed|Failed to fetch|NetworkError|AbortError/i.test(message)) return;
  seen.add(key); sent++;
  addDoc(collection(db, "errors"), {
    message: key, stack: (stack ?? "").slice(0, 1500), path: location.pathname, ua: navigator.userAgent.slice(0, 200),
    uid: auth.currentUser?.uid ?? null, at: serverTimestamp(),
  }).catch(() => {});
}

export function startErrorReports() {
  window.addEventListener("error", (e) => reportError(String(e.message || e.error), e.error?.stack));
  window.addEventListener("unhandledrejection", (e) => {
    const r = e.reason as { message?: string; stack?: string; code?: string } | undefined;
    if (r?.code?.startsWith?.("auth/") || r?.code === "permission-denied") return;   // expected, shown in the UI
    reportError(r?.message ?? String(r), r?.stack);
  });
}
