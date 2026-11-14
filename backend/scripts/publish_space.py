"""Create/update the Hugging Face Space that runs the API (Docker SDK, free CPU).

    uv run python -m scripts.publish_space <user>/flarelet-api <user>/flarelet-data https://flarelet.vercel.app

Uploads this backend folder (code only, no data) and sets DATA_REPO and CORS_ORIGINS.
"""
import sys

from huggingface_hub import HfApi

from app.config import BACKEND_DIR

README = """---
title: Flarelet API
emoji: 🔥
colorFrom: red
colorTo: yellow
sdk: docker
app_port: 7860
pinned: false
---

API of Flarelet, a harmonized MODIS + VIIRS burning-activity calendar (NASA Space Apps 2026).
Interactive docs at `/docs`.
"""

if __name__ == "__main__":
    if len(sys.argv) != 4:
        sys.exit(__doc__)
    space, data_repo, origins = sys.argv[1:]
    api = HfApi()
    api.create_repo(space, repo_type="space", space_sdk="docker", exist_ok=True)
    api.upload_folder(
        folder_path=BACKEND_DIR, repo_id=space, repo_type="space",
        allow_patterns=["Dockerfile", ".dockerignore", "pyproject.toml", "uv.lock", ".python-version",
                        "app/*.py", "scripts/*.py"],
    )
    api.upload_file(path_or_fileobj=README.encode(), path_in_repo="README.md", repo_id=space, repo_type="space")
    api.add_space_variable(space, "DATA_REPO", data_repo)
    api.add_space_variable(space, "CORS_ORIGINS", origins)
    print(f"https://huggingface.co/spaces/{space}")
