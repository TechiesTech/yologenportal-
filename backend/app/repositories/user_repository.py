from bson import ObjectId
from pymongo import ReturnDocument

from app.config.roles import STAFF_ROLES


class UserRepository:
    def __init__(self, db):
        self.users = db.users

    async def insert(self, document: dict):
        await self.users.insert_one(document)

    async def find_one(self, query: dict):
        return await self.users.find_one(query)

    async def find_by_id(self, user_id):
        return await self.users.find_one({"_id": ObjectId(user_id)})

    async def update(self, user_id, update: dict):
        await self.users.update_one({"_id": user_id}, update)

    async def add_failed_attempt(self, user_id):
        return await self.users.find_one_and_update(
            {"_id": user_id}, {"$inc": {"failed_attempts": 1}},
            return_document=ReturnDocument.AFTER)

    async def update_staff(self, user_id, statuses, changes,
                           end_sessions=False):
        update = {"$set": changes}
        if end_sessions:
            update["$inc"] = {"token_version": 1}
        result = await self.users.update_one(
            {"_id": ObjectId(user_id), "role": {"$in": list(STAFF_ROLES)},
             "status": {"$in": statuses}}, update)
        return result.matched_count == 1

    async def get_profile(self, user_id):
        cursor = await self.users.aggregate([
            {"$match": {"_id": user_id}},
            {"$project": {
                "_id": 0, "id": {"$toString": "$_id"}, "emp_id": 1,
                "name": 1, "email": 1, "mobile": 1, "role": 1,
                "joining_date": {"$dateToString": {
                    "format": "%Y-%m-%d", "date": "$joining_date"}}}},
        ])
        return (await cursor.to_list(length=1))[0]

    async def staff_counts(self):
        cursor = await self.users.aggregate([
            {"$match": {"role": {"$in": list(STAFF_ROLES)}}},
            {"$group": {
                "_id": {"role": "$role", "status": "$status"},
                "count": {"$sum": 1},
            }},
        ])
        return await cursor.to_list(length=None)

    async def list_staff(self, query: dict, skip: int, limit: int):
        cursor = await self.users.aggregate([
            {"$match": {"role": {"$in": list(STAFF_ROLES)}, **query}},
            {"$sort": {"created_at": -1, "_id": -1}},
            {"$facet": {
                "items": [
                    {"$skip": skip},
                    {"$limit": limit},
                    {"$project": {
                        "_id": 0, "id": {"$toString": "$_id"}, "emp_id": 1,
                        "name": 1, "email": 1, "mobile": 1,
                        "role": 1, "status": 1}}],
                "total": [{"$count": "count"}]}},
        ])
        return (await cursor.to_list(length=1))[0]