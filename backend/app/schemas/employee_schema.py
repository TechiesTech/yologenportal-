from pydantic import BaseModel, ConfigDict
from app.validations.auth_validation import StaffRole
from app.validations.employee_validation import AccountStatus, JoiningDate


class ApproveEmployee(BaseModel):
    model_config = ConfigDict(extra="forbid")
    joining_date: JoiningDate
    role: StaffRole
class ChangeStatus(BaseModel):
    model_config = ConfigDict(extra="forbid")
    status: AccountStatus
class ChangeRole(BaseModel):
    model_config = ConfigDict(extra="forbid")
    role: StaffRole