import hashlib
import hmac
import logging
import secrets
from datetime import datetime, timedelta, timezone

from aiosmtplib.errors import SMTPException
from fastapi import HTTPException
from fastapi.concurrency import run_in_threadpool
from pwdlib import PasswordHash

from app.schemas.auth_schema import ResetPassword
from app.config.settings import IST, JWT_SECRET

INVALID = "Invalid or expired code"
logger = logging.getLogger(__name__)


class PasswordResetService:
    def __init__(self, users, resets, limits, mail):
        self.users = users
        self.resets = resets
        self.limits = limits
        self.mail = mail
        self.hasher = PasswordHash.recommended()

    async def check_limit(self, client_ip: str) -> None:
        now = datetime.now(timezone.utc)
        key = f"reset:{client_ip}:{now:%Y%m%d%H}"
        if await self.limits.count(key, now + timedelta(hours=1)) > 20:
            raise HTTPException(429, "Too many requests. Try later")

    async def send_otp(self, username: str) -> None:
        value = username.strip()
        query = ({"email": value.lower()} if "@" in value
                 else {"emp_id": value.upper()})
        user = await self.users.find_one(query)
        if not user or user["status"] != "active":
            return

        otp = f"{secrets.randbelow(1_000_000):06d}"
        otp_hash = hmac.new(
            JWT_SECRET.encode(), f"{user['_id']}:{otp}".encode(),
            hashlib.sha256).hexdigest()
        now = datetime.now(timezone.utc)
        today = f"{now.astimezone(IST):%Y%m%d}"
        if not await self.resets.issue(user["_id"], otp_hash, now, today):
            return
        try:
            await self.mail.send_otp(user["email"], otp)
        except (SMTPException, OSError, TimeoutError):
            logger.exception("Could not send password reset email")

    async def reset_password(self, data: ResetPassword) -> dict[str, str]:
        value = data.username.strip()
        query = ({"email": value.lower()} if "@" in value
                 else {"emp_id": value.upper()})
        user = await self.users.find_one(query)
        if not user or user["status"] != "active":
            raise HTTPException(400, INVALID)

        record = await self.resets.use_attempt(
            user["_id"], datetime.now(timezone.utc))
        otp_hash = hmac.new(
            JWT_SECRET.encode(), f"{user['_id']}:{data.otp}".encode(),
            hashlib.sha256).hexdigest()
        if (not record
                or not hmac.compare_digest(record["otp_hash"], otp_hash)
                or not await self.resets.consume(user["_id"], otp_hash)):
            raise HTTPException(400, INVALID)

        hashed = await run_in_threadpool(self.hasher.hash, data.new_password)
        await self.users.update(user["_id"], {
            "$set": {"password": hashed, "failed_attempts": 0},
            "$unset": {"locked_until": ""},
            "$inc": {"token_version": 1}})
        return {"message": "Password reset. Please log in"}
