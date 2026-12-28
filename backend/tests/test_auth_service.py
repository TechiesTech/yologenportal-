import os
import unittest

for key, value in {
    "MONGO_URL": "mongodb://localhost:27017",
    "DB_NAME": "yologen_test",
    "JWT_SECRET": "auth-tests-secret-0123456789abcdef",
    "FRONTEND_URL": "http://localhost:5173",
    "SMTP_HOST": "localhost",
    "SMTP_PORT": "587",
    "SMTP_USER": "test@example.com",
    "SMTP_PASSWORD": "test-password",
}.items():
    os.environ.setdefault(key, value)

from app.schemas.auth_schema import RegisterRequest
from app.services.auth_service import AuthService


class FakeUsers:
    def __init__(self):
        self.document = None

    async def insert(self, document):
        self.document = document


class FakeLimits:
    async def count(self, key, expires_at):
        return 0


class AuthServiceTests(unittest.IsolatedAsyncioTestCase):
    async def test_registration_role_is_not_taken_from_legacy_client_input(self):
        users = FakeUsers()
        service = AuthService(users, FakeLimits())
        request = RegisterRequest(
            name="Counsellor Applicant",
            email="applicant@example.com",
            mobile="9876543210",
            password="Unique-Safe-Password-2026",
            role="counsellor")

        await service.register(request, "127.0.0.1")

        self.assertEqual(users.document["role"], "employee")
        self.assertEqual(users.document["status"], "pending")


if __name__ == "__main__":
    unittest.main()
