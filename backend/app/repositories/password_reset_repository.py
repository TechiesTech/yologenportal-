from datetime import datetime, timedelta

from pymongo import ReturnDocument
from pymongo.errors import DuplicateKeyError


class PasswordResetRepository:
    def __init__(self, db):
        self.resets = db.password_resets

    async def issue(
            self, user_id: object, otp_hash: str,
            now: datetime, today: str) -> bool:
        try:
            await self.resets.update_one(
                {"_id": user_id,
                 "last_sent_at": {"$lte": now - timedelta(minutes=1)},
                 "$or": [{"day": {"$ne": today}},
                         {"day_count": {"$lt": 5}}]},
                [{"$set": {
                    "day_count": {"$cond": [
                        {"$eq": ["$day", today]},
                        {"$add": ["$day_count", 1]}, 1]},
                    "day": today, "otp_hash": otp_hash, "attempts": 0,
                    "last_sent_at": now,
                    "expires_at": now + timedelta(minutes=10),
                    "delete_at": now + timedelta(days=1)}}],
                upsert=True)
            return True
        except DuplicateKeyError:
            return False

    async def use_attempt(
            self, user_id: object, now: datetime) -> dict | None:
        return await self.resets.find_one_and_update(
            {"_id": user_id, "otp_hash": {"$exists": True},
             "expires_at": {"$gt": now}, "attempts": {"$lt": 5}},
            {"$inc": {"attempts": 1}},
            return_document=ReturnDocument.AFTER)

    async def consume(self, user_id: object, otp_hash: str) -> bool:
        result = await self.resets.update_one(
            {"_id": user_id, "otp_hash": otp_hash},
            {"$unset": {"otp_hash": ""}})
        return result.modified_count == 1
