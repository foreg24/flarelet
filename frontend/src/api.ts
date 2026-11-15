import type { BBox, CalendarResponse, Confidence, Dataset, ForecastResponse, Hotspots, Reference, Status } from "./types";

const BASE = (import.meta.env.VITE_API_URL ?? "").replace(/\/$/, "");

export interface CalendarParams {
  dataset: Dataset;
  bbox: BBox;
  reference: Reference;
  minConf: Confidence;
  baseline?: [number, number] | null;
}

function bboxParams([west, south, east, north]: BBox) {
  return { west: String(west), south: String(south), east: String(east), north: String(north) };
}

async function get<T>(path: string, params: Record<string, string> = {}, signal?: AbortSignal): Promise<T> {
  const res = await fetch(`${BASE}${path}?${new URLSearchParams(params)}`, { signal });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.detail ?? `${res.status} ${res.statusText}`);
  }
  return res.json();
}

function calendarQuery(p: CalendarParams): Record<string, string> {
  const q: Record<string, string> = {
    ...bboxParams(p.bbox), dataset: p.dataset, reference: p.reference, min_conf: p.minConf,
  };
  if (p.baseline) {
    q.baseline_start = String(p.baseline[0]);
    q.baseline_end = String(p.baseline[1]);
  }
  return q;
}

export const api = {
  status: () => get<Status>("/api/status"),
  calendar: (p: CalendarParams, signal?: AbortSignal) => get<CalendarResponse>("/api/calendar", calendarQuery(p), signal),
  hotspots: (dataset: Dataset, bbox: BBox, start: string, end: string, minConf: Confidence, limit = 6000, signal?: AbortSignal) =>
    get<Hotspots>("/api/hotspots", { ...bboxParams(bbox), dataset, start, end, min_conf: minConf, limit: String(limit) }, signal),
  forecast: (bbox: BBox, signal?: AbortSignal) => get<ForecastResponse>("/api/forecast", bboxParams(bbox), signal),
  /** Fires detected worldwide in the last 24 h (FIRMS global files, cached by the API). */
  globalFires: () => get<Hotspots>("/api/fires/global", { limit: "12000" }),
  csvUrl: (p: CalendarParams, kind: "daily" | "monthly") =>
    `${BASE}/api/calendar.csv?${new URLSearchParams({ ...calendarQuery(p), kind })}`,
  ingestRecent: async (bbox: BBox, days = 7) => {
    const res = await fetch(`${BASE}/api/ingest/recent?${new URLSearchParams({ ...bboxParams(bbox), days: String(days) })}`,
      { method: "POST" });
    if (!res.ok) throw new Error((await res.json().catch(() => ({}))).detail ?? res.statusText);
    return res.json() as Promise<{ inserted: Record<string, number | string>; method: string }>;
  },
};
