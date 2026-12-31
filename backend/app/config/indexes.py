from app.config.database import db


async def _migrate_sourcing_partner_storage():
    conflicts = await db.jobs.count_documents({"$or": [
        {"job_giver": {"$exists": True},
         "sourcing_partner": {"$exists": True}},
        {"job_giver_id": {"$exists": True},
         "sourcing_partner_id": {"$exists": True}},
    ]})
    if conflicts:
        raise RuntimeError(
            "Cannot migrate job giver fields: "
            f"{conflicts} job documents contain both old and new fields")

    collections = set(await db.list_collection_names())
    if "job_givers" in collections and "sourcing_partners" in collections:
        raise RuntimeError(
            "Cannot migrate job givers: both job_givers and "
            "sourcing_partners collections exist")
    if "job_givers" in collections:
        await db.client.admin.command({
            "renameCollection": f"{db.name}.job_givers",
            "to": f"{db.name}.sourcing_partners",
        })

    await db.jobs.update_many(
        {"$or": [
            {"job_giver": {"$exists": True}},
            {"job_giver_id": {"$exists": True}},
        ]},
        {"$rename": {
            "job_giver": "sourcing_partner",
            "job_giver_id": "sourcing_partner_id",
        }},
    )


async def create_indexes():
    await _migrate_sourcing_partner_storage()
    await db.users.create_index("email", unique=True)
    for field in ("mobile", "emp_id"):
        await db.users.create_index(
            field, unique=True,
            partialFilterExpression={field: {"$type": "string"}})
    await db.users.create_index(
        "role", unique=True, name="single_admin",
        partialFilterExpression={"role": "admin"})
    await db.users.create_index([("status", 1), ("created_at", -1)])
    await db.request_limits.create_index("expires_at", expireAfterSeconds=0)
    await db.password_resets.create_index("delete_at", expireAfterSeconds=0)
    await db.jobs.create_index("job_id", unique=True)
    # MongoDB 6.0+ supports $in here; remove legacy dedupe_key_1 first.
    await db.jobs.create_index(
        "dedupe_key", unique=True, name="active_job_unique",
        partialFilterExpression={"status": {"$in": ["Open", "On Hold"]}})
    await db.jobs.create_index([("status", 1), ("created_at", -1)])
    await db.sourcing_partners.create_index("name_key", unique=True)
    await db.candidates.create_index("application_id", unique=True)
    await db.candidates.create_index("job_id")
    await db.candidates.create_index(
        "mobile", unique=True, name="active_mobile",
        partialFilterExpression={"active": True})
    await db.candidates.create_index(
        "passport_number", unique=True, name="active_passport",
        partialFilterExpression={
            "active": True, "passport_number": {"$type": "string"}})
    await db.candidates.create_index(
        [("assigned_to.id", 1), ("created_at", -1)])
    await db.candidates.create_index(
        [("created_by.id", 1), ("created_at", -1)])
    await db.referrers.create_index("mobile", unique=True)
    await db.referrers.create_index("referrer_id", unique=True)
    await db.posters.create_index(
        [("country", 1), ("category", 1), ("title", 1)], unique=True)
    await db.posters.create_index(
        [("is_visible", 1), ("sort_order", 1), ("created_at", -1)])
