import { useEffect, useRef, useState } from "react";
import { CameraOff, X } from "lucide-react";
import jsQR from "jsqr";

/** Live camera QR scanner. Uses the browser's BarcodeDetector when present and jsQR otherwise. */
export function QrScanner({ onCode, onClose }: { onCode: (text: string) => void; onClose: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState<string | null>(null);
  const cb = useRef(onCode);
  cb.current = onCode;

  useEffect(() => {
    let stream: MediaStream | null = null, raf = 0, stopped = false;
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
    type Detector = { detect: (v: HTMLVideoElement) => Promise<{ rawValue: string }[]> };
    const BD = (window as unknown as { BarcodeDetector?: new (o: { formats: string[] }) => Detector }).BarcodeDetector;
    const detector = BD ? new BD({ formats: ["qr_code"] }) : null;

    const scan = async () => {
      if (stopped) return;
      const v = video.current;
      if (v && v.readyState >= 2) {
        let text: string | null = null;
        if (detector) {
          try { text = (await detector.detect(v))[0]?.rawValue ?? null; } catch { /* fall back below */ }
        }
        if (!text && v.videoWidth) {
          const w = Math.min(640, v.videoWidth), h = Math.round((w / v.videoWidth) * v.videoHeight);
          canvas.width = w; canvas.height = h;
          ctx.drawImage(v, 0, 0, w, h);
          text = jsQR(ctx.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: "dontInvert" })?.data ?? null;
        }
        if (text) { cb.current(text); return; }
      }
      raf = requestAnimationFrame(scan);
    };

    (async () => {
      if (!navigator.mediaDevices?.getUserMedia) { setError("This browser can't open the camera. Type the code instead."); return; }
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
        if (stopped) { stream.getTracks().forEach((t) => t.stop()); return; }
        video.current!.srcObject = stream;
        await video.current!.play();
        raf = requestAnimationFrame(scan);
      } catch (e) {
        const name = (e as { name?: string }).name;
        setError(name === "NotAllowedError" ? "Camera permission was denied. Allow it in your browser's site settings, or type the code."
          : name === "NotFoundError" ? "No camera found on this device. Type the code instead." : "The camera couldn't start. Type the code instead.");
      }
    })();
    return () => { stopped = true; cancelAnimationFrame(raf); stream?.getTracks().forEach((t) => t.stop()); };
  }, []);

  return (
    <div className="qr-scan">
      {error ? <div className="empty"><CameraOff /><b>Camera unavailable</b>{error}</div> : (
        <>
          <video ref={video} playsInline muted />
          <div className="qr-frame" aria-hidden><i /><i /><i /><i /></div>
          <span className="qr-hint">Point the camera at the QR code on the kit</span>
        </>
      )}
      <button type="button" className="btn icon qr-close" onClick={onClose} aria-label="Close camera"><X /></button>
    </div>
  );
}
