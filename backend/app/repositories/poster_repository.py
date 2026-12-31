from datetime import datetime, timezone
from bson import ObjectId

PUBLIC_VIEW = {
    "_id": 0, "id": {"$toString": "$_id"}, "country": 1, "category": 1,
    "title": 1, "image": "$image.url", "description": 1, "details": 1,
    "theme": 1}
ADMIN_VIEW = {
    **PUBLIC_VIEW, "theme_source": 1, "is_visible": 1, "sort_order": 1,
    "created_at": 1, "updated_at": 1}
ORDER = {"sort_order": 1, "created_at": -1, "_id": -1}

class PosterRepository:
    def __init__(self, db):
        self.posters = db.posters

    async def insert(self, document: dict) -> str:
        result = await self.posters.insert_one(document)
        return str(result.inserted_id)

    async def find_by_id(self, poster_id: str):
        return await self.posters.find_one({"_id": ObjectId(poster_id)})

    async def update(self, poster_id: str, changes: dict) -> bool:
        changes["updated_at"] = datetime.now(timezone.utc)
        result = await self.posters.update_one(
            {"_id": ObjectId(poster_id)}, {"$set": changes})
        return result.matched_count == 1

    async def delete(self, poster_id: str):
        return await self.posters.find_one_and_delete(
            {"_id": ObjectId(poster_id)})

    async def list_public(self):
        cursor = await self.posters.aggregate([
            {"$match": {"is_visible": True}},
            {"$sort": ORDER},
            {"$limit": 100},
            {"$project": PUBLIC_VIEW},
        ])
        return await cursor.to_list()

    async def list_admin(self, query: dict, skip: int, limit: int):
        cursor = await self.posters.aggregate([
            {"$match": query},
            {"$sort": ORDER},
            {"$facet": {
                "items": [{"$skip": skip}, {"$limit": limit},
                          {"$project": ADMIN_VIEW}],
                "total": [{"$count": "count"}]}},
        ])
        return (await cursor.to_list(length=1))[0]