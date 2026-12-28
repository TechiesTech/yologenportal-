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


def normalize_upper(value: object) -> object:
    if isinstance(value, str):
        return value.strip().upper()
    return value


def normalize_aadhar(value: object) -> object:
    if isinstance(value, str):
        return value.replace(" ", "").replace("-", "").strip()
    return value


BirthDate = Annotated[date, BeforeValidator(parse_date),
                      AfterValidator(check_adult)]
PassportNumber = Annotated[str, BeforeValidator(normalize_upper),
                           StringConstraints(pattern=r"^[A-Z][0-9]{7}$")]
PanNumber = Annotated[str, BeforeValidator(normalize_upper),
                      StringConstraints(pattern=r"^[A-Z]{5}[0-9]{4}[A-Z]$")]
AadharNumber = Annotated[str, BeforeValidator(normalize_aadhar),
                         StringConstraints(pattern=r"^[2-9][0-9]{11}$")]
EmpId = Annotated[str, BeforeValidator(normalize_upper),
                  StringConstraints(pattern=r"^YG\d{5,}$")]
JobId = Annotated[str, BeforeValidator(normalize_upper),
                  StringConstraints(pattern=r"^YGJ\d{7,}$")]
ReferrerType = Annotated[Literal[
    "Employee", "Counsellor", "Candidate", "External",
    "Social Media", "Direct"], BeforeValidator(normalize_text)]
CandidateGender = Annotated[Literal["Male", "Female", "Other"],
                            BeforeValidator(normalize_text)]
MaritalStatus = Annotated[Literal["Single", "Married", "Other"],
                          BeforeValidator(normalize_text)]
ReviewStatus = Annotated[Literal["Verified", "Rejected"],
                         BeforeValidator(normalize_text)]
Stage = Annotated[Literal[
    "Profile Confirmed", "Documents Pending", "Documents Verified",
    "Interview", "Selected", "Visa Processing", "Joined", "Rejected",
    "Withdrawn"], BeforeValidator(normalize_text)]
DocType = Literal[
    "passport_front", "passport_back", "pan_card", "aadhar_card",
    "photo", "resume", "education", "experience_letter",
    "driving_licence", "police_clearance", "medical_report", "attestation"]