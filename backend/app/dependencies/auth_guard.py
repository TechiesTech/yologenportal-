import jwt
from fastapi import Depends, HTTPException
from fastapi.security import OAuth2PasswordBearer

from app.config.settings import JWT_SECRET
from app.dependencies.container import user_repository

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/auth/login")


def require_role(*roles: str):
    async def check_role(token: str = Depends(oauth2_scheme)):
        try:
            payload = jwt.decode(
                token, JWT_SECRET, algorithms=["HS256"],
                options={"require": ["exp", "sub", "ver"]})
        except jwt.InvalidTokenError:
            raise HTTPException(401, "Invalid or expired token")

        user = await user_repository.find_by_id(payload["sub"])
        if (not user or user["status"] != "active"
                or user["token_version"] != payload["ver"]):
            raise HTTPException(401, "Please log in again")
        if user["role"] not in roles:
            raise HTTPException(403, "Access denied")
        return user

    return check_role