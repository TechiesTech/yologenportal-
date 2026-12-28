from pydantic import BaseModel, ConfigDict

from app.validations.auth_validation import (
    CurrentPassword, Email, LoginId, Mobile, Name, Otp, Password, StaffRole)


class RegisterRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: Name
    email: Email
    mobile: Mobile
    password: Password
    role: StaffRole | None = None

class ChangePassword(BaseModel):
    model_config = ConfigDict(extra="forbid")
    current_password: CurrentPassword
    new_password: Password


class ForgotPassword(BaseModel):
    model_config = ConfigDict(extra="forbid")

    username: LoginId


class ResetPassword(BaseModel):
    model_config = ConfigDict(extra="forbid")

    username: LoginId
    otp: Otp
    new_password: Password