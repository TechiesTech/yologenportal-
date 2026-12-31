from pathlib import Path
from uuid import uuid4

from fastapi.concurrency import run_in_threadpool

from app.config.settings import PUBLIC_BASE_URL

MEDIA_DIR = Path(__file__).resolve().parents[2] / "public_uploads"


class LocalStorage:
    """Local poster storage with the same interface an S3 adapter can use."""

    def __init__(self):
        (MEDIA_DIR / "posters").mkdir(parents=True, exist_ok=True)

    async def save(self, content: bytes) -> dict:
        key = f"posters/{uuid4().hex}.jpg"
        path = MEDIA_DIR / key
        await run_in_threadpool(path.write_bytes, content)
        return {
            "url": f"{PUBLIC_BASE_URL}/media/{key}",
            "storage": "local",
            "key": key,
        }

    async def delete(self, key: str):
        path = MEDIA_DIR / key
        try:
            path.relative_to(MEDIA_DIR)
        except ValueError:
            return
        await run_in_threadpool(path.unlink, missing_ok=True)
