"""Burning-activity forecast on a coarse harmonized grid.

The calendar answers "what is normal here?"; this module answers "what comes next?".
For every tile of a coarse grid (default 0.5°) it predicts harmonized fire
cell-days 1-3 months ahead, and the probability that the month will be above
its normal (median of previous years).

Harmonization is what makes the model trainable: without it the 2012 jump from
MODIS to VIIRS would look like a real increase in burning. The grid uses the same
recipe as the calendar (0.01° cell-days, one satellite per family per day,
monthly MODIS/VIIRS ratio on 2012-2019), with the ratio estimated per tile and
shrunk toward the all-tiles ratio of that calendar month.

The model is LightGBM over: recent activity (lags), last-3-month anomaly, the
tile's climatology for the target month, seasonality, location, ENSO (ONI) and observed
weather (NOAA PSL rainfall and temperature anomalies over 1-6 months, and how dry the target
month usually is). It is evaluated on years it never saw, against the climatology forecast.
Weather leaves per-tile error about the same but helps the regional totals follow unusual
months (anomaly correlation 0.50 -> 0.61 at 1 month, 0.09 -> 0.24 at 2 months; held-out 2022+).
"""
from __future__ import annotations

import io
import json
from datetime import date
from pathlib import Path

import httpx
import numpy as np
import pandas as pd

from . import store
from .config import DATA_DIR, DEFAULT_CALIBRATION_YEARS, DEFAULT_CELL_DEG, FAMILY_PRIORITY

TILE_DEG = 0.5
HORIZONS = (1, 2, 3)
MIN_OBS_DAYS = 20          # a family must observe this many days for a month to count
PRIOR_STRENGTH = 50.0      # VIIRS cell-days of the all-tiles ratio added to each tile's ratio
MIN_TILE_ACTIVITY = 20.0   # tiles with less total activity are left out of the model
MIN_TILE_YEARS = 5         # ...and so are tiles that burned in fewer distinct years
FORECAST_DIR = DATA_DIR / "forecast"
ONI_URL = "https://www.cpc.ncep.noaa.gov/data/indices/oni.ascii.txt"
ONI_SEASONS = ["DJF", "JFM", "FMA", "MAM", "AMJ", "MJJ", "JJA", "JAS", "ASO", "SON", "OND", "NDJ"]

FEATURES = ["h", "lat", "lon", "msin", "mcos", "lag1", "lag2", "lag3", "lag_seasonal",
            "clim", "clim_sd", "anom3", "oni"]


# ---------------------------------------------------------------- grid ---

def monthly_grid(dataset: str = "real", tile_deg: float = TILE_DEG, cell_deg: float = DEFAULT_CELL_DEG,
                 confs: tuple[str, ...] = ("n", "h")) -> pd.DataFrame:
    """Fire cell-days per tile, month and family, one satellite per family and day,
    rescaled to the full month when a family missed a few days.
    Returns ti, tj, month, MODIS, VIIRS (NaN where the family was not observing)."""
    ranks = " ".join(f"WHEN '{s}' THEN {i}" for sats in FAMILY_PRIORITY.values() for i, s in enumerate(sats))
    sql = f"""
        WITH avail AS (
            SELECT DISTINCT sensor, acq_date,
                   CASE WHEN sensor LIKE 'MODIS%' THEN 'MODIS' ELSE 'VIIRS' END AS fam,
                   CASE sensor {ranks} END AS rnk
            FROM detections
        ), chosen AS (
            SELECT fam, acq_date, arg_min(sensor, rnk) AS sensor FROM avail GROUP BY fam, acq_date
        ), cells AS (
            SELECT DISTINCT d.sensor, d.acq_date,
                   CAST(floor(d.lat / ?) AS BIGINT) AS ci, CAST(floor(d.lon / ?) AS BIGINT) AS cj,
                   CAST(floor(d.lat / ?) AS INTEGER) AS ti, CAST(floor(d.lon / ?) AS INTEGER) AS tj
            FROM detections d
            WHERE d.conf IN ({",".join("?" * len(confs))}) AND (d.type IS NULL OR d.type = 0)
        )
        SELECT c.fam, cl.ti, cl.tj, date_trunc('month', cl.acq_date) AS month, count(*) AS n
        FROM cells cl JOIN chosen c ON c.sensor = cl.sensor AND c.acq_date = cl.acq_date
        GROUP BY ALL
    """
    with store.connect(dataset) as con:
        df = con.execute(sql, [cell_deg, cell_deg, tile_deg, tile_deg, *confs]).df()
        obs = con.execute(f"""
            WITH avail AS (
                SELECT DISTINCT acq_date, CASE WHEN sensor LIKE 'MODIS%' THEN 'MODIS' ELSE 'VIIRS' END AS fam
                FROM detections)
            SELECT fam, date_trunc('month', acq_date) AS month, count(*) AS days FROM avail GROUP BY ALL
        """).df()
    df["month"] = pd.to_datetime(df["month"])
    obs["month"] = pd.to_datetime(obs["month"])
    df = df.merge(obs, on=["fam", "month"])
    df["n"] = df["n"] * df["month"].dt.days_in_month / df["days"]
    wide = df.pivot_table(index=["ti", "tj", "month"], columns="fam", values="n", aggfunc="sum")
    wide = wide.reindex(columns=["MODIS", "VIIRS"]).reset_index()

    # Full panel: every active tile x every month; 0 where the family observed but saw nothing.
    months = pd.date_range(obs["month"].min(), obs["month"].max(), freq="MS")
    tiles = wide[["ti", "tj"]].drop_duplicates()
    panel = tiles.merge(pd.DataFrame({"month": months}), how="cross")
    panel = panel.merge(wide, on=["ti", "tj", "month"], how="left")
    good = obs[obs["days"] >= MIN_OBS_DAYS]
    for fam in ("MODIS", "VIIRS"):
        observed = panel["month"].isin(good.loc[good["fam"] == fam, "month"])
        panel[fam] = panel[fam].fillna(0.0).where(observed)
    return panel


def harmonize_grid(panel: pd.DataFrame, years: tuple[int, int] = DEFAULT_CALIBRATION_YEARS) -> tuple[pd.DataFrame, dict]:
    """Add `value` (VIIRS-equivalent cell-days) and `raw` (naive MODIS-then-VIIRS series)."""
    overlap = panel.dropna(subset=["MODIS", "VIIRS"])
    overlap = overlap[overlap["month"].dt.year.between(*years)]
    moy = overlap["month"].dt.month
    glob = overlap.groupby(moy)[["MODIS", "VIIRS"]].sum()
    k_glob = (glob["MODIS"] / glob["VIIRS"]).replace([np.inf, 0], np.nan).fillna(1.0)

    tile_tot = overlap.groupby(["ti", "tj", moy.rename("moy")])[["MODIS", "VIIRS"]].sum().reset_index()
    tile_tot["k"] = ((tile_tot["MODIS"] + PRIOR_STRENGTH * tile_tot["moy"].map(k_glob))
                     / (tile_tot["VIIRS"] + PRIOR_STRENGTH))

    out = panel.copy()
    out["moy"] = out["month"].dt.month
    out = out.merge(tile_tot[["ti", "tj", "moy", "k"]], on=["ti", "tj", "moy"], how="left")
    out["k"] = out["k"].fillna(out["moy"].map(k_glob))
    out["value"] = out["VIIRS"].where(out["VIIRS"].notna(), out["MODIS"] / out["k"])
    out["raw"] = out["VIIRS"].where(out["VIIRS"].notna(), out["MODIS"])
    info = {"k_by_month": {int(m): round(float(v), 4) for m, v in k_glob.items()},
            "calibration_years": list(years)}
    return out.drop(columns=["moy"]), info


# ------------------------------------------------------------- features ---

def load_oni(cache: Path = DATA_DIR / "raw" / "oni.txt") -> pd.Series:
    """Oceanic Niño Index by month (centered 3-month season), from NOAA CPC."""
    if not cache.exists():
        cache.parent.mkdir(parents=True, exist_ok=True)
        cache.write_text(httpx.get(ONI_URL, timeout=60, follow_redirects=True).text)
    df = pd.read_csv(io.StringIO(cache.read_text()), sep=r"\s+")
    df["month"] = pd.to_datetime(dict(year=df["YR"], month=df["SEAS"].map(ONI_SEASONS.index) + 1, day=1))
    return df.set_index("month")["ANOM"].astype(float)


WEATHER_DIR = DATA_DIR / "raw" / "weather"
WEATHER_FILES = {   # NOAA PSL monthly land grids at 0.5°, same tiles as the model
    "prcp": ("precip.mon.mean.0.5x0.5.nc", "precip",
             "https://downloads.psl.noaa.gov/Datasets/precl/0.5deg/precip.mon.mean.0.5x0.5.nc"),   # PREC/L, mm/day
    "tair": ("air.mon.mean.nc", "air", "https://downloads.psl.noaa.gov/Datasets/ghcncams/air.mon.mean.nc"),  # GHCN-CAMS, K
}
WEATHER_BASE = ("2001-01-01", "2020-12-01")   # fixed normal period for anomalies
WEATHER_FEATURES = ["prcp_anom1", "prcp_anom3", "prcp_anom6", "tair_anom1", "tair_anom3", "prcp_clim_target"]


def load_weather(tiles: pd.DataFrame, start: str = "1999-07-01") -> pd.DataFrame:
    """Monthly precipitation and air temperature for each tile (ti, tj), from NOAA PSL
    (PREC/L and GHCN-CAMS, both on the same 0.5° grid as the tiles).
    Training-only dependency: `uv run --with xarray --with netCDF4 ...`."""
    import xarray as xr

    lat_c = (tiles["ti"].to_numpy() + 0.5) * TILE_DEG
    lon_c = ((tiles["tj"].to_numpy() + 0.5) * TILE_DEG) % 360
    out = None
    for name, (fname, var, url) in WEATHER_FILES.items():
        path = WEATHER_DIR / fname
        if not path.exists():
            path.parent.mkdir(parents=True, exist_ok=True)
            with httpx.stream("GET", url, timeout=600, follow_redirects=True) as r, open(path, "wb") as f:
                for chunk in r.iter_bytes(1 << 20):
                    f.write(chunk)
        # Read the whole grid for the period once (a few hundred MB), then pick tiles with numpy:
        # point-by-point selection straight from the compressed file is far too slow.
        with xr.open_dataset(path) as ds:
            da = ds[var].sel(time=slice(start, None))
            arr = da.values.astype("float32")
            lats, lons, times = da["lat"].values, da["lon"].values, da["time"].values
        ii = np.abs(lats[None, :] - lat_c[:, None]).argmin(axis=1)
        jj = np.abs(lons[None, :] - lon_c[:, None]).argmin(axis=1)
        vals = arr[:, ii, jj]
        del arr
        df = pd.DataFrame(vals, index=pd.to_datetime(times), columns=pd.MultiIndex.from_frame(tiles[["ti", "tj"]]))
        df.index.name = "month"
        long = df.stack(["ti", "tj"], future_stack=True).rename(name).reset_index()
        out = long if out is None else out.merge(long, on=["month", "ti", "tj"], how="outer")
    out["month"] = out["month"].dt.to_period("M").dt.to_timestamp()
    return out


def weather_features(w: pd.DataFrame) -> tuple[pd.DataFrame, pd.DataFrame]:
    """Anomalies known at the end of each issue month (last 1, 3 and 6 months), and each tile's normal
    precipitation by calendar month (how dry the target month usually is). The latest month or two may not
    be published yet: the last available value is carried forward up to 2 months."""
    w = w.sort_values(["ti", "tj", "month"]).copy()
    full = pd.date_range(w["month"].min(), w["month"].max() + pd.DateOffset(months=2), freq="MS")
    panel = w[["ti", "tj"]].drop_duplicates().merge(pd.DataFrame({"month": full}), how="cross")
    w = panel.merge(w, on=["ti", "tj", "month"], how="left").sort_values(["ti", "tj", "month"]).reset_index(drop=True)
    w[["prcp", "tair"]] = w.groupby(["ti", "tj"])[["prcp", "tair"]].ffill(limit=2)
    w["moy"] = w["month"].dt.month
    base = w[w["month"].between(*WEATHER_BASE)]
    clim = base.groupby(["ti", "tj", "moy"])[["prcp", "tair"]].mean().rename(columns={"prcp": "p_clim", "tair": "t_clim"}).reset_index()
    w = w.merge(clim, on=["ti", "tj", "moy"], how="left")
    by = w.groupby(["ti", "tj"])
    roll = lambda col, n: by[col].rolling(n, min_periods=n).mean().reset_index(level=[0, 1], drop=True)
    p3, c3, p6, c6 = roll("prcp", 3), roll("p_clim", 3), roll("prcp", 6), roll("p_clim", 6)
    eps = 0.05   # mm/day, keeps dry months finite
    w["prcp_anom1"] = np.log((w["prcp"] + eps) / (w["p_clim"] + eps))
    w["prcp_anom3"] = np.log((p3 + eps) / (c3 + eps))
    w["prcp_anom6"] = np.log((p6 + eps) / (c6 + eps))
    w["tair_anom1"] = w["tair"] - w["t_clim"]
    w["tair_anom3"] = roll("tair", 3) - roll("t_clim", 3)
    issue = w[["ti", "tj", "month", "prcp_anom1", "prcp_anom3", "prcp_anom6", "tair_anom1", "tair_anom3"]]
    target = clim.assign(prcp_clim_target=np.log(clim["p_clim"] + eps))[["ti", "tj", "moy", "prcp_clim_target"]]
    return issue, target


def build_features(grid: pd.DataFrame, oni: pd.Series | None = None, weather: pd.DataFrame | None = None) -> pd.DataFrame:
    """One row per (tile, issue month t, horizon h): features known at the end of t,
    target = log1p(value) at t + h. Rows without a known target are kept (future)."""
    g = grid[["ti", "tj", "month", "value"]].copy()
    # Keep tiles that burn regularly; a few days of recent global NRT data are not a history.
    total = g.groupby(["ti", "tj"])["value"].sum()
    years = g[g["value"] > 0].groupby(["ti", "tj"])["month"].apply(lambda m: m.dt.year.nunique())
    years = years.reindex(total.index, fill_value=0)
    active = total[(total >= MIN_TILE_ACTIVITY) & (years >= MIN_TILE_YEARS)].index
    g = g.set_index(["ti", "tj"]).loc[active].reset_index()
    g["y"] = np.log1p(g["value"])
    g = g.sort_values(["ti", "tj", "month"])
    by_tile = g.groupby(["ti", "tj"])["y"]

    g["lag1"], g["lag2"], g["lag3"] = g["y"], by_tile.shift(1), by_tile.shift(2)
    # Climatology of each calendar month from strictly earlier years (no look-ahead):
    # mean and spread of log1p(value), i.e. a geometric mean that is robust to rare huge years.
    g["moy"] = g["month"].dt.month
    by_moy = g.groupby(["ti", "tj", "moy"])["y"]
    n = by_moy.cumcount().replace(0, np.nan)
    g["clim_m"] = (by_moy.cumsum() - g["y"]) / n
    sq = g["y"] ** 2
    var = (sq.groupby([g["ti"], g["tj"], g["moy"]]).cumsum() - sq) / n - g["clim_m"] ** 2
    g["sd_m"] = np.sqrt(var.clip(lower=0)).where(n >= 2)
    g["anom"] = g["y"] - g["clim_m"]
    g["anom3"] = (g.groupby(["ti", "tj"])["anom"].rolling(3, min_periods=2).mean()
                  .reset_index(level=[0, 1], drop=True))

    tgt = g[["ti", "tj", "month", "y", "value", "clim_m", "sd_m"]].rename(
        columns={"month": "target_month", "y": "target", "value": "target_value"})
    seasonal = g[["ti", "tj", "month", "y"]].rename(columns={"month": "target_month", "y": "lag_seasonal"})
    seasonal["target_month"] = seasonal["target_month"] + pd.DateOffset(months=12)
    # Future target months (beyond the data) take the tile's climatology from all years.
    last = g.groupby(["ti", "tj", "moy"])["y"].agg(clim_last="mean", sd_last="std").reset_index()

    rows = []
    for h in HORIZONS:
        f = g[["ti", "tj", "month", "lag1", "lag2", "lag3", "anom3"]].copy()
        f["h"] = h
        f["target_month"] = f["month"] + pd.DateOffset(months=h)
        f["moy"] = f["target_month"].dt.month
        f = (f.merge(tgt, on=["ti", "tj", "target_month"], how="left")
              .merge(seasonal, on=["ti", "tj", "target_month"], how="left")
              .merge(last, on=["ti", "tj", "moy"], how="left"))
        rows.append(f)
    feat = pd.concat(rows, ignore_index=True)
    future = feat["target"].isna()
    feat.loc[future, "clim_m"] = feat.loc[future, "clim_m"].fillna(feat.loc[future, "clim_last"])
    feat.loc[future, "sd_m"] = feat.loc[future, "sd_m"].fillna(feat.loc[future, "sd_last"])
    feat = feat.rename(columns={"clim_m": "clim", "sd_m": "clim_sd"})
    feat["msin"] = np.sin(2 * np.pi * feat["moy"] / 12)
    feat["mcos"] = np.cos(2 * np.pi * feat["moy"] / 12)
    feat["lat"] = (feat["ti"] + 0.5) * TILE_DEG
    feat["lon"] = (feat["tj"] + 0.5) * TILE_DEG
    feat["oni"] = feat["month"].map(oni) if oni is not None else np.nan
    if weather is not None:
        issue, target = weather_features(weather)
        feat = feat.merge(issue, on=["ti", "tj", "month"], how="left").merge(target, on=["ti", "tj", "moy"], how="left")
    # "Above normal" = above the tile's typical (geometric-mean) level for that calendar month.
    feat["above"] = (feat["target"] > feat["clim"]).astype(float).where(feat["target"].notna())
    return feat.drop(columns=["clim_last", "sd_last"])


# ---------------------------------------------------------- model + eval ---

def train_and_evaluate(feat: pd.DataFrame, test_from: str = "2022-01-01") -> tuple[dict, pd.DataFrame]:
    """Fit on issue months before `test_from`, score on the rest, then refit on everything.
    Returns metrics and the forecast for the latest issue month."""
    import lightgbm as lgb

    cols = FEATURES + [c for c in WEATHER_FEATURES if c in feat.columns]
    known = feat.dropna(subset=["target", "clim", "lag1"])
    known = known[known["month"] >= "2002-01-01"]  # first year only feeds the climatology
    split = pd.Timestamp(test_from)
    train, test = known[known["month"] < split], known[known["month"] >= split]
    params = dict(learning_rate=0.05, num_leaves=63, min_data_in_leaf=100, bagging_fraction=0.8,
                  bagging_freq=1, feature_fraction=0.9, verbose=-1)

    def fit(rows):
        reg = lgb.train({**params, "objective": "regression_l1"},
                        lgb.Dataset(rows[cols], rows["target"]), num_boost_round=400)
        clf = lgb.train({**params, "objective": "binary"},
                        lgb.Dataset(rows[cols], rows["above"]), num_boost_round=400)
        return reg, clf

    reg, clf = fit(train)
    metrics = {"test_from": test_from, "train_rows": len(train), "test_rows": len(test),
               "tiles": int(known[["ti", "tj"]].drop_duplicates().shape[0]), "by_horizon": {}}
    pred = reg.predict(test[cols])
    prob = clf.predict(test[cols])
    for h in HORIZONS:
        m = (test["h"] == h).to_numpy()
        y, p, c = test["target"].to_numpy()[m], pred[m], test["clim"].to_numpy()[m]
        mae, mae_clim = np.abs(y - p).mean(), np.abs(y - c).mean()
        a = test["above"].to_numpy()[m]
        brier, brier_clim = np.mean((prob[m] - a) ** 2), np.mean((train["above"].mean() - a) ** 2)
        # Monthly totals over all tiles: does the model catch unusual months?
        t = test.loc[m, ["target_month"]].assign(obs=np.expm1(y), mod=np.expm1(p), cli=np.expm1(c))
        tot = t.groupby("target_month")[["obs", "mod", "cli"]].sum()
        anom_obs, anom_mod = tot["obs"] - tot["cli"], tot["mod"] - tot["cli"]
        metrics["by_horizon"][str(h)] = {
            "mae_log": round(float(mae), 4), "mae_log_climatology": round(float(mae_clim), 4),
            "skill_vs_climatology": round(float(1 - mae / mae_clim), 3),
            "brier": round(float(brier), 4), "brier_climatology": round(float(brier_clim), 4),
            "brier_skill": round(float(1 - brier / brier_clim), 3),
            "anomaly_corr_total": round(float(np.corrcoef(anom_obs, anom_mod)[0, 1]), 3),
        }

    # Refit on all known rows and forecast from the latest issue month.
    reg, clf = fit(known)
    latest = feat.loc[feat["lag1"].notna(), "month"].max()  # last month with data
    fut = feat[(feat["month"] == latest) & feat["lag1"].notna()].copy()
    fut["expected"] = np.expm1(reg.predict(fut[cols])).clip(min=0)
    fut["p_above"] = clf.predict(fut[cols])
    fut["normal_value"] = np.expm1(fut["clim"])
    metrics["issued"] = latest.strftime("%Y-%m")
    metrics["importance"] = dict(sorted(
        {f: int(v) for f, v in zip(cols, reg.feature_importance("gain"))}.items(),
        key=lambda kv: -kv[1]))
    out = fut[["ti", "tj", "lat", "lon", "h", "target_month", "expected", "normal_value", "p_above"]]
    return metrics, out.reset_index(drop=True)


def save(grid: pd.DataFrame, forecast: pd.DataFrame, metrics: dict, info: dict, out_dir: Path = FORECAST_DIR):
    out_dir.mkdir(parents=True, exist_ok=True)
    grid[["ti", "tj", "month", "value", "raw", "MODIS", "VIIRS"]].to_parquet(out_dir / "grid.parquet", index=False)
    forecast.to_parquet(out_dir / "forecast.parquet", index=False)
    (out_dir / "metrics.json").write_text(json.dumps({**metrics, **info, "tile_deg": TILE_DEG,
                                                      "built": date.today().isoformat()}, indent=2))


# ----------------------------------------------------------------- query ---

def _load():
    f = FORECAST_DIR / "forecast.parquet"
    if not f.exists():
        raise FileNotFoundError(f)
    return pd.read_parquet(f), json.loads((FORECAST_DIR / "metrics.json").read_text())


def for_bbox(bbox) -> dict:
    """Forecast for the tiles whose centre lies in the bbox, plus the per-tile map layer."""
    west, south, east, north = bbox
    fc, metrics = _load()
    sel = fc[fc["lon"].between(west, east) & fc["lat"].between(south, north)]
    horizons = []
    for h, d in sel.groupby("h"):
        exp, norm = float(d["expected"].sum()), float(d["normal_value"].sum())
        w = d["normal_value"] + d["expected"] + 1e-9
        horizons.append({
            "h": int(h), "month": d["target_month"].iloc[0].strftime("%Y-%m"),
            "expected": round(exp, 1), "normal": round(norm, 1),
            "ratio": round(exp / norm, 2) if norm > 0 else None,
            "p_above": round(float((d["p_above"] * w).sum() / w.sum()), 3),
        })
    tiles = sel.pivot_table(index=["lon", "lat"], columns="h", values="p_above").reset_index()
    # Next month's expected and normal activity per tile, for ranking the tiles that matter most.
    nxt = sel[sel["h"] == min(HORIZONS)].set_index(["lon", "lat"])[["expected", "normal_value"]]
    tiles = tiles.join(nxt, on=["lon", "lat"])
    return {
        "issued": metrics["issued"], "tile_deg": metrics["tile_deg"], "tiles_in_aoi": len(tiles), "weather": bool(metrics.get("weather")),
        "horizons": horizons,
        # [lon, lat, p_above h1..h3, expected h1, normal h1]
        "tiles": [[r[0], r[1], *[round(float(v), 3) for v in r[2:2 + len(HORIZONS)]],
                   round(float(r[-2]), 1), round(float(r[-1]), 1)] for r in tiles.itertuples(index=False)],
        "skill": metrics["by_horizon"],
    }
