// Decorative flowing "fire" lines behind the home hero. Static SVG paths; the slow drift is CSS
// (off with reduced motion). Dark: glowing embers on black. Light: soft peach-to-ember silk lines.
import { useApp } from "../state";

const W = 1100, H = 760;

function lines() {
  let s = 7;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const out: { d: string; w: number; o: number }[] = [];
  for (let i = 0; i < 46; i++) {
    const t = i / 45;
    const y0 = H * (0.95 - t * 0.55) + (rnd() - 0.5) * 40;
    const amp = 40 + rnd() * 90, ph = rnd() * Math.PI * 2, k = 1.2 + rnd() * 1.1;
    const pts = Array.from({ length: 9 }, (_, j) => {
      const x = (j / 8) * W;
      return [x, y0 - (x / W) * H * (0.5 + t * 0.35) + Math.sin(ph + (j / 8) * Math.PI * k) * amp] as const;
    });
    let d = `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
    for (let j = 1; j < pts.length; j++) {
      const [x0, y0p] = pts[j - 1], [x1, y1] = pts[j], cx = (x0 + x1) / 2;
      d += ` C${cx.toFixed(1)},${y0p.toFixed(1)} ${cx.toFixed(1)},${y1.toFixed(1)} ${x1.toFixed(1)},${y1.toFixed(1)}`;
    }
    out.push({ d, w: 0.5 + rnd() * (i % 7 === 0 ? 2.4 : 1), o: 0.25 + rnd() * 0.6 });
  }
  return out;
}
const PATHS = lines();

export function FireFlow() {
  const { theme } = useApp();
  const light = theme === "light";
  return (
    <svg className={`ld-flow ${light ? "light" : "dark"}`} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice" aria-hidden>
      <defs>
        {light ? (
          <linearGradient id="ff-g" x1="0" y1="1" x2="1" y2="0">
            <stop offset="0" stopColor="#FFB38A" stopOpacity="0" />
            <stop offset="0.3" stopColor="#FF8A4C" />
            <stop offset="0.65" stopColor="#FFB45E" />
            <stop offset="1" stopColor="#FF7A3D" stopOpacity="0" />
          </linearGradient>
        ) : (
          <linearGradient id="ff-g" x1="0" y1="1" x2="1" y2="0">
            <stop offset="0" stopColor="#E5484D" stopOpacity="0" />
            <stop offset="0.3" stopColor="#FF5A1F" />
            <stop offset="0.6" stopColor="#FFB547" />
            <stop offset="0.8" stopColor="#FFE2A8" />
            <stop offset="1" stopColor="#FF6A1A" stopOpacity="0" />
          </linearGradient>
        )}
        <filter id="ff-blur" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation={light ? 10 : 6} /></filter>
      </defs>
      <g className="ff-drift">
        {/* soft wide glow under the lines */}
        <g fill="none" stroke="url(#ff-g)" filter="url(#ff-blur)" opacity={light ? 0.35 : 0.55}>
          {PATHS.filter((_, i) => i % 3 === 0).map((p, i) => <path key={i} d={p.d} strokeWidth={p.w * (light ? 9 : 5)} strokeOpacity={p.o * 0.6} />)}
        </g>
        <g fill="none" stroke="url(#ff-g)" strokeLinecap="round">
          {PATHS.map((p, i) => <path key={i} d={p.d} strokeWidth={light ? p.w * 0.9 : p.w} strokeOpacity={light ? p.o * 0.75 : p.o} />)}
        </g>
      </g>
    </svg>
  );
}
