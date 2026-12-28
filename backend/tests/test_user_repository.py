import unittest

from app.config.roles import STAFF_ROLES
from app.repositories.user_repository import UserRepository


class FakeCursor:
    def __init__(self, rows):
        self.rows = rows

    async def to_list(self, length=None):
        return self.rows


class FakeUserCollection:
    def __init__(self, rows):
        self.rows = rows
        self.pipeline = None

    async def aggregate(self, pipeline):
        self.pipeline = pipeline
        return FakeCursor(self.rows)


class FakeDatabase:
    def __init__(self, users):
        self.users = users


class UserRepositoryTests(unittest.IsolatedAsyncioTestCase):
    async def test_staff_counts_returns_empty_for_admin_only_database(self):
        collection = FakeUserCollection([])
        repository = UserRepository(FakeDatabase(collection))

        result = await repository.staff_counts()

        self.assertEqual(result, [])
        self.assertEqual(
            collection.pipeline[0]["$match"]["role"]["$in"],
            list(STAFF_ROLES))

    async def test_list_staff_applies_service_filters_and_staff_role_limit(self):
        collection = FakeUserCollection([{"items": [], "total": []}])
        repository = UserRepository(FakeDatabase(collection))
        filters = {
            "status": "pending",
            "$or": [{"email": {"$regex": "admin", "$options": "i"}}],
        }

        await repository.list_staff(filters, 0, 20)

        self.assertEqual(collection.pipeline[0]["$match"], {
            "role": {"$in": list(STAFF_ROLES)},
            **filters,
        })


if __name__ == "__main__":
    unittest.main()
