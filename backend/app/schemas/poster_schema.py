from pydantic import BaseModel, ConfigDict, Field

from app.validations.poster_validation import (
    Colour, Description, Detail, Heading)

class Theme(BaseModel):
    model_config = ConfigDict(extra="forbid")
    primary: Colour
    background: Colour
    text: Colour

class PosterInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    country: Heading
    category: Heading
    title: Heading
    description: Description
    details: list[Detail] = Field(min_length=1, max_length=10)
    theme: Theme | None = None
    sort_order: int = Field(0, ge=0, le=10000)

class PosterVisibility(BaseModel):
    model_config = ConfigDict(extra="forbid")
    is_visible: bool