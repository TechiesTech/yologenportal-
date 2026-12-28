import unittest
from datetime import date

from app.services.employee_service import EmployeeService


class FakeUsers:
    def __init__(self):
        self.query = None
        self.skip = None
        self.limit = None
        self.staff_update = None
        self.staff_member = {"status": "pending"}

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

    async def find_by_id(self, user_id):
        return self.staff_member

    async def update_staff(self, user_id, statuses, changes):
        self.staff_update = (user_id, statuses, changes)
        return True


class FakeCounters:
    async def next(self, name):
        return 7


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

    async def test_employee_list_can_include_all_statuses(self):
        await self.service.list_employees(None, None, None, 1, 20)

        self.assertEqual(self.users.query, {})

    async def test_overview_flattens_staff_counts(self):
        result = await self.service.overview()

        self.assertEqual(result, [
            {"role": "employee", "status": "active", "count": 2},
            {"role": "counsellor", "status": "pending", "count": 1},
        ])

    async def test_approval_sets_admin_selected_role(self):
        service = EmployeeService(self.users, FakeCounters())

        await service.approve(
            "staff-id", date(2026, 12, 28), "counsellor",
            {"_id": "admin-id", "name": "Admin"})

        user_id, statuses, changes = self.users.staff_update
        self.assertEqual(user_id, "staff-id")
        self.assertEqual(statuses, ["pending"])
        self.assertEqual(changes["role"], "counsellor")
        self.assertEqual(changes["status"], "active")


if __name__ == "__main__":
    unittest.main()
