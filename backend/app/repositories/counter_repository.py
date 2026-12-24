from pymongo import ReturnDocument


class CounterRepository:
    def __init__(self, db):
        self.counters = db.counters

    async def next(self, name: str) -> int:
        record = await self.counters.find_one_and_update(
            {"_id": name}, {"$inc": {"seq": 1}},
            upsert=True, return_document=ReturnDocument.AFTER)
        return record["seq"]