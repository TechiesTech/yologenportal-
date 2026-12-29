from datetime import datetime, timezone

from pymongo import ReturnDocument

ADMIN_HIDDEN = {
    "_id": 0, "dedupe_key": 0, "sourcing_partner_id": 0, "updated_by": 0,
    "seats": 0}
STAFF_HIDDEN = {**ADMIN_HIDDEN, "client": 0, "sourcing_partner": 0,
                "arranged_by": 0, "source": 0}
COUNTS = [
    {"$lookup": {"from": "candidates", "localField": "job_id",
                 "foreignField": "job_id",
                 "pipeline": [{"$count": "n"}], "as": "applied"}},
    {"$addFields": {"filled": {"$size": {"$ifNull": ["$seats", []]}}}},
    {"$addFields": {
        "applied": {"$ifNull": [{"$first": "$applied.n"}, 0]},
        "left": {"$subtract": ["$remaining", "$filled"]}}},
]


class JobRepository:
    def __init__(self, db):
        self.jobs = db.jobs
        self.sourcing_partners = db.sourcing_partners

    async def upsert_sourcing_partner(self, name: str):
        partner = await self.sourcing_partners.find_one_and_update(
            {"name_key": name.casefold()},
            {"$setOnInsert": {"name": name, "status": "active",
                              "created_at": datetime.now(timezone.utc)}},
            upsert=True, return_document=ReturnDocument.AFTER)
        return partner["_id"]

    async def list_sourcing_partners(self):
        cursor = await self.sourcing_partners.aggregate([
            {"$match": {"status": "active"}},
            {"$sort": {"name_key": 1}},
            {"$project": {"_id": 0, "id": {"$toString": "$_id"}, "name": 1}},
        ])
        return await cursor.to_list()

    async def find_one(self, query: dict):
        return await self.jobs.find_one(query)

    async def get(self, job_id: str, is_admin: bool):
        cursor = await self.jobs.aggregate([
            {"$match": {"job_id": job_id}}, *COUNTS,
            {"$project": ADMIN_HIDDEN if is_admin else STAFF_HIDDEN}])
        rows = await cursor.to_list(length=1)
        return rows[0] if rows else None

    async def take_seat(self, job_id: str, application_id: str) -> bool:
        result = await self.jobs.update_one(
            {"job_id": job_id, "status": "Open", "$expr": {"$lt": [
                {"$size": {"$ifNull": ["$seats", []]}}, "$remaining"]}},
            {"$addToSet": {"seats": application_id}})
        return result.modified_count == 1

    async def release_seat(self, job_id: str, application_id: str):
        await self.jobs.update_one(
            {"job_id": job_id}, {"$pull": {"seats": application_id}})

    async def find_all(self):
        return await self.jobs.find().sort("job_id", 1).to_list()

    async def insert(self, document: dict):
        await self.jobs.insert_one(document)

    async def update(self, job_id: str, changes: dict):
        result = await self.jobs.update_one(
            {"job_id": job_id}, {"$set": changes})
        return result.matched_count == 1

    async def list(self, query: dict, skip: int, limit: int, is_admin: bool):
        cursor = await self.jobs.aggregate([
            {"$match": query},
            {"$sort": {"created_at": -1, "_id": -1}},
            {"$facet": {
                "items": [
                    {"$skip": skip}, {"$limit": limit}, *COUNTS,
                    {"$project": ADMIN_HIDDEN if is_admin else STAFF_HIDDEN}],
                "total": [{"$count": "count"}]}},
        ])
        return (await cursor.to_list(length=1))[0]

    async def aggregate(self, pipeline: list):
        cursor = await self.jobs.aggregate(pipeline)
        return await cursor.to_list()

    async def distinct(self, field: str):
        return await self.jobs.distinct(field)