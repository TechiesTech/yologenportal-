import re
from datetime import datetime, time, timedelta, timezone
from io import BytesIO
from itertools import islice

from fastapi import HTTPException
from fastapi.concurrency import run_in_threadpool
from openpyxl import Workbook, load_workbook
from openpyxl.styles import Alignment, Font, PatternFill
from pydantic import ValidationError
from pymongo.errors import DuplicateKeyError

from app.config.job_columns import JOB_COLUMNS, REQUIRED_COLUMNS
from app.config.settings import IST
from app.models.job_model import Job
from app.schemas.job_schema import JobInput


class JobService:
    def __init__(self, jobs, counters):
        self.jobs = jobs
        self.counters = counters

    @staticmethod
    def style_job_sheet(sheet):
        header_fill = PatternFill(
            fill_type="solid", fgColor="FF8200F5")
        header_font = Font(bold=True, color="FFFFFFFF", size=12)
        header_alignment = Alignment(
            horizontal="center", vertical="center", wrap_text=True)
        for cell in sheet[1]:
            cell.fill = header_fill
            cell.font = header_font
            cell.alignment = header_alignment
            sheet.column_dimensions[cell.column_letter].width = min(
                max(len(str(cell.value)) + 3, 14), 26)
        sheet.row_dimensions[1].height = 28
        sheet.freeze_panes = "A2"
        sheet.auto_filter.ref = sheet.dimensions

    async def save(self, data: JobInput, user: dict,
                   job_id: str | None = None, source: str = "manual"):
        job = Job(**data.model_dump())
        document = job.model_dump(exclude_none=True)
        for field in ("date_added", "deadline"):
            if field in document:
                document[field] = datetime.combine(
                    document[field], time.min, timezone.utc)

        query = ({"job_id": job_id} if job_id else
                 {"dedupe_key": job.dedupe_key, "status": {"$ne": "Closed"}})
        existing = await self.jobs.find_one(query)
        if job_id and not existing:
            raise HTTPException(404, "Job ID not found")
        if existing and not job_id and source == "manual":
            raise HTTPException(409, f"Job exists as {existing['job_id']}")

        document["sourcing_partner_id"] = (
            await self.jobs.upsert_sourcing_partner(data.sourcing_partner))
        document["updated_by"] = user["_id"]
        document["updated_at"] = datetime.now(timezone.utc)
        try:
            if existing:
                document.pop("date_added", None)
                if data.remaining is None:
                    document["remaining"] = min(
                        existing["remaining"], data.vacancy)
                await self.jobs.update(existing["job_id"], document)
                return {"job_id": existing["job_id"], "action": "updated"}

            today = datetime.combine(
                datetime.now(IST).date(), time.min, timezone.utc)
            if source == "manual":
                document["date_added"] = today
            else:
                document.setdefault("date_added", today)

            # one counter per month, so numbers restart at 001
            period = f"{document['date_added']:%y%m}"
            sequence = await self.counters.next(f"job_id:{period}")

            document.setdefault("remaining", data.vacancy)
            document.update(
                job_id=f"YGJ{period}{sequence:03d}", source=source,
                created_at=document["updated_at"])
            await self.jobs.insert(document)
            return {"job_id": document["job_id"], "action": "added"}
        except DuplicateKeyError:
            raise HTTPException(409, "This job already exists")

    async def list_jobs(self, filters: dict, page: int, limit: int,
                        user: dict):
        query, dates = {}, {}
        for field in ("status", "source"):
            if filters[field]:
                query[field] = filters[field]
        for field in ("country", "category"):
            if filters[field]:
                query[field] = {
                    "$regex": f"^{re.escape(filters[field])}$",
                    "$options": "i"}
        if filters["search"]:
            query["name"] = {
                "$regex": re.escape(filters["search"]), "$options": "i"}
        for key, operator in (("from_date", "$gte"), ("to_date", "$lte")):
            if filters[key]:
                dates[operator] = datetime.combine(
                    filters[key], time.min, timezone.utc)
        if dates:
            query["date_added"] = dates

        result = await self.jobs.list(
            query, (page - 1) * limit, limit, user["role"] == "admin")
        total = result["total"][0]["count"] if result["total"] else 0
        return {"items": result["items"], "total": total, "page": page}

    async def overview(self, user: dict):
        today = datetime.combine(
            datetime.now(IST).date(), time.min, timezone.utc)
        open_only = {"$match": {"status": "Open"}}
        facets = {
            "by_status": [{"$group": {
                "_id": "$status", "count": {"$sum": 1}}}],
            "open_by_country": [open_only, {"$group": {
                "_id": "$country", "count": {"$sum": 1}}}],
            "vacancies": [open_only, {"$group": {
                "_id": None, "total": {"$sum": "$vacancy"},
                "remaining": {"$sum": "$remaining"}}}],
            "closing_in_7_days": [
                open_only,
                {"$match": {"deadline": {
                    "$gte": today, "$lte": today + timedelta(days=7)}}},
                {"$count": "count"}]}
        if user["role"] == "admin":
            facets["by_recruiter"] = [{"$group": {
                "_id": "$sourcing_partner", "count": {"$sum": 1}}}]
        return (await self.jobs.aggregate([{"$facet": facets}]))[0]

    async def filter_options(self):
        return {"countries": await self.jobs.distinct("country"),
                "categories": await self.jobs.distinct("category")}

    async def get_job(self, job_id: str, user: dict):
        job = await self.jobs.get(job_id, user["role"] == "admin")
        if not job:
            raise HTTPException(404, "Job not found")
        return job

    async def change_status(self, job_id: str, status: str, user: dict):
        try:
            found = await self.jobs.update(job_id, {
                "status": status, "updated_by": user["_id"],
                "updated_at": datetime.now(timezone.utc)})
        except DuplicateKeyError:
            raise HTTPException(409, "A newer active job already exists")
        if not found:
            raise HTTPException(404, "Job not found")
        return {"job_id": job_id, "status": status}

    async def list_sourcing_partners(self):
        return await self.jobs.list_sourcing_partners()

    async def upload(self, content: bytes, user: dict):
        try:
            rows = await run_in_threadpool(lambda: list(islice(
                load_workbook(BytesIO(content), read_only=True,
                              data_only=True).active.iter_rows(
                    values_only=True), 5002)))
        except Exception:
            raise HTTPException(400, "Not a valid Excel file")

        headers = [str(h).strip() if h else "" for h in rows[0]] if rows else []
        missing = [c for c in REQUIRED_COLUMNS if c not in headers]
        if missing:
            raise HTTPException(400, f"Missing columns: {', '.join(missing)}")
        if len(rows) > 5001:
            raise HTTPException(400, "Maximum 5000 rows")

        report = {"added": 0, "updated": 0, "errors": []}
        for number, row in enumerate(rows[1:], start=2):
            if all(cell is None for cell in row):
                continue
            values = {JOB_COLUMNS[h]: cell for h, cell in zip(headers, row)
                      if h in JOB_COLUMNS and cell not in (None, "")}
            job_id = str(values.pop("job_id", "")).strip().upper() or None
            try:
                result = await self.save(
                    JobInput(**values), user, job_id, source="sheet")
                report[result["action"]] += 1
            except ValidationError as error:
                first = error.errors()[0]
                field = ".".join(map(str, first["loc"]))
                report["errors"].append(
                    {"row": number, "error": f"{field}: {first['msg']}"})
            except HTTPException as error:
                report["errors"].append({"row": number, "error": error.detail})
        return report

    async def download(self) -> bytes:
        book = Workbook()
        sheet = book.active
        sheet.append(list(JOB_COLUMNS))
        for job in await self.jobs.find_all():
            for field in ("date_added", "deadline"):
                if job.get(field):
                    job[field] = job[field].date()
            sheet.append([job.get(f) for f in JOB_COLUMNS.values()])
            for cell in sheet[sheet.max_row]:
                if cell.data_type == "f":
                    cell.data_type = "s"  # never run text as a formula
        self.style_job_sheet(sheet)
        output = BytesIO()
        book.save(output)
        return output.getvalue()

    async def template(self) -> bytes:
        book = Workbook()
        sheet = book.active
        sheet.append(list(JOB_COLUMNS))
        self.style_job_sheet(sheet)
        output = BytesIO()
        book.save(output)
        return output.getvalue()