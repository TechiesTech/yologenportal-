from typing import Annotated, Literal

from fastapi import APIRouter, Depends, Path, Query

from app.dependencies.auth_guard import require_role
from app.dependencies.container import employee_service
from app.schemas.employee_schema import (
    ApproveEmployee, ChangeRole, ChangeStatus)

router = APIRouter(prefix="/api/employees", tags=["Employees"])
UserId = Annotated[str, Path(pattern=r"^[0-9a-fA-F]{24}$")]
admin_only = require_role("admin")


@router.get("")
async def list_employees(
        status: Literal[
            "pending", "active", "rejected", "disabled"] | None = None,
        role: Literal["employee", "counsellor"] | None = None,
        search: str | None = Query(None, max_length=50),
        page: int = Query(1, ge=1),
        limit: int = Query(20, ge=1, le=100),
        admin=Depends(admin_only)):
    return await employee_service.list_employees(
        status, role, search, page, limit)


@router.get("/overview")
async def overview(admin=Depends(admin_only)):
    return await employee_service.overview()


@router.patch("/{user_id}/approve")
async def approve(user_id: UserId, data: ApproveEmployee,
                  admin=Depends(admin_only)):
    return await employee_service.approve(
        user_id, data.joining_date, data.role, admin)


@router.patch("/{user_id}/reject")
async def reject(user_id: UserId, admin=Depends(admin_only)):
    return await employee_service.reject(user_id)


@router.patch("/{user_id}/status")
async def change_status(user_id: UserId, data: ChangeStatus,
                        admin=Depends(admin_only)):
    return await employee_service.change_status(user_id, data.status)


@router.patch("/{user_id}/role")
async def change_role(user_id: UserId, data: ChangeRole,
                      admin=Depends(admin_only)):
    return await employee_service.change_role(user_id, data.role)