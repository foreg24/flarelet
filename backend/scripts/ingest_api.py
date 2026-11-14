"""Download detections for an area from the FIRMS Area API into the 'real' dataset.

    uv run python -m scripts.ingest_api --bbox -105 16 -95 22 --start 2024-01-01 --end 2024-12-31 \
        --sources MODIS_SP VIIRS_SNPP_SP VIIRS_NOAA20_SP

The API serves at most a few days per request (and ~5000 requests / 10 min per
key), so multi-year history is faster through the archive download + ingest_csv.py.
"""
import argparse
from datetime import date

import pandas as pd

from app import firms, store
from app.config import FIRMS_MAP_KEY

if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--bbox", nargs=4, type=float, required=True, metavar=("W", "S", "E", "N"))
    ap.add_argument("--start", type=date.fromisoformat, required=True)
    ap.add_argument("--end", type=date.fromisoformat, default=date.today())
    ap.add_argument("--sources", nargs="+", default=firms.NRT_SOURCES, choices=list(firms.SOURCES))
    args = ap.parse_args()

    client = firms.FirmsClient(FIRMS_MAP_KEY)
    for source in args.sources:
        # One write per source: every write reopens the (large) database, so per-request writes are slow.
        batch, fetched = [], 0
        for day, chunk in client.fetch_range(source, tuple(args.bbox), args.start, args.end):
            batch.append(chunk)
            fetched += len(chunk)
            print(f"\r{source} {day} {fetched:,} downloaded", end="", flush=True)
        n = store.insert("real", pd.concat(batch, ignore_index=True)) if batch else 0
        print(f", {n:,} new")
