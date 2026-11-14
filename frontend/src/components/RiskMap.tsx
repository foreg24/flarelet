import { useEffect, useRef, type ReactNode } from "react";
import { GeoJSONSource, Map as MlMap, NavigationControl, Popup, ScaleControl } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { imageryStyle } from "./MapPanel";
import type { BBox, Hotspots } from "../types";

/** Forecast tile: [lon, lat, p_above h1, h2, h3] (tile centre). */
export type Tile = [number, number, ...number[]];

export const RISK_STOPS: [number, string, string][] = [
  [0.75, "#ff3b3b", "Extreme · ≥75% chance above normal"],
  [0.6, "#ff7a1a", "High · 60–75%"],
  [0.45, "#ffb02e", "Elevated · 45–60%"],
];

interface Props {
  bbox: BBox;
  hotspots?: Hotspots | null;
  tiles?: Tile[] | null;
  tileDeg?: number;
  horizon?: number;           // index into p_above (0 = next month)
  circle?: { lon: number; lat: number; km: number } | null;
  outline?: boolean;          // dashed outline of the bbox
  globe?: boolean;
  /** Fixed camera instead of fitting `bbox` (used by the landing globe). */
  camera?: { center: [number, number]; zoom: number; padding?: { left: number; right: number; top: number; bottom: number } };
  interactive?: boolean;
  padding?: number;
  className?: string;
  children?: ReactNode;       // overlays (title, legend…)
  onTileClick?: (t: Tile) => void;
}

function points(h: Hotspots | null | undefined): GeoJSON.FeatureCollection {
  return {
    type: "FeatureCollection",
    features: (h?.points ?? []).map(([lon, lat, date, family, frp]) => ({
      type: "Feature", properties: { date, family, frp: frp ?? 0 }, geometry: { type: "Point", coordinates: [lon, lat] },
    })),
  };
}

function squares(tiles: Tile[] | null | undefined, deg: number, h: number): GeoJSON.FeatureCollection {
  const r = deg / 2;
  return {
    type: "FeatureCollection",
    features: (tiles ?? []).filter((t) => (t[2 + h] ?? 0) >= RISK_STOPS[2][0]).map((t) => {
      const [lon, lat] = t;
      return {
        type: "Feature", properties: { p: t[2 + h], lon, lat },
        geometry: { type: "Polygon", coordinates: [[[lon - r, lat - r], [lon + r, lat - r], [lon + r, lat + r], [lon - r, lat + r], [lon - r, lat - r]]] },
      };
    }),
  };
}

function circlePolygon(c: { lon: number; lat: number; km: number }): GeoJSON.Feature {
  const coords: [number, number][] = [];
  for (let i = 0; i <= 64; i++) {
    const a = (i / 64) * 2 * Math.PI;
    coords.push([c.lon + (c.km / (111.32 * Math.cos((c.lat * Math.PI) / 180))) * Math.cos(a), c.lat + (c.km / 110.57) * Math.sin(a)]);
  }
  return { type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: [coords] } };
}

function outlinePolygon([w, s, e, n]: BBox): GeoJSON.Feature {
  return { type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: [[[w, s], [e, s], [e, n], [w, n], [w, s]]] } };
}

const EMPTY: GeoJSON.FeatureCollection = { type: "FeatureCollection", features: [] };

/** NASA imagery map with optional forecast-risk tiles, hotspots, a radius and a globe projection. */
export function RiskMap(p: Props) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<MlMap | null>(null);
  const latest = useRef(p);
  latest.current = p;

  useEffect(() => {
    const m = new MlMap({
      container: el.current!,
      style: imageryStyle("bluemarble"),
      ...(p.camera ? { center: p.camera.center, zoom: p.camera.zoom } : { bounds: p.bbox, fitBoundsOptions: { padding: p.padding ?? 40 } }),
      attributionControl: { compact: true },
      interactive: p.interactive ?? true,
    });
    if (p.interactive ?? true) {
      m.addControl(new NavigationControl({ showCompass: false }), "bottom-right");
      m.addControl(new ScaleControl({ maxWidth: 110 }), "bottom-left");
    }
    m.on("style.load", () => {
      const q = latest.current;
      if (q.globe) m.setProjection({ type: "globe" });
      m.addSource("tiles", { type: "geojson", data: squares(q.tiles, q.tileDeg ?? 0.5, q.horizon ?? 0) });
      m.addLayer({
        id: "tiles", type: "fill", source: "tiles",
        paint: {
          "fill-color": ["step", ["get", "p"], RISK_STOPS[2][1], RISK_STOPS[1][0], RISK_STOPS[1][1], RISK_STOPS[0][0], RISK_STOPS[0][1]],
          "fill-opacity": 0.42,
        },
      });
      m.addSource("circle", { type: "geojson", data: q.circle ? circlePolygon(q.circle) : EMPTY });
      m.addLayer({ id: "circle-fill", type: "fill", source: "circle", paint: { "fill-color": "#ff7a1a", "fill-opacity": 0.12 } });
      m.addLayer({ id: "circle-line", type: "line", source: "circle", paint: { "line-color": "#ff9a3c", "line-width": 2 } });
      m.addSource("outline", { type: "geojson", data: q.outline ? outlinePolygon(q.bbox) : EMPTY });
      m.addLayer({ id: "outline", type: "line", source: "outline", paint: { "line-color": "#ffd54a", "line-width": 2, "line-dasharray": [2, 1.5] } });
      m.addSource("hotspots", { type: "geojson", data: points(q.hotspots) });
      m.addLayer({
        id: "hotspots-glow", type: "circle", source: "hotspots",
        paint: { "circle-radius": ["interpolate", ["linear"], ["zoom"], 1, 4, 6, 10, 10, 16], "circle-color": "#ff7a1a", "circle-blur": 1, "circle-opacity": 0.4 },
      });
      m.addLayer({
        id: "hotspots", type: "circle", source: "hotspots",
        paint: {
          "circle-radius": ["interpolate", ["linear"], ["zoom"], 1, 1.2, 6, 2.6, 10, 4.5],
          "circle-color": ["step", ["get", "frp"], "#ffd23f", 10, "#ff8a1a", 50, "#ff3b3b"], "circle-opacity": 0.95,
        },
      });
    });
    const popup = new Popup({ closeButton: false, offset: 6 });
    m.on("click", "tiles", (e) => {
      const f = e.features?.[0];
      if (!f) return;
      const { p: prob, lon, lat } = f.properties as { p: number; lon: number; lat: number };
      popup.setLngLat(e.lngLat).setHTML(`<b>${Math.round(prob * 100)}% chance</b> of above-normal burning<br/>Tile ${lat.toFixed(1)}°, ${lon.toFixed(1)}°`).addTo(m);
      const t = latest.current.tiles?.find((x) => x[0] === lon && x[1] === lat);
      if (t) latest.current.onTileClick?.(t);
    });
    if (p.camera?.padding) m.setPadding(p.camera.padding);
    // Pages lay out after the map is created; keep the canvas the size of its box.
    const ro = new ResizeObserver(() => m.resize());
    ro.observe(el.current!);
    map.current = m;
    return () => { ro.disconnect(); m.remove(); map.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const src = (id: string) => map.current?.getSource(id) as GeoJSONSource | undefined;
  useEffect(() => { src("hotspots")?.setData(points(p.hotspots)); }, [p.hotspots]);
  useEffect(() => { src("tiles")?.setData(squares(p.tiles, p.tileDeg ?? 0.5, p.horizon ?? 0)); }, [p.tiles, p.tileDeg, p.horizon]);
  useEffect(() => { src("circle")?.setData(p.circle ? circlePolygon(p.circle) : EMPTY); }, [p.circle]);
  useEffect(() => {
    src("outline")?.setData(p.outline ? outlinePolygon(p.bbox) : EMPTY);
    if (!p.camera) map.current?.fitBounds(p.bbox, { padding: p.padding ?? 40, duration: 700 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.bbox.join(",")]);

  return (
    <div className={`fx-map ${p.className ?? ""}`}>
      <div ref={el} className="canvas" />
      {p.children}
    </div>
  );
}
