from datetime import date
from typing import Annotated, Literal

from fastapi import (
    APIRouter, Depends, HTTPException, Path, Query, Response, UploadFile)

from app.config.roles import ALL_ROLES
from app.dependencies.auth_guard import require_role
from app.dependencies.container import job_service
from app.schemas.job_schema import JobInput, JobStatusChange
from app.validations.job_validation import JobStatus

router = APIRouter(prefix="/api/jobs", tags=["Jobs"])
partner_router = APIRouter(
    prefix="/api/sourcing-partners", tags=["Sourcing Partners"])
admin_only = require_role("admin")
any_role = require_role(*ALL_ROLES)
JobId = Annotated[str, Path(pattern=r"^[Yy][Gg][Jj]\d{7,}$")]
XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"


@partner_router.get("")
async def list_sourcing_partners(user=Depends(admin_only)):
    return await job_service.list_sourcing_partners()


@router.post("", status_code=201)
async def create(data: JobInput, user=Depends(admin_only)):
    return await job_service.save(data, user)


@router.get("")
async def list_jobs(
        status: JobStatus | None = None,
        source: Literal["manual", "sheet"] | None = None,
        country: str | None = Query(None, max_length=50),
        category: str | None = Query(None, max_length=50),
        search: str | None = Query(None, max_length=50),
        from_date: date | None = None,
        to_date: date | None = None,
        page: int = Query(1, ge=1),
        limit: int = Query(20, ge=1, le=100),
        user=Depends(any_role)):
    filters = {"status": status, "country": country, "category": category,
               "search": search, "from_date": from_date,
               "to_date": to_date,
               "source": source if user["role"] == "admin" else None}
    return await job_service.list_jobs(filters, page, limit, user)


@router.get("/overview")
async def overview(user=Depends(any_role)):
    return await job_service.overview(user)


@router.get("/filter-options")
async def filter_options(user=Depends(any_role)):
    return await job_service.filter_options()


async def read_upload_file(file: UploadFile):
    content = await file.read(5 * 1024 * 1024 + 1)
    if (not (file.filename or "").lower().endswith(".xlsx")
            or len(content) > 5 * 1024 * 1024):
        raise HTTPException(400, "Upload an .xlsx file up to 5 MB")
    return content


@router.post("/upload/preview")
async def preview_upload(file: UploadFile, user=Depends(admin_only)):
    content = await read_upload_file(file)
    return await job_service.preview_upload(content)


@router.post("/upload")
async def upload(file: UploadFile, user=Depends(admin_only)):
    content = await read_upload_file(file)
    return await job_service.upload(content, user)


@router.get("/download")
async def download(user=Depends(admin_only)):
    return Response(
        await job_service.download(), media_type=XLSX,
        headers={"Content-Disposition": 'attachment; filename="jobs.xlsx"'})


@router.get("/template")
async def template(user=Depends(admin_only)):
    return Response(
        await job_service.template(), media_type=XLSX,
        headers={"Content-Disposition":
                 'attachment; filename="job_template.xlsx"'})


# keep the {job_id} routes below /download and /template
@router.get("/{job_id}")
async def get_job(job_id: JobId, user=Depends(any_role)):
    return await job_service.get_job(job_id.upper(), user)


@router.put("/{job_id}")
async def update(job_id: JobId, data: JobInput, user=Depends(admin_only)):
    return await job_service.save(data, user, job_id.upper())


@router.patch("/{job_id}/status")
async def change_status(job_id: JobId, data: JobStatusChange,
                        user=Depends(admin_only)):
    return await job_service.change_status(job_id.upper(), data.status, user)