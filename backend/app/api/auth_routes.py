from fastapi import APIRouter, Depends, Request
from fastapi.security import OAuth2PasswordRequestForm

from app.config.roles import ALL_ROLES
from app.dependencies.auth_guard import require_role
from app.dependencies.container import auth_service
from app.schemas.auth_schema import ChangePassword, RegisterRequest

router = APIRouter(prefix="/api/auth", tags=["Auth"])
any_role = require_role(*ALL_ROLES)


@router.post("/register-request", status_code=201)
async def register(data: RegisterRequest, request: Request):
    return await auth_service.register(data, request.client.host)


@router.post("/login")
async def login(form: OAuth2PasswordRequestForm = Depends()):
    return await auth_service.login(form.username, form.password)


@router.get("/me")
async def me(user=Depends(any_role)):
    return await auth_service.profile(user)


@router.patch("/change-password")
async def change_password(data: ChangePassword, user=Depends(any_role)):
    return await auth_service.change_password(user, data)