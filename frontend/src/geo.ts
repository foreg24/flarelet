// Geometry helpers for the area of interest (AOI). Coordinates are WGS84 [lon, lat].
import type { BBox } from "./types";

export type Ring = [number, number][];

export type AoiSource = "geolocation" | "preset" | "drawn" | "coords" | "search";

export interface Aoi {
  id: string;
  name: string;
  source: AoiSource;
  /** Closed outer ring (first point repeated at the end). */
  ring: Ring;
  bbox: BBox;
}

const r3 = (v: number) => Math.round(v * 1000) / 1000;

export function bboxOf(ring: Ring): BBox {
  let w = 180, s = 90, e = -180, n = -90;
  for (const [x, y] of ring) { w = Math.min(w, x); s = Math.min(s, y); e = Math.max(e, x); n = Math.max(n, y); }
  return [r3(w), r3(s), r3(e), r3(n)];
}

export function rectRing([w, s, e, n]: BBox): Ring {
  return [[w, s], [e, s], [e, n], [w, n], [w, s]];
}

export function closeRing(pts: Ring): Ring {
  const r = pts.map(([x, y]) => [r3(x), r3(y)] as [number, number]);
  const [a, b] = [r[0], r[r.length - 1]];
  return a[0] === b[0] && a[1] === b[1] ? r : [...r, a];
}

export function aoiFromBBox(id: string, name: string, source: AoiSource, b: BBox): Aoi {
  const bbox: BBox = [r3(b[0]), r3(b[1]), r3(b[2]), r3(b[3])];
  return { id, name, source, ring: rectRing(bbox), bbox };
}

export function aoiFromRing(id: string, name: string, source: AoiSource, ring: Ring): Aoi {
  const closed = closeRing(ring);
  return { id, name, source, ring: closed, bbox: bboxOf(closed) };
}

/** A box of `km` half-width around a point (geodesically sized in longitude). */
export function boxAround(lon: number, lat: number, km: number): BBox {
  const dLat = km / 110.57;
  const dLon = km / (111.32 * Math.max(0.2, Math.cos((lat * Math.PI) / 180)));
  return [lon - dLon, Math.max(-85, lat - dLat), lon + dLon, Math.min(85, lat + dLat)];
}

export function isRect(a: Aoi) {
  return a.ring.length === 5 && a.ring.every(([x, y]) => (x === a.bbox[0] || x === a.bbox[2]) && (y === a.bbox[1] || y === a.bbox[3]));
}

/** Ray-casting point in polygon. */
export function inRing(lon: number, lat: number, ring: Ring): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if ((yi > lat) !== (yj > lat) && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** Spherical polygon area in km². */
export function areaKm2(ring: Ring): number {
  const R = 6371;
  let sum = 0;
  for (let i = 0; i < ring.length - 1; i++) {
    const [x1, y1] = ring[i], [x2, y2] = ring[i + 1];
    sum += ((x2 - x1) * Math.PI / 180) * (2 + Math.sin((y1 * Math.PI) / 180) + Math.sin((y2 * Math.PI) / 180));
  }
  return Math.abs((sum * R * R) / 2);
}

export const fmtCoord = (lon: number, lat: number) =>
  `${Math.abs(lat).toFixed(2)}°${lat < 0 ? "S" : "N"} ${Math.abs(lon).toFixed(2)}°${lon < 0 ? "W" : "E"}`;
