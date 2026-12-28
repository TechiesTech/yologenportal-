from datetime import date
from typing import Annotated, Literal

from pydantic import AfterValidator, BeforeValidator, StringConstraints

from app.validations.job_validation import parse_date
from app.validations.text_validation import normalize_text


def check_adult(value: date) -> date:
    today = date.today()
    age = today.year - value.year - (
        (today.month, today.day) < (value.month, value.day))
    if not 18 <= age <= 70:
        raise ValueError("Age must be 18 to 70")
    return value


BirthDate = Annotated[date, BeforeValidator(parse_date),
                      AfterValidator(check_adult)]
PassportNumber = Annotated[str, StringConstraints(
    strip_whitespace=True, to_upper=True, pattern=r"^[A-Za-z0-9]{6,9}$")]
EmpId = Annotated[str, StringConstraints(
    strip_whitespace=True, to_upper=True, pattern=r"^YG\d{5,}$")]
Stage = Annotated[Literal[
    "Profile Confirmed", "Documents Pending", "Documents Verified",
    "Interview", "Selected", "Visa Processing", "Joined", "Rejected",
    "Withdrawn"], BeforeValidator(normalize_text)]
DocType = Literal[
    "passport_front", "passport_back", "photo", "resume", "education",
    "experience_letter", "driving_licence", "police_clearance",
    "medical_report", "attestation"]
