from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from app.api import (
    auth_routes, candidate_routes, employee_routes, job_routes, poster_routes)
from app.config.indexes import create_indexes
from app.config.settings import FRONTEND_URL
from app.services.local_storage import MEDIA_DIR

@asynccontextmanager
async def lifespan(app: FastAPI):
    await create_indexes()
    yield

app = FastAPI(title="YOLO Recruitment Portal", lifespan=lifespan)
app.mount("/media", StaticFiles(directory=MEDIA_DIR), name="media")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[FRONTEND_URL],
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE"],
    allow_headers=["Authorization", "Content-Type"],
    expose_headers=["Content-Disposition"],
)
app.include_router(auth_routes.router)
app.include_router(candidate_routes.router)
app.include_router(employee_routes.router)
app.include_router(job_routes.router)
app.include_router(job_routes.partner_router)
app.include_router(poster_routes.router)
