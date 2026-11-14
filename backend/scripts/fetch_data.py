"""Download the database and the trained forecast from a Hugging Face dataset at start-up.

Used by the Docker image: set DATA_REPO (e.g. foreg24/flarelet-data). Files already
present are kept, so a local run without DATA_REPO is a no-op.
"""
import os

from app.config import DATA_DIR

FILES = ["firms.duckdb", "forecast/forecast.parquet", "forecast/metrics.json"]

if __name__ == "__main__":
    repo = os.getenv("DATA_REPO", "").strip()
    missing = [f for f in FILES if not (DATA_DIR / f).exists()]
    if not repo or not missing:
        raise SystemExit(0)
    from huggingface_hub import hf_hub_download

    for f in missing:
        print(f"downloading {f} from {repo}", flush=True)
        hf_hub_download(repo_id=repo, repo_type="dataset", filename=f, local_dir=DATA_DIR)
