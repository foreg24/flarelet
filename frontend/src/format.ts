import type { Category } from "./types";

export const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const nf0 = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
const nf1 = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });
export const fmt = (v: number | null | undefined, digits = 0) =>
  v == null || !Number.isFinite(v) ? "–" : (digits ? nf1 : nf0).format(v);
/** 1,159,037 -> "1.16M", 32,540 -> "32,540" (keeps stat tiles from overflowing). */
export const compact = (v: number | null | undefined) =>
  v == null ? "–" : v >= 1e6 ? `${(v / 1e6).toFixed(2)}M` : v >= 1e5 ? `${Math.round(v / 1e3)}k` : nf0.format(v);
export const pct = (v: number | null | undefined) => (v == null ? "–" : `${Math.round(v * 100)}%`);
export const ordinal = (v: number | null | undefined) => {
  if (v == null) return "–";
  const n = Math.round(v * 100);
  const s = n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] ?? "th";
  return `${n}${s} pct`;
};

/** "04-15" -> "15 Apr" */
export const monthDay = (md?: string) => {
  if (!md) return "–";
  const [m, d] = md.split("-").map(Number);
  return `${d} ${MONTHS[m - 1]}`;
};

/** "2024-04-02" -> "2 Apr 2024" */
export const longDate = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
};

export const CATEGORY: Record<Category, { label: string; icon: string; token: string }> = {
  record: { label: "Record high", icon: "▲▲", token: "var(--status-critical)" },
  high: { label: "Unusually high", icon: "▲", token: "var(--status-serious)" },
  normal: { label: "Within normal range", icon: "●", token: "var(--muted)" },
  low: { label: "Unusually low", icon: "▼", token: "var(--series-modis)" },
};

/** Add `days` to an ISO date, returns ISO (UTC-safe). */
export function addDays(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Day-of-year 1..365 ignoring Feb 29 (null for Feb 29). */
export function doy365(iso: string): number | null {
  const [y, m, d] = iso.split("-").map(Number);
  if (m === 2 && d === 29) return null;
  const start = Date.UTC(y, 0, 1);
  let n = Math.round((Date.UTC(y, m - 1, d) - start) / 86400000) + 1;
  const leap = (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
  if (leap && m > 2) n -= 1;
  return n;
}

/** Day offset 0..364 -> "15 Apr", counting from the 1st of `startMonth` in a non-leap year. */
export function offsetLabel(offset: number, startMonth: number): string {
  const base = Date.UTC(2001, startMonth - 1, 1);
  const d = new Date(base + offset * 86400000);
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
}
