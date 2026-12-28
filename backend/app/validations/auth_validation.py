from typing import Annotated, Literal

from pydantic import AfterValidator, EmailStr, Field

from app.validations.text_validation import normalize_text

COMMON_PASSWORDS = {
    "password", "password123", "12345678", "123456789", "admin123",
    "qwerty123", "welcome123", "password@123", "admin@123", "welcome@123",
}


def check_name(value: str) -> str:
    value = normalize_text(value) or ""
    if not 2 <= len(value) <= 50:
        raise ValueError("Name must be 2 to 50 characters")
    return value


def check_password(value: str) -> str:
    if value.lower() in COMMON_PASSWORDS:
        raise ValueError("Password is too common")
    return value


Name = Annotated[str, AfterValidator(check_name)]
Email = Annotated[EmailStr, AfterValidator(str.lower)]
Mobile = Annotated[str, Field(pattern=r"^[6-9]\d{9}$")]
Password = Annotated[str, Field(min_length=8, max_length=64),
                     AfterValidator(check_password)]
CurrentPassword = Annotated[str, Field(min_length=1, max_length=64)]
LoginId = Annotated[str, Field(min_length=3, max_length=100)]
Otp = Annotated[str, Field(pattern=r"^[0-9]{6}$")]
StaffRole = Literal["employee", "counsellor"]