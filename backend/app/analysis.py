"""Burning-activity calendar products computed from a harmonized daily series."""
from datetime import date, timedelta

import numpy as np
import pandas as pd

SMOOTH_DAYS = 15
MONTH_ABBR = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
_REF_YEAR = 2001  # any non-leap year, used to turn day-of-year into month-day


def _r(x, nd=3):
    return None if x is None or (isinstance(x, float) and not np.isfinite(x)) else round(float(x), nd)


def _md(doy: int) -> str:
    return (date(_REF_YEAR, 1, 1) + timedelta(days=int(doy) - 1)).strftime("%m-%d")


def smooth(series: pd.Series, window: int = SMOOTH_DAYS) -> pd.Series:
    return series.rolling(window, center=True, min_periods=window // 2 + 1).mean()


def year_matrix(series: pd.Series) -> pd.DataFrame:
    """Years x day-of-year (1..365). Feb 29 is dropped so every row aligns by date."""
    s = series[~((series.index.month == 2) & (series.index.day == 29))]
    doy = s.index.dayofyear - ((s.index.is_leap_year) & (s.index.month > 2)).astype(int)
    df = pd.DataFrame({"year": s.index.year, "doy": doy, "v": s.to_numpy()})
    return df.pivot(index="year", columns="doy", values="v").reindex(columns=range(1, 366))


def complete_years(matrix: pd.DataFrame) -> list[int]:
    return [int(y) for y in matrix.index if matrix.loc[y].notna().all()]


def climatology(values: pd.Series, baseline: list[int]) -> dict:
    sm = year_matrix(smooth(values)).loc[baseline]
    raw = year_matrix(values).loc[baseline]
    q = sm.quantile([0.1, 0.5, 0.9])
    return {
        "doy": list(range(1, 366)),
        "mean": [_r(v) for v in sm.mean()],
        "p10": [_r(v) for v in q.loc[0.1]],
        "p50": [_r(v) for v in q.loc[0.5]],
        "p90": [_r(v) for v in q.loc[0.9]],
        "raw_mean": raw.mean().to_numpy(),  # internal, stripped before JSON
    }


def monthly_table(values: pd.Series, baseline: list[int]) -> list[dict]:
    counts = values.resample("MS").agg(["sum", "count"])
    counts["days"] = counts.index.days_in_month
    counts["complete"] = counts["count"] == counts["days"]
    counts = counts[counts["count"] > 0]
    counts["year"], counts["month"] = counts.index.year, counts.index.month

    base = counts[counts["year"].isin(baseline) & counts["complete"]]
    stats = base.groupby("month")["sum"].agg(["mean", "std", "min", "max", "count"])

    rows = []
    for _, r in counts.iterrows():
        m = int(r["month"])
        st = stats.loc[m] if m in stats.index else None
        row = {"year": int(r["year"]), "month": m, "value": _r(r["sum"], 2), "complete": bool(r["complete"])}
        if st is not None and st["count"] >= 3 and r["complete"]:
            ref = base.loc[base["month"] == m, "sum"].to_numpy()
            pct = (np.sum(ref < r["sum"]) + 0.5 * np.sum(ref == r["sum"])) / len(ref)
            std = max(st["std"], 1e-9)
            row.update({
                "baseline_mean": _r(st["mean"], 2),
                "anomaly": _r(r["sum"] - st["mean"], 2),
                "ratio": _r(r["sum"] / st["mean"]) if st["mean"] > 0 else None,
                "z": _r((r["sum"] - st["mean"]) / std, 2) if st["std"] > 0 else 0.0,
                "percentile": _r(pct),
                "category": ("record" if r["sum"] > st["max"] else
                             "high" if pct >= 0.9 else
                             "low" if pct <= 0.1 else "normal"),
            })
        rows.append(row)
    return rows


def season_start_month(monthly_rows: list[dict], baseline: list[int]) -> int:
    """Month with the least climatological activity; the fire year starts there."""
    df = pd.DataFrame(monthly_rows)
    df = df[df["year"].isin(baseline) & df["complete"]]
    if df.empty:
        return 1
    means = df.groupby("month")["value"].mean().reindex(range(1, 13)).fillna(0)
    return int(means.idxmin())


def _season_metrics(v: np.ndarray) -> dict | None:
    total = float(np.nansum(v))
    if total <= 0:
        return None
    cum = np.cumsum(v) / total
    sm = pd.Series(v).rolling(SMOOTH_DAYS, center=True, min_periods=1).mean().to_numpy()
    start, end, peak = int(np.argmax(cum >= 0.1)), int(np.argmax(cum >= 0.9)), int(np.argmax(sm))
    return {"total": total, "start": start, "peak": peak, "end": end}


def seasons(values: pd.Series, start_month: int) -> list[dict]:
    out = []
    first, last = values.index.min(), values.index.max()
    for y in range(first.year - 1, last.year + 1):
        s = pd.Timestamp(y, start_month, 1)
        e = pd.Timestamp(y + 1, start_month, 1) - pd.Timedelta(days=1)
        if s < first or e > last:
            continue
        chunk = values[s:e]
        if chunk.isna().any():
            continue
        m = _season_metrics(chunk.to_numpy())
        if m is None:
            continue
        day = lambda i: (s + pd.Timedelta(days=i)).date().isoformat()
        out.append({
            "season": str(y) if start_month == 1 else f"{y}-{str(y + 1)[2:]}",
            "start_year": y,
            "total": _r(m["total"], 1),
            "start": day(m["start"]), "peak": day(m["peak"]), "end": day(m["end"]),
            "start_offset": m["start"], "peak_offset": m["peak"], "end_offset": m["end"],
            "length_days": m["end"] - m["start"] + 1,
        })
    return out


def climatological_season(clim: dict, start_month: int) -> dict:
    offset = date(_REF_YEAR, start_month, 1).timetuple().tm_yday - 1
    raw = np.roll(np.nan_to_num(clim["raw_mean"]), -offset)
    sm = np.roll(np.array([v or 0.0 for v in clim["mean"]]), -offset)
    m = _season_metrics(raw)
    if m is None:
        return {"start_month": start_month, "critical_windows": []}
    to_md = lambda i: _md((i + offset) % 365 + 1)

    # Critical windows: contiguous stretches where typical activity is >= half its peak.
    hot = sm >= 0.5 * sm.max()
    windows, i = [], 0
    while i < 365:
        if hot[i]:
            j = i
            while j + 1 < 365 and hot[j + 1]:
                j += 1
            windows.append({"start": to_md(i), "end": to_md(j), "days": j - i + 1,
                            "share": _r(raw[i:j + 1].sum() / raw.sum()),
                            "start_offset": i, "end_offset": j})
            i = j + 1
        else:
            i += 1
    windows.sort(key=lambda w: w["share"], reverse=True)
    return {
        "start_month": start_month,
        "annual_mean": _r(m["total"], 1),
        "start": to_md(m["start"]), "peak": to_md(m["peak"]), "end": to_md(m["end"]),
        "start_offset": m["start"], "peak_offset": m["peak"], "end_offset": m["end"],
        "critical_windows": windows,
    }


def recent_conditions(values: pd.Series, clim: dict, baseline: list[int], days: int = 30) -> dict | None:
    """Early-warning view: the last `days` observed vs the same window in baseline years,
    plus the climatological outlook for the next `days`."""
    valid = values.dropna()
    if valid.empty:
        return None
    end = valid.index.max()
    start = end - pd.Timedelta(days=days - 1)
    current = float(values[start:end].sum())

    refs = []
    for y in baseline:
        shift = pd.DateOffset(years=end.year - y)
        w = values[start - shift:end - shift]
        if len(w) >= days - 1 and w.notna().all():
            refs.append(float(w.sum()))
    if not refs:
        return {"end": end.date().isoformat(), "days": days, "value": _r(current, 1)}
    refs_arr = np.array(refs)
    pct = (np.sum(refs_arr < current) + 0.5 * np.sum(refs_arr == current)) / len(refs_arr)

    raw = np.nan_to_num(clim["raw_mean"])
    doy_end = min(end.dayofyear - (1 if end.is_leap_year and end.month > 2 else 0), 365)
    nxt = [(doy_end + i) % 365 for i in range(days)]      # 0-based indices of the next window
    prv = [(doy_end - 1 - i) % 365 for i in range(days)]
    annual = raw.sum()
    return {
        "end": end.date().isoformat(), "days": days,
        "value": _r(current, 1),
        "baseline_mean": _r(refs_arr.mean(), 1),
        "ratio": _r(current / refs_arr.mean()) if refs_arr.mean() > 0 else None,
        "percentile": _r(pct),
        "category": ("record" if current > refs_arr.max() else "high" if pct >= 0.9
                     else "low" if pct <= 0.1 else "normal"),
        "outlook_share": _r(raw[nxt].sum() / annual) if annual else None,
        "outlook_trend": ("rising" if raw[nxt].sum() > 1.1 * raw[prv].sum() else
                          "falling" if raw[nxt].sum() < 0.9 * raw[prv].sum() else "steady"),
    }


def monthly_raw(daily: pd.DataFrame) -> list[dict]:
    """Unharmonized monthly cell-days per sensor family (None where it wasn't observing)."""
    m = daily.resample("MS").sum(min_count=1)
    return [{"year": int(i.year), "month": int(i.month),
             "modis": _r(r["MODIS"], 1), "viirs": _r(r["VIIRS"], 1)} for i, r in m.iterrows()]


def annual_totals(daily: pd.DataFrame, harmonized: pd.Series) -> list[dict]:
    frame = daily.assign(HARMONIZED=harmonized)
    grouped = frame.groupby(frame.index.year)
    rows = []
    for year, g in grouped:
        rows.append({
            "year": int(year),
            "complete": bool(len(g) >= 365 and g["HARMONIZED"].notna().all()),
            "modis": _r(g["MODIS"].sum(min_count=1), 1),
            "viirs": _r(g["VIIRS"].sum(min_count=1), 1),
            "harmonized": _r(g["HARMONIZED"].sum(min_count=1), 1),
        })
    return rows
