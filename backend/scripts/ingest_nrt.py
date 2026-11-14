"""Download FIRMS' global near-real-time files (no MAP_KEY needed) into the 'real' dataset.

    uv run python -m scripts.ingest_nrt                    # last 7 days, whole globe
    uv run python -m scripts.ingest_nrt --period 24h --bbox -118 14 -86 33

Run it daily (e.g. Windows Task Scheduler / cron) to build up a continuous record;
older history comes from the archive download (scripts.ingest_csv).
"""
import argparse

from app import firms, store

if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--period", choices=firms.NRT_PERIODS, default="7d")
    ap.add_argument("--bbox", nargs=4, type=float, metavar=("W", "S", "E", "N"))
    args = ap.parse_args()
    for sensor, rows in firms.download_nrt_files(args.period, tuple(args.bbox) if args.bbox else None):
        print(f"{sensor:13s} {len(rows):>9,} rows downloaded, {store.insert('real', rows):>9,} new")
