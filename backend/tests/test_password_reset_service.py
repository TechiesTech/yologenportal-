import hashlib
import hmac
import os
import unittest
from datetime import timedelta
from unittest.mock import AsyncMock, patch

for key, value in {
    "MONGO_URL": "mongodb://localhost:27017",
    "DB_NAME": "yologen_test",
    "JWT_SECRET": "password-reset-tests-secret-0123456789",
    "FRONTEND_URL": "http://localhost:5173",
    "SMTP_HOST": "localhost",
    "SMTP_PORT": "587",
    "SMTP_USER": "test@example.com",
    "SMTP_PASSWORD": "test-password",
}.items():
    os.environ.setdefault(key, value)

from fastapi import HTTPException

from app.config.settings import JWT_SECRET
from app.schemas.auth_schema import ResetPassword
from app.services.mail_service import MailService
from app.services.password_reset_service import PasswordResetService


class FakeUsers:
    def __init__(self):
        self.user = {
            "_id": "admin-id",
            "email": "admin@example.com",
            "emp_id": "YG26001",
            "status": "active",
            "password": "old-hash",
        }
        self.update_call = None

    async def find_one(self, query):
        field, value = next(iter(query.items()))
        if self.user.get(field) == value:
            return self.user
        return None

    async def update(self, user_id, changes):
        self.update_call = (user_id, changes)


class FakeResets:
    def __init__(self):
        self.record = None

    async def issue(self, user_id, otp_hash, now, today):
        self.record = {
            "_id": user_id,
            "otp_hash": otp_hash,
            "attempts": 0,
            "expires_at": now + timedelta(minutes=10),
        }
        return True

    async def use_attempt(self, user_id, now):
        if (not self.record or self.record["_id"] != user_id
                or self.record["expires_at"] <= now
                or self.record["attempts"] >= 5):
            return None
        self.record["attempts"] += 1
        return dict(self.record)

    async def consume(self, user_id, otp_hash):
        if (not self.record or self.record["_id"] != user_id
                or self.record["otp_hash"] != otp_hash):
            return False
        self.record.pop("otp_hash")
        return True


class FakeLimits:
    async def count(self, key, expires_at):
        return 0


class FakeMail:
    def __init__(self):
        self.sent = []

    async def send_otp(self, email, otp):
        self.sent.append((email, otp))


class PasswordResetServiceTests(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        self.users = FakeUsers()
        self.resets = FakeResets()
        self.mail = FakeMail()
        self.service = PasswordResetService(
            self.users, self.resets, FakeLimits(), self.mail)

    async def test_sent_otp_is_not_stored_in_plaintext(self):
        with patch(
                "app.services.password_reset_service.secrets.randbelow",
                return_value=42):
            await self.service.send_otp("yg26001")

        self.assertEqual(self.mail.sent, [("admin@example.com", "000042")])
        self.assertNotEqual(self.resets.record["otp_hash"], "000042")
        expected = hmac.new(
            JWT_SECRET.encode(), b"admin-id:000042",
            hashlib.sha256).hexdigest()
        self.assertEqual(self.resets.record["otp_hash"], expected)

    async def test_valid_otp_resets_password_and_invalidates_sessions(self):
        await self.service.send_otp("admin@example.com")
        data = ResetPassword(
            username="YG26001",
            otp=self.mail.sent[0][1],
            new_password="A-very-strong-password-2026",
        )

        result = await self.service.reset_password(data)

        self.assertEqual(result["message"], "Password reset. Please log in")
        self.assertEqual(self.users.update_call[0], "admin-id")
        update = self.users.update_call[1]
        self.assertEqual(update["$set"]["failed_attempts"], 0)
        self.assertEqual(update["$inc"]["token_version"], 1)
        self.assertTrue(self.service.hasher.verify(
            data.new_password, update["$set"]["password"]))
        self.assertNotIn("otp_hash", self.resets.record)

    async def test_invalid_otp_does_not_change_password(self):
        await self.service.send_otp("admin@example.com")
        data = ResetPassword(
            username="admin@example.com",
            otp="111111",
            new_password="A-very-strong-password-2026",
        )

        with self.assertRaises(HTTPException) as raised:
            await self.service.reset_password(data)

        self.assertEqual(raised.exception.status_code, 400)
        self.assertEqual(self.resets.record["attempts"], 1)
        self.assertIsNone(self.users.update_call)

    async def test_unknown_account_does_not_send_email(self):
        await self.service.send_otp("unknown@example.com")

        self.assertEqual(self.mail.sent, [])
        self.assertIsNone(self.resets.record)

    async def test_reset_email_has_plain_text_and_branded_html(self):
        with patch(
                "app.services.mail_service.aiosmtplib.send",
                new_callable=AsyncMock) as send:
            await MailService().send_otp("admin@example.com", "012345")

        message = send.call_args.args[0]
        self.assertEqual(message.get_content_type(), "multipart/alternative")
        self.assertIn("012345", message.get_body(
            preferencelist=("plain",)).get_content())
        html = message.get_body(preferencelist=("html",)).get_content()
        self.assertIn("#8500ff", html)
        self.assertIn("#edf4ff", html)
        self.assertIn("012345", html)


if __name__ == "__main__":
    unittest.main()
