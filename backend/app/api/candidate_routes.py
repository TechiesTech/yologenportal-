from datetime import date
from typing import Annotated

from fastapi import APIRouter, Depends, Path, Query, Response, UploadFile
from fastapi.responses import FileResponse

from app.config.roles import ALL_ROLES
from app.dependencies.auth_guard import require_role
from app.dependencies.container import candidate_service
from app.schemas.candidate_schema import (
    AssignCounsellor, CandidateDetails, CandidateIntake, CandidateUpdate,
    DocumentReview, StageChange)
from app.validations.candidate_validation import DocType

router = APIRouter(prefix="/api/candidates", tags=["Candidates"])
admin_only = require_role("admin")
handlers = require_role("admin", "counsellor")
any_role = require_role(*ALL_ROLES)
AppId = Annotated[str, Path(pattern=r"^YGA\d{7,}$")]


@router.post("", status_code=201)
async def create(data: CandidateIntake, user=Depends(any_role)):
    return await candidate_service.create(data, user)


def get_filters(
        stage: str | None = Query(None, max_length=30),
        job_id: str | None = Query(None, max_length=15),
        country: str | None = Query(None, max_length=50),
        counsellor: str | None = Query(None, max_length=12),
        employee: str | None = Query(None, max_length=12),
        referrer: str | None = Query(None, max_length=12),
        search: str | None = Query(None, max_length=50),
        from_date: date | None = None,
        to_date: date | None = None,
        interview_date: date | None = None,
        follow_up_due: bool = False,
        passport_expiring: bool = False,
        unassigned: bool = False,
        needs_reassign: bool = False):
    return dict(locals())


@router.get("")
async def list_candidates(
        filters=Depends(get_filters),
        page: int = Query(1, ge=1), limit: int = Query(20, ge=1, le=100),
        user=Depends(any_role)):
    return await candidate_service.list_candidates(filters, page, limit, user)


@router.get("/summary", dependencies=[Depends(admin_only)])
async def summary():
    return await candidate_service.summary()


@router.get("/overview")
async def overview(user=Depends(any_role)):
    return await candidate_service.overview(user)


@router.get("/filter-options")
async def filter_options(user=Depends(any_role)):
    return await candidate_service.filter_options(user)


@router.get("/export")
async def export(filters=Depends(get_filters), user=Depends(admin_only)):
    return Response(
        await candidate_service.export(filters, user),
        media_type="application/vnd.openxmlformats-officedocument."
                   "spreadsheetml.sheet",
        headers={"Content-Disposition":
                 'attachment; filename="candidates.xlsx"'})


@router.get("/{application_id}")
async def get_candidate(application_id: AppId, user=Depends(any_role)):
    view = {"_id": 0, "created_by.id": 0, "assigned_to.id": 0}
    return await candidate_service.get_owned(application_id, user, view)


@router.patch("/{application_id}")
async def update_basic(
        application_id: AppId, data: CandidateUpdate,
        user=Depends(handlers)):
    return await candidate_service.update_basic(application_id, data, user)


@router.patch("/{application_id}/assign")
async def assign(
        application_id: AppId, data: AssignCounsellor,
        user=Depends(admin_only)):
    return await candidate_service.assign(
        application_id, data.emp_id, user)


@router.patch("/{application_id}/details")
async def details(
        application_id: AppId, data: CandidateDetails,
        user=Depends(handlers)):
    return await candidate_service.update_details(
        application_id, data, user)


@router.patch("/{application_id}/stage")
async def stage(
        application_id: AppId, data: StageChange,
        user=Depends(handlers)):
    return await candidate_service.change_stage(
        application_id, data, user)


@router.post("/{application_id}/documents/{doc_type}")
async def upload(
        application_id: AppId, doc_type: DocType, file: UploadFile,
        user=Depends(handlers)):
    content = await file.read(5 * 1024 * 1024 + 1)
    return await candidate_service.upload(
        application_id, doc_type, content, user)


@router.get("/{application_id}/documents/{doc_type}")
async def download(
        application_id: AppId, doc_type: DocType,
        user=Depends(handlers)):
    path, content_type = await candidate_service.get_document(
        application_id, doc_type, user)
    return FileResponse(path, media_type=content_type)


@router.patch("/{application_id}/documents/{doc_type}/review")
async def review(
        application_id: AppId, doc_type: DocType, data: DocumentReview,
        user=Depends(handlers)):
    return await candidate_service.review(
        application_id, doc_type, data, user)


@router.patch("/{application_id}/follow-up")
async def follow_up(
        application_id: AppId, follow_up_date: date,
        user=Depends(handlers)):
    return await candidate_service.set_follow_up(
        application_id, follow_up_date.isoformat(), user)
