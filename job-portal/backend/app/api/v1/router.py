from fastapi import APIRouter
from app.api.v1.routes_auth import router as auth_router
from app.api.v1.routes_me import router as me_router
from app.api.v1.routes_employer import router as employer_router
from app.api.v1.routes_jobs import router as jobs_router
from app.api.v1.routes_companies import router as companies_router
from app.api.v1.routes_admin import router as admin_router
from app.api.v1.routes_reviews import router as reviews_router
from app.api.v1.routes_salary import router as salary_router
from app.api.v1.routes_recommendations import router as recommendations_router
from app.api.v1.routes_newsletter import router as newsletter_router
from app.api.v1.routes_stats import router as stats_router
from app.api.v1.routes_interviews import router as interviews_router
from app.api.v1.routes_career import router as career_router
from app.api.v1.routes_audit import router as audit_router

api_router = APIRouter()

api_router.include_router(auth_router)
api_router.include_router(me_router)
api_router.include_router(employer_router)
api_router.include_router(jobs_router)
api_router.include_router(companies_router)
api_router.include_router(admin_router)
api_router.include_router(reviews_router)
api_router.include_router(salary_router)
api_router.include_router(recommendations_router)
api_router.include_router(newsletter_router)
api_router.include_router(stats_router)
api_router.include_router(interviews_router)
api_router.include_router(career_router)
api_router.include_router(audit_router)
