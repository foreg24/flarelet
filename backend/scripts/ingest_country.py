"""Download FIRMS' yearly country files (no MAP_KEY needed) and load them into the 'real' dataset.

    uv run python -m scripts.ingest_country Colombia Brazil Australia Mexico United_States
    uv run python -m scripts.ingest_country Colombia --start 2015 --end 2020 --sensors modis

Files come from https://firms.modaps.eosdis.nasa.gov/country/ (standard processing,
MODIS C6.1 from 2000 and VIIRS S-NPP from 2012) and are cached in data/raw/ so a
rerun skips the download. VIIRS NOAA-20 is left out: the harmonization uses one
satellite per family per day and S-NPP covers the whole VIIRS record.
Stop the API server first (DuckDB allows one writer).
"""
import argparse
import time
from datetime import date
from pathlib import Path

import httpx
import pandas as pd

from app import firms, store
from app.config import DATA_DIR

BASE = "https://firms.modaps.eosdis.nasa.gov/data/country"
SENSORS = {"modis": 2000, "viirs-snpp": 2012}  # folder name -> first year available
RAW_DIR = DATA_DIR / "raw"


def download(http: httpx.Client, sensor: str, year: int, country: str, tries: int = 4) -> Path | None:
    for attempt in range(1, tries + 1):
        try:
            return _download(http, sensor, year, country)
        except httpx.TransportError as exc:  # NASA sometimes drops long downloads
            if attempt == tries:
                raise
            print(f"{country} {sensor} {year}: {exc}; retrying ({attempt}/{tries - 1})", flush=True)
            time.sleep(10 * attempt)


def _download(http: httpx.Client, sensor: str, year: int, country: str) -> Path | None:
    name = f"{sensor}_{year}_{country}.csv"
    path = RAW_DIR / name
    if path.exists():
        return path
    with http.stream("GET", f"{BASE}/{sensor}/{year}/{name}") as resp:
        if resp.status_code == 404:
            return None
        resp.raise_for_status()
        tmp = path.with_suffix(".part")
        with tmp.open("wb") as fh:
            for block in resp.iter_bytes(1 << 20):
                fh.write(block)
    tmp.replace(path)
    return path


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("countries", nargs="+", help="FIRMS country names, e.g. Colombia United_States")
    ap.add_argument("--start", type=int, default=2000)
    ap.add_argument("--end", type=int, default=date.today().year - 1)
    ap.add_argument("--sensors", nargs="+", choices=list(SENSORS), default=list(SENSORS))
    args = ap.parse_args()
    RAW_DIR.mkdir(parents=True, exist_ok=True)
    with httpx.Client(timeout=600, follow_redirects=True) as http:
        for country in args.countries:
            for sensor in args.sensors:
                for year in range(max(args.start, SENSORS[sensor]), args.end + 1):
                    path = download(http, sensor, year, country)
                    if path is None:
                        print(f"{country} {sensor} {year}: not published", flush=True)
                        continue
                    total = sum(store.insert("real", firms.normalize(chunk))
                                for chunk in pd.read_csv(path, chunksize=500_000, low_memory=False))
                    print(f"{country} {sensor} {year}: {total:,} new rows", flush=True)
