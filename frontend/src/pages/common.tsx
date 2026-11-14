import { useCallback, useState } from "react";
import { MONTHS } from "../format";
import type { CalendarResponse, ForecastHorizon, Recent } from "../types";

export const nf = new Intl.NumberFormat("en-US");

export function Loading({ what, slow }: { what: string; slow?: boolean }) {
  return (
    <div className="fx-loading">
      {what}
      {slow && <span className="fx-muted"> · the first time an area is computed it can take 1–2 minutes on the free server</span>}
    </div>
  );
}

export interface Level { key: "extreme" | "high" | "elevated" | "normal" | "low"; label: string; color: string; panel: string }

export const LEVELS: Record<Level["key"], Level> = {
  extreme: { key: "extreme", label: "Extreme activity", color: "#ff3b3b", panel: "alert" },
  high: { key: "high", label: "High activity", color: "#ff7a1a", panel: "alert" },
  elevated: { key: "elevated", label: "Elevated activity", color: "#ffb02e", panel: "warn" },
  normal: { key: "normal", label: "Normal activity", color: "#3ddc74", panel: "good" },
  low: { key: "low", label: "Low activity", color: "#4da3ff", panel: "calm" },
};

/** 30-day status of an area from the harmonized calendar (recent vs. the same dates in past years). */
export function recentLevel(r: Recent | null | undefined): { level: Level; text: string } | null {
  if (!r || r.percentile == null) return null;
  const pctl = Math.round(r.percentile * 100);
  const vs = r.ratio != null ? `${r.ratio >= 1 ? "+" : ""}${Math.round((r.ratio - 1) * 100)}% vs. the typical level` : "";
  if (r.category === "record") return { level: LEVELS.extreme, text: `Highest for these dates in the record (${vs}).` };
  if (r.category === "high") return { level: LEVELS.high, text: `Above the historical average for this period (${vs}, ${pctl}th percentile).` };
  if (r.category === "low") return { level: LEVELS.low, text: `Below the historical average for this period (${vs}).` };
  return { level: LEVELS.normal, text: `Within the usual range for this period (${vs}, ${pctl}th percentile).` };
}

/** Forecast probability of an above-normal month -> risk level. */
export function riskLevel(p: number): Level {
  if (p >= 0.75) return { ...LEVELS.extreme, label: "Extreme" };
  if (p >= 0.6) return { ...LEVELS.high, label: "High" };
  if (p >= 0.45) return { ...LEVELS.elevated, label: "Elevated" };
  return { ...LEVELS.normal, label: "Normal" };
}

export function horizonLabel(h: ForecastHorizon) {
  const [y, m] = h.month.split("-").map(Number);
  return `${MONTHS[m - 1]} ${y}`;
}

/** "MM-DD" -> month name. */
export const monthOf = (md?: string) => (md ? MONTHS[Number(md.split("-")[0]) - 1] : "–");

/** Typical season: start / peak / end month names, peak as a two-month window around the peak day. */
export function seasonMonths(res: CalendarResponse | null) {
  const s = res?.season;
  if (!s?.start || !s.peak || !s.end) return null;
  const [pm, pd] = s.peak.split("-").map(Number);
  const first = pd > 15 ? pm - 1 : (pm + 10) % 12; // peak in the 2nd half -> this month and the next
  return { start: monthOf(s.start), peak: `${MONTHS[first]} – ${MONTHS[(first + 1) % 12]}`, end: monthOf(s.end), raw: s };
}

export function useToast(): [string | null, (msg: string) => void] {
  const [msg, setMsg] = useState<string | null>(null);
  const show = useCallback((m: string) => {
    setMsg(m);
    window.setTimeout(() => setMsg(null), 3500);
  }, []);
  return [msg, show];
}
