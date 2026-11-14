"""NASA FIRMS access: CSV normalization and the Area API client.

API docs: https://firms.modaps.eosdis.nasa.gov/api/area/
Archive downloads (bulk history): https://firms.modaps.eosdis.nasa.gov/download/
"""
import io
import time
from datetime import date, timedelta

import httpx
import numpy as np
import pandas as pd

API_BASE = "https://firms.modaps.eosdis.nasa.gov/api/area/csv"
MAX_DAY_RANGE = 5  # conservative chunk size per API request

# Global near-real-time files from https://firms.modaps.eosdis.nasa.gov/active_fire/
# They need no MAP_KEY. `{period}` is 24h, 48h or 7d.
NRT_FILE_BASE = "https://firms.modaps.eosdis.nasa.gov/data/active_fire"
NRT_FILES = {
    "MODIS": "modis-c6.1/csv/MODIS_C6_1_Global_{period}.csv",
    "VIIRS_SNPP": "suomi-npp-viirs-c2/csv/SUOMI_VIIRS_C2_Global_{period}.csv",
    "VIIRS_NOAA20": "noaa-20-viirs-c2/csv/J1_VIIRS_C2_Global_{period}.csv",
    "VIIRS_NOAA21": "noaa-21-viirs-c2/csv/J2_VIIRS_C2_Global_{period}.csv",
}
NRT_PERIODS = ("24h", "48h", "7d")

# FIRMS source id -> our sensor id
SOURCES = {
    "MODIS_SP": "MODIS",
    "MODIS_NRT": "MODIS",
    "VIIRS_SNPP_SP": "VIIRS_SNPP",
    "VIIRS_SNPP_NRT": "VIIRS_SNPP",
    "VIIRS_NOAA20_SP": "VIIRS_NOAA20",
    "VIIRS_NOAA20_NRT": "VIIRS_NOAA20",
    "VIIRS_NOAA21_NRT": "VIIRS_NOAA21",
}
NRT_SOURCES = [s for s in SOURCES if s.endswith("_NRT")]

_VIIRS_SAT = {"N": "VIIRS_SNPP", "NPP": "VIIRS_SNPP", "SUOMI NPP": "VIIRS_SNPP",
              "N20": "VIIRS_NOAA20", "1": "VIIRS_NOAA20", "NOAA-20": "VIIRS_NOAA20", "J1": "VIIRS_NOAA20",
              "N21": "VIIRS_NOAA21", "2": "VIIRS_NOAA21", "NOAA-21": "VIIRS_NOAA21", "J2": "VIIRS_NOAA21"}


def _modis_conf(values: pd.Series) -> pd.Series:
    pct = pd.to_numeric(values, errors="coerce").fillna(0)
    return pd.Series(np.select([pct >= 80, pct >= 30], ["h", "n"], "l"), index=values.index)


def _viirs_conf(values: pd.Series) -> pd.Series:
    return values.astype(str).str.strip().str.lower().str[0].where(lambda s: s.isin(["l", "n", "h"]), "l")


def normalize(raw: pd.DataFrame, source: str | None = None) -> pd.DataFrame:
    """Map a FIRMS CSV (API, archive or country file) to the store schema.

    `source` pins the sensor when known (API requests); otherwise it is inferred
    from the columns: `instrument` when present (archive files), else the
    brightness column name (`brightness` = MODIS, `bright_ti4` = VIIRS), which is
    all the NRT files carry. The `version` suffix (e.g. 6.1NRT) marks NRT rows.
    """
    if raw.empty:
        return pd.DataFrame(columns=["sensor", "lat", "lon", "acq_date", "acq_time", "conf",
                                     "frp", "daynight", "type", "source"])
    df = raw.rename(columns=str.lower)

    instrument = df.get("instrument", pd.Series("", index=df.index)).astype(str).str.upper()
    sat = df.get("satellite", pd.Series("", index=df.index)).astype(str).str.upper().str.strip()
    if source in SOURCES:
        is_modis = pd.Series(SOURCES[source] == "MODIS", index=df.index)
    elif "instrument" in df:
        is_modis = instrument.str.startswith("MODIS")
    else:
        is_modis = pd.Series("brightness" in df and "bright_ti4" not in df, index=df.index)
    modis_sat = np.where(sat.str.startswith("A"), "MODIS_AQUA", "MODIS_TERRA")  # Terra/T, Aqua/A
    if source in SOURCES and not is_modis.any():
        viirs_sat = pd.Series(SOURCES[source], index=df.index)
    else:
        viirs_sat = sat.map(_VIIRS_SAT).fillna("VIIRS_SNPP")
    sensor = pd.Series(np.where(is_modis, modis_sat, viirs_sat), index=df.index)
    conf = pd.Series("l", index=df.index)
    if "confidence" in df:
        conf[is_modis] = _modis_conf(df.loc[is_modis, "confidence"])
        conf[~is_modis] = _viirs_conf(df.loc[~is_modis, "confidence"])

    out = pd.DataFrame({
        "sensor": sensor,
        "lat": pd.to_numeric(df["latitude"], errors="coerce"),
        "lon": pd.to_numeric(df["longitude"], errors="coerce"),
        "acq_date": pd.to_datetime(df["acq_date"], errors="coerce").dt.date,
        "acq_time": df["acq_time"].astype(str).str.zfill(4),
        "conf": conf,
        "frp": pd.to_numeric(df.get("frp"), errors="coerce"),
        "daynight": df.get("daynight"),
        "type": pd.to_numeric(df["type"], errors="coerce").astype("Int16") if "type" in df else pd.NA,
        "source": _data_kind(df, source),
    })
    return out.dropna(subset=["lat", "lon", "acq_date"])


def _data_kind(df: pd.DataFrame, source: str | None) -> pd.Series | str:
    """'NRT' (provisional) or 'SP' (standard/science-quality) for each row."""
    if source in SOURCES:
        return "NRT" if source.endswith("_NRT") else "SP"
    if "version" in df:
        return pd.Series(np.where(df["version"].astype(str).str.upper().str.contains("NRT"), "NRT", "SP"),
                         index=df.index)
    return "SP"


def download_nrt_files(period: str = "7d", bbox: tuple[float, float, float, float] | None = None,
                       timeout: float = 120.0):
    """Yield (sensor, normalized rows) from the key-free global NRT files, clipped to `bbox`."""
    if period not in NRT_PERIODS:
        raise ValueError(f"period must be one of {NRT_PERIODS}")
    with httpx.Client(timeout=timeout, follow_redirects=True) as http:
        for sensor, path in NRT_FILES.items():
            resp = http.get(f"{NRT_FILE_BASE}/{path.format(period=period)}")
            resp.raise_for_status()
            df = normalize(pd.read_csv(io.StringIO(resp.text)))
            if bbox:
                w, s, e, n = bbox
                df = df[df["lon"].between(w, e) & df["lat"].between(s, n)]
            yield sensor, df


class FirmsClient:
    def __init__(self, map_key: str, timeout: float = 60.0):
        if not map_key:
            raise ValueError("FIRMS_MAP_KEY is not configured (see backend/.env.example)")
        self.map_key = map_key
        self.http = httpx.Client(timeout=timeout)

    def fetch(self, source: str, bbox: tuple[float, float, float, float], start: date, days: int) -> pd.DataFrame:
        area = ",".join(f"{v:g}" for v in bbox)
        url = f"{API_BASE}/{self.map_key}/{source}/{area}/{days}/{start.isoformat()}"
        resp = self.http.get(url)
        resp.raise_for_status()
        text = resp.text
        if not text.strip() or text.lstrip().lower().startswith(("invalid", "error")):
            if text.strip():
                raise RuntimeError(f"FIRMS error for {source}: {text.strip()[:200]}")
            return normalize(pd.DataFrame(), source)
        return normalize(pd.read_csv(io.StringIO(text)), source)

    def fetch_range(self, source: str, bbox, start: date, end: date, pause: float = 0.5):
        """Yield normalized chunks covering [start, end], MAX_DAY_RANGE days at a time."""
        day = start
        while day <= end:
            days = min(MAX_DAY_RANGE, (end - day).days + 1)
            yield day, self.fetch(source, bbox, day, days)
            day += timedelta(days=days)
            time.sleep(pause)  # stay well under the 5000 transactions / 10 min quota
