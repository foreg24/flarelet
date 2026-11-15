import { useEffect } from "react";
import { ShoppingBag, X } from "lucide-react";

// What comes in the kit (from the team's hardware design).
const ABOVE: [string, string][] = [
  ["Solar panel 6 V · 3 W", "Recharges the battery; ~4 sun-hours cover a day of use."],
  ["LoRa antenna 915 MHz · 3 dBi", "Long-range link to the gateway."],
  ["Thermal array AMG8833 (8×8)", "Sees hot spots several metres away and wakes the node."],
  ["BME280 in a ventilated shield", "Air temperature, humidity and pressure."],
  ["PMSA003I particle sensor", "PM2.5: fine smoke particles."],
  ["Cup anemometer", "Wind speed, the factor that spreads fire fastest."],
  ["Status LED + pairing button", "Pairing mode, low battery and alert feedback."],
  ["QR plate with kit ID", "Scan it in Flarelet to link the kit to your account."],
  ["Aluminium mast · 2.3 m", "With grounding rod and surge protection."],
];
const BELOW: [string, string][] = [
  ["IP67 enclosure, buried at 30 cm", "Soil shields the electronics from a surface fire."],
  ["Heltec WiFi LoRa 32 V3", "ESP32-S3 with SX1262 LoRa radio."],
  ["LiFePO4 battery 3.2 V · 3000 mAh", "Safer than Li-ion near heat; CN3791 solar charger."],
  ["ATECC608A + DS3231", "Signs every alert; keeps time without internet."],
  ["Soil probes", "DS18B20 soil temperature and capacitive soil moisture."],
  ["Conduit, silicone cable, drainage gravel", "Protection against rodents, roots and water."],
];

export function KitModal({ onClose }: { onClose: () => void }) {
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", esc);
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", esc); document.body.style.overflow = ""; };
  }, [onClose]);

  return (
    <>
      <div className="scrim" onClick={onClose} />
      <div className="modal kit-modal" role="dialog" aria-modal="true" aria-labelledby="kit-title"
        style={{ width: "min(1040px, calc(100vw - 32px))", padding: 0, display: "grid", gridTemplateColumns: "minmax(0, 1.1fr) minmax(0, 1fr)", overflow: "hidden" }}>
        <div style={{ minHeight: 460, background: "#0B0B0C" }}>
          <iframe title="Flarelet Kit 3D model" src={`${import.meta.env.BASE_URL}kit/flarelet-kit-3d.html?model`}
            style={{ width: "100%", height: "100%", minHeight: 460, border: 0, display: "block" }} />
        </div>
        <div style={{ padding: 22, overflow: "auto", maxHeight: "min(640px, calc(100vh - 32px))" }}>
          <div className="row">
            <img src="/brand/isotipo_naranja.svg" alt="" width={22} height={22} />
            <h3 id="kit-title" style={{ fontSize: 18 }}>Flarelet Kit</h3>
            <span className="spacer" />
            <button className="btn icon ghost" onClick={onClose} aria-label="Close"><X /></button>
          </div>
          <p className="muted" style={{ fontSize: 13, marginTop: 6 }}>
            A solar-powered field node for wildfire early warning. Drag the model to rotate it.
          </p>
          <div className="label" style={{ margin: "16px 0 6px" }}>Above ground</div>
          <div className="list">{ABOVE.map(([n, d]) => <div key={n}><div className="t"><b>{n}</b><span>{d}</span></div></div>)}</div>
          <div className="label" style={{ margin: "16px 0 6px" }}>Below ground</div>
          <div className="list">{BELOW.map(([n, d]) => <div key={n}><div className="t"><b>{n}</b><span>{d}</span></div></div>)}</div>
          <section className="card" style={{ marginTop: 16, padding: 14 }}>
            <div className="row"><ShoppingBag size={16} className="faint" /><b>Where to buy</b></div>
            <p className="muted" style={{ fontSize: 13, marginTop: 6 }}>
              Not on sale yet. The Flarelet Kit is a prototype by Aphelion Flux Overdrive for the NASA Space Apps Challenge 2026.
            </p>
          </section>
        </div>
      </div>
    </>
  );
}
