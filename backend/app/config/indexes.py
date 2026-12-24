from app.config.database import db

async def create_indexes():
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