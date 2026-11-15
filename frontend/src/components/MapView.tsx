// The one map used across Flarelet. It always shows the shared area of interest (AOI)
// and, when `tools` is on, lets people draw, edit, remove and return to it.
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  GeoJSONSource, Map as MlMap, Popup, ScaleControl, type MapLayerMouseEvent, type MapMouseEvent, type MapTouchEvent,
  type StyleSpecification,
} from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { Crosshair, Hexagon, Layers, LocateFixed, Minus, PenLine, Plus, Square, Trash2 } from "lucide-react";
import { imageryStyle } from "./MapPanel";
import { aoiFromBBox, aoiFromRing, inRing, type Aoi, type Ring } from "../geo";
import { fireColors, useApp } from "../state";
import type { BBox, Hotspots } from "../types";

/** Forecast cell: [lon, lat, p_above h1, h2, h3, expected h1, normal h1]. */
export type Tile = [number, number, ...number[]];

export const RISK_LEVELS: [number, string, string][] = [
  [0.75, "#E5484D", "Extreme ≥75%"],
  [0.6, "#FF6A1A", "High 60–75%"],
  [0.45, "#F5A524", "Elevated 45–60%"],
];

type Basemap = "satellite" | "streets";
type Tool = null | "rect" | "poly" | "edit";

interface Props {
  className?: string;
  hotspots?: Hotspots | null;
  tiles?: Tile[] | null;
  horizon?: number;
  circle?: { lon: number; lat: number; km: number } | null;
  /** Full drawing tools (rect, polygon, edit, delete) or just navigation. */
  tools?: "full" | "nav" | "none";
  /** Use this area instead of the shared one (e.g. an operations area); it is still drawn. */
  aoi?: Aoi;
  onAoiChange?: (a: Aoi) => void;
  /** Fixed camera instead of fitting the AOI (landing globe). */
  camera?: { center: [number, number]; zoom: number };
  globe?: boolean;
  /** Slowly turn the globe (paused while dragged, off with reduced motion). */
  spin?: boolean;
  interactive?: boolean;
  /** Only draw hotspots that fall inside the AOI polygon. */
  clipToAoi?: boolean;
  onTileClick?: (t: Tile) => void;
  children?: ReactNode;
}

const OFM = "https://tiles.openfreemap.org/styles";
const styleFor = (b: Basemap, dark: boolean, globe = false): StyleSpecification | string =>
  b === "satellite" ? imageryStyle("bluemarble", globe ? "vivid" : dark ? "dim" : "light") : `${OFM}/${dark ? "dark" : "positron"}`;

const fc = (features: GeoJSON.Feature[]): GeoJSON.FeatureCollection => ({ type: "FeatureCollection", features });
const poly = (ring: Ring): GeoJSON.Feature => ({ type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: [ring] } });

function circleRing(c: { lon: number; lat: number; km: number }): Ring {
  const out: Ring = [];
  for (let i = 0; i <= 64; i++) {
    const a = (i / 64) * 2 * Math.PI;
    out.push([c.lon + (c.km / (111.32 * Math.cos((c.lat * Math.PI) / 180))) * Math.cos(a), c.lat + (c.km / 110.57) * Math.sin(a)]);
  }
  return out;
}

export function MapView(p: Props) {
  const app = useApp();
  const aoi = p.aoi ?? app.aoi;
  const setAoi = p.onAoiChange ?? app.setAoi;
  const dark = app.theme === "dark";
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<MlMap | null>(null);
  const [ready, setReady] = useState(0); // bumps on every style load so layers get re-added
  const [basemap, setBasemap] = useState<Basemap>("satellite");
  const [tool, setTool] = useState<Tool>(null);
  const [draft, setDraft] = useState<Ring>([]);
  const [aoiVisible, setAoiVisible] = useState(true);
  const safe = app.prefs.colorSafe || app.prefs.colorVision !== "none";
  const latest = useRef({ p, aoi, setAoi, safe });
  latest.current = { p, aoi, setAoi, safe };

  const shown = useMemo(() => {
    const pts = p.hotspots?.points ?? [];
    return p.clipToAoi === false ? pts : pts.filter(([lon, lat]) => inRing(lon, lat, aoi.ring));
  }, [p.hotspots, aoi, p.clipToAoi]);

  // ----- create the map once -----
  useEffect(() => {
    const m = new MlMap({
      container: el.current!,
      style: styleFor("satellite", dark, p.globe),
      ...(p.camera ? { center: p.camera.center, zoom: p.camera.zoom } : { bounds: aoi.bbox, fitBoundsOptions: { padding: 40 } }),
      attributionControl: { compact: true },
      interactive: p.interactive ?? true,
      dragRotate: false,
      pitchWithRotate: false,
      renderWorldCopies: false,
    });
    m.touchZoomRotate.disableRotation();
    if (p.globe) { m.scrollZoom.disable(); m.doubleClickZoom.disable(); m.touchZoomRotate.disable(); }
    if ((p.tools ?? "nav") !== "none") m.addControl(new ScaleControl({ maxWidth: 90 }), "bottom-left");
    m.on("style.load", () => {
      if (latest.current.p.globe) {
        m.setProjection({ type: "globe" });
        // Thin blue atmosphere around the globe, like the planet seen from orbit.
        m.setSky({ "sky-color": "#2b6fd6", "horizon-color": "#bfe0ff", "fog-color": "#bfe0ff", "sky-horizon-blend": 0.6, "horizon-fog-blend": 0.5,
          "fog-ground-blend": 0.9, "atmosphere-blend": ["interpolate", ["linear"], ["zoom"], 0, 1, 5, 1, 7, 0] } as never);
        for (const id of ["continents", "countries", "cities"]) if (m.getLayer(id)) m.removeLayer(id);
      }
      setReady((r) => r + 1);
    });
    const checkAoi = () => {
      const b = m.getBounds(), a = latest.current.aoi.bbox;
      setAoiVisible(a[0] < b.getEast() && a[2] > b.getWest() && a[1] < b.getNorth() && a[3] > b.getSouth());
    };
    m.on("moveend", checkAoi);
    const ro = new ResizeObserver(() => m.resize());
    ro.observe(el.current!);
    map.current = m;
    return () => { ro.disconnect(); m.remove(); map.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ----- basemap / theme -----
  const firstStyle = useRef(true);
  useEffect(() => {
    if (firstStyle.current) { firstStyle.current = false; return; }
    map.current?.setStyle(styleFor(basemap, dark, latest.current.p.globe), { diff: false });
  }, [basemap, dark]);

  // ----- layers (re-added after each style load) -----
  useEffect(() => {
    const m = map.current;
    if (!m || !ready) return;
    const add = (id: string) => { if (!m.getSource(id)) m.addSource(id, { type: "geojson", data: fc([]) }); };
    ["risk", "circle", "aoi", "draft", "handles", "fires"].forEach(add);
    const riskColor = ["step", ["get", "p"], RISK_LEVELS[2][1], RISK_LEVELS[1][0], RISK_LEVELS[1][1], RISK_LEVELS[0][0], RISK_LEVELS[0][1]];
    const layer = (spec: Parameters<MlMap["addLayer"]>[0]) => { if (!m.getLayer(spec.id)) m.addLayer(spec); };
    layer({ id: "risk", type: "circle", source: "risk", paint: {
      "circle-radius": ["interpolate", ["linear"], ["zoom"], 1, 1.5, 4, 3, 7, 6], "circle-color": riskColor as never,
      "circle-opacity": 0.85, "circle-stroke-width": 0 } });
    layer({ id: "circle-fill", type: "fill", source: "circle", paint: { "fill-color": "#FF6A1A", "fill-opacity": 0.06 } });
    layer({ id: "circle-line", type: "line", source: "circle", paint: { "line-color": "#FF6A1A", "line-width": 1.5, "line-opacity": 0.8 } });
    layer({ id: "aoi-fill", type: "fill", source: "aoi", paint: { "fill-color": "#FF6A1A", "fill-opacity": 0.05 } });
    layer({ id: "aoi-line", type: "line", source: "aoi", paint: { "line-color": "#FF6A1A", "line-width": 1.6, "line-dasharray": [3, 2] } });
    layer({ id: "draft-line", type: "line", source: "draft", paint: { "line-color": "#FFFFFF", "line-width": 1.5, "line-dasharray": [1, 1.5] } });
    layer({ id: "fires-glow", type: "circle", source: "fires", paint: {
      "circle-radius": ["interpolate", ["linear"], ["zoom"], 0, 5, 3, 6, 6, 7, 10, 12, 13, 16],
      "circle-color": ["step", ["get", "frp"], ...fireColors(latest.current.safe).flatMap((c, i) => (i ? [i === 1 ? 10 : 50, c] : [c]))] as never,
      "circle-opacity": 0.45, "circle-blur": 1 } });
    layer({ id: "fires", type: "circle", source: "fires", paint: {
      "circle-radius": ["interpolate", ["linear"], ["zoom"], 0, 1.6, 3, 1.9, 6, 2.2, 10, 3.6, 13, 5],
      "circle-color": ["step", ["get", "frp"], ...fireColors(latest.current.safe).flatMap((c, i) => (i ? [i === 1 ? 10 : 50, c] : [c]))] as never,
      "circle-opacity": 0.95, "circle-stroke-width": 0 } });
    layer({ id: "handles", type: "circle", source: "handles", paint: {
      "circle-radius": 6, "circle-color": "#FFFFFF", "circle-stroke-color": "#FF6A1A", "circle-stroke-width": 2 } });
    if (latest.current.p.globe) for (const id of ["risk", "circle-fill", "circle-line", "aoi-fill", "aoi-line", "draft-line", "handles"]) m.setLayoutProperty(id, "visibility", "none");
  }, [ready]);

  const src = (id: string) => map.current?.getSource(id) as GeoJSONSource | undefined;
  useEffect(() => {
    const [lo, mid, hi] = fireColors(safe);
    if (map.current?.getLayer("fires")) for (const id of ["fires", "fires-glow"]) map.current.setPaintProperty(id, "circle-color", ["step", ["get", "frp"], lo, 10, mid, 50, hi]);
  }, [safe, ready]);

  // ----- data -> sources -----
  useEffect(() => {
    src("fires")?.setData(fc(shown.map(([lon, lat, date, family, frp]) => ({
      type: "Feature", properties: { date, family, frp: frp ?? 0 }, geometry: { type: "Point", coordinates: [lon, lat] } }))));
  }, [shown, ready]);
  useEffect(() => {
    const h = p.horizon ?? 0;
    src("risk")?.setData(fc((p.tiles ?? []).filter((t) => (t[2 + h] ?? 0) >= RISK_LEVELS[2][0]).map((t) => ({
      type: "Feature", properties: { p: t[2 + h], lon: t[0], lat: t[1] }, geometry: { type: "Point", coordinates: [t[0], t[1]] } }))));
  }, [p.tiles, p.horizon, ready]);
  useEffect(() => { src("circle")?.setData(fc(p.circle ? [poly(circleRing(p.circle))] : [])); }, [p.circle, ready]);
  useEffect(() => {
    src("aoi")?.setData(fc([poly(aoi.ring)]));
    src("handles")?.setData(fc(tool === "edit" ? aoi.ring.slice(0, -1).map(([x, y], i) => ({
      type: "Feature", properties: { i }, geometry: { type: "Point", coordinates: [x, y] } })) : []));
  }, [aoi, tool, ready]);
  useEffect(() => {
    src("draft")?.setData(fc(draft.length > 1 ? [{ type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: draft } }] : []));
  }, [draft, ready]);

  // ----- camera follows the AOI (not on the landing globe) -----
  useEffect(() => {
    if (p.camera || !map.current) return;
    map.current.fitBounds(aoi.bbox, { padding: 40, duration: 600, maxZoom: 11 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aoi.id, aoi.bbox.join(",")]);
  useEffect(() => {
    if (p.camera) map.current?.jumpTo({ center: p.camera.center, zoom: p.camera.zoom });
  }, [p.camera?.center[0], p.camera?.center[1], p.camera?.zoom]); // eslint-disable-line react-hooks/exhaustive-deps

  // ----- slow spin for the home globe -----
  const spinning = !!p.spin && !app.prefs.reduceMotion;
  useEffect(() => {
    const m = map.current;
    if (!m || !spinning) return;
    let raf = 0, held = false, resumeAt = 0, last = performance.now();
    const down = () => { held = true; };
    const up = () => { held = false; resumeAt = performance.now() + 2500; };
    m.on("mousedown", down); m.on("touchstart", down); m.on("mouseup", up); m.on("touchend", up); m.on("dragend", up);
    const tick = (t: number) => {
      const dt = Math.min(64, t - last); last = t;
      if (!held && t > resumeAt && !document.hidden) { const c = m.getCenter(); m.setCenter([((c.lng + dt * 0.004 + 540) % 360) - 180, c.lat]); }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); m.off("mousedown", down); m.off("touchstart", down); m.off("mouseup", up); m.off("touchend", up); m.off("dragend", up); };
  }, [spinning, ready]);

  // ----- popups -----
  useEffect(() => {
    const m = map.current;
    if (!m || !ready) return;
    const popup = new Popup({ closeButton: false, offset: 8, maxWidth: "260px" });
    const onFire = (e: MapLayerMouseEvent) => {
      if (latest.current.p.tools === "none") return;
      const f = e.features?.[0];
      if (!f) return;
      const q = f.properties as { date: string; family: string; frp: number };
      const [lon, lat] = (f.geometry as GeoJSON.Point).coordinates;
      popup.setLngLat(e.lngLat).setHTML(
        `<b>Fire detection</b><br/><span style="font-family:var(--mono)">${q.date}</span> · ${q.family}<br/>` +
        `FRP <span style="font-family:var(--mono)">${q.frp ? `${q.frp} MW` : "n/a"}</span><br/>` +
        `<span style="font-family:var(--mono);opacity:.7">${lat.toFixed(3)}, ${lon.toFixed(3)}</span><br/><span style="opacity:.7">NASA FIRMS</span>`).addTo(m);
    };
    const onRisk = (e: MapLayerMouseEvent) => {
      const f = e.features?.[0];
      if (!f) return;
      const q = f.properties as { p: number; lon: number; lat: number };
      popup.setLngLat(e.lngLat).setHTML(`<b>Forecast, not a detected fire</b><br/><span style="font-family:var(--mono)">${Math.round(q.p * 100)}%</span> chance of above-normal burning next month`).addTo(m);
      const t = latest.current.p.tiles?.find((x) => x[0] === q.lon && x[1] === q.lat);
      if (t) latest.current.p.onTileClick?.(t);
    };
    const pointer = () => { m.getCanvas().style.cursor = "pointer"; };
    const unpointer = () => { m.getCanvas().style.cursor = ""; };
    m.on("click", "fires", onFire); m.on("click", "risk", onRisk);
    m.on("mouseenter", "fires", pointer); m.on("mouseleave", "fires", unpointer);
    m.on("mouseenter", "risk", pointer); m.on("mouseleave", "risk", unpointer);
    return () => {
      m.off("click", "fires", onFire); m.off("click", "risk", onRisk);
      m.off("mouseenter", "fires", pointer); m.off("mouseleave", "fires", unpointer);
      m.off("mouseenter", "risk", pointer); m.off("mouseleave", "risk", unpointer);
      popup.remove();
    };
  }, [ready]);

  // ----- drawing & editing (mouse and touch) -----
  useEffect(() => {
    const m = map.current;
    if (!m || !tool) return;
    const canvas = m.getCanvas();
    canvas.style.cursor = tool === "edit" ? "" : "crosshair";
    const pt = (e: MapMouseEvent | MapTouchEvent): [number, number] => [e.lngLat.lng, e.lngLat.lat];
    const finishRing = (ring: Ring, name: string) => {
      if (ring.length >= 4) latest.current.setAoi(aoiFromRing(`drawn-${Date.now()}`, name, "drawn", ring));
      setDraft([]); setTool(null);
    };

    if (tool === "rect") {
      m.dragPan.disable();
      let start: [number, number] | null = null;
      const down = (e: MapMouseEvent | MapTouchEvent) => { e.preventDefault(); start = pt(e); };
      const move = (e: MapMouseEvent | MapTouchEvent) => {
        if (!start) return;
        const [x, y] = pt(e);
        setDraft([[start[0], start[1]], [x, start[1]], [x, y], [start[0], y], [start[0], start[1]]]);
      };
      const up = (e: MapMouseEvent | MapTouchEvent) => {
        if (!start) return;
        const [x, y] = pt(e);
        const b: BBox = [Math.min(start[0], x), Math.min(start[1], y), Math.max(start[0], x), Math.max(start[1], y)];
        start = null;
        if (b[2] - b[0] > 0.02 && b[3] - b[1] > 0.02) {
          latest.current.setAoi(aoiFromBBox(`drawn-${Date.now()}`, "Drawn area", "drawn", b));
        }
        setDraft([]); setTool(null);
      };
      m.on("mousedown", down); m.on("mousemove", move); m.on("mouseup", up);
      m.on("touchstart", down); m.on("touchmove", move); m.on("touchend", up);
      return () => {
        m.off("mousedown", down); m.off("mousemove", move); m.off("mouseup", up);
        m.off("touchstart", down); m.off("touchmove", move); m.off("touchend", up);
        m.dragPan.enable(); canvas.style.cursor = "";
      };
    }

    if (tool === "poly") {
      m.doubleClickZoom.disable();
      const pts: Ring = [];
      const click = (e: MapMouseEvent) => {
        const q = pt(e);
        // Closing on the first point finishes the shape.
        if (pts.length >= 3) {
          const a = m.project(pts[0]), b = m.project(q);
          if (Math.hypot(a.x - b.x, a.y - b.y) < 14) { finishRing([...pts, pts[0]], "Drawn polygon"); return; }
        }
        pts.push(q); setDraft([...pts]);
      };
      const dbl = (e: MapMouseEvent) => { e.preventDefault(); if (pts.length >= 3) finishRing([...pts, pts[0]], "Drawn polygon"); };
      const key = (e: KeyboardEvent) => {
        if (e.key === "Escape") { setDraft([]); setTool(null); }
        if (e.key === "Enter" && pts.length >= 3) finishRing([...pts, pts[0]], "Drawn polygon");
      };
      m.on("click", click); m.on("dblclick", dbl); window.addEventListener("keydown", key);
      return () => {
        m.off("click", click); m.off("dblclick", dbl); window.removeEventListener("keydown", key);
        m.doubleClickZoom.enable(); canvas.style.cursor = "";
      };
    }

    // edit: drag vertex handles
    let idx: number | null = null;
    const grab = (e: MapLayerMouseEvent) => {
      const f = e.features?.[0];
      if (!f) return;
      e.preventDefault();
      idx = (f.properties as { i: number }).i;
      m.dragPan.disable();
    };
    const drag = (e: MapMouseEvent | MapTouchEvent) => {
      if (idx == null) return;
      const ring = latest.current.aoi.ring.slice(0, -1);
      ring[idx] = pt(e);
      src("aoi")?.setData(fc([poly([...ring, ring[0]])]));
      src("handles")?.setData(fc(ring.map(([x, y], i) => ({ type: "Feature", properties: { i }, geometry: { type: "Point", coordinates: [x, y] } }))));
    };
    const drop = (e: MapMouseEvent | MapTouchEvent) => {
      if (idx == null) return;
      const ring = latest.current.aoi.ring.slice(0, -1);
      ring[idx] = pt(e);
      idx = null;
      m.dragPan.enable();
      const a = latest.current.aoi;
      latest.current.setAoi(aoiFromRing(`drawn-${Date.now()}`, a.source === "drawn" ? a.name : `${a.name} (edited)`, "drawn", [...ring, ring[0]]));
    };
    const hover = () => { canvas.style.cursor = "grab"; };
    const unhover = () => { canvas.style.cursor = ""; };
    m.on("mousedown", "handles", grab); m.on("touchstart", "handles", grab as never);
    m.on("mousemove", drag); m.on("touchmove", drag); m.on("mouseup", drop); m.on("touchend", drop);
    m.on("mouseenter", "handles", hover); m.on("mouseleave", "handles", unhover);
    return () => {
      m.off("mousedown", "handles", grab); m.off("touchstart", "handles", grab as never);
      m.off("mousemove", drag); m.off("touchmove", drag); m.off("mouseup", drop); m.off("touchend", drop);
      m.off("mouseenter", "handles", hover); m.off("mouseleave", "handles", unhover);
      m.dragPan.enable();
    };
  }, [tool]);

  const tools = p.tools ?? "nav";
  const zoomToAoi = () => map.current?.fitBounds(aoi.bbox, { padding: 40, duration: 600, maxZoom: 11 });
  const toggle = (t: Exclude<Tool, null>) => { setDraft([]); setTool((x) => (x === t ? null : t)); };

  return (
    <div className={`map ${p.className ?? ""}`}>
      <div ref={el} className="canvas" />
      {tools !== "none" && (
        <div className="map-ov lm map-tools" role="toolbar" aria-label="Map tools">
          <button onClick={() => map.current?.zoomIn()} aria-label="Zoom in" title="Zoom in"><Plus /></button>
          <button onClick={() => map.current?.zoomOut()} aria-label="Zoom out" title="Zoom out"><Minus /></button>
          <button onClick={zoomToAoi} aria-label="Zoom to area" title="Zoom to selected area"><Crosshair /></button>
          {tools === "full" && (
            <>
              <hr />
              <button onClick={() => app.locate()} aria-label="Use my location" title="Area around my location"><LocateFixed /></button>
              <button aria-pressed={tool === "rect"} onClick={() => toggle("rect")} aria-label="Draw rectangle" title="Draw rectangle"><Square /></button>
              <button aria-pressed={tool === "poly"} onClick={() => toggle("poly")} aria-label="Draw polygon" title="Draw polygon"><Hexagon /></button>
              <button aria-pressed={tool === "edit"} onClick={() => toggle("edit")} aria-label="Edit area" title="Edit area (drag the corners)"><PenLine /></button>
              <button onClick={() => { setTool(null); app.resetAoi(); }} aria-label="Remove area" title="Remove drawn area (back to default)"><Trash2 /></button>
            </>
          )}
        </div>
      )}
      {tools !== "none" && (
        <div className="map-ov tr map-tools">
          <button onClick={() => setBasemap((b) => (b === "satellite" ? "streets" : "satellite"))} aria-label="Change basemap"
            title={basemap === "satellite" ? "Switch to streets" : "Switch to satellite"}><Layers /></button>
        </div>
      )}
      {tools !== "none" && <span className="map-ov br map-source">NASA FIRMS (MODIS + VIIRS)</span>}
      {tool && (
        <div className="map-hint" role="status">
          {tool === "rect" ? "Drag to draw a rectangle" : tool === "poly" ? "Click to add points · click the first point or press Enter to finish · Esc to cancel"
            : "Drag the white handles to reshape the area"}
          {tool === "edit" && <button className="btn sm ghost" style={{ marginLeft: 8 }} onClick={() => setTool(null)}>Done</button>}
        </div>
      )}
      {!aoiVisible && tools !== "none" && !p.camera && (
        <button className="btn sm map-ov" style={{ left: "50%", transform: "translateX(-50%)", bottom: 30 }} onClick={zoomToAoi}>
          <Crosshair /> Back to selected area
        </button>
      )}
      {p.children}
    </div>
  );
}

export function FireLegend({ risk }: { risk?: boolean }) {
  const [lo, mid, hi] = fireColors(useApp().prefs.colorSafe || useApp().prefs.colorVision !== "none");
  return (
    <div className="mcard legend">
      <span className="label" style={{ marginBottom: 2 }}>Fire intensity (FRP)</span>
      <span><i style={{ background: hi }} /> High · &gt;50 MW</span>
      <span><i style={{ background: mid }} /> Medium · 10–50 MW</span>
      <span><i style={{ background: lo }} /> Low · &lt;10 MW</span>
      {risk && (
        <>
          <span className="label" style={{ margin: "6px 0 2px" }}>Forecast (not fires)</span>
          {RISK_LEVELS.map(([, c, l]) => <span key={l}><i style={{ background: c, borderRadius: 2 }} /> {l}</span>)}
        </>
      )}
    </div>
  );
}
