"""Build the harmonized coarse grid, train the forecast model and write data/forecast/.

    uv run --with xarray --with netCDF4 python -m scripts.train_forecast             # real dataset, with weather
    uv run python -m scripts.train_forecast --no-weather                             # without the weather grids
    uv run python -m scripts.train_forecast --dataset demo --no-oni --no-weather

Weather (NOAA PSL PREC/L precipitation and GHCN-CAMS temperature, 0.5° monthly) is downloaded
once to data/raw/weather/. With --compare the model is also trained without weather on the same
grid and both scores are stored, so the gain from weather is measured, not assumed.
Prints the skill on held-out years (vs. the climatology forecast). Restart the API afterwards.
"""
import argparse
import json
import time

from app import forecast

if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--dataset", default="real")
    ap.add_argument("--test-from", default="2022-01-01")
    ap.add_argument("--no-oni", action="store_true", help="skip the ENSO index download")
    ap.add_argument("--no-weather", action="store_true", help="skip the precipitation and temperature grids")
    ap.add_argument("--compare", action="store_true", help="also score the model without weather")
    args = ap.parse_args()

    t0 = time.time()
    panel = forecast.monthly_grid(args.dataset)
    grid, info = forecast.harmonize_grid(panel)
    tiles = grid[["ti", "tj"]].drop_duplicates()
    print(f"grid: {len(tiles):,} tiles, {grid['month'].min():%Y-%m}..{grid['month'].max():%Y-%m} ({time.time() - t0:.0f}s)", flush=True)
    oni = None if args.no_oni else forecast.load_oni()
    weather = None if args.no_weather else forecast.load_weather(tiles)
    if weather is not None:
        print(f"weather: {weather['month'].min():%Y-%m}..{weather['month'].max():%Y-%m} ({time.time() - t0:.0f}s)", flush=True)

    baseline = None
    if args.compare and weather is not None:
        m0, _ = forecast.train_and_evaluate(forecast.build_features(grid, oni), args.test_from)
        baseline = m0["by_horizon"]
        print("without weather:", json.dumps(baseline), flush=True)

    feat = forecast.build_features(grid, oni, weather)
    print(f"features: {len(feat):,} rows ({time.time() - t0:.0f}s)", flush=True)
    metrics, fc = forecast.train_and_evaluate(feat, args.test_from)
    metrics["weather"] = weather is not None
    if baseline:
        metrics["without_weather"] = baseline
    forecast.save(grid, fc, metrics, info)
    print(json.dumps({k: metrics[k] for k in ("issued", "tiles", "by_horizon", "importance")}, indent=2))
    print(f"done in {time.time() - t0:.0f}s")
