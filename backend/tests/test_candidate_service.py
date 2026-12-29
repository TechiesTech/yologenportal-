import asyncio
import os
import tempfile
import unittest
from datetime import date, timedelta
from io import BytesIO
from pathlib import Path
from unittest.mock import patch

for key, value in {
    "MONGO_URL": "mongodb://localhost:27017",
    "DB_NAME": "yologen_test",
    "JWT_SECRET": "candidate-tests-secret-0123456789abcdef",
    "FRONTEND_URL": "http://localhost:5173",
    "SMTP_HOST": "localhost",
    "SMTP_PORT": "587",
    "SMTP_USER": "test@example.com",
    "SMTP_PASSWORD": "test-password",
}.items():
    os.environ.setdefault(key, value)

from fastapi import HTTPException
from bson import ObjectId
from openpyxl import load_workbook
from pydantic import ValidationError

from app.schemas.auth_schema import RegisterRequest
from app.schemas.candidate_schema import (
    CandidateDetails, CandidateIntake, DocumentReview, ReferredBy,
    StageChange)
from app.services import candidate_service as candidate_service_module
from app.services.candidate_service import CandidateService


class FakeCandidates:
    def __init__(self):
        self.documents = []
        self.referrers = {}
        self.last_query = None
        self.last_projection = None
        self.last_update = None
        self.last_skip = None
        self.last_limit = None
        self.job_id_values = []
        self.country_values = []
        self.open_job_total = 0
        self.pending_staff_total = 0
        self.counsellor_ids = []
        self.referrals_total = 0
        self.aggregate_result = []
        self.last_pipeline = None

    async def find_one(self, query, projection=None):
        self.last_query = query
        self.last_projection = projection
        for candidate in self.documents:
            if all(self._value(candidate, key) == value
                   for key, value in query.items()):
                return candidate
        return None

    async def insert(self, document):
        if any(doc["mobile"] == document["mobile"]
               for doc in self.documents):
            from pymongo.errors import DuplicateKeyError
            raise DuplicateKeyError("duplicate mobile")
        self.documents.append(document)

    async def update(self, query, changes):
        self.last_update = changes
        candidate = await self.find_one(query)
        if not candidate:
            return False
        for key, value in changes.get("$set", {}).items():
            self._set_value(candidate, key, value)
        for key, value in changes.get("$push", {}).items():
            self._ensure_value(candidate, key).append(value)
        return True

    async def list(self, query, projection, skip, limit):
        self.last_query = query
        self.last_projection = projection
        self.last_skip = skip
        self.last_limit = limit
        return {"items": [], "total": []}

    async def find_referrer(self, mobile):
        return self.referrers.get(mobile)

    async def insert_referrer(self, document):
        self.referrers[document["mobile"]] = document

    async def summary(self):
        return {"by_counsellor": [], "by_added_by": []}

    async def aggregate(self, pipeline):
        self.last_pipeline = pipeline
        return self.aggregate_result

    async def job_ids(self, country_pattern):
        self.last_country_pattern = country_pattern
        return self.job_id_values

    async def countries(self, job_ids):
        self.last_job_ids = job_ids
        return self.country_values

    async def open_jobs(self):
        return self.open_job_total

    async def pending_staff(self):
        return self.pending_staff_total

    async def active_counsellors(self):
        return self.counsellor_ids

    async def referral_count(self, emp_id):
        self.referral_emp_id = emp_id
        return self.referrals_total

    @staticmethod
    def _value(document, key):
        value = document
        for part in key.split("."):
            if not isinstance(value, dict):
                return None
            value = value.get(part)
        return value

    @staticmethod
    def _set_value(document, key, value):
        parts = key.split(".")
        target = document
        for part in parts[:-1]:
            target = target.setdefault(part, {})
        target[parts[-1]] = value

    @staticmethod
    def _ensure_value(document, key):
        parts = key.split(".")
        target = document
        for part in parts[:-1]:
            target = target.setdefault(part, {})
        return target.setdefault(parts[-1], [])


class FakeUsers:
    def __init__(self, users=()):
        self.users = list(users)

    async def find_one(self, query):
        for user in self.users:
            if all(user.get(key) == value for key, value in query.items()):
                return user
        return None


class FakeJobs:
    def __init__(self, status="Open", remaining=3):
        self.job = {
            "job_id": "YGJ2601001", "name": "Engineer", "status": status,
            "remaining": remaining, "seats": []}

    async def find_one(self, query):
        if self.job.get("job_id") == query.get("job_id"):
            return self.job
        return None

    async def take_seat(self, job_id, application_id):
        if (self.job.get("job_id") == job_id
                and self.job.get("status") == "Open"
                and len(self.job["seats"]) < self.job["remaining"]
                and application_id not in self.job["seats"]):
            self.job["seats"].append(application_id)
            return True
        return False

    async def release_seat(self, job_id, application_id):
        if self.job.get("job_id") == job_id:
            self.job["seats"] = [
                seat for seat in self.job["seats"] if seat != application_id]


class FakeCounters:
    def __init__(self):
        self.names = []

    async def next(self, name):
        self.names.append(name)
        return 1


class CandidateServiceTests(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        self.candidates = FakeCandidates()
        self.employee = {
            "_id": "employee-1", "emp_id": "YG26002",
            "name": "Employee One", "role": "employee"}
        self.counsellor = {
            "_id": "counsellor-1", "emp_id": "YG26003",
            "name": "Counsellor One", "role": "counsellor",
            "status": "active"}
        self.users = FakeUsers([self.counsellor])
        self.jobs = FakeJobs()
        self.service = CandidateService(
            self.candidates, self.users, self.jobs, FakeCounters())
        self.admin = {
            "_id": "admin-1", "name": "Admin", "role": "admin"}
        self.intake = CandidateIntake(
            job_id="ygj2601001",
            name="Candidate One",
            mobile="9876543210",
            email="candidate@example.com",
            date_of_birth=date.today() - timedelta(days=30 * 365),
            gender="Other",
            experience="3 years",
            qualification="Bachelor's degree",
            referred_by=ReferredBy(type="Direct"))

    async def test_create_requires_open_job(self):
        self.jobs.job["status"] = "Closed"

        with self.assertRaises(HTTPException) as raised:
            await self.service.create(self.intake, self.employee)

        self.assertEqual(raised.exception.status_code, 409)
        self.assertEqual(self.candidates.documents, [])

    async def test_intake_rejects_underage_candidates(self):
        values = self.intake.model_dump()
        values["date_of_birth"] = date.today() - timedelta(days=17 * 365)

        with self.assertRaises(ValidationError):
            CandidateIntake(**values)

    async def test_candidate_and_staff_text_are_normalized(self):
        values = self.intake.model_dump()
        values.update({
            "name": "candidate_one",
            "experience": "THREE_YEARS",
            "qualification": "bachelor's_degree",
            "gender": "female",
            "referred_by": {
                "type": "external",
                "name": "jANE_dOE",
                "mobile": "9876543211",
            },
        })
        candidate = CandidateIntake(**values)
        details = CandidateDetails(
            current_location="new_york", marital_status="married")
        stage = StageChange(stage="documents_pending")
        review = DocumentReview(
            status="rejected", reason="image_not_clear")
        staff = RegisterRequest(
            name="jANE_dOE",
            email="JANE.DOE@EXAMPLE.COM",
            mobile="9876543211",
            password="Unique-Safe-Password-2026")

        self.assertEqual(candidate.name, "Candidate One")
        self.assertEqual(candidate.experience, "Three Years")
        self.assertEqual(candidate.qualification, "Bachelor's Degree")
        self.assertEqual(candidate.gender, "Female")
        self.assertEqual(candidate.referred_by.name, "Jane Doe")
        self.assertEqual(details.current_location, "New York")
        self.assertEqual(details.marital_status, "Married")
        self.assertEqual(stage.stage, "Documents Pending")
        self.assertEqual(review.status, "Rejected")
        self.assertEqual(review.reason, "Image Not Clear")
        self.assertEqual(staff.name, "Jane Doe")
        self.assertEqual(str(staff.email), "jane.doe@example.com")

    async def test_interview_requires_a_date(self):
        with self.assertRaises(ValidationError):
            StageChange(stage="Interview")

    async def test_creation_assigns_id_and_keeps_employee_unassigned(self):
        result = await self.service.create(self.intake, self.employee)

        self.assertRegex(result["application_id"], r"^YGA\d{7}$")
        candidate = self.candidates.documents[0]
        self.assertEqual(candidate["job_id"], "YGJ2601001")
        self.assertEqual(candidate["stage"], "New")
        self.assertIsNone(candidate.get("assigned_to"))
        self.assertEqual(candidate["created_by"]["id"], "employee-1")
        self.assertEqual(candidate["referred_by"]["type"], "Direct")

    async def test_creation_accepts_object_id_on_user(self):
        object_id = ObjectId()
        counsellor = {**self.counsellor, "_id": object_id}

        result = await self.service.create(self.intake, counsellor)

        self.assertRegex(result["application_id"], r"^YGA\d{7}$")
        candidate = self.candidates.documents[0]
        self.assertEqual(candidate["created_by"]["id"], object_id)
        self.assertEqual(candidate["assigned_to"]["id"], object_id)

    async def test_social_media_referral_and_father_name_are_saved(self):
        values = self.intake.model_dump()
        values["father_name"] = "robert_doe"
        values["referred_by"] = {"type": "Social Media", "name": "instagram"}

        result = await self.service.create(
            CandidateIntake(**values), self.employee)

        self.assertRegex(result["application_id"], r"^YGA\d{7}$")
        candidate = self.candidates.documents[0]
        self.assertEqual(candidate["father_name"], "Robert Doe")
        self.assertEqual(candidate["referred_by"]["type"], "Social Media")
        self.assertEqual(candidate["referred_by"]["name"], "Instagram")

    async def test_indian_passport_pan_and_aadhar_validations(self):
        details = CandidateDetails(
            consent=True,
            passport_number="n1234567",
            pan_number="abcde1234f",
            aadhar_number="2345 6789 0123",
        )
        self.assertEqual(details.passport_number, "N1234567")
        self.assertEqual(details.pan_number, "ABCDE1234F")
        self.assertEqual(details.aadhar_number, "234567890123")

        with self.assertRaises(ValidationError):
            CandidateDetails(passport_number="AB123456")
        with self.assertRaises(ValidationError):
            CandidateDetails(pan_number="ABC1234F")
        with self.assertRaises(ValidationError):
            CandidateDetails(aadhar_number="123456789012")

    async def test_employee_list_is_scoped_and_uses_minimal_projection(self):
        await self.service.list_candidates(
            {}, 1, 20, self.employee)

        self.assertEqual(
            self.candidates.last_query,
            {"$and": [{"created_by.id": "employee-1"}]})
        self.assertEqual(self.candidates.last_projection["mobile"], 1)
        self.assertNotIn("email", self.candidates.last_projection)

    async def test_admin_list_projects_all_candidate_columns(self):
        await self.service.list_candidates({}, 1, 20, self.admin)

        expected = {
            "_id": 0, "assigned_to.name": 1, "created_by.name": 1,
            "application_id": 1, "name": 1, "mobile": 1,
            "job_id": 1, "job_name": 1, "stage": 1,
            "interview_date": 1, "follow_up_date": 1, "passport_expiry": 1,
        }
        self.assertEqual(self.candidates.last_projection, expected)
        self.assertNotIn("aadhar_number", self.candidates.last_projection)
        self.assertNotIn("pan_number", self.candidates.last_projection)

    async def test_country_and_search_filters_are_scoped(self):
        self.candidates.job_id_values = ["YGJ2601001"]

        query = await self.service.build_query(
            {"country": "India", "search": "A.+", "unassigned": True},
            self.admin)

        self.assertEqual(self.candidates.last_country_pattern, "^India$")
        self.assertIn({"job_id": {"$in": ["YGJ2601001"]}}, query["$and"])
        self.assertIn(
            {"$or": [
                {"name": {"$regex": "A\\.\\+", "$options": "i"}},
                {"mobile": {"$regex": "A\\.\\+", "$options": "i"}},
                {"application_id": {
                    "$regex": "A\\.\\+", "$options": "i"}}]},
            query["$and"])
        self.assertIn(
            {"assigned_to": {"$exists": False}}, query["$and"])

    async def test_overview_adds_role_specific_counts(self):
        self.candidates.aggregate_result = [{
            "total": [{"n": 3}],
            "by_stage": [{"_id": "New", "n": 3}],
            "added_today": [],
            "joined_this_month": [],
        }]
        self.candidates.open_job_total = 2
        self.candidates.referrals_total = 4

        result = await self.service.overview(self.employee)

        self.assertEqual(result["total"], 3)
        self.assertEqual(result["open_jobs"], 2)
        self.assertEqual(result["my_referrals"], 4)
        self.assertNotIn("pending_staff", result)
        self.assertEqual(self.candidates.referral_emp_id, "YG26002")

    async def test_export_keeps_candidate_text_from_becoming_a_formula(self):
        self.candidates.aggregate_result = [{
            "application_id": "YGA2601001",
            "name": "=1+1",
            "assigned_to": {"name": "Counsellor One"},
        }]

        content = await self.service.export({}, self.admin)

        sheet = load_workbook(BytesIO(content), data_only=False).active
        self.assertEqual(sheet["B2"].value, "=1+1")
        self.assertEqual(sheet["B2"].data_type, "s")

    async def test_other_counsellor_cannot_read_candidate(self):
        self.candidates.documents.append({
            "application_id": "YGA2601001",
            "assigned_to": {"id": "counsellor-1"},
        })
        other_counsellor = {**self.counsellor, "_id": "counsellor-2"}

        with self.assertRaises(HTTPException) as raised:
            await self.service.get_owned(
                "YGA2601001", other_counsellor)

        self.assertEqual(raised.exception.status_code, 404)

    async def test_candidate_details_require_consent_before_update(self):
        self.candidates.documents.append({
            "application_id": "YGA2601001",
            "assigned_to": {"id": "counsellor-1"},
        })
        details = CandidateDetails(address="New address")

        with self.assertRaises(HTTPException) as raised:
            await self.service.update_details(
                "YGA2601001", details, self.counsellor)

        self.assertEqual(raised.exception.status_code, 409)
        self.assertIsNone(self.candidates.last_update)

    async def test_documents_must_be_verified_before_stage_change(self):
        self.candidates.documents.append({
            "application_id": "YGA2601001",
            "job_id": "YGJ2601001",
            "stage": "Documents Pending",
            "assigned_to": {"id": "counsellor-1"},
            "documents": {},
        })
        change = StageChange(stage="Documents Verified")

        with self.assertRaises(HTTPException) as raised:
            await self.service.change_stage(
                "YGA2601001", change, self.counsellor)

        self.assertEqual(raised.exception.status_code, 409)
        self.assertIsNone(self.candidates.last_update)

    async def test_stage_skipping_and_expiring_passport_return_409(self):
        self.candidates.documents.append({
            "application_id": "YGA2601001",
            "job_id": "YGJ2601001",
            "stage": "Assigned",
            "assigned_to": {"id": "counsellor-1"},
            "documents": {
                doc: {"status": "Verified"} for doc in (
                    "passport_front", "passport_back", "pan_card",
                    "aadhar_card", "photo", "resume", "education")
            },
            "passport_number": "N1234567",
            "passport_expiry": (date.today() + timedelta(days=90)).isoformat(),
        })

        with self.assertRaises(HTTPException) as skipped:
            await self.service.change_stage(
                "YGA2601001", StageChange(stage="Selected"), self.counsellor)
        self.assertEqual(skipped.exception.status_code, 409)

        self.candidates.documents[0]["stage"] = "Selected"
        with self.assertRaises(HTTPException) as expiring:
            await self.service.change_stage(
                "YGA2601001", StageChange(stage="Visa Processing"),
                self.counsellor)
        self.assertEqual(expiring.exception.status_code, 409)

    async def test_seat_limit_and_release_on_reject_or_withdraw(self):
        verified_docs = {
            doc: {"status": "Verified"} for doc in (
                "passport_front", "passport_back", "pan_card",
                "aadhar_card", "photo", "resume", "education")
        }
        for idx in range(1, 5):
            self.candidates.documents.append({
                "application_id": f"YGA260100{idx}",
                "job_id": "YGJ2601001",
                "stage": "Interview",
                "assigned_to": {"id": "counsellor-1"},
                "documents": verified_docs,
                "passport_number": f"N123456{idx}",
                "passport_expiry": (
                    date.today() + timedelta(days=365)).isoformat(),
            })

        results = await asyncio.gather(
            *(self.service.change_stage(
                f"YGA260100{idx}", StageChange(stage="Selected"),
                self.counsellor) for idx in range(1, 5)),
            return_exceptions=True)

        successes = [r for r in results if isinstance(r, dict)]
        errors = [r for r in results if isinstance(r, HTTPException)]
        self.assertEqual(len(successes), 3)
        self.assertEqual(len(errors), 1)
        self.assertEqual(errors[0].status_code, 409)

        await self.service.change_stage(
            "YGA2601002", StageChange(stage="Rejected"), self.counsellor)
        self.assertEqual(len(self.jobs.job["seats"]), 2)

        await self.service.change_stage(
            "YGA2601004", StageChange(stage="Selected"), self.counsellor)
        self.assertEqual(len(self.jobs.job["seats"]), 3)

        # Admin can reopen a rejected candidate to Profile Confirmed (without a seat)
        await self.service.change_stage(
            "YGA2601002", StageChange(stage="Profile Confirmed"), self.admin)
        self.assertEqual(self.candidates.documents[1]["stage"], "Profile Confirmed")

        # Admin can mark Joined candidate as Withdrawn, freeing the seat
        await self.service.change_stage(
            "YGA2601001", StageChange(stage="Visa Processing"), self.counsellor)
        await self.service.change_stage(
            "YGA2601001", StageChange(stage="Joined"), self.counsellor)
        with self.assertRaises(HTTPException):
            await self.service.change_stage(
                "YGA2601001", StageChange(stage="Withdrawn"), self.counsellor)
        await self.service.change_stage(
            "YGA2601001", StageChange(stage="Withdrawn"), self.admin)
        self.assertEqual(len(self.jobs.job["seats"]), 2)

    async def test_candidate_document_and_stage_workflow(self):
        result = await self.service.create(self.intake, self.employee)
        application_id = result["application_id"]
        await self.service.assign(application_id, "YG26003", self.admin)
        await self.service.update_details(
            application_id,
            CandidateDetails(
                consent=True, passport_number="n1234567",
                passport_expiry=date.today() + timedelta(days=365)),
            self.counsellor)

        with tempfile.TemporaryDirectory() as temporary_directory:
            with patch.object(
                    candidate_service_module, "UPLOADS",
                    Path(temporary_directory)):
                for doc_type in (
                        "passport_front", "passport_back", "pan_card",
                        "aadhar_card", "photo", "resume", "education"):
                    await self.service.upload(
                        application_id, doc_type, b"%PDF valid document",
                        self.counsellor)
                    await self.service.review(
                        application_id, doc_type,
                        DocumentReview(status="Verified"), self.admin)

        await self.service.change_stage(
            application_id, StageChange(stage="Profile Confirmed"),
            self.counsellor)
        await self.service.change_stage(
            application_id, StageChange(stage="Documents Verified"),
            self.counsellor)

        candidate = self.candidates.documents[0]
        self.assertEqual(candidate["stage"], "Documents Verified")
        self.assertEqual(candidate["documents"]["resume"]["status"],
                         "Verified")
        self.assertTrue(candidate.get("consent_at"))
        self.assertEqual(candidate["assigned_to"]["id"], "counsellor-1")


if __name__ == "__main__":
    unittest.main()
