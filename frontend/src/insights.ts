import type { DailyPoint } from "./charts/options";
import { CATEGORY, MONTHS, doy365, fmt, monthDay, pct } from "./format";
import type { BBox, CalendarResponse, Hotspots } from "./types";

export type Period = "all" | "year" | "month";
export type Tone = "fire" | "warning" | "good" | "info";

export interface Insight {
  tone: Tone;
  icon: "flame" | "alert" | "leaf" | "globe" | "clock" | "trend";
  title: string;
  text: string;
  flyTo?: [number, number];
}

/** Area of a lon/lat box in km². */
export function bboxAreaKm2([w, s, e, n]: BBox): number {
  const R = 6371;
  const rad = Math.PI / 180;
  return R * R * (e - w) * rad * Math.abs(Math.sin(n * rad) - Math.sin(s * rad));
}

export function periodRange(period: Period, year: number, month: number, res: CalendarResponse | null): [string, string] {
  if (period === "month") {
    const last = new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10);
    return [`${year}-${String(month).padStart(2, "0")}-01`, last];
  }
  if (period === "year") return [`${year}-01-01`, `${year}-12-31`];
  const years = res?.annual.map((a) => a.year) ?? [year];
  return [`${years[0]}-01-01`, `${years[years.length - 1]}-12-31`];
}

/**
 * Harmonized activity in the selected period vs. the same calendar window in the
 * baseline years. For the current (partial) year the window is cut at the last
 * day with data, so year-to-date is compared with year-to-date.
 */
export function periodVsBaseline(points: DailyPoint[], res: CalendarResponse, period: Period,
  year: number, month: number): { ratio: number; label: string } | null {
  const base = res.years.baseline;
  if (base.length < 3 || period === "all") return null;
  const inWindow = (iso: string, from: number, to: number) => {
    const d = doy365(iso);
    return d != null && d >= from && d <= to;
  };
  let from = 1, to = 365;
  if (period === "month") {
    from = doy365(`2001-${String(month).padStart(2, "0")}-01`)!;
    to = doy365(new Date(Date.UTC(2001, month, 0)).toISOString().slice(0, 10))!;
  }
  const own = points.filter((p) => p.date.startsWith(`${year}-`) && p.value != null && inWindow(p.date, from, to));
  if (!own.length) return null;
  to = Math.min(to, doy365(own[own.length - 1].date)!);
  const sum = (ps: DailyPoint[]) => ps.reduce((a, p) => a + (p.value ?? 0), 0);
  const current = sum(own.filter((p) => inWindow(p.date, from, to)));
  const refs = base.filter((y) => y !== year).map((y) =>
    sum(points.filter((p) => p.date.startsWith(`${y}-`) && inWindow(p.date, from, to))));
  const mean = refs.reduce((a, b) => a + b, 0) / (refs.length || 1);
  if (!mean) return null;
  const partial = to < (period === "month" ? doy365(new Date(Date.UTC(2001, month, 0)).toISOString().slice(0, 10))! : 365);
  return { ratio: current / mean, label: partial ? "vs. baseline, same dates" : "vs. baseline" };
}

function densestCell(h: Hotspots | null): { lon: number; lat: number; share: number } | null {
  if (!h || h.points.length < 20) return null;
  const counts = new Map<string, number>();
  for (const [lon, lat] of h.points) {
    const key = `${Math.floor(lon)},${Math.floor(lat)}`;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const [key, n] = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
  const [lon, lat] = key.split(",").map(Number);
  return { lon: lon + 0.5, lat: lat + 0.5, share: n / h.points.length };
}

const coord = (lat: number, lon: number) =>
  `${Math.abs(lat).toFixed(1)}°${lat >= 0 ? "N" : "S"}, ${Math.abs(lon).toFixed(1)}°${lon >= 0 ? "E" : "W"}`;

export function buildInsights(res: CalendarResponse, year: number, aoiHotspots: Hotspots | null): Insight[] {
  const out: Insight[] = [];
  const season = res.season;
  const base = res.years.baseline;
  const baseLabel = base.length ? `${base[0]}–${base[base.length - 1]}` : "";

  // 1. When burning is concentrated.
  const main = season?.critical_windows[0];
  if (main) {
    out.push({
      tone: "fire", icon: "flame",
      title: `Peak burning ${monthDay(main.start)} – ${monthDay(main.end)}`,
      text: `${pct(main.share)} of the yearly activity happens in these ${main.days} days (peak ~${monthDay(season?.peak)}).`,
    });
  }

  // 2. Most anomalous month of the selected year.
  const months = res.monthly.filter((m) => m.year === year && m.complete && m.ratio != null && m.category);
  const up = months.filter((m) => m.category === "high" || m.category === "record").sort((a, b) => b.ratio! - a.ratio!)[0];
  const down = months.filter((m) => m.category === "low").sort((a, b) => a.ratio! - b.ratio!)[0];
  if (up) {
    out.push({
      tone: "warning", icon: "alert",
      title: `${up.category === "record" ? "Record" : "Unusual"} activity in ${MONTHS[up.month - 1]} ${year}`,
      text: `+${Math.round((up.ratio! - 1) * 100)}% compared with the baseline (${baseLabel}) · ${CATEGORY[up.category!].label.toLowerCase()}.`,
    });
  } else if (down) {
    out.push({
      tone: "info", icon: "trend",
      title: `Quieter than usual in ${MONTHS[down.month - 1]} ${year}`,
      text: `${Math.round((down.ratio! - 1) * 100)}% compared with the baseline (${baseLabel}).`,
    });
  } else if (months.length) {
    out.push({ tone: "good", icon: "trend", title: `${year} within the normal range`, text: `No month stands out against ${baseLabel}.` });
  }

  // 3. Season timing shift for the season that peaked in the selected year.
  const s = res.seasons?.find((x) => x.peak.startsWith(`${year}-`));
  if (s && season?.start_offset != null) {
    const shift = s.start_offset - season.start_offset;
    if (Math.abs(shift) >= 10) {
      out.push({
        tone: shift < 0 ? "warning" : "info", icon: "clock",
        title: `Season started ${Math.abs(shift)} days ${shift < 0 ? "earlier" : "later"}`,
        text: `The ${s.season} season began ${monthDay(s.start.slice(5))} vs. a typical ${monthDay(season.start)}.`,
      });
    }
  }

  // 4. A second, recurring burning period (often agricultural / land-clearing fires).
  const second = season?.critical_windows[1];
  if (second && second.share >= 0.05) {
    out.push({
      tone: "good", icon: "leaf",
      title: `Second burning period ${monthDay(second.start)} – ${monthDay(second.end)}`,
      text: `Recurs most years (${pct(second.share)} of activity); patterns like this are often agricultural or land-clearing burns.`,
    });
  }

  // 5. Last 30 days (early warning).
  const r = res.recent;
  if (r?.category) {
    out.push({
      tone: r.category === "record" || r.category === "high" ? "warning" : "info", icon: "trend",
      title: `Last ${r.days} days: ${CATEGORY[r.category].label.toLowerCase()}`,
      text: `${fmt(r.value)} vs. ${fmt(r.baseline_mean)} typical (${Math.round((r.percentile ?? 0) * 100)}th percentile). Next ${r.days} days usually ${r.outlook_trend}.`,
    });
  }

  // 6. Where burning concentrates within the area.
  const cell = densestCell(aoiHotspots);
  if (cell) {
    out.push({
      tone: "info", icon: "globe",
      title: "Most affected zone",
      text: `${pct(cell.share)} of the hotspots fall in the 1° cell around ${coord(cell.lat, cell.lon)}.`,
      flyTo: [cell.lon, cell.lat],
    });
  }
  return out;
}
