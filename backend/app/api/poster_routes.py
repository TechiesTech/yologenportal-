from typing import Annotated

from fastapi import (
    APIRouter, Depends, Form, Path, Query, Response, UploadFile)
from fastapi.exceptions import RequestValidationError
from pydantic import ValidationError

from app.dependencies.auth_guard import require_role
from app.dependencies.container import poster_service
from app.schemas.poster_schema import PosterInput, PosterVisibility
from app.services.image_service import MAX_BYTES

router = APIRouter(prefix="/api/posters", tags=["Posters"])
admin_only = require_role("admin")
PosterId = Annotated[str, Path(pattern=r"^[0-9a-fA-F]{24}$")]


@router.get("/public")  # no login: used by the website
async def list_public(response: Response):
    response.headers["Cache-Control"] = "public, max-age=60"
    return await poster_service.list_public()


@router.get("")
async def list_admin(
        is_visible: bool | None = None,
        search: str | None = Query(None, max_length=50),
        page: int = Query(1, ge=1), limit: int = Query(20, ge=1, le=100),
        user=Depends(admin_only)):
    return await poster_service.list_admin(is_visible, search, page, limit)


@router.post("", status_code=201)
async def create(file: UploadFile, data: str = Form(max_length=5000),
                 user=Depends(admin_only)):
    try:
        poster = PosterInput.model_validate_json(data)
    except ValidationError as error:
        raise RequestValidationError(error.errors(
            include_context=False, include_url=False, include_input=False))
    content = await file.read(MAX_BYTES + 1)
    return await poster_service.create(poster, content, user)


@router.put("/{poster_id}")
async def update(poster_id: PosterId, data: PosterInput,
                 user=Depends(admin_only)):
    return await poster_service.update(poster_id, data)


@router.patch("/{poster_id}/image")
async def replace_image(poster_id: PosterId, file: UploadFile,
                        user=Depends(admin_only)):
    content = await file.read(MAX_BYTES + 1)
    return await poster_service.replace_image(poster_id, content)


@router.patch("/{poster_id}/visibility")
async def set_visibility(poster_id: PosterId, data: PosterVisibility,
                         user=Depends(admin_only)):
    return await poster_service.set_visibility(poster_id, data.is_visible)


@router.delete("/{poster_id}")
async def delete(poster_id: PosterId, user=Depends(admin_only)):
    return await poster_service.delete(poster_id)