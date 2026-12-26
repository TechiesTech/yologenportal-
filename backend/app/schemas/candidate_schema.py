from typing import Literal

from pydantic import (
    BaseModel, ConfigDict, Field, field_validator, model_validator)

from app.validations.auth_validation import Email, Mobile, Name
from app.validations.candidate_validation import (
    BirthDate, EmpId, PassportNumber, Stage)
from app.validations.job_validation import (
    OptionalText, RequiredText, SheetDate)


class ReferredBy(BaseModel):
    model_config = ConfigDict(extra="forbid")

    type: Literal["Employee", "Counsellor", "Candidate", "External", "Direct"]
    emp_id: EmpId | None = None
    name: Name | None = None
    mobile: Mobile | None = None

    @model_validator(mode="after")
    def check_referrer(self):
        if self.type in ("Employee", "Counsellor") and not self.emp_id:
            raise ValueError("Select the staff member")
        if self.type == "Candidate" and not self.mobile:
            raise ValueError("Enter the referring candidate's mobile")
        if self.type == "External" and not (self.name and self.mobile):
            raise ValueError("Enter the referrer's name and mobile")
        return self


class CandidateIntake(BaseModel):
    model_config = ConfigDict(extra="forbid")

    job_id: str = Field(pattern=r"^[Yy][Gg][Jj]\d{7,}$")
    name: Name
    mobile: Mobile
    email: Email
    date_of_birth: BirthDate
    gender: Literal["Male", "Female", "Other"]
    experience: RequiredText
    qualification: RequiredText
    referred_by: ReferredBy
    notes: OptionalText = None

    @field_validator("job_id", mode="before")
    @classmethod
    def normalize_job_id(cls, value: object) -> str:
        return str(value).strip().upper()


class CandidateDetails(BaseModel):
    model_config = ConfigDict(extra="forbid")

    consent: Literal[True] | None = None
    passport_number: PassportNumber | None = None
    passport_expiry: SheetDate = None
    address: OptionalText = None
    current_location: OptionalText = None
    marital_status: Literal["Single", "Married", "Other"] | None = None
    emergency_name: Name | None = None
    emergency_mobile: Mobile | None = None
    overseas_experience: OptionalText = None
    languages: OptionalText = None
    expected_salary: OptionalText = None
    available_from: SheetDate = None
    call_notes: OptionalText = None


class AssignCounsellor(BaseModel):
    model_config = ConfigDict(extra="forbid")

    emp_id: EmpId


class StageChange(BaseModel):
    model_config = ConfigDict(extra="forbid")

    stage: Stage
    interview_date: SheetDate = None
    notes: OptionalText = None

    @model_validator(mode="after")
    def check_interview(self):
        if self.stage == "Interview" and not self.interview_date:
            raise ValueError("Interview date is required")
        return self


class DocumentReview(BaseModel):
    model_config = ConfigDict(extra="forbid")

    status: Literal["Verified", "Rejected"]
    reason: OptionalText = None

    @model_validator(mode="after")
    def check_reason(self):
        if self.status == "Rejected" and not self.reason:
            raise ValueError("Give a reason for rejection")
        return self
