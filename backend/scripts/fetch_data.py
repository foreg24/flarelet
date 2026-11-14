"""Download the database and the trained forecast from a Hugging Face dataset.

The API calls `fetch()` in a background thread at start-up (set DATA_REPO, e.g.
yisuu24/flarelet-data), so the port opens right away and the data appears when
the download finishes. Files already present are kept; without DATA_REPO it is a no-op.

    uv run python -m scripts.fetch_data          # same, from the command line
"""
import os

import httpx

from app.config import DATA_DIR

FILES = ["forecast/metrics.json", "forecast/forecast.parquet", "firms.duckdb"]  # small first


def fetch() -> None:
    repo = os.getenv("DATA_REPO", "").strip()
    if not repo:
        return
    with httpx.Client(timeout=httpx.Timeout(60, read=300), follow_redirects=True) as http:
        for f in FILES:
            dest = DATA_DIR / f
            if dest.exists():
                continue
            dest.parent.mkdir(parents=True, exist_ok=True)
            tmp = dest.with_name(dest.name + ".part")
            print(f"downloading {f} from {repo}", flush=True)
            with http.stream("GET", f"https://huggingface.co/datasets/{repo}/resolve/main/{f}") as resp:
                resp.raise_for_status()
                with tmp.open("wb") as fh:
                    for block in resp.iter_bytes(1 << 20):
                        fh.write(block)
            tmp.replace(dest)  # appears atomically, so the API never opens a half-written file
            print(f"downloaded {f} ({dest.stat().st_size / 1e6:.0f} MB)", flush=True)


if __name__ == "__main__":
    fetch()
