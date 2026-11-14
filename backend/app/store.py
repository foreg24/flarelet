"""DuckDB storage for normalized FIRMS detections."""
import os
import threading
from contextlib import contextmanager
from functools import lru_cache
from pathlib import Path

import duckdb
import pandas as pd

from .config import DATASETS

MEMORY_LIMIT = os.getenv("DUCKDB_MEMORY_LIMIT", "").strip()

SCHEMA = """
CREATE TABLE IF NOT EXISTS detections (
    sensor    VARCHAR NOT NULL,   -- MODIS | VIIRS_SNPP | VIIRS_NOAA20 | VIIRS_NOAA21
    lat       DOUBLE  NOT NULL,
    lon       DOUBLE  NOT NULL,
    acq_date  DATE    NOT NULL,
    acq_time  VARCHAR NOT NULL,   -- HHMM UTC
    conf      VARCHAR NOT NULL,   -- l | n | h (MODIS percentages are binned)
    frp       DOUBLE,
    daynight  VARCHAR,
    type      SMALLINT,           -- 0 vegetation, 1 volcano, 2 static land, 3 offshore; NULL in NRT
    source    VARCHAR,            -- NRT (provisional) | SP (standard processing) | DEMO
    PRIMARY KEY (sensor, lat, lon, acq_date, acq_time)
);
"""

COLUMNS = ["sensor", "lat", "lon", "acq_date", "acq_time", "conf", "frp", "daynight", "type", "source"]


def db_path(dataset: str) -> Path:
    if dataset not in DATASETS:
        raise ValueError(f"unknown dataset {dataset!r}")
    return DATASETS[dataset]


_shared: dict[str, duckdb.DuckDBPyConnection] = {}
_shared_lock = threading.Lock()


@contextmanager
def connect(dataset: str, read_only: bool = True):
    """A cursor on one long-lived connection per dataset (thread-safe, and the file is
    opened once per process instead of per request). Always read-write: the API both
    reads and ingests. `read_only` only controls whether a missing file is an error.
    Other processes cannot write the file while this one holds it: stop the API first."""
    path = db_path(dataset)
    if read_only and not path.exists():
        raise FileNotFoundError(path)
    with _shared_lock:
        base = _shared.get(str(path))
        if base is None:
            path.parent.mkdir(parents=True, exist_ok=True)
            base = duckdb.connect(str(path))
            if MEMORY_LIMIT:  # small free hosts (512 MB) need DuckDB to spill instead of crashing
                base.execute(f"SET memory_limit = '{MEMORY_LIMIT}'; SET threads = 1")
            base.execute(SCHEMA)
            _shared[str(path)] = base
    con = base.cursor()
    try:
        yield con
    finally:
        con.close()


def insert(dataset: str, df: pd.DataFrame) -> int:
    """Insert normalized rows, ignoring exact duplicates. Returns the net change in row count
    (SP rows replacing NRT rows for the same days can make it smaller than len(df))."""
    if df.empty:
        return 0
    df = df[COLUMNS]
    with connect(dataset, read_only=False) as con:
        before = con.execute("SELECT count(*) FROM detections").fetchone()[0]
        con.register("incoming", df)
        # Standard-processing rows supersede provisional NRT rows for the same satellite
        # and days (their coordinates can differ slightly, so the primary key won't match).
        con.execute("""
            DELETE FROM detections d USING (
                SELECT sensor, min(acq_date) AS lo, max(acq_date) AS hi FROM incoming
                WHERE source = 'SP' GROUP BY sensor
            ) sp
            WHERE d.source = 'NRT' AND d.sensor = sp.sensor AND d.acq_date BETWEEN sp.lo AND sp.hi
        """)
        con.execute(f"INSERT OR IGNORE INTO detections SELECT {', '.join(COLUMNS)} FROM incoming")
        after = con.execute("SELECT count(*) FROM detections").fetchone()[0]
    return after - before


def summary(dataset: str) -> dict:
    path = db_path(dataset)
    if not path.exists():
        return {"available": False}
    return _summary(dataset, path.stat().st_mtime)


@lru_cache(maxsize=8)
def _summary(dataset: str, _mtime: float) -> dict:  # full scan: cache until the file changes
    with connect(dataset) as con:
        rows = con.execute(
            "SELECT sensor, count(*), min(acq_date), max(acq_date), "
            "min(lon), min(lat), max(lon), max(lat) FROM detections GROUP BY sensor ORDER BY sensor"
        ).fetchall()
    if not rows:
        return {"available": False}
    sensors = {
        r[0]: {"rows": r[1], "first": r[2].isoformat(), "last": r[3].isoformat()} for r in rows
    }
    return {
        "available": True,
        "rows": sum(r[1] for r in rows),
        "first": min(r[2] for r in rows).isoformat(),
        "last": max(r[3] for r in rows).isoformat(),
        "extent": [min(r[4] for r in rows), min(r[5] for r in rows),
                   max(r[6] for r in rows), max(r[7] for r in rows)],
        "sensors": sensors,
    }
