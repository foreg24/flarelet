import { useEffect, useRef } from "react";

interface P { x: number; y: number; t: number }

const LIFE = 650; // ms a trail point lives

/** Aurora-like ribbon in flame colours that follows the mouse (desktop only, off for reduced motion). */
export function FlameTrail() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const fine = window.matchMedia("(pointer: fine)").matches;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!fine || calm) return;
    const canvas = ref.current!;
    const ctx = canvas.getContext("2d")!;
    const pts: P[] = [];
    let raf = 0;
    let dpr = 1;

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = window.innerWidth * dpr;
      canvas.height = window.innerHeight * dpr;
    };
    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      pts.push({ x: e.clientX, y: e.clientY, t: performance.now() });
      if (!raf) raf = requestAnimationFrame(draw);
    };

    function draw(now: number) {
      while (pts.length && now - pts[0].t > LIFE) pts.shift();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.globalCompositeOperation = "lighter";
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1], b = pts[i];
        const life = 1 - (now - b.t) / LIFE;         // 1 = fresh, 0 = gone
        const wave = Math.sin(b.t / 90 + i * 0.35);   // slow shimmer, like an aurora curtain
        const hue = 48 - 48 * (1 - life) + 6 * wave;  // yellow -> orange -> red as it fades
        ctx.strokeStyle = `hsla(${hue}, 100%, ${55 + 10 * life}%, ${0.55 * life})`;
        ctx.lineWidth = 2 + 16 * life * (0.7 + 0.3 * wave);
        ctx.lineCap = "round";
        ctx.shadowColor = `hsla(${hue}, 100%, 55%, ${0.8 * life})`;
        ctx.shadowBlur = 24 * life;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y + wave * 3 * (1 - life));
        ctx.lineTo(b.x, b.y + wave * 3 * (1 - life));
        ctx.stroke();
      }
      raf = pts.length ? requestAnimationFrame(draw) : 0;
      if (!raf) ctx.clearRect(0, 0, canvas.width, canvas.height);
    }

    resize();
    window.addEventListener("resize", resize);
    window.addEventListener("pointermove", move, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", move);
    };
  }, []);

  return <canvas ref={ref} aria-hidden style={{ position: "fixed", inset: 0, width: "100vw", height: "100vh", pointerEvents: "none", zIndex: 9999 }} />;
}
