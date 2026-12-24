import asyncio
from datetime import datetime, time, timezone
from getpass import getpass

from pydantic import EmailStr, TypeAdapter

from app.config.database import client
from app.config.indexes import create_indexes
from app.config.settings import IST
from app.dependencies.container import (
    auth_service, employee_service, user_repository)
from app.models.user_model import User


async def create_admin():
    await create_indexes()
    if await user_repository.find_one({"role": "admin"}):
        print("Admin already exists")
    else:
        name = input("Name: ").strip()
        email = TypeAdapter(EmailStr).validate_python(input("Email: ").strip())
        password = getpass("Password (min 12 characters): ")
        if len(name) < 2 or len(password) < 12:
            print("Invalid name or password")
        else:
            today = datetime.now(IST).date()
            admin = User(
                name=name,
                email=email.lower(),
                password=auth_service.hasher.hash(password),
                role="admin",
                status="active",
                emp_id=await employee_service.create_emp_id(today),
                joining_date=datetime.combine(today, time.min, timezone.utc))
            await user_repository.insert(admin.model_dump(exclude_none=True))
            print(f"Admin created: {admin.emp_id}")
    await client.close()


if __name__ == "__main__":
    asyncio.run(create_admin())