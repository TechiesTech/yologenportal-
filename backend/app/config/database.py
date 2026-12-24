from pymongo import AsyncMongoClient

from app.config.settings import DB_NAME, MONGO_URL

client = AsyncMongoClient(MONGO_URL, tz_aware=True)
db = client[DB_NAME]