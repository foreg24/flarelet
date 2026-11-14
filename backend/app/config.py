import os
from datetime import date
from pathlib import Path

from dotenv import load_dotenv

BACKEND_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = BACKEND_DIR / "data"
load_dotenv(BACKEND_DIR / ".env")

FIRMS_MAP_KEY = os.getenv("FIRMS_MAP_KEY", "").strip()
CORS_ORIGINS = [o.strip() for o in os.getenv("CORS_ORIGINS", "http://localhost:5173").split(",") if o.strip()]

# One DuckDB file per dataset so demo data never mixes with real observations.
DATASETS = {
    "real": DATA_DIR / "firms.duckdb",
    "demo": DATA_DIR / "demo.duckdb",
}

# Individual satellites are grouped into two sensor families. Within a family the
# detections are directly comparable; across families they are not (different
# pixel size, overpass times and detection thresholds) and must be harmonized.
SENSOR_FAMILY = {
    "MODIS_TERRA": "MODIS",    # ~1 km pixels
    "MODIS_AQUA": "MODIS",
    "VIIRS_SNPP": "VIIRS",     # 375 m pixels
    "VIIRS_NOAA20": "VIIRS",
    "VIIRS_NOAA21": "VIIRS",
}

# Each family is represented by ONE satellite per day (the first available in this
# order). Merging satellites would make counts jump whenever one joins the
# constellation (Aqua 2002, NOAA-20 2018, NOAA-21 2024); later ones only fill outages.
FAMILY_PRIORITY = {
    "MODIS": ["MODIS_TERRA", "MODIS_AQUA"],
    "VIIRS": ["VIIRS_SNPP", "VIIRS_NOAA20", "VIIRS_NOAA21"],
}

# Years used to estimate the MODIS/VIIRS ratio. Stops before Terra and Aqua began
# drifting from their orbits (2020+), which changed MODIS overpass times and counts.
DEFAULT_CALIBRATION_YEARS = (2012, 2019)

# First day each family has usable global FIRMS records.
FAMILY_START = {
    "MODIS": date(2000, 11, 1),
    "VIIRS": date(2012, 1, 20),
}

# Common analysis grid (degrees). ~1 km at the equator, i.e. the MODIS footprint,
# so several 375 m VIIRS pixels of the same fire collapse into one cell.
DEFAULT_CELL_DEG = 0.01
