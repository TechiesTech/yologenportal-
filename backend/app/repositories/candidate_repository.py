class CandidateRepository:
    def __init__(self, db):
        self.candidates = db.candidates
        self.referrers = db.referrers
        self.jobs = db.jobs
        self.users = db.users

    async def insert(self, document: dict):
        await self.candidates.insert_one(document)

    async def find_one(self, query: dict, projection: dict | None = None):
        return await self.candidates.find_one(query, projection)

    async def find_latest(self, query: dict):
        return await self.candidates.find_one(query, sort=[("created_at", -1)])

    async def update(self, query: dict, update: dict):
        result = await self.candidates.update_one(query, update)
        return result.matched_count == 1

    async def list(self, query: dict, projection: dict, skip: int, limit: int):
        cursor = await self.candidates.aggregate([
            {"$match": query},
            {"$sort": {"created_at": -1, "_id": -1}},
            {"$facet": {
                "items": [{"$skip": skip}, {"$limit": limit},
                          {"$project": projection}],
                "total": [{"$count": "count"}]}},
        ])
        return (await cursor.to_list(length=1))[0]

    async def summary(self):
        cursor = await self.candidates.aggregate([
            {"$facet": {
                "by_counsellor": [{"$group": {
                    "_id": {"name": "$assigned_to.name", "stage": "$stage"},
                    "count": {"$sum": 1}}}],
                "by_added_by": [{"$group": {
                    "_id": {"name": "$created_by.name", "stage": "$stage"},
                    "count": {"$sum": 1}}}]}},
        ])
        return (await cursor.to_list(length=1))[0]

    async def aggregate(self, pipeline: list):
        cursor = await self.candidates.aggregate(pipeline)
        return await cursor.to_list()

    async def job_ids(self, country_pattern: str):
        return await self.jobs.distinct("job_id", {
            "country": {"$regex": country_pattern, "$options": "i"}})

    async def countries(self, job_ids: list):
        return await self.jobs.distinct(
            "country", {"job_id": {"$in": job_ids}})

    async def open_jobs(self):
        return await self.jobs.count_documents({"status": "Open"})

    async def pending_staff(self):
        return await self.users.count_documents({"status": "pending"})

    async def active_counsellors(self):
        return await self.users.distinct(
            "_id", {"role": "counsellor", "status": "active"})

    async def referral_count(self, emp_id: str):
        return await self.candidates.count_documents(
            {"referred_by.referrer_id": emp_id})

    async def find_referrer(self, mobile: str):
        return await self.referrers.find_one({"mobile": mobile})

    async def insert_referrer(self, document: dict):
        await self.referrers.insert_one(document)
