import { useEffect, useRef, useState } from "react";
import { LANG_EVENT, tr } from "../i18n";
import { useApp } from "../state";
import * as echarts from "echarts/core";
import { BarChart, CustomChart, HeatmapChart, LineChart, ScatterChart } from "echarts/charts";
import {
  CalendarComponent, GridComponent, LegendComponent, MarkAreaComponent, MarkLineComponent,
  TooltipComponent, VisualMapComponent,
} from "echarts/components";
import { CanvasRenderer } from "echarts/renderers";

echarts.use([
  BarChart, CustomChart, HeatmapChart, LineChart, ScatterChart,
  CalendarComponent, GridComponent, LegendComponent, MarkAreaComponent, MarkLineComponent,
  TooltipComponent, VisualMapComponent, CanvasRenderer,
]);

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Option = Record<string, any>;

interface Props {
  option: Option;
  height: number;
  onClick?: (params: { data: unknown; seriesIndex?: number; dataIndex: number }) => void;
  ariaLabel: string;
}

export function EChart({ option, height, onClick, ariaLabel }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const chart = useRef<echarts.ECharts | null>(null);
  const clickRef = useRef(onClick);
  clickRef.current = onClick;

  useEffect(() => {
    const el = ref.current!;
    const c = echarts.init(el, undefined, { renderer: "canvas" });
    chart.current = c;
    c.on("click", (p) => clickRef.current?.(p as never));
    // Resize callbacks can arrive after unmount; never touch a disposed chart.
    const ro = new ResizeObserver(() => { if (!c.isDisposed()) c.resize(); });
    ro.observe(el);
    return () => { ro.disconnect(); chart.current = null; c.dispose(); };
  }, []);

  // Text drawn on the canvas (axes, legends, series names) is localised here; tooltips are HTML and the page translator handles them.
  const lang = useApp().prefs.lang;
  const [dictReady, setDictReady] = useState(0);
  useEffect(() => { const on = () => setDictReady((n) => n + 1); window.addEventListener(LANG_EVENT, on); return () => window.removeEventListener(LANG_EVENT, on); }, []);
  useEffect(() => {
    const c = chart.current;
    if (!c || c.isDisposed()) return;
    const opt = lang === "en" ? option : calendarLabelsEs(localise(option) as Option);
    c.setOption({ animationDuration: 300, textStyle: { fontFamily: "system-ui, -apple-system, 'Segoe UI', sans-serif" }, ...opt }, { notMerge: true });
  }, [option, lang, dictReady]);

  return <div ref={ref} style={{ height, width: "100%" }} role="img" aria-label={ariaLabel} />;
}

const TEXT_KEYS = new Set(["name", "text", "subtext", "data"]);
/** Copy of an option with its visible strings translated (numbers, dates and functions other than label formatters are kept). */
function localise(o: unknown, key = ""): unknown {
  if (typeof o === "string") return TEXT_KEYS.has(key) ? tr(o) : o;
  if (typeof o === "function") {
    if (key !== "formatter") return o;
    const f = o as (...a: unknown[]) => unknown;
    return (...a: unknown[]) => { const r = f(...a); return typeof r === "string" && !r.includes("<") ? r.split("\n").map(tr).join("\n") : r; };
  }
  if (Array.isArray(o)) return o.map((v) => localise(v, key));
  if (o && typeof o === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(o)) out[k] = localise(v, k);
    return out;
  }
  return o;
}

// Calendar heatmap labels in Spanish (ECharts draws these itself).
const ES_DAYS = ["D", "L", "M", "X", "J", "V", "S"];
const ES_MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
export function calendarLabelsEs(o: Record<string, unknown>) {
  const cal = o.calendar as Record<string, Record<string, unknown>> | undefined;
  if (!cal) return o;
  return { ...o, calendar: { ...cal, dayLabel: { ...cal.dayLabel, nameMap: ES_DAYS }, monthLabel: { ...cal.monthLabel, nameMap: ES_MONTHS } } };
}
