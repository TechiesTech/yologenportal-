from pydantic import computed_field

from app.schemas.job_schema import JobInput


class Job(JobInput):
    @computed_field
    def dedupe_key(self) -> str:
        parts = (self.name, self.country, self.location,
                 self.client, self.sourcing_partner)
        return "|".join(part.casefold() for part in parts)