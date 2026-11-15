import { useEffect, useRef, useState } from "react";
import {
  GeoJSONSource, Map as MlMap, Popup, ScaleControl, setWorkerUrl, type MapMouseEvent, type StyleSpecification,
} from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { Crosshair, Flame, Globe, Layers, Minus, Plus } from "lucide-react";
import { longDate } from "../format";
import type { Theme } from "../theme";
import type { BBox, Hotspots } from "../types";

// Copied to public/ by scripts/copy-maplibre-worker.mjs (runs before dev/build).
setWorkerUrl(`${import.meta.env.BASE_URL}maplibre/maplibre-gl-worker.mjs`);

export type Basemap = "bluemarble" | "blackmarble" | "streets";

const BASEMAPS: { id: Basemap; label: string }[] = [
  { id: "bluemarble", label: "NASA Blue Marble (satellite)" },
  { id: "blackmarble", label: "NASA Black Marble (night lights)" },
  { id: "streets", label: "Streets (OpenStreetMap)" },
];

const GIBS = "https://gibs.earthdata.nasa.gov/wmts/epsg3857/best";
const OFM = "https://tiles.openfreemap.org";

/** NASA GIBS imagery (free, no key) + OpenFreeMap borders and labels. */
/** Satellite basemap. "tone": dim (dashboards, so fire dots stand out), light (light theme) or vivid (home globe). */
export function imageryStyle(kind: "bluemarble" | "blackmarble", tone: "dim" | "light" | "vivid" = "dim"): StyleSpecification {
  const tiles = kind === "bluemarble"
    ? `${GIBS}/BlueMarble_ShadedRelief_Bathymetry/default/GoogleMapsCompatible_Level8/{z}/{y}/{x}.jpeg`
    : `${GIBS}/VIIRS_Black_Marble/default/2016-01-01/GoogleMapsCompatible_Level8/{z}/{y}/{x}.png`;
  const label = (id: string, klass: string, size: [number, number, number, number], extra: object = {}) => ({
    id, type: "symbol" as const, source: "omt", "source-layer": "place",
    filter: ["==", ["get", "class"], klass],
    layout: {
      "text-field": ["coalesce", ["get", "name:en"], ["get", "name"]],
      "text-font": ["Noto Sans Regular"],
      "text-size": ["interpolate", ["linear"], ["zoom"], ...size],
      ...extra,
    },
    paint: { "text-color": "#e8eaee", "text-halo-color": "rgba(0,0,0,0.85)", "text-halo-width": 1.3 },
  });
  return {
    version: 8,
    glyphs: `${OFM}/fonts/{fontstack}/{range}.pbf`,
    sources: {
      base: { type: "raster", tiles: [tiles], tileSize: 256, maxzoom: 8,
        attribution: "Imagery: <a href='https://earthdata.nasa.gov/gibs'>NASA GIBS</a>" },
      omt: { type: "vector", url: `${OFM}/planet`, attribution: "<a href='https://openfreemap.org'>OpenFreeMap</a> © OpenStreetMap" },
    },
    layers: [
      { id: "bg", type: "background", paint: { "background-color": tone === "vivid" ? "#0a1a33" : "#02040a" } },
      { id: "base", type: "raster", source: "base",
        paint: kind !== "bluemarble" ? { "raster-brightness-max": 0.9 }
          : tone === "vivid" ? { "raster-brightness-max": 1, "raster-brightness-min": 0.06, "raster-saturation": 0.15, "raster-contrast": 0.08 }
          : tone === "light" ? { "raster-brightness-max": 0.86, "raster-saturation": -0.1, "raster-contrast": 0.1 }
          : { "raster-brightness-max": 0.62, "raster-saturation": -0.25, "raster-contrast": 0.15 } },
      { id: "borders", type: "line", source: "omt", "source-layer": "boundary",
        filter: ["all", ["==", ["get", "admin_level"], 2], ["!=", ["get", "maritime"], 1]],
        paint: { "line-color": "rgba(255,255,255,0.28)", "line-width": 0.8 } },
      label("continents", "continent", [0, 10, 3, 13], { "text-transform": "uppercase", "text-letter-spacing": 0.12 }),
      label("countries", "country", [2, 10, 6, 14]),
      label("cities", "city", [4, 10, 10, 14]),
    ] as StyleSpecification["layers"],
  };
}

function styleFor(basemap: Basemap, dark: boolean): StyleSpecification | string {
  return basemap === "streets" ? `${OFM}/styles/${dark ? "dark" : "positron"}` : imageryStyle(basemap);
}

function bboxPolygon([w, s, e, n]: BBox): GeoJSON.Feature {
  return { type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: [[[w, s], [e, s], [e, n], [w, n], [w, s]]] } };
}

function hotspotFeatures(h: Hotspots | null): GeoJSON.FeatureCollection {
  return {
    type: "FeatureCollection",
    features: (h?.points ?? []).map(([lon, lat, date, family, frp]) => ({
      type: "Feature", properties: { date, family, frp: frp ?? 0 },
      geometry: { type: "Point", coordinates: [lon, lat] },
    })),
  };
}

// FRP (fire radiative power, MW) classes used for the "intensity" legend.
export const FRP_MED = 10;
export const FRP_HIGH = 50;

interface Props {
  aoi: BBox;
  hotspots: Hotspots | null;
  theme: Theme;
  drawing: boolean;
  onDrawDone: (b: BBox | null) => void;
  onViewportChange: (b: BBox) => void;
  /** Change `key` to trigger a camera move. */
  focus: { key: number; bbox?: BBox; center?: [number, number] };
  title: string;
  subtitle: string;
  periodLabel: string;
  tall?: boolean;
}

export function MapPanel(props: Props) {
  const { aoi, hotspots, theme, drawing, onDrawDone, onViewportChange, focus, title, subtitle, periodLabel, tall } = props;
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<MlMap | null>(null);
  const [basemap, setBasemap] = useState<Basemap>("bluemarble");
  const [menu, setMenu] = useState(false);
  const latest = useRef({ aoi, hotspots, theme, onViewportChange });
  latest.current = { aoi, hotspots, theme, onViewportChange };

  useEffect(() => {
    const m = new MlMap({
      container: container.current!,
      style: styleFor("bluemarble", theme.dark),
      bounds: aoi,
      fitBoundsOptions: { padding: 60 },
      attributionControl: { compact: true },
      renderWorldCopies: false,
    });
    m.addControl(new ScaleControl({ maxWidth: 110 }), "bottom-left");
    m.on("style.load", () => addLayers(m));
    const report = () => {
      const b = m.getBounds();
      const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
      latest.current.onViewportChange([
        +clamp(b.getWest(), -180, 180).toFixed(3), +clamp(b.getSouth(), -90, 90).toFixed(3),
        +clamp(b.getEast(), -180, 180).toFixed(3), +clamp(b.getNorth(), -90, 90).toFixed(3),
      ]);
    };
    m.on("load", report);
    m.on("moveend", report);

    const popup = new Popup({ closeButton: false, offset: 8 });
    m.on("click", "hotspots", (e) => {
      const f = e.features?.[0];
      if (!f) return;
      const p = f.properties as { date: string; family: string; frp: number };
      popup.setLngLat(e.lngLat)
        .setHTML(`<b>${longDate(p.date)}</b><br/>${p.family} detection<br/>FRP ${p.frp ? `${p.frp} MW` : "n/a"}`)
        .addTo(m);
    });
    m.on("mouseenter", "hotspots", () => { m.getCanvas().style.cursor = "pointer"; });
    m.on("mouseleave", "hotspots", () => { m.getCanvas().style.cursor = ""; });

    map.current = m;
    if (import.meta.env.DEV) (window as unknown as { __map: MlMap }).__map = m;
    return () => { m.remove(); map.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function addLayers(m: MlMap) {
    const { aoi: b, hotspots: h, theme: t } = latest.current;
    const color = ["step", ["get", "frp"], t["int-low"], FRP_MED, t["int-med"], FRP_HIGH, t["int-high"]];
    if (!m.getSource("hotspots")) {
      m.addSource("hotspots", { type: "geojson", data: hotspotFeatures(h) });
      m.addLayer({
        id: "hotspots-glow", type: "circle", source: "hotspots",
        paint: {
          "circle-radius": ["interpolate", ["linear"], ["zoom"], 1, 5, 6, 12, 10, 18],
          "circle-color": color as never, "circle-blur": 1, "circle-opacity": 0.35,
        },
      });
      m.addLayer({
        id: "hotspots", type: "circle", source: "hotspots",
        paint: {
          "circle-radius": ["interpolate", ["linear"], ["zoom"], 1, 1.4, 6, 3, 10, 5],
          "circle-color": color as never, "circle-opacity": 0.95,
        },
      });
    }
    if (!m.getSource("aoi")) {
      m.addSource("aoi", { type: "geojson", data: bboxPolygon(b) });
      m.addLayer({ id: "aoi-fill", type: "fill", source: "aoi", paint: { "fill-color": t.accent, "fill-opacity": 0.05 } });
      m.addLayer({ id: "aoi-line", type: "line", source: "aoi", paint: { "line-color": t.accent, "line-width": 2, "line-dasharray": [2, 1.5] } });
    }
  }

  // Basemap / theme switch: full style reload, layers are re-added on style.load.
  const firstStyle = useRef(true);
  useEffect(() => {
    if (firstStyle.current) { firstStyle.current = false; return; }
    map.current?.setStyle(styleFor(basemap, theme.dark), { diff: false });
  }, [basemap, theme.dark]);

  useEffect(() => {
    (map.current?.getSource("aoi") as GeoJSONSource | undefined)?.setData(bboxPolygon(aoi));
  }, [aoi]);

  useEffect(() => {
    (map.current?.getSource("hotspots") as GeoJSONSource | undefined)?.setData(hotspotFeatures(hotspots));
  }, [hotspots]);

  useEffect(() => {
    const m = map.current;
    if (!m || !focus.key) return;
    if (focus.bbox) m.fitBounds(focus.bbox, { padding: 60, duration: 700 });
    else if (focus.center) m.flyTo({ center: focus.center, zoom: 7, duration: 900 });
  }, [focus]);

  // Rectangle drawing: drag on the map while `drawing` is on.
  useEffect(() => {
    const m = map.current;
    if (!m || !drawing) return;
    m.dragPan.disable();
    let start: [number, number] | null = null;
    const toBox = (a: [number, number], b: [number, number]): BBox => [
      +Math.min(a[0], b[0]).toFixed(3), +Math.min(a[1], b[1]).toFixed(3),
      +Math.max(a[0], b[0]).toFixed(3), +Math.max(a[1], b[1]).toFixed(3),
    ];
    const setAoi = (b: BBox) => (m.getSource("aoi") as GeoJSONSource | undefined)?.setData(bboxPolygon(b));
    const down = (e: MapMouseEvent) => { start = [e.lngLat.lng, e.lngLat.lat]; };
    const move = (e: MapMouseEvent) => { if (start) setAoi(toBox(start, [e.lngLat.lng, e.lngLat.lat])); };
    const up = (e: MapMouseEvent) => {
      if (!start) return;
      const b = toBox(start, [e.lngLat.lng, e.lngLat.lat]);
      start = null;
      if (b[2] - b[0] > 0.05 && b[3] - b[1] > 0.05) onDrawDone(b);
      else { setAoi(latest.current.aoi); onDrawDone(null); }
    };
    m.on("mousedown", down); m.on("mousemove", move); m.on("mouseup", up);
    return () => { m.off("mousedown", down); m.off("mousemove", move); m.off("mouseup", up); m.dragPan.enable(); };
  }, [drawing, onDrawDone]);

  return (
    <section className={`card map-card${tall ? " tall" : ""}${drawing ? " drawing" : ""}`}>
      <div ref={container} className="map-canvas" />
      <div className="map-overlay-title">
        <span className="card-icon"><Flame size={22} /></span>
        <div><h2>{title}</h2><p>{subtitle}</p></div>
      </div>
      <div className="map-chips">
        <span className="chip"><Globe size={15} /> NASA FIRMS</span>
        <button className="chip square" aria-label="Basemap" aria-expanded={menu} onClick={() => setMenu((v) => !v)}><Layers size={16} /></button>
      </div>
      {menu && (
        <div className="layer-menu" role="menu">
          {BASEMAPS.map((b) => (
            <button key={b.id} aria-pressed={basemap === b.id} onClick={() => { setBasemap(b.id); setMenu(false); }}>{b.label}</button>
          ))}
        </div>
      )}
      <div style={{ position: "absolute", left: 16, top: 96, zIndex: 2, display: "flex", flexDirection: "column", gap: 6 }}>
        <button className="chip square" aria-label="Zoom in" onClick={() => map.current?.zoomIn()}><Plus size={16} /></button>
        <button className="chip square" aria-label="Zoom out" onClick={() => map.current?.zoomOut()}><Minus size={16} /></button>
        <button className="chip square" aria-label="Zoom to area of interest" onClick={() => map.current?.fitBounds(aoi, { padding: 60 })}><Crosshair size={16} /></button>
      </div>
      <div className="map-legend" aria-label="Hotspot intensity legend">
        <b>Hotspot intensity (FRP)</b>
        <span><i className="dot" style={{ background: theme["int-high"] }} />High · &gt;{FRP_HIGH} MW</span>
        <span><i className="dot" style={{ background: theme["int-med"] }} />Medium · {FRP_MED}–{FRP_HIGH} MW</span>
        <span><i className="dot" style={{ background: theme["int-low"] }} />Low · &lt;{FRP_MED} MW</span>
      </div>
      <div className="map-status">
        {drawing ? "Drag on the map to draw the area of interest"
          : hotspots ? `${hotspots.returned.toLocaleString("en-US")} of ${hotspots.total.toLocaleString("en-US")} hotspots in view · ${periodLabel}`
            : "Loading hotspots…"}
      </div>
    </section>
  );
}
