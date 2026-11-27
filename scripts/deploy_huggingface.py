#!/usr/bin/env python3
"""Upload the production dist/ directory to the configured Hugging Face Space."""
from __future__ import annotations

import os
from pathlib import Path

from huggingface_hub import HfApi


def main() -> None:
    token = os.environ.get("HF_TOKEN")
    if not token:
        raise RuntimeError("HF_TOKEN is required for Hugging Face deployment")

    space_id = os.environ.get("HF_SPACE_ID", "philippefunk/debtscope")
    dist = Path(__file__).resolve().parents[1] / "dist"
    if not (dist / "index.html").is_file():
        raise RuntimeError("dist/index.html is missing; run npm run build first")

    api = HfApi(token=token)
    info = api.upload_folder(
        repo_id=space_id,
        repo_type="space",
        folder_path=str(dist),
        path_in_repo="",
        commit_message="Deploy DebtScope production build",
    )
    print(f"Deployed {dist} to https://huggingface.co/spaces/{space_id}")
    print(f"Upload result: {info}")


if __name__ == "__main__":
    main()
