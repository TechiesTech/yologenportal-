from datetime import datetime, timedelta, timezone

import jwt
from fastapi import HTTPException
from fastapi.concurrency import run_in_threadpool
from pwdlib import PasswordHash
from pymongo.errors import DuplicateKeyError

from app.config.settings import JWT_SECRET
from app.models.user_model import User


class AuthService:
    def __init__(self, users, limits):
        self.users = users
        self.limits = limits
        self.hasher = PasswordHash.recommended()
        self.dummy_hash = self.hasher.hash("dummy_password_for_timing")

    async def register(self, data, client_ip: str):
        now = datetime.now(timezone.utc)
        key = f"register:{client_ip}:{now:%Y%m%d%H}"
        if await self.limits.count(key, now + timedelta(hours=1)) > 10:
            raise HTTPException(429, "Too many requests. Try later")

        hashed = await run_in_threadpool(self.hasher.hash, data.password)
        user = User(
            **data.model_dump(exclude={"password", "role"}),
            password=hashed, role="employee")
        try:
            await self.users.insert(user.model_dump(exclude_none=True))
        except DuplicateKeyError:
            raise HTTPException(409, "Email or mobile already registered")
        return {"message": "Request sent to admin"}

    async def login(self, username: str, password: str):
        now = datetime.now(timezone.utc)
        value = username.strip()
        query = ({"email": value.lower()} if "@" in value
                 else {"emp_id": value.upper()})
        user = await self.users.find_one(query)

        locked = bool(user and user.get("locked_until")
                      and user["locked_until"] > now)
        attempts = 0
        if user and not locked:
            counted = await self.users.add_failed_attempt(user["_id"])
            attempts = counted["failed_attempts"]

        valid = await run_in_threadpool(
            self.hasher.verify, password,
            user["password"] if user else self.dummy_hash)

        if not user or locked or attempts > 5 or not valid:
            if attempts >= 5:
                await self.users.update(user["_id"], {"$set": {
                    "locked_until": now + timedelta(minutes=15),
                    "failed_attempts": 0}})
            raise HTTPException(
                401, "Invalid login, or account temporarily locked")

        await self.users.update(user["_id"], {
            "$set": {"failed_attempts": 0}, "$unset": {"locked_until": ""}})
        if user["status"] != "active":
            raise HTTPException(403, f"Account is {user['status']}")

        token = jwt.encode(
            {"sub": str(user["_id"]), "ver": user["token_version"],
             "exp": now + timedelta(hours=8)},
            JWT_SECRET, algorithm="HS256")
        return {"access_token": token, "token_type": "bearer",
                "role": user["role"]}

    async def profile(self, user: dict):
        return await self.users.get_profile(user["_id"])

    async def change_password(self, user: dict, data):
        if not await run_in_threadpool(
                self.hasher.verify, data.current_password, user["password"]):
            raise HTTPException(400, "Current password is wrong")
        hashed = await run_in_threadpool(self.hasher.hash, data.new_password)
        await self.users.update(user["_id"], {
            "$set": {"password": hashed}, "$inc": {"token_version": 1}})
        return {"message": "Password changed. Please log in again"}