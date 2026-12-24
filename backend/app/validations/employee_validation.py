from datetime import date, datetime, timedelta
from typing import Annotated, Literal
from pydantic import AfterValidator
from app.config.settings import IST


def check_joining_date(value: date) -> date:
    latest = datetime.now(IST).date() + timedelta(days=90)
    if value.year < 2000 or value > latest:
        raise ValueError("Invalid joining date")
    return value


JoiningDate = Annotated[date, AfterValidator(check_joining_date)]
AccountStatus = Literal["active", "disabled"]