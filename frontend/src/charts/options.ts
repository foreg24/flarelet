import type { Option } from "../components/EChart";
import { CATEGORY, MONTHS, addDays, doy365, fmt, longDate, offsetLabel, ordinal } from "../format";
import type { Theme } from "../theme";
import type { CalendarResponse, ClimSeason, MonthRow, SeasonRow } from "../types";

// ---------- shared chrome ----------

const axis = (t: Theme) => ({
  axisLine: { lineStyle: { color: t.axis } },
  axisTick: { show: false },
  axisLabel: { color: t.muted, fontSize: 11 },
  splitLine: { lineStyle: { color: t.grid, width: 1 } },
  nameTextStyle: { color: t.muted, fontSize: 11 },
});

const tooltip = (t: Theme, extra: Option = {}) => ({
  backgroundColor: t.surface,
  borderColor: t.grid,
  borderWidth: 1,
  textStyle: { color: t.text, fontSize: 12 },
  extraCssText: "box-shadow: 0 4px 16px rgba(0,0,0,.12); border-radius: 8px;",
  ...extra,
});

const swatch = (color: string) =>
  `<span style="display:inline-block;width:8px;height:8px;border-radius:2px;background:${color};margin-right:6px"></span>`;

const quantile = (values: number[], q: number) => {
  const s = values.filter((v) => Number.isFinite(v)).sort((a, b) => a - b);
  if (!s.length) return 0;
  return s[Math.min(s.length - 1, Math.floor(q * (s.length - 1)))];
};

// ---------- daily helpers ----------

export interface DailyPoint { date: string; value: number | null; flag: string }

export function dailyPoints(res: CalendarResponse): DailyPoint[] {
  const { start, value, flag } = res.daily;
  return value.map((v, i) => ({ date: addDays(start, i), value: v, flag: flag[i] }));
}

/** 15-day centered moving average (same smoothing as the backend climatology). */
export function smooth(points: DailyPoint[], window = 15): (number | null)[] {
  const half = Math.floor(window / 2);
  return points.map((_, i) => {
    let sum = 0, n = 0;
    for (let j = i - half; j <= i + half; j++) {
      const v = points[j]?.value;
      if (v != null) { sum += v; n++; }
    }
    return n > half ? sum / n : null;
  });
}

// ---------- 1. Year x month heatmap ----------

export type HeatMode = "absolute" | "anomaly";

export function yearMonthOption(rows: MonthRow[], mode: HeatMode, t: Theme, selectedYear: number | null, unit: string): Option {
  const years = [...new Set(rows.map((r) => r.year))].sort((a, b) => a - b);
  const yIndex = new Map(years.map((y, i) => [y, i]));
  const complete = rows.filter((r) => r.complete);
  const vmax = quantile((complete.length ? complete : rows).map((r) => r.value), 0.98) || 1;
  const data = rows.map((r) => {
    let v: number | string = "-";
    if (mode === "absolute") v = r.value;
    else if (r.ratio != null && r.ratio > 0) v = Math.max(-2, Math.min(2, Math.log2(r.ratio)));
    else if (r.ratio === 0) v = -2;
    return { value: [r.month - 1, yIndex.get(r.year), v], row: r };
  });

  return {
    grid: { left: 44, right: 16, top: 8, bottom: 64 },
    tooltip: tooltip(t, {
      formatter: (p: { data: { row: MonthRow } }) => {
        const r = p.data.row;
        const lines = [`<b>${MONTHS[r.month - 1]} ${r.year}</b>${r.complete ? "" : " (partial)"}`,
          `${fmt(r.value, 1)} ${unit}`];
        if (r.baseline_mean != null) {
          lines.push(`Typical: ${fmt(r.baseline_mean, 1)} · ${r.ratio != null ? `${r.ratio.toFixed(2)}×` : "–"} · ${ordinal(r.percentile)}`);
          if (r.category) lines.push(`${CATEGORY[r.category].icon} ${CATEGORY[r.category].label}`);
        }
        return lines.join("<br/>");
      },
    }),
    xAxis: { type: "category", data: MONTHS, ...axis(t), splitLine: { show: false }, axisLine: { show: false } },
    yAxis: {
      type: "category", data: years.map(String), inverse: true, ...axis(t), axisLine: { show: false },
      axisLabel: {
        color: t.muted, fontSize: 11,
        formatter: (y: string) => (Number(y) === selectedYear ? `{sel|${y}}` : y),
        rich: { sel: { color: t.text, fontWeight: "bold", fontSize: 11 } },
      },
    },
    visualMap: mode === "absolute"
      ? {
        type: "continuous", min: 0, max: vmax, orient: "horizontal", left: "center", bottom: 4, itemHeight: 220, itemWidth: 10,
        inRange: { color: t.seq }, textStyle: { color: t.muted, fontSize: 11 }, calculable: false,
        text: [`High (${fmt(vmax)}+)`, "Low"], formatter: (v: number) => fmt(v),
      }
      : {
        type: "continuous", min: -2, max: 2, orient: "horizontal", left: "center", bottom: 4, itemHeight: 220, itemWidth: 10,
        inRange: { color: t.div }, textStyle: { color: t.muted, fontSize: 11 },
        text: ["4× typical", "¼× typical"],
      },
    series: [{
      type: "heatmap", data,
      itemStyle: { borderColor: t.surface, borderWidth: 2, borderRadius: 2 },
      emphasis: { itemStyle: { borderColor: t.text, borderWidth: 1 } },
      progressive: 0,
    }],
  };
}

// ---------- 2. Daily calendar for one year ----------

export function dailyCalendarOption(points: DailyPoint[], year: number, vmax: number, t: Theme, unit: string): Option {
  const data = points
    .filter((p) => p.date.startsWith(`${year}-`) && p.value != null)
    .map((p) => ({ value: [p.date, p.value], flag: p.flag }));
  return {
    tooltip: tooltip(t, {
      formatter: (p: { data: { value: [string, number]; flag: string } }) =>
        `<b>${longDate(p.data.value[0])}</b><br/>${fmt(p.data.value[1], 1)} ${unit}` +
        (p.data.flag === "c" ? "<br/><i>Converted from the other sensor</i>" : ""),
    }),
    visualMap: {
      type: "continuous", min: 0, max: vmax, orient: "horizontal", left: "center", bottom: 0, itemHeight: 360, itemWidth: 8,
      inRange: { color: t.seq.slice(1) }, textStyle: { color: t["text-2"], fontSize: 11 }, text: ["High", "Low"],
    },
    calendar: {
      range: String(year), top: 22, left: 36, right: 8, bottom: 40, cellSize: ["auto", 17],
      itemStyle: { color: t["surface-3"], borderColor: t.surface, borderWidth: 2 },
      splitLine: { lineStyle: { color: t.axis, width: 1 } },
      dayLabel: { firstDay: 1, color: t.muted, fontSize: 10, nameMap: ["S", "M", "T", "W", "T", "F", "S"] },
      monthLabel: { color: t.muted, fontSize: 11 },
      yearLabel: { show: false },
    },
    series: [{ type: "heatmap", coordinateSystem: "calendar", data, itemStyle: { borderColor: t.surface, borderWidth: 2 } }],
  };
}

// ---------- 3. Climatology band + selected year ----------

const MONTH_START_DOY = [1, 32, 60, 91, 121, 152, 182, 213, 244, 274, 305, 335];

export function climatologyOption(res: CalendarResponse, points: DailyPoint[], smoothed: (number | null)[],
  year: number, t: Theme): Option {
  const c = res.climatology!;
  const days = c.doy.map(String);
  const sel: (number | null)[] = new Array(365).fill(null);
  points.forEach((p, i) => {
    if (!p.date.startsWith(`${year}-`)) return;
    const d = doy365(p.date);
    if (d) sel[d - 1] = smoothed[i] == null ? null : Math.round(smoothed[i]! * 100) / 100;
  });
  const band = c.p90.map((v, i) => (v == null || c.p10[i] == null ? null : v - c.p10[i]));
  const windows = res.season?.critical_windows ?? [];
  const selColor = t.accent;

  return {
    grid: { left: 44, right: 12, top: 40, bottom: 24 },
    legend: {
      top: 0, right: 0, itemWidth: 14, itemHeight: 8, textStyle: { color: t["text-2"], fontSize: 12 },
      data: [{ name: String(year) }, { name: "Baseline range" }, { name: "Baseline mean" }],
    },
    tooltip: tooltip(t, {
      trigger: "axis",
      axisPointer: { type: "line", lineStyle: { color: t.axis } },
      formatter: (ps: { dataIndex: number }[]) => {
        const i = ps[0].dataIndex;
        const date = new Date(Date.UTC(2001, 0, i + 1));
        return [`<b>${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]}</b> (15-day mean)`,
          `${swatch(selColor)}${year}: ${fmt(sel[i], 1)}`,
          `${swatch(t.muted)}Baseline mean: ${fmt(c.mean[i], 1)}`,
          `${swatch(t["surface-3"])}Baseline range: ${fmt(c.p10[i], 1)} – ${fmt(c.p90[i], 1)}`].join("<br/>");
      },
    }),
    xAxis: {
      type: "category", data: days, boundaryGap: false, ...axis(t),
      axisLabel: {
        color: t.muted, fontSize: 11, interval: (i: number) => MONTH_START_DOY.includes(i + 1),
        formatter: (v: string) => MONTHS[MONTH_START_DOY.indexOf(Number(v))] ?? "",
      },
      splitLine: { show: false },
    },
    yAxis: { type: "value", ...axis(t), name: "cell-days / day", nameGap: 8, nameLocation: "end",
      nameTextStyle: { color: t.muted, fontSize: 11, align: "left" } },
    series: [
      { name: "p10", type: "line", data: c.p10, stack: "band", symbol: "none", lineStyle: { opacity: 0 }, silent: true },
      {
        name: "Baseline range", type: "line", data: band, stack: "band", symbol: "none",
        lineStyle: { opacity: 0 }, areaStyle: { color: t["surface-3"], opacity: 1 }, itemStyle: { color: t["surface-3"] },
        silent: true,
        markArea: windows.length ? {
          silent: true, itemStyle: { color: "transparent", borderColor: t.axis, borderWidth: 0 },
          label: { color: t.muted, fontSize: 10, position: "insideTop" },
          data: windows.slice(0, 2).map((w) => [
            { name: "critical window", xAxis: String(doyFromMd(w.start)) },
            { xAxis: String(doyFromMd(w.end)) },
          ]),
        } : undefined,
      },
      { name: "Baseline mean", type: "line", data: c.mean, symbol: "none", lineStyle: { color: t.muted, width: 1.5 }, itemStyle: { color: t.muted } },
      { name: String(year), type: "line", data: sel, symbol: "none", lineStyle: { color: selColor, width: 2.5 }, itemStyle: { color: selColor } },
    ],
  };
}

function doyFromMd(md: string): number {
  const [m, d] = md.split("-").map(Number);
  return MONTH_START_DOY[m - 1] + d - 1;
}

// ---------- 4. Season timeline ----------

export function seasonsOption(seasons: SeasonRow[], clim: ClimSeason, t: Theme, selectedYear: number | null): Option {
  const labels = seasons.map((s) => s.season);
  const sm = clim.start_month;
  const monthTicks: number[] = [];
  for (let k = 0; k < 12; k++) {
    const m = ((sm - 1 + k) % 12) + 1;
    const off = Math.round((Date.UTC(2001 + (m < sm ? 1 : 0), m - 1, 1) - Date.UTC(2001, sm - 1, 1)) / 86400000);
    monthTicks.push(off);
  }
  const isSel = (s: SeasonRow) => selectedYear != null && s.peak.startsWith(String(selectedYear));

  return {
    grid: { left: 64, right: 16, top: 8, bottom: 28 },
    tooltip: tooltip(t, {
      formatter: (p: { data: { s: SeasonRow } }) => {
        const s = p.data.s;
        return `<b>Season ${s.season}</b><br/>Start (10%): ${longDate(s.start)}<br/>Peak: ${longDate(s.peak)}` +
          `<br/>End (90%): ${longDate(s.end)}<br/>${s.length_days} days · total ${fmt(s.total)}`;
      },
    }),
    xAxis: {
      type: "value", min: 0, max: 364, ...axis(t),
      axisLabel: { color: t.muted, fontSize: 11, customValues: monthTicks, formatter: (v: number) => offsetLabel(v, sm).split(" ")[1] },
      axisTick: { show: false }, splitLine: { show: false },
    },
    yAxis: { type: "category", data: labels, inverse: true, ...axis(t), axisLine: { show: false }, splitLine: { show: false } },
    series: [{
      type: "custom",
      encode: { x: [1, 2, 3], y: 0 },
      data: seasons.map((s, i) => ({ value: [i, s.start_offset, s.end_offset, s.peak_offset], s })),
      renderItem: (_: unknown, api: { value: (i: number) => number; coord: (p: number[]) => number[]; size: (p: number[]) => number[] }) => {
        const idx = api.value(0);
        const [x0, y] = api.coord([api.value(1), idx]);
        const [x1] = api.coord([api.value(2), idx]);
        const [xp] = api.coord([api.value(3), idx]);
        const sel = isSel(seasons[idx]);
        const color = sel ? t["seq-5"] : t["seq-3"];
        return {
          type: "group",
          children: [
            { type: "rect", shape: { x: x0, y: y - 3, width: Math.max(2, x1 - x0), height: 6, r: 3 }, style: { fill: color, opacity: sel || selectedYear == null ? 1 : 0.55 } },
            { type: "circle", shape: { cx: xp, cy: y, r: 4.5 }, style: { fill: color, stroke: t.surface, lineWidth: 2 } },
          ],
        };
      },
      markArea: clim.critical_windows.length ? {
        silent: true, itemStyle: { color: t["surface-2"] },
        data: clim.critical_windows.slice(0, 2).map((w) => [{ xAxis: w.start_offset }, { xAxis: w.end_offset }]),
      } : undefined,
    }],
  };
}

// ---------- 5. Harmonization ----------

export function annualOption(res: CalendarResponse, t: Theme): Option {
  const rows = res.annual.filter((r) => r.complete);
  const years = rows.map((r) => String(r.year));
  const ref = res.query.reference;
  const series = [
    { name: "MODIS (raw)", key: "modis" as const, color: t["series-modis"] },
    { name: "VIIRS (raw)", key: "viirs" as const, color: t["series-viirs"] },
    { name: `Harmonized (${ref}-eq.)`, key: "harmonized" as const, color: t["series-harm"] },
  ];
  return {
    grid: { left: 56, right: 64, top: 36, bottom: 28 },
    legend: { top: 0, left: 0, itemWidth: 14, itemHeight: 8, textStyle: { color: t["text-2"], fontSize: 12 }, data: series.map((s) => s.name) },
    tooltip: tooltip(t, { trigger: "axis", axisPointer: { type: "line", lineStyle: { color: t.axis } }, valueFormatter: (v: number) => fmt(v) }),
    xAxis: { type: "category", data: years, boundaryGap: false, ...axis(t), splitLine: { show: false } },
    yAxis: { type: "value", ...axis(t), name: "fire cell-days / year", nameLocation: "end", nameGap: 8,
      nameTextStyle: { color: t.muted, fontSize: 11, align: "left" } },
    // The harmonized line is drawn first and wide, so where it coincides with the
    // reference sensor (e.g. VIIRS after 2012) the raw line stays visible on top of it.
    series: [...series].reverse().map((s) => {
      const harm = s.key === "harmonized";
      return {
        name: s.name, type: "line", data: rows.map((r) => r[s.key]), connectNulls: false, z: harm ? 1 : 2,
        symbol: "circle", symbolSize: 5, showSymbol: false,
        lineStyle: { color: s.color, width: harm ? 6 : 2, opacity: harm ? 0.45 : 1, cap: "round", join: "round" },
        itemStyle: { color: s.color, borderColor: t.surface, borderWidth: 2 },
        // The legend names the harmonized line; its end label would sit on the reference sensor's.
        endLabel: { show: !harm, color: t["text-2"], fontSize: 11, formatter: s.name.split(" (")[0] },
        emphasis: { focus: "series" },
      };
    }),
  };
}

export function ratioOption(res: CalendarResponse, t: Theme): Option {
  const k = res.calibration.ratio_by_month;
  return {
    grid: { left: 40, right: 8, top: 16, bottom: 24 },
    tooltip: tooltip(t, {
      trigger: "axis", axisPointer: { type: "shadow", shadowStyle: { color: t["surface-2"] } },
      formatter: (ps: { dataIndex: number; value: number }[]) =>
        `<b>${MONTHS[ps[0].dataIndex]}</b><br/>1 VIIRS cell-day = ${ps[0].value.toFixed(3)} MODIS cell-days`,
    }),
    xAxis: { type: "category", data: MONTHS.map((m) => m[0]), ...axis(t), splitLine: { show: false } },
    yAxis: { type: "value", min: 0, ...axis(t) },
    series: [{
      type: "bar", data: MONTHS.map((_, i) => k[String(i + 1)]), barWidth: "55%",
      itemStyle: { color: t["series-harm"], borderRadius: [4, 4, 0, 0] },
      markLine: res.calibration.pooled_ratio != null ? {
        symbol: "none", silent: true, lineStyle: { color: t["text-2"], type: "solid", width: 1 },
        label: { formatter: "all months", color: t.muted, fontSize: 10, position: "insideEndTop" },
        data: [{ yAxis: res.calibration.pooled_ratio }],
      } : undefined,
    }],
  };
}


// ---------- 6. Monthly sensor comparison for one year ----------

export function harmMonthlyOption(res: CalendarResponse, year: number, t: Theme): Option {
  const raw = res.monthly_raw.filter((r) => r.year === year);
  const harm = new Map(res.monthly.filter((r) => r.year === year).map((r) => [r.month, r.value]));
  const byMonth = (m: number) => raw.find((r) => r.month === m);
  const months = MONTHS.map((_, i) => i + 1);
  const series = [
    { name: "MODIS (raw)", color: t["series-modis"], data: months.map((m) => byMonth(m)?.modis ?? null) },
    { name: "VIIRS (raw)", color: t["series-viirs"], data: months.map((m) => byMonth(m)?.viirs ?? null) },
    { name: `Harmonized (${res.query.reference}-eq.)`, color: t["series-harm"], data: months.map((m) => harm.get(m) ?? null) },
  ];
  return {
    grid: { left: 44, right: 8, top: 36, bottom: 24 },
    legend: { top: 0, left: 0, itemWidth: 12, itemHeight: 8, textStyle: { color: t["text-2"], fontSize: 11 } },
    tooltip: tooltip(t, {
      trigger: "axis", axisPointer: { type: "shadow", shadowStyle: { color: t["surface-2"] } },
      valueFormatter: (v: number | null) => (v == null ? "no data" : `${fmt(v)} cell-days`),
    }),
    xAxis: { type: "category", data: MONTHS, ...axis(t), splitLine: { show: false } },
    yAxis: { type: "value", ...axis(t) },
    series: series.map((s) => ({
      name: s.name, type: "bar", data: s.data, barGap: "15%", barCategoryGap: "35%",
      itemStyle: { color: s.color, borderRadius: [3, 3, 0, 0] },
    })),
  };
}
