import asyncio
from getpass import getpass

from pydantic import TypeAdapter, ValidationError

from app.config.database import client
from app.dependencies.container import auth_service, user_repository
from app.validations.auth_validation import Password


async def reset_admin_password():
    try:
        admin = await user_repository.find_one({"role": "admin"})
        if not admin:
            print("No admin account found")
            return

        password = getpass("New password (8 to 64 characters): ")
        confirmation = getpass("Confirm new password: ")
        if password != confirmation or not 8 <= len(password) <= 64:
            print("Passwords do not match, or the password length is invalid")
            return
        try:
            TypeAdapter(Password).validate_python(password)
        except ValidationError:
            print("Password does not meet the password requirements")
            return

        await user_repository.update(admin["_id"], {
            "$set": {"password": auth_service.hasher.hash(password),
                     "failed_attempts": 0},
            "$unset": {"locked_until": ""},
            "$inc": {"token_version": 1}})
        print("Admin password reset")
    finally:
        await client.close()


if __name__ == "__main__":
    asyncio.run(reset_admin_password())
