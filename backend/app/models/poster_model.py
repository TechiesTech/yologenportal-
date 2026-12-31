from datetime import datetime, timezone
from typing import Literal
from bson import ObjectId
from pydantic import BaseModel, ConfigDict, Field

from app.schemas.poster_schema import PosterDetails

class Poster(BaseModel):
    model_config = ConfigDict(arbitrary_types_allowed=True)
    country: str
    category: str
    title: str
    description: str
    details: PosterDetails
    theme: dict[str, str]
    theme_source: Literal["auto", "manual"]
    image: dict[str, str]
    is_visible: bool = False
    sort_order: int = 0
    created_by: ObjectId
    created_at: datetime = Field(
        default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(
        default_factory=lambda: datetime.now(timezone.utc))
