import re
from datetime import datetime, time, timedelta, timezone
from io import BytesIO
from pathlib import Path
from uuid import uuid4

from fastapi import HTTPException
from fastapi.concurrency import run_in_threadpool
from openpyxl import Workbook
from pymongo.errors import DuplicateKeyError

from app.config.settings import IST
from app.models.candidate_model import Candidate
from app.schemas.candidate_schema import (
    CandidateDetails, CandidateIntake, CandidateUpdate, DocumentReview,
    ReferredBy, StageChange)
from app.validations.candidate_validation import DocType

UPLOADS = Path(__file__).resolve().parents[2] / "private_uploads"
SIGNATURES = {
    b"%PDF": "application/pdf",
    b"\xff\xd8\xff": "image/jpeg",
    b"\x89PNG": "image/png",
}
ADMIN_VIEW = {"_id": 0, "created_by.id": 0, "assigned_to.id": 0}
EMPLOYEE_VIEW = {
    "_id": 0, "application_id": 1, "name": 1, "job_id": 1,
    "job_name": 1, "stage": 1, "assigned_to.name": 1}
REQUIRED_DOCS = (
    "passport_front", "passport_back", "pan_card", "aadhar_card",
    "photo", "resume", "education")
CLOSED = ["Joined", "Rejected", "Withdrawn"]
NEXT_STAGES = {
    "Assigned": {"Profile Confirmed"},
    "Profile Confirmed": {"Documents Pending", "Documents Verified"},
    "Documents Pending": {"Documents Verified"},
    "Documents Verified": {"Interview"},
    "Interview": {"Interview", "Selected"},
    "Selected": {"Visa Processing"},
    "Visa Processing": {"Joined"},
}
DOC_STAGES = {"Documents Verified", "Interview", "Selected",
              "Visa Processing", "Joined"}
EMPLOYEE_FIELDS = (
    "application_id", "name", "mobile", "job_id", "job_name", "stage")
LIST_FIELDS = (*EMPLOYEE_FIELDS, "interview_date", "follow_up_date",
               "passport_expiry")
COPY_FIELDS = (
    "passport_number", "passport_expiry", "pan_number", "aadhar_number",
    "address", "current_location", "marital_status", "emergency_name",
    "emergency_mobile", "overseas_experience", "languages")
FIELDS = (
    *EMPLOYEE_FIELDS,
    "father_name", "email", "date_of_birth", "gender", "experience",
    "qualification", "interview_date", "follow_up_date", "passport_number",
    "passport_expiry", "pan_number", "aadhar_number", "current_location",
    "address", "marital_status",
    "emergency_name", "emergency_mobile", "overseas_experience", "languages",
    "expected_salary", "available_from", "notes", "created_at")


class CandidateService:
    def __init__(self, candidates, users, jobs, counters):
        self.candidates = candidates
        self.users = users
        self.jobs = jobs
        self.counters = counters

    @staticmethod
    def history_entry(action: str, user: dict, **extra) -> dict:
        return {"action": action, "by": user["name"],
                "at": datetime.now(timezone.utc), **extra}

    async def create(self, data: CandidateIntake, user: dict):
        job = await self.jobs.find_one({"job_id": data.job_id})
        if not job or job["status"] != "Open":
            raise HTTPException(409, "Job is not open")
        if await self.candidates.find_one(
                {"mobile": data.mobile, "active": True}, {"_id": 1}):
            raise HTTPException(409, "Candidate has an active application")

        now = datetime.now(timezone.utc)
        find_latest = getattr(self.candidates, "find_latest", None)
        previous = (await find_latest({"mobile": data.mobile})
                    if find_latest else
                    await self.candidates.find_one({"mobile": data.mobile}))
        referred = (previous["referred_by"] if previous else
                    await self.resolve_referrer(data.referred_by, now))
        period = f"{now.astimezone(IST):%y%m}"
        sequence = await self.counters.next(f"application_id:{period}")
        person = {
            "id": user["_id"], "emp_id": user["emp_id"],
            "name": user["name"]}
        is_counsellor = user["role"] == "counsellor"
        candidate = Candidate(
            **data.model_dump(mode="json", exclude={"referred_by"}),
            application_id=f"YGA{period}{sequence:03d}",
            job_name=job["name"], referred_by=referred,
            stage="Assigned" if is_counsellor else "New",
            created_by=person,
            assigned_to=person if is_counsellor else None,
            created_at=now)
        document = candidate.model_dump(exclude_none=True)
        if previous:
            document["previous_application_id"] = previous["application_id"]
            document.update({field: previous[field]
                             for field in COPY_FIELDS if field in previous})
        try:
            await self.candidates.insert(document)
        except DuplicateKeyError:
            raise HTTPException(409, "Mobile or passport is already active")
        return {"application_id": candidate.application_id}

    async def update_basic(
            self, application_id: str, data: CandidateUpdate, user: dict):
        await self.get_editable(application_id, user)
        changes = data.model_dump(mode="json", exclude_none=True)
        if not changes:
            return {"message": "Nothing to update"}
        try:
            await self.candidates.update(
                {"application_id": application_id},
                {"$set": changes, "$push": {"history": self.history_entry(
                    "Basic details edited", user, fields=list(changes))}})
        except DuplicateKeyError:
            raise HTTPException(409, "Mobile already in an active application")
        return {"message": "Candidate updated"}

    async def resolve_referrer(
            self, data: ReferredBy, now: datetime) -> dict[str, object]:
        result = {"type": data.type, "referred_at": now}
        if data.type in ("Employee", "Counsellor"):
            staff = await self.users.find_one({
                "emp_id": data.emp_id, "role": data.type.lower(),
                "status": "active"})
            if not staff:
                raise HTTPException(422, "Staff member not found")
            result.update(referrer_id=staff["emp_id"], name=staff["name"])
        elif data.type == "Candidate":
            person = await self.candidates.find_one({"mobile": data.mobile})
            if not person:
                raise HTTPException(422, "Referring candidate not found")
            result.update(
                referrer_id=person["application_id"], name=person["name"])
        elif data.type == "External":
            referrer = await self.candidates.find_referrer(data.mobile)
            if not referrer:
                number = await self.counters.next("referrer_id")
                referrer = {
                    "referrer_id": f"YGR{number:03d}", "name": data.name,
                    "mobile": data.mobile, "created_at": now}
                try:
                    await self.candidates.insert_referrer(referrer)
                except DuplicateKeyError:
                    referrer = await self.candidates.find_referrer(data.mobile)
                    if not referrer:
                        raise HTTPException(409, "Referrer could not be saved")
            result.update(
                referrer_id=referrer["referrer_id"], name=referrer["name"])
        elif data.type == "Social Media":
            result.update(name=data.name)
        return result

    async def build_query(self, filters: dict, user: dict):
        role, parts = user["role"], []
        if role == "counsellor":
            parts.append({"assigned_to.id": user["_id"]})
        if role == "employee":
            parts.append({"created_by.id": user["_id"]})

        for key in ("stage", "job_id"):
            if filters.get(key):
                parts.append({key: filters[key]})
        if filters.get("search"):
            text = {"$regex": re.escape(filters["search"]), "$options": "i"}
            parts.append({"$or": [
                {"name": text}, {"mobile": text}, {"application_id": text}]})
        if filters.get("from_date"):
            parts.append({"created_at": {"$gte": datetime.combine(
                filters["from_date"], time.min, IST)}})
        if filters.get("to_date"):
            parts.append({"created_at": {"$lt": datetime.combine(
                filters["to_date"] + timedelta(days=1), time.min, IST)}})

        today = datetime.now(IST).date()
        if role != "employee":
            if filters.get("country"):
                pattern = f"^{re.escape(filters['country'])}$"
                parts.append({"job_id": {
                    "$in": await self.candidates.job_ids(pattern)}})
            if filters.get("interview_date"):
                parts.append({"interview_date":
                              filters["interview_date"].isoformat()})
            if filters.get("follow_up_due"):
                parts.append({"follow_up_date": {"$lte": today.isoformat()},
                              "stage": {"$nin": CLOSED}})
            if filters.get("passport_expiring"):
                soon = (today + timedelta(days=180)).isoformat()
                parts.append({"passport_expiry": {"$lte": soon},
                              "stage": {"$nin": CLOSED}})
        if role == "admin":
            for key, field in (("counsellor", "assigned_to.emp_id"),
                               ("employee", "created_by.emp_id"),
                               ("referrer", "referred_by.referrer_id")):
                if filters.get(key):
                    parts.append({field: filters[key].upper()})
            if filters.get("unassigned"):
                parts.append({"assigned_to": {"$exists": False}})
            if filters.get("needs_reassign"):
                active = await self.candidates.active_counsellors()
                parts.append({"assigned_to.id": {
                    "$exists": True, "$nin": active}})
        return {"$and": parts} if parts else {}

    async def list_candidates(
            self, filters: dict, page: int, limit: int, user: dict):
        query = await self.build_query(filters, user)
        if user["role"] == "employee":
            view = {"_id": 0, "assigned_to.name": 1,
                    **{field: 1 for field in EMPLOYEE_FIELDS}}
        else:
            view = {"_id": 0, "assigned_to.name": 1, "created_by.name": 1,
                    **{field: 1 for field in LIST_FIELDS}}
        result = await self.candidates.list(
            query, view, (page - 1) * limit, limit)
        total = result["total"][0]["count"] if result["total"] else 0
        return {"items": result["items"], "total": total, "page": page}

    async def overview(self, user: dict):
        role = user["role"]
        scope = await self.build_query({}, user)
        today = datetime.now(IST).date()
        day = datetime.combine(today, time.min, IST)
        month = day.replace(day=1)

        def count(match):
            return [{"$match": match}, {"$count": "n"}]

        facets = {
            "total": [{"$count": "n"}],
            "by_stage": [{"$group": {
                "_id": "$stage", "n": {"$sum": 1}}}],
            "added_today": count({"created_at": {"$gte": day}}),
            "joined_this_month": count({"stage": "Joined", "history": {
                "$elemMatch": {"action": "Joined", "at": {"$gte": month}}}})}
        if role != "employee":
            facets["follow_up_due"] = count({
                "follow_up_date": {"$lte": today.isoformat()},
                "stage": {"$nin": CLOSED}})
            facets["upcoming_interviews"] = count({
                "interview_date": {"$gte": today.isoformat()},
                "stage": "Interview"})
            facets["newly_assigned"] = count({"stage": "Assigned"})
            facets["pending_documents"] = count(
                {"stage": "Documents Pending"})
        if role == "admin":
            facets["unassigned"] = count(
                {"assigned_to": {"$exists": False}})
            for name, field in (("by_counsellor", "$assigned_to"),
                                ("by_employee", "$created_by")):
                facets[name] = [{"$group": {
                    "_id": {"name": f"{field}.name", "stage": "$stage"},
                    "n": {"$sum": 1}}}]

        data = (await self.candidates.aggregate(
            [{"$match": scope}, {"$facet": facets}]))[0]
        result = {key: rows if key.startswith("by_")
                  else (rows[0]["n"] if rows else 0)
                  for key, rows in data.items()}
        result["open_jobs"] = await self.candidates.open_jobs()
        if role == "employee":
            result["my_referrals"] = await self.candidates.referral_count(
                user["emp_id"])
        if role == "admin":
            result["pending_staff"] = await self.candidates.pending_staff()
        return result

    async def filter_options(self, user: dict):
        scope = await self.build_query({}, user)
        rows = await self.candidates.aggregate([
            {"$match": scope},
            {"$group": {"_id": "$job_id", "name": {"$first": "$job_name"}}}])
        return {
            "jobs": [{"job_id": row["_id"], "name": row["name"]}
                     for row in rows],
            "countries": await self.candidates.countries(
                [row["_id"] for row in rows])}

    async def export(self, filters: dict, user: dict) -> bytes:
        query = await self.build_query(filters, user)
        rows = await self.candidates.aggregate(
            [{"$match": query}, {"$limit": 5000}])
        book = Workbook()
        sheet = book.active
        sheet.append([*FIELDS, "counsellor"])
        for row in rows:
            for field in ("mobile", "passport_number", "pan_number",
                          "aadhar_number", "emergency_mobile"):
                value = row.get(field)
                if value:
                    row[field] = f"{'*' * max(0, len(value) - 4)}{value[-4:]}"
            sheet.append([*(row.get(field) for field in FIELDS),
                          row.get("assigned_to", {}).get("name")])
            for cell in sheet[sheet.max_row]:
                if cell.data_type == "f":
                    cell.data_type = "s"
        output = BytesIO()
        book.save(output)
        return output.getvalue()

    async def set_follow_up(
            self, application_id: str, value: str, user: dict):
        await self.get_editable(application_id, user)
        await self.candidates.update(
            {"application_id": application_id},
            {"$set": {"follow_up_date": value}, "$push": {
                "history": self.history_entry("Follow-up set", user)}})
        return {"message": "Follow-up saved"}

    async def summary(self):
        return await self.candidates.summary()

    async def get_owned(
            self, application_id: str, user: dict,
            view: dict[str, int] | None = None) -> dict:
        query = {"application_id": application_id}
        if user["role"] == "counsellor":
            query["assigned_to.id"] = user["_id"]
        if user["role"] == "employee":
            query["created_by.id"] = user["_id"]
            view = EMPLOYEE_VIEW
        candidate = await self.candidates.find_one(query, view)
        if not candidate:
            raise HTTPException(404, "Candidate not found")
        return candidate

    async def get_editable(self, application_id: str, user: dict) -> dict:
        candidate = await self.get_owned(application_id, user)
        if candidate.get("stage") in CLOSED:
            raise HTTPException(409, "Record is closed. View only")
        return candidate

    async def assign(self, application_id: str, emp_id: str, admin: dict):
        staff = await self.users.find_one({
            "emp_id": emp_id, "role": "counsellor", "status": "active"})
        if not staff:
            raise HTTPException(422, "Active counsellor not found")
        candidate = await self.get_owned(application_id, admin)
        stage = "Assigned" if candidate["stage"] == "New" else candidate["stage"]
        changes = {
            "$set": {"stage": stage, "assigned_to": {
                "id": staff["_id"], "emp_id": emp_id, "name": staff["name"]}},
            "$push": {"history": {
                "action": f"Assigned to {staff['name']}",
                "by": admin["name"], "at": datetime.now(timezone.utc)}}}
        if not await self.candidates.update(
                {"application_id": application_id}, changes):
            raise HTTPException(404, "Candidate not found")
        return {"message": "Counsellor assigned"}

    async def update_details(
            self, application_id: str, data: CandidateDetails, user: dict):
        candidate = await self.get_editable(application_id, user)
        changes = data.model_dump(
            mode="json", exclude_none=True, exclude={"consent"})
        if data.consent and not candidate.get("consent_at"):
            changes["consent_at"] = datetime.now(timezone.utc)
        if not (data.consent or candidate.get("consent_at")):
            raise HTTPException(409, "Candidate details must be confirmed before continuing")
        if not changes:
            return {"message": "Nothing to update"}
        try:
            updated = await self.candidates.update(
                {"application_id": application_id},
                {"$set": changes, "$push": {"history": self.history_entry(
                    "Details edited", user, fields=list(changes))}})
        except DuplicateKeyError:
            raise HTTPException(409, "Passport number already exists")
        if not updated:
            raise HTTPException(404, "Candidate not found")
        return {"message": "Details saved"}

    async def change_stage(
            self, application_id: str, data: StageChange, user: dict):
        candidate = await self.get_owned(application_id, user)
        current, target = candidate["stage"], data.stage
        job_id = candidate["job_id"]
        if not candidate.get("assigned_to"):
            raise HTTPException(409, "Assign a counsellor first")

        allowed = set(NEXT_STAGES.get(current, set()))
        if current not in CLOSED:
            allowed |= {"Rejected", "Withdrawn"}
        if user["role"] == "admin":
            if current in ("Rejected", "Withdrawn"):
                allowed.add("Profile Confirmed")
            if current == "Joined":
                allowed.add("Withdrawn")
        if target not in allowed:
            raise HTTPException(409, f"Cannot move from {current} to {target}")

        documents = candidate.get("documents", {})
        if target in DOC_STAGES and any(
                documents.get(name, {}).get("status") != "Verified"
                for name in REQUIRED_DOCS):
            raise HTTPException(409, "Required documents are not verified")
        if target == "Visa Processing":
            valid_until = datetime.now(IST).date() + timedelta(days=180)
            if not candidate.get("passport_number") or (
                    candidate.get("passport_expiry", "")
                    < valid_until.isoformat()):
                raise HTTPException(409, "Passport missing or expiring soon")

        taken = False
        if target in ("Interview", "Selected"):
            job = await self.jobs.find_one({"job_id": job_id})
            if not job or job["status"] != "Open":
                raise HTTPException(409, "Job is not open")
            if (target == "Selected"
                    and application_id not in job.get("seats", [])):
                taken = await self.jobs.take_seat(job_id, application_id)
                if not taken:
                    raise HTTPException(409, "No vacancy left")

        changes = data.model_dump(mode="json", exclude_none=True)
        changes["active"] = target not in ("Rejected", "Withdrawn")
        try:
            updated = await self.candidates.update(
                {"application_id": application_id, "stage": current},
                {"$set": changes, "$push": {
                    "history": self.history_entry(target, user)}})
        except DuplicateKeyError:
            raise HTTPException(409, "A newer application is already active")
        if not updated:
            if taken:
                await self.jobs.release_seat(job_id, application_id)
            raise HTTPException(409, "Candidate was changed. Reload")
        if target in ("Rejected", "Withdrawn"):
            await self.jobs.release_seat(job_id, application_id)
        return {"message": "Stage updated"}

    async def upload(
            self, application_id: str, doc_type: DocType, content: bytes,
            user: dict):
        candidate = await self.get_editable(application_id, user)
        if not candidate.get("consent_at"):
            raise HTTPException(409, "Candidate details must be saved before uploading documents")
        content_type = next(
            (kind for signature, kind in SIGNATURES.items()
             if content.startswith(signature)), None)
        if not content_type or len(content) > 5 * 1024 * 1024:
            raise HTTPException(400, "Use PDF, JPG or PNG up to 5 MB")
        folder = UPLOADS / candidate["application_id"]
        folder.mkdir(parents=True, exist_ok=True)
        file_name = f"{doc_type}_{uuid4().hex}"
        path = folder / file_name
        previous = candidate.get("documents", {}).get(doc_type, {})
        await run_in_threadpool(path.write_bytes, content)
        changes = {"$set": {
            f"documents.{doc_type}": {
                "status": "Received", "file_name": file_name,
                "content_type": content_type,
                "uploaded_by": user["name"],
                "uploaded_at": datetime.now(timezone.utc)}},
            "$push": {"history": self.history_entry(
                f"Uploaded {doc_type}", user,
                previous_file=previous.get("file_name", doc_type)
                if previous else None)}}
        if not await self.candidates.update(
                {"application_id": application_id}, changes):
            raise HTTPException(404, "Candidate not found")
        return {"message": "Uploaded"}

    async def get_document(
            self, application_id: str, doc_type: DocType, user: dict
            ) -> tuple[Path, str]:
        candidate = await self.get_owned(application_id, user)
        document = candidate.get("documents", {}).get(doc_type)
        if not document:
            raise HTTPException(404, "Document not found")
        path = (UPLOADS / candidate["application_id"]
                / document.get("file_name", doc_type))
        if not path.is_file():
            raise HTTPException(404, "Document file not found")
        return path, document["content_type"]

    async def review(
            self, application_id: str, doc_type: DocType,
            data: DocumentReview, user: dict):
        await self.get_editable(application_id, user)
        await self.get_document(application_id, doc_type, user)
        changes = {
            "$set": {f"documents.{doc_type}.status": data.status,
                     f"documents.{doc_type}.reason": data.reason,
                     f"documents.{doc_type}.reviewed_by": user["name"]},
            "$push": {"history": self.history_entry(
                f"{doc_type} {data.status}", user)}}
        if not await self.candidates.update(
                {"application_id": application_id}, changes):
            raise HTTPException(404, "Candidate not found")
        return {"message": f"Document {data.status.lower()}"}

