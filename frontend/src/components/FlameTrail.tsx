import { useEffect, useRef } from "react";

interface Spark { x: number; y: number; vx: number; vy: number; r: number; born: number; life: number; seed: number }

const MAX = 140;

/** A short flame that licks behind the mouse (desktop only; off for reduced motion). */
export function FlameTrail() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!window.matchMedia("(pointer: fine)").matches || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const canvas = ref.current!;
    const ctx = canvas.getContext("2d")!;
    const sparks: Spark[] = [];
    let raf = 0, dpr = 1, last: { x: number; y: number; t: number } | null = null;

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = window.innerWidth * dpr;
      canvas.height = window.innerHeight * dpr;
    };

    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const now = performance.now();
      const p = { x: e.clientX, y: e.clientY, t: now };
      if (last) {
        const dx = p.x - last.x, dy = p.y - last.y;
        const dist = Math.hypot(dx, dy);
        const speed = Math.min(1, dist / 40);
        // Emit along the segment so fast moves still look continuous.
        const n = Math.min(10, Math.ceil(dist / 3));
        for (let i = 0; i < n && sparks.length < MAX; i++) {
          const f = i / n;
          sparks.push({
            x: last.x + dx * f, y: last.y + dy * f,
            // Tongues stream backwards from the motion and rise a little, like a torch moved through air.
            vx: -dx * 0.06 + (Math.random() - 0.5) * 0.5,
            vy: -dy * 0.06 - 0.35 - Math.random() * 0.4,
            r: 7 + 9 * speed * Math.random() + 3,
            born: now, life: 240 + Math.random() * 160, seed: Math.random() * 6.28,
          });
        }
      }
      last = p;
      if (!raf) raf = requestAnimationFrame(draw);
    };

    function draw(now: number) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.globalCompositeOperation = "lighter";
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        const age = (now - s.born) / s.life;
        if (age >= 1) { sparks.splice(i, 1); continue; }
        const flick = Math.sin(now / 40 + s.seed) * 0.6;
        s.x += s.vx + flick * 0.3;
        s.y += s.vy;
        s.vy -= 0.02; // heat rises
        const r = s.r * (1 - age * 0.85);
        const a = (1 - age) ** 1.5;
        // White-yellow core -> orange -> deep red edge.
        const g = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, r);
        g.addColorStop(0, `rgba(255, 244, 200, ${0.9 * a})`);
        g.addColorStop(0.25, `rgba(255, 196, 61, ${0.75 * a})`);
        g.addColorStop(0.55, `rgba(255, 106, 26, ${0.5 * a})`);
        g.addColorStop(1, "rgba(200, 30, 10, 0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        // Slightly stretched upwards so each spark reads as a tongue of flame.
        ctx.ellipse(s.x, s.y - r * 0.2, r * 0.7, r * (1.1 + 0.3 * age), 0, 0, Math.PI * 2);
        ctx.fill();
      }
      raf = sparks.length ? requestAnimationFrame(draw) : 0;
      if (!raf) ctx.clearRect(0, 0, canvas.width, canvas.height);
    }

    const leave = () => { last = null; };
    resize();
    window.addEventListener("resize", resize);
    window.addEventListener("pointermove", move, { passive: true });
    document.addEventListener("pointerleave", leave);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", move);
      document.removeEventListener("pointerleave", leave);
    };
  }, []);

  return <canvas ref={ref} aria-hidden style={{ position: "fixed", inset: 0, width: "100vw", height: "100vh", pointerEvents: "none", zIndex: 9999 }} />;
}
