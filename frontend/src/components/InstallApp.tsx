import { useEffect, useState } from "react";
import { Download, Share, Smartphone, SquarePlus, X } from "lucide-react";

type PromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
let deferred: PromptEvent | null = null;
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); deferred = e as PromptEvent; });
}

const standalone = () => window.matchMedia?.("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

/** "Install app": the browser's own prompt where it exists (Android, desktop Chrome/Edge), step-by-step help on iPhone. */
export function InstallApp({ className = "btn", label = "Install the app" }: { className?: string; label?: string }) {
  const [help, setHelp] = useState(false);
  const [installed, setInstalled] = useState(standalone);
  useEffect(() => { const on = () => setInstalled(true); window.addEventListener("appinstalled", on); return () => window.removeEventListener("appinstalled", on); }, []);
  if (installed) return null;

  const click = async () => {
    if (deferred) { await deferred.prompt(); const r = await deferred.userChoice; if (r.outcome === "accepted") setInstalled(true); deferred = null; return; }
    setHelp(true);
  };

  return (
    <>
      <button type="button" className={className} onClick={click}><Smartphone /> {label}</button>
      {help && (
        <>
          <div className="scrim" onClick={() => setHelp(false)} />
          <div className="modal" role="dialog" aria-modal="true" aria-labelledby="install-title" style={{ maxWidth: 440 }}>
            <div className="row" style={{ justifyContent: "space-between" }}>
              <h3 id="install-title" style={{ fontSize: 17 }}>Install Flarelet</h3>
              <button className="btn icon ghost" onClick={() => setHelp(false)} aria-label="Close"><X /></button>
            </div>
            {isIos() ? (
              <>
                <p className="muted" style={{ marginTop: 8 }}>On iPhone and iPad, in Safari:</p>
                <ol className="install-steps">
                  <li><Share /><span>Tap <b>Share</b> at the bottom of the screen.</span></li>
                  <li><SquarePlus /><span>Choose <b>Add to Home Screen</b>, then <b>Add</b>.</span></li>
                </ol>
                <div className="or" style={{ margin: "14px 0" }}>or</div>
                <p className="muted" style={{ fontSize: 13 }}>Download the Flarelet profile, then open Settings → <b>Profile Downloaded</b> → Install. It adds the same full-screen icon.</p>
                <a className="btn primary block" style={{ marginTop: 10 }} href="/flarelet.mobileconfig"><Download /> Download iPhone profile</a>
              </>
            ) : (
              <>
                <p className="muted" style={{ marginTop: 8 }}>Use your browser's menu:</p>
                <ol className="install-steps">
                  <li><Download /><span>Chrome or Edge: <b>Install Flarelet</b> (icon at the end of the address bar, or ⋮ → Install app).</span></li>
                  <li><SquarePlus /><span>Android: ⋮ → <b>Add to Home screen</b>.</span></li>
                </ol>
              </>
            )}
          </div>
        </>
      )}
    </>
  );
}
