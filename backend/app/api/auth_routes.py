from fastapi import APIRouter, BackgroundTasks, Depends, Request
from fastapi.security import OAuth2PasswordRequestForm

from app.config.roles import ALL_ROLES
from app.dependencies.auth_guard import require_role
from app.dependencies.container import auth_service, password_reset_service
from app.schemas.auth_schema import (
    ChangePassword, ForgotPassword, RegisterRequest, ResetPassword)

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


@router.post("/forgot-password")
async def forgot_password(data: ForgotPassword, request: Request,
                          tasks: BackgroundTasks):
    await password_reset_service.check_limit(request.client.host)
    tasks.add_task(password_reset_service.send_otp, data.username)
    return {"message": "If the account is active, a code will be emailed"}


@router.post("/reset-password")
async def reset_password(data: ResetPassword, request: Request):
    await password_reset_service.check_limit(request.client.host)
    return await password_reset_service.reset_password(data)