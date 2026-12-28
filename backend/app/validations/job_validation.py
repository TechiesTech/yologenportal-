import re
from datetime import date, datetime
from typing import Annotated, Literal

from pydantic import BeforeValidator, Field

from app.validations.text_validation import normalize_text


def normalize_currency(value: object) -> str | None:
    text = normalize_text(value)
    if text and re.fullmatch(r"[A-Za-z]{3}", text):
        return text.upper()
    return text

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
                         BeforeValidator(normalize_text)]
OptionalText = Annotated[Annotated[str, Field(max_length=500)] | None,
                         BeforeValidator(normalize_text)]
SheetDate = Annotated[date | None, BeforeValidator(parse_date)]
JobStatus = Annotated[Literal["Open", "On Hold", "Closed"],
                      BeforeValidator(normalize_text)]
Gender = Annotated[Literal["Male", "Female", "Any"],
                   BeforeValidator(normalize_text)]
Currency = Annotated[str, Field(max_length=150),
                     BeforeValidator(normalize_currency)]