from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

from app.validations.poster_validation import (
    Colour, Description, Detail, Heading)

class Theme(BaseModel):
    model_config = ConfigDict(extra="forbid")
    primary: Colour
    background: Colour
    text: Colour


class PosterDetails(BaseModel):
    """Structured poster facts so every value can be edited independently."""

    model_config = ConfigDict(extra="forbid")

    role: Detail
    age_limit: Detail
    salary: Detail
    accommodation_food: Literal["Provided", "Not provided"]
    duty: Detail
    processing_time: Detail

class PosterInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    country: Heading
    category: Heading
    title: Heading
    description: Description
    details: PosterDetails
    theme: Theme | None = None
    sort_order: int = Field(0, ge=0, le=10000)

class PosterVisibility(BaseModel):
    model_config = ConfigDict(extra="forbid")
    is_visible: bool
