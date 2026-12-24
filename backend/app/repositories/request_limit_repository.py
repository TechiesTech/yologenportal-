from pymongo import ReturnDocument


class RequestLimitRepository:
    def __init__(self, db):
        self.limits = db.request_limits

    async def count(self, key: str, expires_at) -> int:
        record = await self.limits.find_one_and_update(
            {"_id": key},
            {"$inc": {"count": 1},
             "$setOnInsert": {"expires_at": expires_at}},
            upsert=True, return_document=ReturnDocument.AFTER)
        return record["count"]