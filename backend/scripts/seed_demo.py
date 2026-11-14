"""Create backend/data/demo.duckdb with synthetic detections.

    uv run python -m scripts.seed_demo
"""
from datetime import date, timedelta

from app import demo, store

if __name__ == "__main__":
    path = store.db_path("demo")
    if path.exists():
        path.unlink()
    df = demo.generate(end=date.today() - timedelta(days=1))
    print(f"generated {len(df):,} synthetic detections")
    print(f"inserted  {store.insert('demo', df):,} rows into {path}")
