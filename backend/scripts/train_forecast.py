"""Build the harmonized coarse grid, train the forecast model and write data/forecast/.

    uv run python -m scripts.train_forecast              # real dataset
    uv run python -m scripts.train_forecast --dataset demo --no-oni

Prints the skill on held-out years (vs. the climatology forecast). Restart the API
afterwards so it picks up the new forecast.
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
    args = ap.parse_args()

    t0 = time.time()
    panel = forecast.monthly_grid(args.dataset)
    grid, info = forecast.harmonize_grid(panel)
    print(f"grid: {grid[['ti', 'tj']].drop_duplicates().shape[0]:,} tiles, "
          f"{grid['month'].min():%Y-%m}..{grid['month'].max():%Y-%m} ({time.time() - t0:.0f}s)", flush=True)
    feat = forecast.build_features(grid, None if args.no_oni else forecast.load_oni())
    print(f"features: {len(feat):,} rows ({time.time() - t0:.0f}s)", flush=True)
    metrics, fc = forecast.train_and_evaluate(feat, args.test_from)
    forecast.save(grid, fc, metrics, info)
    print(json.dumps({k: metrics[k] for k in ("issued", "tiles", "by_horizon", "importance")}, indent=2))
    print(f"done in {time.time() - t0:.0f}s")
