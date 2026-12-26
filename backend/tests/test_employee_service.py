import unittest

from app.services.employee_service import EmployeeService


class FakeUsers:
    def __init__(self):
        self.query = None
        self.skip = None
        self.limit = None

    async def list_staff(self, query, skip, limit):
        self.query = query
        self.skip = skip
        self.limit = limit
        return {"items": [], "total": [{"count": 3}]}

    async def staff_counts(self):
        return [
            {"_id": {"role": "employee", "status": "active"}, "count": 2},
            {"_id": {"role": "counsellor", "status": "pending"}, "count": 1},
        ]


class EmployeeServiceTests(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        self.users = FakeUsers()
        self.service = EmployeeService(self.users, counters=None)

    async def test_employee_filters_are_escaped_and_paginated(self):
        result = await self.service.list_employees(
            "active", "counsellor", "a.+", 2, 10)

        self.assertEqual(result, {"items": [], "total": 3, "page": 2})
        self.assertEqual(self.users.skip, 10)
        self.assertEqual(self.users.limit, 10)
        self.assertEqual(self.users.query["status"], "active")
        self.assertEqual(self.users.query["role"], "counsellor")
        self.assertEqual(
            self.users.query["$or"][0]["name"]["$regex"], r"a\.\+")

    async def test_overview_flattens_staff_counts(self):
        result = await self.service.overview()

        self.assertEqual(result, [
            {"role": "employee", "status": "active", "count": 2},
            {"role": "counsellor", "status": "pending", "count": 1},
        ])


if __name__ == "__main__":
    unittest.main()
