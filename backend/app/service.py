"""Query the store and run the harmonization + calendar pipeline for an area of interest."""
from datetime import date
from functools import lru_cache

import pandas as pd

from . import analysis, harmonize, store
from .config import (DEFAULT_CALIBRATION_YEARS, DEFAULT_CELL_DEG, FAMILY_PRIORITY, FAMILY_START,
                     SENSOR_FAMILY)

CONF_LEVELS = {"l": ("l", "n", "h"), "n": ("n", "h"), "h": ("h",)}

_FAMILY_SQL = "CASE WHEN sensor LIKE 'MODIS%' THEN 'MODIS' ELSE 'VIIRS' END"
_BBOX_SQL = "lon BETWEEN ? AND ? AND lat BETWEEN ? AND ?"


def _bbox_params(bbox):
    west, south, east, north = bbox
    return [west, east, south, north]


def coverage(dataset: str) -> dict[str, tuple[date, date]]:
    """Observation period per family, from the whole dataset (not just the AOI):
    a day with no fires inside the AOI is a real zero, not a gap."""
    with store.connect(dataset) as con:
        rows = con.execute(
            f"SELECT {_FAMILY_SQL} AS family, min(acq_date), max(acq_date) FROM detections GROUP BY family"
        ).fetchall()
    return {fam: (max(lo, FAMILY_START[fam]), hi) for fam, lo, hi in rows}


def available_days(dataset: str) -> pd.DataFrame:
    """Days on which each satellite delivered any detection in the dataset."""
    with store.connect(dataset) as con:
        return con.execute("SELECT DISTINCT sensor, acq_date FROM detections").df()


def cell_day_counts(dataset: str, bbox, min_conf: str, cell_deg: float) -> pd.DataFrame:
    """Unique (grid cell, day) pairs with at least one qualifying detection, per satellite."""
    confs = CONF_LEVELS[min_conf]
    sql = f"""
        SELECT sensor, acq_date, count(*) AS n FROM (
            SELECT DISTINCT sensor, acq_date,
                   CAST(floor(lat / ?) AS BIGINT) AS ci, CAST(floor(lon / ?) AS BIGINT) AS cj
            FROM detections
            WHERE {_BBOX_SQL}
              AND conf IN ({",".join("?" * len(confs))})
              AND (type IS NULL OR type = 0)   -- drop volcanoes, static industrial sources, offshore
        ) GROUP BY sensor, acq_date
    """
    with store.connect(dataset) as con:
        return con.execute(sql, [cell_deg, cell_deg, *_bbox_params(bbox), *confs]).df()


def detections_by_year(dataset: str, bbox, min_conf: str) -> dict[str, int]:
    """Qualifying hotspot detections (all satellites) per year inside the AOI."""
    confs = CONF_LEVELS[min_conf]
    with store.connect(dataset) as con:
        rows = con.execute(
            f"""SELECT year(acq_date), count(*) FROM detections
                WHERE {_BBOX_SQL} AND conf IN ({",".join("?" * len(confs))}) AND (type IS NULL OR type = 0)
                GROUP BY 1 ORDER BY 1""", [*_bbox_params(bbox), *confs]).fetchall()
    return {str(y): n for y, n in rows}


def raw_counts(dataset: str, bbox) -> dict[str, int]:
    with store.connect(dataset) as con:
        rows = con.execute(
            f"SELECT sensor, count(*) FROM detections WHERE {_BBOX_SQL} GROUP BY sensor",
            _bbox_params(bbox)).fetchall()
    return {s: n for s, n in rows}


def _db_version(dataset: str) -> float:
    path = store.db_path(dataset)
    return path.stat().st_mtime if path.exists() else 0.0


def calendar(dataset: str, bbox, reference: str = "VIIRS", min_conf: str = "n",
             baseline: tuple[int, int] | None = None, cell_deg: float = DEFAULT_CELL_DEG,
             calibration_years: tuple[int, int] = DEFAULT_CALIBRATION_YEARS) -> dict:
    return _calendar_cached(dataset, tuple(round(v, 4) for v in bbox), reference, min_conf,
                            baseline, cell_deg, calibration_years, _db_version(dataset))


@lru_cache(maxsize=64)
def _calendar_cached(dataset, bbox, reference, min_conf, baseline, cell_deg, calibration_years, _version):
    cov = coverage(dataset)
    if not cov:
        raise LookupError("dataset is empty")
    start = date(min(lo for lo, _ in cov.values()).year, 1, 1)
    end = max(hi for _, hi in cov.values())

    counts = harmonize.primary_satellite_counts(
        cell_day_counts(dataset, bbox, min_conf, cell_deg), available_days(dataset), FAMILY_PRIORITY)
    daily = harmonize.build_daily(counts, start, end, cov)
    cal = harmonize.calibrate(daily, calibration_years)
    h = harmonize.harmonize(daily, cal, reference)
    values = h["value"]

    complete = analysis.complete_years(analysis.year_matrix(values))
    lo, hi = baseline or (min(complete, default=0), max(complete, default=0))
    base_years = [y for y in complete if lo <= y <= hi]
    notes = list(cal.notes)
    if len(base_years) < 3:
        notes.append("Baseline has fewer than 3 complete years; anomalies are not computed.")

    result = {
        "query": {"bbox": list(bbox), "reference": reference, "min_conf": min_conf,
                  "cell_deg": cell_deg, "dataset": dataset},
        "unit": f"{reference}-equivalent fire cell-days ({cell_deg}° grid)",
        "coverage": {f: [lo.isoformat(), hi.isoformat()] for f, (lo, hi) in cov.items()},
        "raw_detections": raw_counts(dataset, bbox),
        "detections_by_year": detections_by_year(dataset, bbox, min_conf),
        "calibration": {**cal.as_dict(), "years": list(calibration_years)},
        "satellite_days": {s: int(n) for s, n in counts["sensor"].value_counts().items()},
        "years": {"complete": complete, "baseline": base_years},
        "daily": {
            "start": start.isoformat(),
            "value": [None if pd.isna(v) else round(float(v), 2) for v in values],
            "flag": "".join(f[0] for f in h["flag"]),  # o=observed, c=converted, m=missing
        },
        "annual": analysis.annual_totals(daily, values),
        "monthly_raw": analysis.monthly_raw(daily),
        "notes": notes,
    }
    if len(base_years) >= 3:
        clim = analysis.climatology(values, base_years)
        monthly = analysis.monthly_table(values, base_years)
        start_month = analysis.season_start_month(monthly, base_years)
        result.update({
            "climatology": {k: v for k, v in clim.items() if k != "raw_mean"},
            "monthly": monthly,
            "season": analysis.climatological_season(clim, start_month),
            "seasons": analysis.seasons(values, start_month),
            "recent": analysis.recent_conditions(values, clim, base_years),
        })
    else:
        result["monthly"] = analysis.monthly_table(values, [])
    return result


def hotspots(dataset: str, bbox, start: date, end: date, min_conf: str = "n", limit: int = 5000) -> dict:
    confs = CONF_LEVELS[min_conf]
    sql = f"""
        SELECT lon, lat, acq_date, sensor, frp FROM detections
        WHERE {_BBOX_SQL} AND acq_date BETWEEN ? AND ?
          AND conf IN ({",".join("?" * len(confs))}) AND (type IS NULL OR type = 0)
    """
    with store.connect(dataset) as con:
        total = con.execute(f"SELECT count(*) FROM ({sql})", [*_bbox_params(bbox), start, end, *confs]).fetchone()[0]
        df = con.execute(f"{sql} ORDER BY hash(lon, lat, acq_date) LIMIT ?",
                         [*_bbox_params(bbox), start, end, *confs, limit]).df()
    return {
        "total": int(total),
        "returned": len(df),
        "points": [[round(r.lon, 4), round(r.lat, 4), str(r.acq_date)[:10], SENSOR_FAMILY[r.sensor],
                    None if pd.isna(r.frp) else round(float(r.frp), 1)] for r in df.itertuples()],
    }
