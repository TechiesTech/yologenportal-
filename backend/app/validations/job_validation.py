from datetime import date, datetime
from typing import Annotated, Literal

from pydantic import BeforeValidator, Field


def clean_text(value):
    return None if value is None else " ".join(str(value).split()) or None


def parse_date(value):
    if isinstance(value, datetime):
        return value.date()
    if isinstance(value, str):
        for pattern in ("%d-%m-%Y", "%d/%m/%Y", "%Y-%m-%d"):
            try:
                return datetime.strptime(value.strip(), pattern).date()
            except ValueError:
                pass
    return value


RequiredText = Annotated[str, Field(max_length=150),
                         BeforeValidator(clean_text)]
OptionalText = Annotated[Annotated[str, Field(max_length=500)] | None,
                         BeforeValidator(clean_text)]
SheetDate = Annotated[date | None, BeforeValidator(parse_date)]
JobStatus = Annotated[Literal["Open", "On Hold", "Closed"],
                      BeforeValidator(lambda v: str(v).strip().title())]
Gender = Annotated[Literal["Male", "Female", "Any"],
                   BeforeValidator(lambda v: str(v).strip().title())]