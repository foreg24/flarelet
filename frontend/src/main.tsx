import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import "./tokens.css";
import "./explorer.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// Installable app: the service worker caches only the app shell (see public/sw.js).
if ("serviceWorker" in navigator && import.meta.env.PROD) {
  window.addEventListener("load", () => { navigator.serviceWorker.register("/sw.js").catch(() => {}); });
}

if (import.meta.env.PROD) {
  import("./telemetry").then((t) => t.startErrorReports());
  import("@vercel/analytics").then((a) => a.inject({ mode: "production" }));
}
