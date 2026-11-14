"""Upload the database and the trained forecast to a Hugging Face dataset (free).

    hf auth login                                   # once, with a write token
    uv run python -m scripts.publish_data foreg24/flarelet-data

The database is first copied into a compact file without the primary-key index
(~10x smaller; the deployed API only reads it). Stop the local API first.
"""
import sys

import duckdb
from huggingface_hub import HfApi

from app.config import DATA_DIR
from scripts.fetch_data import FILES

PUBLISH_DIR = DATA_DIR / "publish"


def compact_copy() -> None:
    out = PUBLISH_DIR / "firms.duckdb"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.unlink(missing_ok=True)
    con = duckdb.connect(str(out))
    con.execute("SET preserve_insertion_order = false")
    con.execute(f"ATTACH '{DATA_DIR / 'firms.duckdb'}' AS src (READ_ONLY)")
    con.execute("CREATE TABLE detections AS SELECT * FROM src.detections")
    con.execute("DETACH src")
    con.close()


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    repo = sys.argv[1]
    print("compacting database", flush=True)
    compact_copy()
    api = HfApi()
    api.create_repo(repo, repo_type="dataset", private=False, exist_ok=True)
    for f in FILES:
        src = PUBLISH_DIR / f if f == "firms.duckdb" else DATA_DIR / f
        print(f"uploading {f}", flush=True)
        api.upload_file(path_or_fileobj=src, path_in_repo=f, repo_id=repo, repo_type="dataset")
