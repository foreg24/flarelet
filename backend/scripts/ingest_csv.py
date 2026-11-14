"""Load FIRMS archive / country CSV files into the 'real' dataset.

Get history for free from https://firms.modaps.eosdis.nasa.gov/download/
(archive request by area) or the yearly country files, then:

    uv run python -m scripts.ingest_csv path/to/fire_archive_M-C61_*.csv path/to/*.csv

Sensor and confidence are detected from each file's columns. Stop the API
server first if it is ingesting at the same time (DuckDB allows one writer).
"""
import sys
from pathlib import Path

import pandas as pd

from app import firms, store

if __name__ == "__main__":
    files = [Path(p) for arg in sys.argv[1:] for p in (Path().glob(arg) if "*" in arg else [arg])]
    if not files:
        sys.exit(__doc__)
    for f in files:
        total = 0
        for chunk in pd.read_csv(f, chunksize=500_000, low_memory=False):
            total += store.insert("real", firms.normalize(chunk))
        print(f"{f.name}: {total:,} new rows")
