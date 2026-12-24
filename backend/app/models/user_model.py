from datetime import datetime, timezone
from typing import Literal
from pydantic import BaseModel, Field

class User(BaseModel):
    name: str
    email: str
    mobile: str | None = None
    password: str
    role: Literal["admin", "employee", "counsellor"]
    status: Literal["pending", "active", "rejected", "disabled"] = "pending"
    emp_id: str | None = None
    joining_date: datetime | None = None
    token_version: int = 0
    failed_attempts: int = 0
    created_at: datetime = Field(
        default_factory=lambda: datetime.now(timezone.utc))