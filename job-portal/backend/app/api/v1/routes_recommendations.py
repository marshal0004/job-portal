from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.session import get_db
from app.api.v1.deps import get_job_seeker
from app.services.recommendation_service import RecommendationService
from app.models.user import User

router = APIRouter(prefix="/recommendations", tags=["Job Recommendations"])


@router.get("")
async def get_recommendations(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    user: User = Depends(get_job_seeker),
    db: AsyncSession = Depends(get_db),
):
    """Get personalized job recommendations for a job seeker based on skills, location, and experience."""
    items, total = await RecommendationService.get_recommendations(
        db=db, seeker_id=user.id, page=page, page_size=page_size,
    )
    pages = (total + page_size - 1) // page_size if total > 0 else 0
    return {"items": items, "total": total, "page": page, "page_size": page_size, "pages": pages}


@router.get("/trending")
async def get_trending_jobs(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
):
    """Get trending/popular jobs (most viewed). Public endpoint."""
    items, total = await RecommendationService.get_trending_jobs(
        db=db, page=page, page_size=page_size,
    )
    pages = (total + page_size - 1) // page_size if total > 0 else 0
    return {"items": items, "total": total, "page": page, "page_size": page_size, "pages": pages}
