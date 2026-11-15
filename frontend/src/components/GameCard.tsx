import { useState } from "react";
import { Download, Gamepad2, Share, SquarePlus, X } from "lucide-react";

const GAME = "/juego/";
const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

/** Home card for Rancho Guardián, the team's fire-prevention farm game (a separate PWA served at /juego/). */
export function GameCard() {
  const [help, setHelp] = useState(false);
  return (
    <div className="card game-card">
      <a className="game-shot" href={GAME} aria-label="Play Rancho Guardián">
        <img src="/brand/juego-captura.jpg" alt="Rancho Guardián title screen" loading="lazy" />
      </a>
      <div className="game-copy">
        <span className="hm-eyebrow"><Gamepad2 /> Rancho Guardián</span>
        <h2 className="hm-h2" style={{ marginTop: 12 }}>Learn by playing</h2>
        <p>Protect your ranch from fire with Flarelet sensors. Plough, sow and sell while you clear hazards, build firebreaks and put out fires before they spread.</p>
        <div className="row" style={{ marginTop: 18, gap: 10 }}>
          <a className="btn primary lg" href={GAME}><Gamepad2 /> Play</a>
          <button className="btn lg" onClick={() => setHelp(true)}><Download /> Install</button>
        </div>
      </div>
      <div className="game-qr hide-mobile">
        <img src="/brand/qr-juego.png" alt="QR code to flarelet.vercel.app/juego" width={132} height={132} />
        <span>Scan to play on your phone</span>
      </div>
      {help && (
        <>
          <div className="scrim" onClick={() => setHelp(false)} />
          <div className="modal" role="dialog" aria-modal="true" aria-labelledby="game-install" style={{ maxWidth: 440 }}>
            <div className="row" style={{ justifyContent: "space-between" }}>
              <h3 id="game-install" style={{ fontSize: 17 }}>Install Rancho Guardián</h3>
              <button className="btn icon ghost" onClick={() => setHelp(false)} aria-label="Close"><X /></button>
            </div>
            <p className="muted" style={{ marginTop: 8 }}>The game installs as its own app and then works without internet. Open it first, then:</p>
            <ol className="install-steps">
              {isIos() ? <>
                <li><Share /><span>iPhone (Safari): tap <b>Share</b>, then <b>Add to Home Screen</b>.</span></li>
              </> : <>
                <li><SquarePlus /><span>Android: ⋮ → <b>Install app</b> or <b>Add to Home screen</b>.</span></li>
                <li><Download /><span>Computer (Chrome or Edge): the install icon at the end of the address bar.</span></li>
              </>}
            </ol>
            <a className="btn primary block" style={{ marginTop: 16 }} href={GAME}><Gamepad2 /> Open the game</a>
          </div>
        </>
      )}
    </div>
  );
}
