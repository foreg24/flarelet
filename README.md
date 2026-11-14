# Flareonix — Harmonized Burning-Activity Calendar

NASA Space Apps Challenge 2026. A web app that turns two decades of satellite
active-fire hotspots (NASA FIRMS: MODIS 2000– and VIIRS 2012–) into one
consistent **burning-activity calendar** for any area of interest: when burning
usually happens, how unusual a month or season is, and whether the last 30 days
are out of the ordinary.

## Why harmonization is needed

MODIS (~1 km pixels) and VIIRS (375 m) detect fires differently: VIIRS sees
smaller fires and splits a large fire into several pixels, and the number of
satellites has changed over time (Aqua 2002, NOAA-20 2018, NOAA-21 2024). Summed
naively, counts jump when a new sensor arrives, even if the actual burning did not change. Flareonix removes
those artifacts:

1. **Filter.** Keep nominal/high-confidence vegetation fires. Drop volcanoes,
   static industrial sources and offshore detections (FIRMS `type`).
2. **Common unit: fire cell-days.** Snap detections to a 0.01° grid (about one
   MODIS footprint) and count each cell once per day.
3. **Constant constellation.** Use one satellite per family per day:
   Terra → Aqua for MODIS, and S-NPP → NOAA-20 → NOAA-21 for VIIRS. Later
   satellites only fill outages.
4. **Monthly calibration.** Estimate `k_m = MODIS / VIIRS` for each calendar
   month on the 2012–2019 overlap. That window ends before Terra and Aqua began
   drifting from their orbits. Each ratio is shrunk toward the all-months ratio.
   The record is then expressed in VIIRS-equivalent (or MODIS-equivalent) units.
5. **Calendar products.**
   - Year × month heatmap, in absolute units or as an anomaly vs. baseline.
   - Daily calendar.
   - Climatology with a p10–p90 band.
   - Season start, peak and end (10% / peak / 90% of yearly activity).
   - Critical windows.
   - A 30-day early-warning status with a climatological outlook.

The app reports calibration skill on the overlap: the correlation of monthly
totals and the error with vs. without harmonization.

## Architecture

```
backend/   FastAPI + DuckDB + pandas (Python 3.12, managed with uv)
  app/firms.py      FIRMS CSV normalization + Area API client
  app/harmonize.py  satellite selection, calibration, harmonization
  app/analysis.py   climatology, anomalies, seasons, early warning
  app/service.py    queries + pipeline (cached per AOI/parameters)
  app/main.py       HTTP API
  app/demo.py       synthetic data generator (for development only)
  scripts/          seed_demo, ingest_csv, ingest_api
frontend/  React + Vite + TypeScript, MapLibre (OpenFreeMap tiles), ECharts
```

Everything used is free: NASA FIRMS data and API key, OpenFreeMap basemaps (no
key), and open-source libraries.

## Run locally

Requirements: [uv](https://docs.astral.sh/uv/) and Node.js 20+.

On Windows, double-click **`start.bat`** to start both servers, each in its own
window, and open the app. Close those windows to stop the servers. The manual
steps are:

```bash
# Backend
cd backend
uv sync
uv run python -m scripts.seed_demo       # creates data/demo.duckdb (synthetic)
uv run uvicorn app.main:app --reload --port 8000

# Frontend (another terminal)
cd frontend
npm install
npm run dev                              # http://localhost:5173
```

Run the tests with `cd backend && uv run pytest`.

## Using real FIRMS data

0. **No key needed for recent data.** FIRMS publishes global near-real-time
   files (last 24h, 48h and 7 days) at
   <https://firms.modaps.eosdis.nasa.gov/active_fire/>. Load them with the app's
   **Fetch last 7 days** button, or from the command line:
   `uv run python -m scripts.ingest_nrt [--period 24h|48h|7d] [--bbox W S E N]`.
   Running it daily (Task Scheduler / cron) builds a continuous record. When
   standard-processing (SP) archive rows arrive later for the same days, they
   replace the provisional NRT rows automatically.
1. Get a free MAP_KEY at <https://firms.modaps.eosdis.nasa.gov/api/map_key/>.
   Copy `backend/.env.example` to `backend/.env` and set `FIRMS_MAP_KEY`.
2. Get the history for your region. There are two ways:
   - **Bulk (recommended):** request an archive download at
     <https://firms.modaps.eosdis.nasa.gov/download/> for MODIS C6.1, VIIRS
     S-NPP and VIIRS NOAA-20. Then run:
     `uv run python -m scripts.ingest_csv path/to/*.csv`
   - **API** (slower; limited days per request and requests per 10 min):
     `uv run python -m scripts.ingest_api --bbox W S E N --start 2012-01-01 --sources MODIS_SP VIIRS_SNPP_SP`
The app switches to the `real` dataset by default once it spans at least 3
years, which is the minimum for a climatology. Until then you can select it
manually in the **Dataset** menu.

## API

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/status` | Datasets available, date ranges, whether a FIRMS key is configured |
| GET | `/api/calendar?west&south&east&north` | Full harmonized calendar for a bbox. Options: `dataset`, `reference` (VIIRS/MODIS), `min_conf` (l/n/h), `baseline_start`, `baseline_end`, `cell_deg` |
| GET | `/api/calendar.csv?…&kind=monthly\|daily` | CSV export |
| GET | `/api/hotspots?…&start&end` | Sampled hotspots for the map (≤ 1 year) |
| POST | `/api/ingest/recent?…&days` | Pull NRT detections for the bbox. Up to 7 days needs no key (global NRT files); more than 7 days uses the Area API and needs a key |

Interactive docs are served at `http://localhost:8000/docs`.

## Limitations / next steps

- The area of interest is a bounding box (polygons are a natural next step).
- Calibration ratios are estimated per area. Very small or rarely burning areas
  fall back to the all-months ratio, and the app says so.
- The demo dataset is synthetic and exists only to exercise the method.
