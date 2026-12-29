from datetime import datetime

from pydantic import BaseModel, Field


class Candidate(BaseModel):
    application_id: str
    job_id: str
    job_name: str
    name: str
    father_name: str | None = None
    mobile: str
    email: str
    date_of_birth: str
    gender: str
    experience: str
    qualification: str
    referred_by: dict[str, object]
    notes: str | None = None
    stage: str = "New"
    active: bool = True
    previous_application_id: str | None = None
    created_by: dict[str, object]
    assigned_to: dict[str, object] | None = None
    documents: dict[str, dict[str, object]] = Field(default_factory=dict)
    history: list[dict[str, object]] = Field(default_factory=list)
    created_at: datetime
