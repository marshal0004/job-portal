from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession
from typing import Optional

from app.db.session import get_db
from app.api.v1.deps import get_job_seeker, get_current_verified_user
from app.services.career_service import CareerService
from app.services.resume_service import ResumeService
from app.models.user import User

router = APIRouter(prefix="/career", tags=["Career Tools"])


@router.get("/paths")
async def get_career_paths(
    category: Optional[str] = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
):
    """List career paths with optional category filter."""
    paths, total = await CareerService.get_career_paths(
        db=db, category=category, page=page, page_size=page_size,
    )
    pages = (total + page_size - 1) // page_size if total > 0 else 0
    return {"items": paths, "total": total, "page": page, "page_size": page_size, "pages": pages}


@router.get("/paths/{path_id}")
async def get_career_path_detail(
    path_id: int,
    db: AsyncSession = Depends(get_db),
):
    """Get career path detail."""
    return await CareerService.get_career_path(db=db, path_id=path_id)


@router.get("/suggest")
async def suggest_career_paths(
    user: User = Depends(get_job_seeker),
    db: AsyncSession = Depends(get_db),
):
    """Get personalized career path suggestions for a job seeker."""
    suggestions = await CareerService.suggest_career_paths(db=db, seeker_id=user.id)
    return {"suggestions": suggestions}


@router.get("/skill-gap")
async def get_skill_gap(
    target_role: str = Query(..., description="Target role to analyze skill gap for"),
    user: User = Depends(get_job_seeker),
    db: AsyncSession = Depends(get_db),
):
    """Analyze skill gap between your skills and a target role."""
    return await CareerService.get_skill_gap(db=db, seeker_id=user.id, target_role=target_role)


@router.get("/job-fit/{job_id}")
async def get_job_fit_score(
    job_id: int,
    user: User = Depends(get_job_seeker),
    db: AsyncSession = Depends(get_db),
):
    """Compute job fit score for a specific job."""
    return await CareerService.get_job_fit_score(db=db, seeker_id=user.id, job_id=job_id)


@router.get("/resume-score")
async def get_resume_score(
    user: User = Depends(get_job_seeker),
    db: AsyncSession = Depends(get_db),
):
    """Get resume/profile score and improvement suggestions."""
    return await ResumeService.score_resume(db=db, user_id=user.id)
