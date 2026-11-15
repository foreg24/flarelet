// Shared filters: area of interest picker and date range. Both write to the app-wide state,
// so a choice made on one page carries over to the others.
import { useEffect, useRef, useState, type FormEvent } from "react";
import { CalendarDays, ChevronDown, Crosshair, Home, LocateFixed, MapPin, Search, SlidersHorizontal } from "lucide-react";
import { aoiFromBBox, boxAround, fmtCoord } from "../geo";
import { REGIONS, regionAoi, useApp, type RangePreset } from "../state";
import type { BBox } from "../types";

function useOutside(open: boolean, close: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const on = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) close(); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    document.addEventListener("mousedown", on); document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", on); document.removeEventListener("keydown", esc); };
  }, [open, close]);
  return ref;
}

interface Place { name: string; bbox: BBox }

/** Free geocoding from OpenStreetMap Nominatim (no key; light use only). */
async function searchPlaces(q: string, signal: AbortSignal): Promise<Place[]> {
  const url = `https://nominatim.openstreetmap.org/search?format=json&limit=6&q=${encodeURIComponent(q)}`;
  const rows = (await (await fetch(url, { signal, headers: { "Accept-Language": "en" } })).json()) as
    { display_name: string; boundingbox: [string, string, string, string] }[];
  return rows.map((r) => {
    const [s, n, w, e] = r.boundingbox.map(Number);
    return { name: r.display_name, bbox: [w, s, e, n] as BBox };
  });
}

export function AreaPicker() {
  const { aoi, setAoi, resetAoi, locate, geo } = useApp();
  const [open, setOpen] = useState(false);
  const ref = useOutside(open, () => setOpen(false));
  const [q, setQ] = useState("");
  const [results, setResults] = useState<Place[]>([]);
  const [searching, setSearching] = useState(false);
  const [coords, setCoords] = useState({ lat: "", lon: "", km: "100" });

  useEffect(() => {
    if (q.trim().length < 3) { setResults([]); return; }
    const ctrl = new AbortController();
    const t = setTimeout(() => {
      setSearching(true);
      searchPlaces(q.trim(), ctrl.signal).then(setResults).catch(() => {}).finally(() => setSearching(false));
    }, 450);
    return () => { clearTimeout(t); ctrl.abort(); };
  }, [q]);

  const pick = (name: string, b: BBox, source: "search" | "coords") => {
    // Tiny places (a town) get a usable minimum extent of ~50 km.
    const [w, s, e, n] = b;
    const cx = (w + e) / 2, cy = (s + n) / 2;
    const box = e - w < 0.5 || n - s < 0.5 ? boxAround(cx, cy, 50) : b;
    setAoi(aoiFromBBox(`${source}-${Date.now()}`, name.split(",").slice(0, 2).join(","), source, box));
    setOpen(false); setQ("");
  };

  const fromCoords = (e: FormEvent) => {
    e.preventDefault();
    const lat = Number(coords.lat), lon = Number(coords.lon), km = Math.min(1000, Math.max(5, Number(coords.km) || 100));
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 85 || Math.abs(lon) > 180) return;
    pick(fmtCoord(lon, lat), boxAround(lon, lat, km), "coords");
  };

  return (
    <div ref={ref} style={{ position: "relative" }}>
      <button className="btn" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-haspopup="dialog" title="Area of interest">
        <MapPin /> <span style={{ maxWidth: 220, overflow: "hidden", textOverflow: "ellipsis" }}>{aoi.name}</span> <ChevronDown />
      </button>
      {open && (
        <div className="popover" role="dialog" aria-label="Choose area" style={{ left: 0, top: 40, width: 340 }}>
          <label className="row" style={{ padding: "4px 6px 8px" }}>
            <Search size={15} className="faint" />
            <input className="input" autoFocus placeholder="Search a place, region or country" value={q} onChange={(e) => setQ(e.target.value)} />
          </label>
          {searching && <div className="loading" style={{ padding: "4px 10px" }}><span className="spinner" /> Searching…</div>}
          {results.map((r) => (
            <button key={r.name} className="menu-item" onClick={() => pick(r.name, r.bbox, "search")}>
              <MapPin /> <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{r.name}</span>
            </button>
          ))}
          {q.length < 3 && (
            <>
              <button className="menu-item" onClick={() => { locate(); setOpen(false); }}>
                <LocateFixed /> Around my location
                <small>{geo === "denied" ? "blocked" : geo === "pending" ? "…" : ""}</small>
              </button>
              <button className="menu-item" onClick={() => { resetAoi(); setOpen(false); }}><Home /> Default region</button>
              <div className="label" style={{ padding: "10px 10px 4px" }}>Regions with 25 years of data</div>
              {REGIONS.map((r) => (
                <button key={r.id} className="menu-item" aria-selected={aoi.id === r.id} onClick={() => { setAoi(regionAoi(r)); setOpen(false); }}>
                  <Crosshair /> {r.name} <small>{r.country}</small>
                </button>
              ))}
              <form onSubmit={fromCoords} style={{ padding: "10px 6px 4px", borderTop: "1px solid var(--line)", marginTop: 6 }}>
                <div className="label" style={{ marginBottom: 6 }}>Coordinates</div>
                <div className="row" style={{ flexWrap: "nowrap" }}>
                  <input className="input mono" placeholder="Lat" value={coords.lat} onChange={(e) => setCoords({ ...coords, lat: e.target.value })} aria-label="Latitude" />
                  <input className="input mono" placeholder="Lon" value={coords.lon} onChange={(e) => setCoords({ ...coords, lon: e.target.value })} aria-label="Longitude" />
                  <input className="input mono" style={{ width: 70 }} placeholder="km" value={coords.km} onChange={(e) => setCoords({ ...coords, km: e.target.value })} aria-label="Half-width in km" />
                  <button className="btn" type="submit">Go</button>
                </div>
              </form>
            </>
          )}
          <p className="faint" style={{ fontSize: 11.5, padding: "8px 10px 2px", margin: 0 }}>Tip: draw a rectangle or polygon with the tools on the map.</p>
        </div>
      )}
    </div>
  );
}

const PRESETS: { id: Exclude<RangePreset, "custom">; label: string }[] = [
  { id: "day", label: "Day" }, { id: "week", label: "Week" }, { id: "month", label: "Month" }, { id: "year", label: "Year" },
];

export function RangePicker() {
  const { range, setRange, setPreset, coverage } = useApp();
  const [custom, setCustom] = useState(range.preset === "custom");
  return (
    <div className="row" style={{ gap: 6 }}>
      <div className="seg" role="group" aria-label="Date range">
        {PRESETS.map((p) => (
          <button key={p.id} aria-pressed={!custom && range.preset === p.id} onClick={() => { setCustom(false); setPreset(p.id); }}>{p.label}</button>
        ))}
        <button aria-pressed={custom} onClick={() => setCustom(true)}><CalendarDays size={14} /> Custom</button>
      </div>
      {custom ? (
        <span className="row" style={{ gap: 4 }}>
          <input className="input mono" type="date" style={{ width: 148 }} value={range.start} min={coverage.first} max={range.end}
            onChange={(e) => setRange({ preset: "custom", start: e.target.value, end: range.end })} aria-label="From" />
          <span className="faint">→</span>
          <input className="input mono" type="date" style={{ width: 148 }} value={range.end} min={range.start} max={coverage.last}
            onChange={(e) => setRange({ preset: "custom", start: range.start, end: e.target.value })} aria-label="To" />
        </span>
      ) : (
        <span className="mono faint" style={{ fontSize: 12 }}>{range.start === range.end ? range.end : `${range.start} → ${range.end}`}</span>
      )}
    </div>
  );
}

export function AdvancedButton({ open, onClick }: { open: boolean; onClick: () => void }) {
  return <button className={`btn${open ? " on" : ""}`} onClick={onClick} aria-expanded={open}><SlidersHorizontal /> Advanced</button>;
}
