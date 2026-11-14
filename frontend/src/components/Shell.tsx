import { useState } from "react";
import {
  AlertTriangle, BarChart3, Bell, CalendarDays, Crosshair, Database, Download, Filter, Flame, House, Info,
  Layers, Map as MapIcon, MapPin, Moon, PenLine, RefreshCw, SlidersHorizontal, Sun,
} from "lucide-react";
import { MONTHS } from "../format";
import type { Insight, Period } from "../insights";
import type { BBox, Confidence, Dataset, Reference, Status } from "../types";
import { Segmented } from "./ChartCard";

export type View = "home" | "map" | "calendar" | "analytics" | "about";

export const PRESETS: { name: string; bbox: BBox }[] = [
  { name: "Demo region (southern Mexico)", bbox: [-105, 16, -95, 22] },
  { name: "Central Mexico", bbox: [-101, 18, -97, 20.5] },
  { name: "California", bbox: [-124.5, 32.5, -114, 42] },
  { name: "Amazon – Rondônia", bbox: [-66, -13.7, -60, -7.9] },
  { name: "Portugal", bbox: [-9.6, 36.9, -6.1, 42.2] },
  { name: "New South Wales", bbox: [141, -37.6, 153.7, -28.1] },
  { name: "Whole world", bbox: [-180, -60, 180, 80] },
];

export function Header({ dark, onToggleTheme, alerts }: { dark: boolean; onToggleTheme: () => void; alerts: Insight[] }) {
  const [open, setOpen] = useState(false);
  return (
    <header className="header">
      <div className="logo">
        <Flame size={34} color="#f26b1d" fill="#f26b1d" fillOpacity={0.25} />
        <div>
          <h1>Flareonix</h1>
          <p>Global fire activity calendar</p>
        </div>
      </div>
      <div className="spacer" />
      <span className="tagline">Better data. Safer tomorrow.</span>
      <button className="icon-btn" onClick={onToggleTheme} aria-label={dark ? "Switch to light theme" : "Switch to dark theme"}>
        {dark ? <Moon size={17} /> : <Sun size={17} />}
      </button>
      <button className="icon-btn" onClick={() => setOpen((v) => !v)} aria-label="Alerts" aria-expanded={open}>
        <Bell size={17} />
        {alerts.length > 0 && <span className="badge">{alerts.length}</span>}
      </button>
      {open && (
        <div className="popover" role="dialog" aria-label="Alerts">
          <h3>Alerts for the selected area</h3>
          {alerts.length === 0 ? <p className="hint">Nothing unusual right now.</p> : alerts.map((a) => (
            <div key={a.title} className="insight">
              <span className="ico" style={{ color: "var(--status-serious)" }}><AlertTriangle size={16} /></span>
              <div><b>{a.title}</b><span>{a.text}</span></div>
            </div>
          ))}
        </div>
      )}
    </header>
  );
}

const NAV: { id: View; label: string; icon: typeof House }[] = [
  { id: "home", label: "Home", icon: House },
  { id: "map", label: "Map", icon: MapIcon },
  { id: "calendar", label: "Calendar", icon: CalendarDays },
  { id: "analytics", label: "Analytics", icon: BarChart3 },
  { id: "about", label: "About", icon: Info },
];

export interface Filters {
  bbox: BBox;
  dataset: Dataset;
  reference: Reference;
  minConf: Confidence;
  baseline: [number, number] | null;
  year: number;
  period: Period;
  month: number;
}

interface SidebarProps {
  view: View;
  onView: (v: View) => void;
  draft: Filters;
  setDraft: (f: Filters) => void;
  dirty: boolean;
  onApply: () => void;
  onReset: () => void;
  drawing: boolean;
  onDraw: () => void;
  onZoomToArea: () => void;
  years: number[];
  completeYears: number[];
  status: Status | null;
  csv: { monthly: string; daily: string };
  onFetchRecent: () => void;
  fetching: boolean;
}

export function Sidebar(p: SidebarProps) {
  const d = p.draft;
  const set = (patch: Partial<Filters>) => p.setDraft({ ...d, ...patch });
  const presetIndex = PRESETS.findIndex((x) => x.bbox.every((v, i) => v === d.bbox[i]));

  return (
    <aside className="sidebar">
      <nav className="nav panel" aria-label="Sections">
        {NAV.map(({ id, label, icon: Icon }) => (
          <button key={id} aria-current={p.view === id ? "page" : undefined} onClick={() => p.onView(id)}>
            <Icon size={18} /> {label}
          </button>
        ))}
      </nav>

      <section className="panel filters" aria-label="Filters">
        <div className="panel-head" style={{ marginBottom: 0 }}>
          <h2><Filter size={16} /> Filters</h2>
          <button className="link-btn" onClick={p.onReset}>Reset</button>
        </div>

        <div className="field">
          <span className="label"><MapPin size={13} /> Area of interest</span>
          <select value={presetIndex >= 0 ? presetIndex : ""} onChange={(e) => e.target.value !== "" && set({ bbox: PRESETS[Number(e.target.value)].bbox })}>
            <option value="">{presetIndex >= 0 ? "" : "Custom area"}</option>
            {PRESETS.map((x, i) => <option key={x.name} value={i}>{x.name}</option>)}
          </select>
          <div className="row">
            <button className={`btn${p.drawing ? " active" : ""}`} onClick={p.onDraw}><PenLine size={13} /> {p.drawing ? "Drawing…" : "Draw on map"}</button>
            <button className="btn" onClick={p.onZoomToArea}><Crosshair size={13} /> Zoom to area</button>
          </div>
        </div>

        <div className="field">
          <span className="label"><CalendarDays size={13} /> Date range</span>
          <select value={d.year} onChange={(e) => set({ year: Number(e.target.value) })} aria-label="Year">
            {[...p.years].reverse().map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
          <Segmented label="Period" value={d.period} onChange={(period) => set({ period })}
            options={[{ value: "all", label: "All" }, { value: "year", label: "Year" }, { value: "month", label: "Month" }]} />
          {d.period === "month" && (
            <select value={d.month} onChange={(e) => set({ month: Number(e.target.value) })} aria-label="Month">
              {MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
            </select>
          )}
        </div>

        <BboxInputs bbox={d.bbox} onChange={(bbox) => set({ bbox })} />

        <div className="field">
          <span className="label"><Database size={13} /> Dataset</span>
          <select value={d.dataset} onChange={(e) => set({ dataset: e.target.value as Dataset })}>
            <option value="real" disabled={!p.status?.datasets.real.available}>
              NASA FIRMS{p.status?.datasets.real.available ? "" : " (no data yet)"}
            </option>
            <option value="demo">Demo (synthetic)</option>
          </select>
        </div>

        <div className="field">
          <span className="label"><Layers size={13} /> Harmonized unit</span>
          <Segmented label="Reference sensor" value={d.reference} onChange={(reference) => set({ reference })}
            options={[{ value: "VIIRS", label: "VIIRS-equivalent" }, { value: "MODIS", label: "MODIS-equivalent" }]} />
        </div>

        <div className="field">
          <span className="label"><SlidersHorizontal size={13} /> Detection confidence</span>
          <Segmented label="Minimum confidence" value={d.minConf} onChange={(minConf) => set({ minConf })}
            options={[{ value: "l", label: "All" }, { value: "n", label: "Normal+" }, { value: "h", label: "High" }]} />
        </div>

        <div className="field">
          <span className="label"><BarChart3 size={13} /> Baseline years (what counts as “normal”)</span>
          <div className="row">
            <select value={d.baseline?.[0] ?? ""} aria-label="Baseline start"
              onChange={(e) => set({ baseline: e.target.value ? [Number(e.target.value), d.baseline?.[1] ?? p.completeYears[p.completeYears.length - 1]] : null })}>
              <option value="">All complete years</option>
              {p.completeYears.map((y) => <option key={y} value={y}>{y}</option>)}
            </select>
            <select value={d.baseline?.[1] ?? ""} disabled={!d.baseline} aria-label="Baseline end"
              onChange={(e) => set({ baseline: [d.baseline![0], Number(e.target.value)] })}>
              <option value="">to…</option>
              {p.completeYears.filter((y) => !d.baseline || y >= d.baseline[0]).map((y) => <option key={y} value={y}>{y}</option>)}
            </select>
          </div>
        </div>

        <button className="btn primary" disabled={!p.dirty} onClick={p.onApply}>
          <Filter size={15} /> Apply filters
        </button>

        <div className="field">
          <span className="label"><Download size={13} /> Export</span>
          <div className="row">
            <a className="btn" href={p.csv.monthly}>Monthly CSV</a>
            <a className="btn" href={p.csv.daily}>Daily CSV</a>
          </div>
        </div>

        <div className="field">
          <span className="label"><RefreshCw size={13} /> Near-real-time data</span>
          <button className="btn" disabled={p.fetching} onClick={p.onFetchRecent}>
            {p.fetching ? "Downloading…" : "Fetch last 7 days for this area"}
          </button>
          <p className="hint">Latest MODIS + VIIRS detections from NASA FIRMS. No API key needed.</p>
        </div>
      </section>
    </aside>
  );
}

function BboxInputs({ bbox, onChange }: { bbox: BBox; onChange: (b: BBox) => void }) {
  const [draft, setDraft] = useState(bbox.map(String));
  const [last, setLast] = useState(bbox);
  if (last !== bbox) { setLast(bbox); setDraft(bbox.map(String)); }
  const apply = () => {
    const b = draft.map(Number) as BBox;
    if (b.every(Number.isFinite) && b[0] < b[2] && b[1] < b[3]) onChange(b);
    else setDraft(bbox.map(String));
  };
  const names = ["W", "S", "E", "N"];
  return (
    <div className="field">
      <span className="label"><MapIcon size={13} /> Bounding box (W, S, E, N)</span>
      <div className="bbox-grid">
        {draft.map((v, i) => (
          <label key={i}>
            <span>{names[i]}</span>
            <input type="number" step="0.1" value={v} aria-label={names[i]}
              onChange={(e) => setDraft((dd) => dd.map((x, j) => (j === i ? e.target.value : x)))}
              onBlur={apply} onKeyDown={(e) => e.key === "Enter" && apply()} />
          </label>
        ))}
      </div>
    </div>
  );
}
