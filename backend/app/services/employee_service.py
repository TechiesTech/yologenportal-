import re
from datetime import date, datetime, time, timezone

from fastapi import HTTPException


class EmployeeService:
    def __init__(self, users, counters):
        self.users = users
        self.counters = counters

    async def create_emp_id(self, joining_date: date) -> str:
        sequence = await self.counters.next("emp_id")
        return f"YG{joining_date:%y}{sequence:03d}"

    async def list_employees(
            self, status: str | None, role: str | None, search: str | None,
            page: int, limit: int):
        query = {}
        if status:
            query["status"] = status
        if role:
            query["role"] = role
        if search:
            text = {"$regex": re.escape(search), "$options": "i"}
            query["$or"] = [
                {"name": text}, {"emp_id": text},
                {"mobile": text}, {"email": text}]
        result = await self.users.list_staff(
            query, (page - 1) * limit, limit)
        total = result["total"][0]["count"] if result["total"] else 0
        return {"items": result["items"], "total": total, "page": page}

    async def overview(self):
        return [{**row["_id"], "count": row["count"]}
                for row in await self.users.staff_counts()]

    async def approve(
            self, user_id: str, joining_date: date, role: str, admin: dict):
        user = await self.users.find_by_id(user_id)
        if not user or user["status"] != "pending":
            raise HTTPException(409, "No pending request found")

        emp_id = await self.create_emp_id(joining_date)
        updated = await self.users.update_staff(user_id, ["pending"], {
            "emp_id": emp_id,
            "role": role,
            "status": "active",
            "joining_date": datetime.combine(
                joining_date, time.min, timezone.utc),
            "approved_by": {"id": admin["_id"], "name": admin["name"]},
            "approved_at": datetime.now(timezone.utc)})
        if not updated:
            raise HTTPException(409, "Request already processed")
        return {"message": "Approved", "emp_id": emp_id}

    async def reject(self, user_id: str):
        if not await self.users.update_staff(
                user_id, ["pending"], {"status": "rejected"}):
            raise HTTPException(409, "No pending request found")
        return {"message": "Rejected"}

    async def change_status(self, user_id: str, status: str):
        if not await self.users.update_staff(
                user_id, ["active", "disabled"], {"status": status},
                end_sessions=True):
            raise HTTPException(404, "Employee not found")
        return {"message": f"Employee {status}"}

    async def change_role(self, user_id: str, role: str):
        if not await self.users.update_staff(
                user_id, ["active", "disabled"], {"role": role}):
            raise HTTPException(404, "Employee not found")
        return {"message": "Role updated"}