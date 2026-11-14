export type BBox = [west: number, south: number, east: number, north: number];
export type Dataset = "demo" | "real";
export type Reference = "VIIRS" | "MODIS";
export type Confidence = "l" | "n" | "h";
export type Category = "record" | "high" | "normal" | "low";

export interface DatasetSummary {
  available: boolean;
  rows?: number;
  first?: string;
  last?: string;
  extent?: BBox;
  sensors?: Record<string, { rows: number; first: string; last: string }>;
}

export interface Status {
  firms_key_configured: boolean;
  datasets: Record<Dataset, DatasetSummary>;
}

export interface MonthRow {
  year: number;
  month: number;
  value: number;
  complete: boolean;
  baseline_mean?: number;
  anomaly?: number;
  ratio?: number | null;
  z?: number;
  percentile?: number;
  category?: Category;
}

export interface SeasonRow {
  season: string;
  start_year: number;
  total: number;
  start: string;
  peak: string;
  end: string;
  start_offset: number;
  peak_offset: number;
  end_offset: number;
  length_days: number;
}

export interface CriticalWindow {
  start: string;
  end: string;
  days: number;
  share: number;
  start_offset: number;
  end_offset: number;
}

export interface ClimSeason {
  start_month: number;
  annual_mean?: number;
  start?: string;
  peak?: string;
  end?: string;
  start_offset?: number;
  peak_offset?: number;
  end_offset?: number;
  critical_windows: CriticalWindow[];
}

export interface Recent {
  end: string;
  days: number;
  value: number;
  baseline_mean?: number;
  ratio?: number | null;
  percentile?: number;
  category?: Category;
  outlook_share?: number | null;
  outlook_trend?: "rising" | "falling" | "steady";
}

export interface Calibration {
  ratio_by_month: Record<string, number>;
  pooled_ratio: number | null;
  overlap_days: number;
  modis_total: number;
  viirs_total: number;
  monthly_r: number | null;
  monthly_nmae: number | null;
  naive_nmae: number | null;
  calibrated: boolean;
  notes: string[];
  years: [number, number];
}

export interface CalendarResponse {
  query: { bbox: BBox; reference: Reference; min_conf: Confidence; cell_deg: number; dataset: Dataset };
  unit: string;
  coverage: Record<string, [string, string]>;
  raw_detections: Record<string, number>;
  detections_by_year: Record<string, number>;
  monthly_raw: { year: number; month: number; modis: number | null; viirs: number | null }[];
  calibration: Calibration;
  satellite_days: Record<string, number>;
  years: { complete: number[]; baseline: number[] };
  daily: { start: string; value: (number | null)[]; flag: string };
  annual: { year: number; complete: boolean; modis: number | null; viirs: number | null; harmonized: number | null }[];
  notes: string[];
  monthly: MonthRow[];
  climatology?: { doy: number[]; mean: number[]; p10: number[]; p50: number[]; p90: number[] };
  season?: ClimSeason;
  seasons?: SeasonRow[];
  recent?: Recent | null;
}

export interface Hotspots {
  total: number;
  returned: number;
  points: [lon: number, lat: number, date: string, family: "MODIS" | "VIIRS", frp: number | null][];
}

export interface ForecastHorizon {
  h: number;
  month: string;          // YYYY-MM
  expected: number;       // harmonized cell-days predicted for the area
  normal: number;         // typical level for that calendar month
  ratio: number | null;   // expected / normal
  p_above: number;        // probability the month is above normal
}

export interface ForecastResponse {
  issued: string;
  tile_deg: number;
  tiles_in_aoi: number;
  horizons: ForecastHorizon[];
  tiles: [lon: number, lat: number, ...pAbove: number[]][];
  skill: Record<string, { skill_vs_climatology: number; brier_skill: number }>;
}
