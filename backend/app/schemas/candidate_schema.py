from typing import Literal

from pydantic import BaseModel, ConfigDict, model_validator

from app.validations.auth_validation import Email, Mobile, Name
from app.validations.candidate_validation import (
    AadharNumber, BirthDate, CandidateGender, EmpId, JobId, MaritalStatus,
    PanNumber, PassportNumber, ReferrerType, ReviewStatus, Stage)
from app.validations.job_validation import (
    OptionalText, RequiredText, SheetDate)


class ReferredBy(BaseModel):
    model_config = ConfigDict(extra="forbid")

    type: ReferrerType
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
        if self.type == "Social Media" and not self.name:
            raise ValueError("Select or enter the social media platform")
        return self


class CandidateIntake(BaseModel):
    model_config = ConfigDict(extra="forbid")

    job_id: JobId
    name: Name
    father_name: Name | None = None
    mobile: Mobile
    email: Email
    date_of_birth: BirthDate
    gender: CandidateGender
    experience: RequiredText
    qualification: RequiredText
    referred_by: ReferredBy
    notes: OptionalText = None


class CandidateDetails(BaseModel):
    model_config = ConfigDict(extra="forbid")

    consent: Literal[True] | None = None
    father_name: Name | None = None
    passport_number: PassportNumber | None = None
    passport_expiry: SheetDate = None
    pan_number: PanNumber | None = None
    aadhar_number: AadharNumber | None = None
    address: OptionalText = None
    current_location: OptionalText = None
    marital_status: MaritalStatus | None = None
    emergency_name: Name | None = None
    emergency_mobile: Mobile | None = None
    overseas_experience: OptionalText = None
    languages: OptionalText = None
    expected_salary: OptionalText = None
    available_from: SheetDate = None
    interview_date: SheetDate = None


class AssignCounsellor(BaseModel):
    model_config = ConfigDict(extra="forbid")

    emp_id: EmpId


class StageChange(BaseModel):
    model_config = ConfigDict(extra="forbid")

    stage: Stage
    interview_date: SheetDate = None

    @model_validator(mode="after")
    def check_interview(self):
        if self.stage == "Interview" and not self.interview_date:
            raise ValueError("Interview date is required")
        return self


class CandidateUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: Name | None = None
    father_name: Name | None = None
    mobile: Mobile | None = None
    email: Email | None = None
    date_of_birth: BirthDate | None = None
    gender: CandidateGender | None = None
    experience: RequiredText | None = None
    qualification: RequiredText | None = None


class DocumentReview(BaseModel):
    model_config = ConfigDict(extra="forbid")

    status: ReviewStatus
    reason: OptionalText = None

    @model_validator(mode="after")
    def check_reason(self):
        if self.status == "Rejected" and not self.reason:
            raise ValueError("Give a reason for rejection")
        return self
