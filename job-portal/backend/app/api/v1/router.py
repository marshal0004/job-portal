from fastapi import APIRouter
from app.api.v1.routes_auth import router as auth_router
from app.api.v1.routes_me import router as me_router
from app.api.v1.routes_employer import router as employer_router
from app.api.v1.routes_jobs import router as jobs_router
from app.api.v1.routes_companies import router as companies_router
from app.api.v1.routes_admin import router as admin_router

api_router = APIRouter()

api_router.include_router(auth_router)
api_router.include_router(me_router)
api_router.include_router(employer_router)
api_router.include_router(jobs_router)
api_router.include_router(companies_router)
api_router.include_router(admin_router)
