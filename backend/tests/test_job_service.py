import os
import unittest
from datetime import date, datetime, time, timezone
from io import BytesIO

for key, value in {
    "MONGO_URL": "mongodb://localhost:27017",
    "DB_NAME": "yologen_test",
    "JWT_SECRET": "job-tests-secret-0123456789abcdef",
    "FRONTEND_URL": "http://localhost:5173",
    "SMTP_HOST": "localhost",
    "SMTP_PORT": "587",
    "SMTP_USER": "test@example.com",
    "SMTP_PASSWORD": "test-password",
}.items():
    os.environ.setdefault(key, value)

from fastapi import HTTPException
from openpyxl import Workbook, load_workbook
from pymongo.errors import DuplicateKeyError

from app.config.job_columns import JOB_COLUMNS
from app.schemas.job_schema import JobInput
from app.services.job_service import JobService


class FakeJobs:
    def __init__(self, documents):
        self.documents = documents
        self.list_result = {"items": [], "total": []}
        self.aggregate_result = [{}]
        self.distinct_values = {
            "country": ["India"], "category": ["Engineering"]}
        self.last_query = None
        self.last_pipeline = None
        self.last_list_args = None
        self.distinct_fields = []

    async def find_one(self, query):
        for document in self.documents:
            if "job_id" in query:
                if document["job_id"] == query["job_id"]:
                    return document
            elif (document["dedupe_key"] == query["dedupe_key"]
                  and document["status"] != "Closed"):
                return document
        return None

    async def upsert_sourcing_partner(self, name):
        self.sourcing_partner = name
        return "partner-id"

    async def list(self, query, skip, limit, is_admin):
        self.last_query = query
        self.last_list_args = (skip, limit, is_admin)
        return self.list_result

    async def aggregate(self, pipeline):
        self.last_pipeline = pipeline
        return self.aggregate_result

    async def distinct(self, field):
        self.distinct_fields.append(field)
        return self.distinct_values[field]

    async def find_all(self):
        return self.documents

    async def insert(self, document):
        if any(
                self._active(existing)
                and existing["dedupe_key"] == document["dedupe_key"]
                for existing in self.documents):
            raise DuplicateKeyError("active job already exists")
        self.documents.append(document)

    async def update(self, job_id, changes):
        document = next(
            (job for job in self.documents if job["job_id"] == job_id), None)
        if not document:
            return False
        status = changes.get("status", document["status"])
        if self._active({"status": status}) and any(
                existing["job_id"] != job_id
                and self._active(existing)
                and existing["dedupe_key"] == document["dedupe_key"]
                for existing in self.documents):
            raise DuplicateKeyError("active job already exists")
        document.update(changes)
        return True

    @staticmethod
    def _active(document):
        return document["status"] in ("Open", "On Hold")


class FakeCounters:
    def __init__(self):
        self.names = []

    async def next(self, name):
        self.names.append(name)
        return 1


def job_input():
    return JobInput(
        category="Engineering",
        name="Software Engineer",
        status="Open",
        country="India",
        location="Pune",
        client="Example Client",
        salary="Competitive",
        currency="INR",
        vacancy=2,
        sourcing_partner="Direct",
        experience="3 years",
        qualification="Bachelor's degree")


class JobServiceTests(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        self.data = job_input()
        self.dedupe_key = "|".join(
            value.casefold() for value in (
                self.data.name, self.data.country, self.data.location,
                self.data.client, self.data.sourcing_partner))
        self.user = {"_id": "admin-id", "role": "admin"}

    async def test_closed_duplicate_does_not_block_new_active_job(self):
        jobs = FakeJobs([{
            "job_id": "YGJ2512001", "dedupe_key": self.dedupe_key,
            "status": "Closed"}])
        service = JobService(jobs, FakeCounters())

        result = await service.save(self.data, self.user)

        self.assertEqual(result["action"], "added")
        self.assertEqual(len(jobs.documents), 2)
        self.assertEqual(jobs.documents[0]["status"], "Closed")
        self.assertEqual(jobs.documents[1]["status"], "Open")

    async def test_active_duplicate_still_conflicts_for_manual_creation(self):
        jobs = FakeJobs([{
            "job_id": "YGJ2512001", "dedupe_key": self.dedupe_key,
            "status": "Open"}])
        service = JobService(jobs, FakeCounters())

        with self.assertRaises(HTTPException) as raised:
            await service.save(self.data, self.user)

        self.assertEqual(raised.exception.status_code, 409)
        self.assertEqual(len(jobs.documents), 1)

    async def test_reopening_closed_duplicate_returns_conflict(self):
        jobs = FakeJobs([
            {"job_id": "YGJ2512001", "dedupe_key": self.dedupe_key,
             "status": "Closed"},
            {"job_id": "YGJ2512002", "dedupe_key": self.dedupe_key,
             "status": "Open"},
        ])
        service = JobService(jobs, FakeCounters())

        with self.assertRaises(HTTPException) as raised:
            await service.change_status("YGJ2512001", "Open", self.user)

        self.assertEqual(raised.exception.status_code, 409)
        self.assertEqual(jobs.documents[0]["status"], "Closed")

    async def test_list_jobs_adds_date_range_filter(self):
        jobs = FakeJobs([])
        service = JobService(jobs, FakeCounters())
        start = date(2026, 1, 2)
        end = date(2026, 1, 9)
        filters = {
            "status": None, "source": None, "country": None,
            "category": None, "search": None,
            "from_date": start, "to_date": end}

        await service.list_jobs(filters, 2, 10, self.user)

        self.assertEqual(jobs.last_query["date_added"], {
            "$gte": datetime.combine(start, time.min, timezone.utc),
            "$lte": datetime.combine(end, time.min, timezone.utc)})
        self.assertEqual(jobs.last_list_args, (10, 10, True))

    async def test_job_overview_uses_current_recruiter_field(self):
        jobs = FakeJobs([])
        jobs.aggregate_result = [{"by_status": [], "vacancies": []}]
        service = JobService(jobs, FakeCounters())

        result = await service.overview(self.user)

        facets = jobs.last_pipeline[0]["$facet"]
        self.assertIn("by_recruiter", facets)
        self.assertEqual(facets["by_recruiter"][0]["$group"]["_id"],
                         "$sourcing_partner")
        self.assertEqual(result["by_status"], [])

    async def test_job_filter_options_return_distinct_fields(self):
        service = JobService(FakeJobs([]), FakeCounters())

        result = await service.filter_options()

        self.assertEqual(result, {
            "countries": ["India"], "categories": ["Engineering"]})

    async def test_job_template_uses_branded_header_style(self):
        service = JobService(FakeJobs([]), FakeCounters())

        content = await service.template()
        sheet = load_workbook(BytesIO(content)).active

        self.assertEqual(sheet["A1"].value, "Job ID")
        headers = [cell.value for cell in sheet[1]]
        self.assertNotIn("S.No", headers)
        self.assertNotIn("Client", headers)
        self.assertIn("Sourcing Partner", headers)
        self.assertTrue(sheet["A1"].font.bold)
        self.assertEqual(sheet["A1"].font.sz, 12)
        self.assertEqual(sheet["A1"].fill.fgColor.rgb, "FF8200F5")
        self.assertEqual(sheet["A1"].font.color.rgb, "FFFFFFFF")
        self.assertEqual(sheet.freeze_panes, "A2")
        self.assertEqual(sheet.auto_filter.ref, sheet.dimensions)

    async def test_job_download_uses_branded_header_style(self):
        service = JobService(FakeJobs([]), FakeCounters())

        content = await service.download()
        sheet = load_workbook(BytesIO(content)).active

        self.assertTrue(sheet["A1"].font.bold)
        self.assertEqual(sheet["A1"].fill.fgColor.rgb, "FF8200F5")
        self.assertEqual(sheet.freeze_panes, "A2")

    async def test_job_download_omits_serial_number_and_keeps_job_ids(self):
        jobs = FakeJobs([
            {"job_id": "YGJ2601001"},
            {"job_id": "YGJ2601002"},
        ])
        service = JobService(jobs, FakeCounters())

        content = await service.download()
        sheet = load_workbook(BytesIO(content)).active

        self.assertEqual(sheet["A1"].value, "Job ID")
        self.assertNotIn("S.No", [cell.value for cell in sheet[1]])
        self.assertEqual(sheet["A2"].value, "YGJ2601001")
        self.assertEqual(sheet["A3"].value, "YGJ2601002")

    async def test_job_input_uses_sourcing_partner_as_client(self):
        data = JobInput(**{
            **self.data.model_dump(),
            "client": "Different legacy client",
        })

        self.assertEqual(data.client, data.sourcing_partner)

    async def test_job_text_is_normalized_from_camel_and_snake_case(self):
        data = JobInput(**{
            **self.data.model_dump(),
            "category": "human_resources",
            "name": "seniorNurse",
            "status": "on_hold",
            "country": "UNITED ARAB EMIRATES",
            "salary": "monthly_salary",
            "currency": "usd",
            "sourcing_partner": "directAgency",
            "experience": "3_years_experience",
            "qualification": "bachelor's_degree",
        })

        self.assertEqual(data.category, "Human Resources")
        self.assertEqual(data.name, "Senior Nurse")
        self.assertEqual(data.status, "On Hold")
        self.assertEqual(data.country, "United Arab Emirates")
        self.assertEqual(data.salary, "Monthly Salary")
        self.assertEqual(data.currency, "USD")
        self.assertEqual(data.sourcing_partner, "Direct Agency")
        self.assertEqual(data.experience, "3 Years Experience")
        self.assertEqual(data.qualification, "Bachelor's Degree")

    async def test_job_sheet_import_normalizes_text_values(self):
        jobs = FakeJobs([])
        service = JobService(jobs, FakeCounters())
        workbook = Workbook()
        sheet = workbook.active
        sheet.append(["S.No", *JOB_COLUMNS])
        values = {
            "S.No": 42,
            "Job Category": "health_care",
            "Job Name": "seniorNurse",
            "Status": "open",
            "Country": "UNITED ARAB EMIRATES",
            "Location": "ABU DHABI",
            "Salary": "monthly_salary",
            "Currency": "aed",
            "Vacancy": 3,
            "Sourcing Partner": "agencyOne",
            "Experience": "three_years",
            "Qualification": "bachelor's_degree",
        }
        sheet.append([values.get(header) for header in ["S.No", *JOB_COLUMNS]])
        output = BytesIO()
        workbook.save(output)

        report = await service.upload(output.getvalue(), self.user)

        self.assertEqual(report["added"], 1)
        job = jobs.documents[0]
        self.assertEqual(job["name"], "Senior Nurse")
        self.assertEqual(job["category"], "Health Care")
        self.assertEqual(job["country"], "United Arab Emirates")
        self.assertEqual(job["currency"], "AED")
        self.assertEqual(job["sourcing_partner"], "Agency One")
        self.assertEqual(job["client"], "Agency One")
        self.assertNotIn("serial_no", job)

    async def test_job_sheet_preview_reports_missing_headers_without_side_effects(self):
        jobs = FakeJobs([])
        counters = FakeCounters()
        service = JobService(jobs, counters)
        workbook = Workbook()
        sheet = workbook.active
        sheet.append(["Job Name"])
        sheet.append(["Senior Nurse"])
        output = BytesIO()
        workbook.save(output)

        preview = await service.preview_upload(output.getvalue())

        self.assertIn("Job Category", preview["missing_columns"])
        self.assertEqual(preview["total_rows"], 1)
        self.assertEqual(preview["preview"][0]["job_id"], None)
        self.assertEqual(jobs.documents, [])
        self.assertEqual(counters.names, [])

    async def test_job_sheet_preview_and_upload_report_each_missing_field(self):
        jobs = FakeJobs([])
        counters = FakeCounters()
        service = JobService(jobs, counters)
        workbook = Workbook()
        sheet = workbook.active
        sheet.append(list(JOB_COLUMNS))
        values = {
            "Job Category": "Engineering",
            "Job Name": "Software Engineer",
            "Status": "Open",
            "Location": "Pune",
            "Currency": "INR",
            "Vacancy": 2,
            "Sourcing Partner": "Direct",
            "Experience": "3 years",
            "Qualification": "Bachelor's degree",
        }
        sheet.append([values.get(header) for header in JOB_COLUMNS])
        output = BytesIO()
        workbook.save(output)

        preview = await service.preview_upload(output.getvalue())
        report = await service.upload(output.getvalue(), self.user)

        self.assertEqual(preview["missing_columns"], [])
        self.assertEqual(preview["error_count"], len(preview["errors"]))
        for errors in (preview["errors"], report["errors"]):
            self.assertTrue(any(
                item["row"] == 2 and item["error"].startswith("Country:")
                for item in errors))
            self.assertTrue(any(
                item["row"] == 2 and item["error"].startswith("Salary:")
                for item in errors))
        self.assertEqual(jobs.documents, [])
        self.assertEqual(counters.names, [])


if __name__ == "__main__":
    unittest.main()
