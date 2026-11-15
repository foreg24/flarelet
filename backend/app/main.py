import io
import threading
from datetime import date, timedelta
from typing import Annotated, Literal

import pandas as pd
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse

from . import forecast, service, store
from .config import CORS_ORIGINS, DATASETS, FIRMS_MAP_KEY
from .firms import NRT_SOURCES, FirmsClient, download_nrt_files

app = FastAPI(title="Flarelet API", version="0.1.0")


@app.on_event("startup")
def _fetch_data():
    # Hosted deployments download the data after the port is open (hosts kill slow starts).
    from scripts.fetch_data import fetch

    def fetch_and_warm():
        fetch()
        # Pre-compute the area the web app opens on, so the first visitor does not wait.
        if store.db_path("real").exists():
            service.calendar("real", (-66, -13.7, -60, -7.9))

    threading.Thread(target=fetch_and_warm, daemon=True).start()

app.add_middleware(CORSMiddleware, allow_origins=CORS_ORIGINS, allow_methods=["*"], allow_headers=["*"])

Dataset = Literal["real", "demo"]
Lon = Annotated[float, Query(ge=-180, le=180)]
Lat = Annotated[float, Query(ge=-90, le=90)]


def _bbox(west: float, south: float, east: float, north: float):
    if west >= east or south >= north:
        raise HTTPException(422, "bbox must satisfy west < east and south < north")
    return (west, south, east, north)


@app.get("/api/health")
def health():
    return {"ok": True}


@app.get("/api/status")
def status():
    return {
        "firms_key_configured": bool(FIRMS_MAP_KEY),
        "datasets": {name: store.summary(name) for name in DATASETS},
    }


@app.get("/api/calendar")
def calendar(
    west: Lon, south: Lat, east: Lon, north: Lat,
    dataset: Dataset = "demo",
    reference: Literal["VIIRS", "MODIS"] = "VIIRS",
    min_conf: Literal["l", "n", "h"] = "n",
    baseline_start: int | None = None,
    baseline_end: int | None = None,
    cell_deg: Annotated[float, Query(ge=0.005, le=0.5)] = 0.01,
):
    bbox = _bbox(west, south, east, north)
    baseline = (baseline_start, baseline_end) if baseline_start and baseline_end else None
    try:
        return service.calendar(dataset, bbox, reference, min_conf, baseline, cell_deg)
    except (FileNotFoundError, LookupError):
        raise HTTPException(404, f"dataset '{dataset}' has no data yet")


@app.get("/api/calendar.csv")
def calendar_csv(
    west: Lon, south: Lat, east: Lon, north: Lat,
    dataset: Dataset = "demo",
    reference: Literal["VIIRS", "MODIS"] = "VIIRS",
    min_conf: Literal["l", "n", "h"] = "n",
    kind: Literal["daily", "monthly"] = "monthly",
):
    try:
        res = service.calendar(dataset, _bbox(west, south, east, north), reference, min_conf)
    except (FileNotFoundError, LookupError):
        raise HTTPException(404, f"dataset '{dataset}' has no data yet")
    if kind == "monthly":
        df = pd.DataFrame(res["monthly"])
    else:
        d = res["daily"]
        df = pd.DataFrame({
            "date": pd.date_range(d["start"], periods=len(d["value"]), freq="D").date,
            "value": d["value"],
            "flag": [{"o": "observed", "c": "converted", "m": "missing"}[c] for c in d["flag"]],
        })
    buf = io.StringIO()
    buf.write(f"# unit: {res['unit']}\n")
    df.to_csv(buf, index=False)
    buf.seek(0)
    return StreamingResponse(buf, media_type="text/csv; charset=utf-8",
                             headers={"Content-Disposition": f"attachment; filename=fire_calendar_{kind}.csv"})


@app.get("/api/forecast")
def forecast_aoi(west: Lon, south: Lat, east: Lon, north: Lat):
    """Model forecast for the next 1-3 months: expected activity vs. normal, the
    probability of an above-normal month, a per-tile map layer and held-out skill."""
    try:
        return forecast.for_bbox(_bbox(west, south, east, north))
    except FileNotFoundError:
        raise HTTPException(404, "no forecast yet (run scripts.train_forecast)")


@app.get("/api/hotspots")
def hotspots(
    west: Lon, south: Lat, east: Lon, north: Lat,
    start: date, end: date,
    dataset: Dataset = "demo",
    min_conf: Literal["l", "n", "h"] = "n",
    limit: Annotated[int, Query(ge=1, le=20000)] = 5000,
):
    """A deterministic sample (up to `limit`) of hotspots in the box and period, plus the true total."""
    if end < start:
        raise HTTPException(422, "end must not be before start")
    try:
        return service.hotspots(dataset, _bbox(west, south, east, north), start, end, min_conf, limit)
    except FileNotFoundError:
        raise HTTPException(404, f"dataset '{dataset}' has no data yet")


_GLOBAL = {"at": 0.0, "data": None}
_GLOBAL_LOCK = threading.Lock()


@app.get("/api/fires/global")
def fires_global(limit: Annotated[int, Query(ge=100, le=20000)] = 12000):
    """Fires detected worldwide in the last 24 hours, straight from FIRMS' key-free global files
    (MODIS and VIIRS NOAA-20), cached for 2 hours. Same shape as /api/hotspots; used by the home globe."""
    import time

    from .firms import NRT_FILE_BASE, NRT_FILES, normalize
    with _GLOBAL_LOCK:
        if _GLOBAL["data"] is None or time.time() - _GLOBAL["at"] > 7200:
            import httpx
            frames = []
            with httpx.Client(timeout=90, follow_redirects=True) as http:
                for sensor in ("MODIS", "VIIRS_NOAA20"):
                    resp = http.get(f"{NRT_FILE_BASE}/{NRT_FILES[sensor].format(period='24h')}")
                    resp.raise_for_status()
                    df = normalize(pd.read_csv(io.StringIO(resp.text)))
                    frames.append(df[df["conf"].isin(["n", "h"]) & (df["type"].isna() | (df["type"] == 0))][["lon", "lat", "acq_date", "sensor", "frp"]])
            df = pd.concat(frames, ignore_index=True)
            # Deterministic, spatially even sample: hash of the rounded position.
            key = pd.util.hash_pandas_object(df[["lon", "lat"]].round(3), index=False)
            df = df.assign(k=key).sort_values("k").drop(columns="k")
            _GLOBAL["data"] = {"total": int(len(df)), "df": df}
            _GLOBAL["at"] = time.time()
        total, df = _GLOBAL["data"]["total"], _GLOBAL["data"]["df"].head(limit)
    family = lambda s: "MODIS" if str(s).startswith("MODIS") else "VIIRS"
    return {"total": total, "returned": len(df), "period": "24h",
            "points": [[round(r.lon, 3), round(r.lat, 3), str(r.acq_date)[:10], family(r.sensor), None if pd.isna(r.frp) else round(float(r.frp), 1)]
                       for r in df.itertuples()]}


@app.post("/api/ingest/recent")
def ingest_recent(
    west: Lon, south: Lat, east: Lon, north: Lat,
    days: Annotated[int, Query(ge=1, le=60)] = 7,
):
    """Pull near-real-time detections for the AOI into the 'real' dataset.

    Up to 7 days uses FIRMS' key-free global NRT files; longer periods need the
    Area API and therefore FIRMS_MAP_KEY."""
    bbox = _bbox(west, south, east, north)
    if days <= 7:
        period = "24h" if days == 1 else "48h" if days == 2 else "7d"
        inserted = {}
        try:
            for sensor, rows in download_nrt_files(period, bbox):
                inserted[sensor] = store.insert("real", rows)
        except Exception as exc:
            raise HTTPException(502, f"FIRMS download failed: {exc}")
        return {"inserted": inserted, "method": f"global NRT files ({period})"}

    if not FIRMS_MAP_KEY:
        raise HTTPException(400, "More than 7 days needs FIRMS_MAP_KEY on the server (free at firms.modaps.eosdis.nasa.gov/api/map_key)")
    client = FirmsClient(FIRMS_MAP_KEY)
    start = date.today() - timedelta(days=days - 1)
    inserted = {}
    for source in NRT_SOURCES:
        n = 0
        try:
            for _, chunk in client.fetch_range(source, bbox, start, date.today()):
                n += store.insert("real", chunk)
        except Exception as exc:  # one failing source must not block the others
            inserted[source] = f"error: {exc}"
            continue
        inserted[source] = n
    return {"inserted": inserted, "method": "FIRMS Area API"}
