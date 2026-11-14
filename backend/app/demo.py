"""Synthetic FIRMS-like detections for development and demos.

A latent set of "true" fires is simulated, then observed by each sensor with its
own sensitivity: MODIS misses many small fires, while each VIIRS satellite sees
more of them and splits large fires into several 375 m pixels. This reproduces
the discontinuity the harmonization has to remove. THE DATA IS NOT REAL.
"""
from datetime import date

import numpy as np
import pandas as pd

DEMO_BBOX = (-105.0, 16.0, -95.0, 22.0)
SENSOR_START = {
    "MODIS_TERRA": date(2001, 1, 1),
    "MODIS_AQUA": date(2002, 7, 4),
    "VIIRS_SNPP": date(2012, 1, 20),
    "VIIRS_NOAA20": date(2018, 4, 1),
    "VIIRS_NOAA21": date(2024, 1, 17),
}
# Scripted interannual story so anomalies are visible: (activity factor, peak shift in days)
SPECIAL_YEARS = {2003: (1.8, 0), 2010: (0.4, 10), 2011: (2.1, -5), 2016: (0.6, 0),
                 2017: (1.6, -25), 2021: (1.4, 0), 2024: (2.6, -18)}


def _intensity(days: pd.DatetimeIndex, rng: np.random.Generator) -> np.ndarray:
    doy = days.dayofyear.to_numpy()
    years = days.year.to_numpy()
    out = np.empty(len(days))
    for y in np.unique(years):
        m = years == y
        factor, shift = SPECIAL_YEARS.get(int(y), (float(rng.lognormal(0, 0.3)), int(rng.integers(-8, 9))))
        factor *= 1 + 0.01 * (y - 2001)  # mild trend
        d = doy[m]
        dry_season = np.exp(-0.5 * ((d - (110 + shift)) / 24) ** 2)                 # peak ~20 Apr
        ag_burns = 0.15 * np.exp(-0.5 * (((d - 330 + 182) % 365 - 182) / 18) ** 2)  # ~Nov-Dec, wraps year
        out[m] = factor * dry_season + ag_burns + 0.02
    return out * np.exp(rng.normal(0, 0.35, len(days)))  # weather noise


def generate(end: date, seed: int = 42, fires_at_peak: float = 110.0) -> pd.DataFrame:
    rng = np.random.default_rng(seed)
    days = pd.date_range(SENSOR_START["MODIS_TERRA"], end, freq="D")
    n = rng.poisson(_intensity(days, rng) * fires_at_peak)
    fire_day = np.repeat(days.to_numpy(), n)
    total = len(fire_day)

    west, south, east, north = DEMO_BBOX
    centers = rng.uniform([west + 1, south + 0.7], [east - 1, north - 0.7], size=(7, 2))
    cluster = rng.integers(0, len(centers), total)
    lon = centers[cluster, 0] + rng.normal(0, 0.55, total)
    lat = centers[cluster, 1] + rng.normal(0, 0.4, total)
    scatter = rng.random(total) < 0.2
    lon[scatter] = rng.uniform(west, east, scatter.sum())
    lat[scatter] = rng.uniform(south, north, scatter.sum())
    size = rng.lognormal(-0.6, 1.1, total)  # relative fire size / intensity

    frames = []
    for sensor, first in SENSOR_START.items():
        active = fire_day >= np.datetime64(first)
        if sensor == "VIIRS_SNPP":  # simulated safe-mode outage; NOAA-20 must fill it
            active &= ~((fire_day >= np.datetime64("2022-07-26")) & (fire_day <= np.datetime64("2022-08-17")))
        if sensor.startswith("MODIS"):
            p, pix, jitter = 1 - np.exp(-size / 1.6), 1 + (size > 3) + (size > 8), 0.004
            hours = (10, 22) if sensor == "MODIS_TERRA" else (13, 1)
            if sensor == "MODIS_TERRA":  # orbit drift: later overpass, fewer detections
                p = p * np.where(fire_day >= np.datetime64("2021-01-01"), 0.8, 1.0)
        else:
            p, pix, jitter, hours = 1 - np.exp(-size / 0.35), 1 + np.minimum(rng.poisson(size * 0.9), 7), 0.002, (13, 1)
        seen = active & (rng.random(total) < p)
        idx = np.repeat(np.nonzero(seen)[0], pix[seen])
        k = len(idx)
        conf = np.where(rng.random(k) < 0.1, "l", np.where(size[idx] > 2, "h", "n"))
        hour = rng.choice(hours, k)
        frames.append(pd.DataFrame({
            "sensor": sensor,
            "lat": np.round(lat[idx] + rng.normal(0, jitter, k), 5),
            "lon": np.round(lon[idx] + rng.normal(0, jitter, k), 5),
            "acq_date": pd.to_datetime(fire_day[idx]).date,
            "acq_time": [f"{h:02d}{m:02d}" for h, m in zip(hour, rng.integers(0, 60, k))],
            "conf": conf,
            "frp": np.round(size[idx] * rng.uniform(5, 25, k), 1),
            "daynight": np.where(np.isin(hour, (1, 22)), "N", "D"),
            "type": np.int16(0),
            "source": "DEMO",
        }))

    # A few persistent industrial heat sources (type 2) the pipeline must ignore.
    static = rng.uniform([west, south], [east, north], size=(4, 2))
    sd = days[rng.random(len(days)) < 0.35]
    for i, (x, y) in enumerate(static):
        frames.append(pd.DataFrame({
            "sensor": "MODIS_TERRA", "lat": round(y, 5), "lon": round(x, 5), "acq_date": sd.date,
            "acq_time": f"10{i:02d}", "conf": "h", "frp": 40.0, "daynight": "D",
            "type": np.int16(2), "source": "DEMO",
        }))
    return pd.concat(frames, ignore_index=True)
