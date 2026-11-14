#!/usr/bin/env bash
# Fills the current year (not yet in the yearly country files) for the demo countries
# through the FIRMS Area API (needs FIRMS_MAP_KEY in backend/.env). Uses standard
# processing (SP) where published and NRT after that; check the cut-off dates with
#   https://firms.modaps.eosdis.nasa.gov/api/data_availability/csv/<MAP_KEY>/ALL
# Run from backend/:  bash scripts/fill_current_year.sh
set -e
declare -A BBOX=(
  [Colombia]="-79.1 -4.3 -66.8 12.5"
  [Mexico]="-118.5 14.5 -86.7 32.8"
  [Australia]="112.9 -43.7 153.7 -10.6"
  [USA]="-125 24.5 -66.9 49.5"
  [Alaska]="-170 51 -130 71.5"
  [Brazil]="-74 -33.8 -34.8 5.3"
)
for name in "${!BBOX[@]}"; do
  b=${BBOX[$name]}
  echo "== $name"
  uv run python -m scripts.ingest_api --bbox $b --start 2026-01-01 --end 2026-08-31 --sources MODIS_SP
  uv run python -m scripts.ingest_api --bbox $b --start 2026-09-01 --sources MODIS_NRT
  uv run python -m scripts.ingest_api --bbox $b --start 2026-01-01 --end 2026-07-31 --sources VIIRS_SNPP_SP
  uv run python -m scripts.ingest_api --bbox $b --start 2026-08-01 --sources VIIRS_SNPP_NRT VIIRS_NOAA20_NRT
done
