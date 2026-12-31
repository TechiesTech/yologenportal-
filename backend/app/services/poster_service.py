import re

from fastapi import HTTPException
from pymongo.errors import DuplicateKeyError

from app.models.poster_model import Poster
from app.schemas.poster_schema import PosterInput

DUPLICATE = "A poster with this country, category and title already exists"
NOT_FOUND = "Poster not found"


class PosterService:
    def __init__(self, posters, images, storage):
        self.posters = posters
        self.images = images
        self.storage = storage

    async def create(self, data: PosterInput, content: bytes, user: dict):
        image_bytes, auto_theme = await self.images.prepare(content)
        image = await self.storage.save(image_bytes)
        poster = Poster(
            **data.model_dump(exclude={"theme"}),
            theme=data.theme.model_dump() if data.theme else auto_theme,
            theme_source="manual" if data.theme else "auto",
            image=image, created_by=user["_id"])
        try:
            poster_id = await self.posters.insert(poster.model_dump())
        except DuplicateKeyError:
            await self.storage.delete(image["key"])
            raise HTTPException(409, DUPLICATE)
        return {"id": poster_id, "theme": poster.theme,
                "message": "Poster added (hidden)"}

    async def list_public(self):
        return await self.posters.list_public()

    async def list_admin(self, is_visible: bool | None, search: str | None,
                         page: int, limit: int):
        query = {}
        if is_visible is not None:
            query["is_visible"] = is_visible
        if search:
            text = {"$regex": re.escape(search), "$options": "i"}
            query["$or"] = [
                {"title": text}, {"country": text}, {"category": text}]
        result = await self.posters.list_admin(
            query, (page - 1) * limit, limit)
        total = result["total"][0]["count"] if result["total"] else 0
        return {"items": result["items"], "total": total, "page": page}

    async def update(self, poster_id: str, data: PosterInput):
        current = await self.posters.find_by_id(poster_id)
        if not current:
            raise HTTPException(404, NOT_FOUND)
        changes = data.model_dump(exclude={"theme"})
        theme = data.theme.model_dump() if data.theme else None
        if theme and theme != current["theme"]:
            changes.update(theme=theme, theme_source="manual")
        try:
            updated = await self.posters.update(poster_id, changes)
        except DuplicateKeyError:
            raise HTTPException(409, DUPLICATE)
        if not updated:
            raise HTTPException(404, NOT_FOUND)
        return {"message": "Poster updated"}

    async def replace_image(self, poster_id: str, content: bytes):
        current = await self.posters.find_by_id(poster_id)
        if not current:
            raise HTTPException(404, NOT_FOUND)
        image_bytes, auto_theme = await self.images.prepare(content)
        image = await self.storage.save(image_bytes)
        changes = {"image": image}
        if current["theme_source"] == "auto":
            changes["theme"] = auto_theme
        if not await self.posters.update(poster_id, changes):
            await self.storage.delete(image["key"])
            raise HTTPException(404, NOT_FOUND)
        await self.storage.delete(current["image"]["key"])
        return {"message": "Image replaced"}

    async def set_visibility(self, poster_id: str, is_visible: bool):
        if not await self.posters.update(
                poster_id, {"is_visible": is_visible}):
            raise HTTPException(404, NOT_FOUND)
        state = "visible" if is_visible else "hidden"
        return {"message": f"Poster is now {state}"}

    async def delete(self, poster_id: str):
        poster = await self.posters.delete(poster_id)
        if not poster:
            raise HTTPException(404, NOT_FOUND)
        await self.storage.delete(poster["image"]["key"])
        return {"message": "Poster deleted"}