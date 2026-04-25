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
from app.api.v1.routes_posts import router as posts_router
from app.api.v1.routes_connections import router as connections_router
from app.api.v1.routes_messages import router as messages_router
from app.api.v1.routes_profile_views import router as profile_views_router
from app.api.v1.routes_endorsements import router as endorsements_router
from app.api.v1.routes_articles import router as articles_router
from app.api.v1.routes_groups import router as groups_router
from app.api.v1.routes_resume_builder import router as resume_builder_router
from app.api.v1.routes_assessments import router as assessments_router
from app.api.v1.routes_matching import router as matching_router
from app.api.v1.routes_uploads import router as uploads_router
from app.api.v1.routes_ws import router as ws_router
from app.api.v1.routes_oauth import router as oauth_router
from app.api.v1.routes_two_factor import router as two_factor_router
from app.api.v1.routes_push import router as push_router
from app.api.v1.routes_search import router as search_router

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
api_router.include_router(posts_router)
api_router.include_router(connections_router)
api_router.include_router(messages_router)
api_router.include_router(profile_views_router)
api_router.include_router(endorsements_router)
api_router.include_router(articles_router)
api_router.include_router(groups_router)
api_router.include_router(resume_builder_router)
api_router.include_router(assessments_router)
api_router.include_router(matching_router)
api_router.include_router(uploads_router)
api_router.include_router(ws_router)
api_router.include_router(oauth_router)
api_router.include_router(two_factor_router)
api_router.include_router(push_router)
api_router.include_router(search_router)
