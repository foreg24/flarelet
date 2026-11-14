"""Upload the database and the trained forecast to a Hugging Face dataset (free).

    hf auth login                                   # once, with a write token
    uv run python -m scripts.publish_data foreg24/flarelet-data

Stop the API first so the database file is not being written.
"""
import sys

from huggingface_hub import HfApi

from app.config import DATA_DIR
from scripts.fetch_data import FILES

if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    repo = sys.argv[1]
    api = HfApi()
    api.create_repo(repo, repo_type="dataset", private=False, exist_ok=True)
    for f in FILES:
        print(f"uploading {f}", flush=True)
        api.upload_file(path_or_fileobj=DATA_DIR / f, path_in_repo=f, repo_id=repo, repo_type="dataset")
