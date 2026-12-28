from pydantic import BaseModel, ConfigDict, Field, model_validator

from app.validations.job_validation import (
    Currency, Gender, JobStatus, OptionalText, RequiredText, SheetDate)


class JobInput(BaseModel):
    model_config = ConfigDict(extra="forbid")

    # required
    category: RequiredText
    name: RequiredText
    status: JobStatus
    country: RequiredText
    location: RequiredText
    client: RequiredText
    salary: RequiredText
    currency: Currency
    vacancy: int = Field(ge=1, le=10000)
    sourcing_partner: RequiredText
    experience: RequiredText
    qualification: RequiredText

    # optional
    date_added: SheetDate = None
    food_accommodation: OptionalText = None
    visa_support: OptionalText = None
    deadline: SheetDate = None
    arranged_by: OptionalText = None
    benefits: OptionalText = None
    preference: OptionalText = None
    remaining: int | None = Field(None, ge=0)
    age_limit: OptionalText = None
    gender: Gender | None = None

    @model_validator(mode="before")
    @classmethod
    def use_sourcing_partner_as_client(cls, value: object) -> object:
        if isinstance(value, dict) and "sourcing_partner" in value:
            value = {**value, "client": value["sourcing_partner"]}
        return value

    @model_validator(mode="after")
    def check_remaining(self):
        if self.remaining is not None and self.remaining > self.vacancy:
            raise ValueError("Remaining cannot be more than vacancy")
        return self


class JobStatusChange(BaseModel):
    model_config = ConfigDict(extra="forbid")

    status: JobStatus