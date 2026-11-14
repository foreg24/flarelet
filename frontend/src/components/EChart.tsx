import { useEffect, useRef } from "react";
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

  useEffect(() => {
    const c = chart.current;
    if (!c || c.isDisposed()) return;
    c.setOption({ animationDuration: 300, textStyle: { fontFamily: "system-ui, -apple-system, 'Segoe UI', sans-serif" }, ...option }, { notMerge: true });
  }, [option]);

  return <div ref={ref} style={{ height, width: "100%" }} role="img" aria-label={ariaLabel} />;
}
