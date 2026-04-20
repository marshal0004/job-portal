from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession
from typing import Optional

from app.db.session import get_db
from app.api.v1.deps import get_current_verified_user, get_job_seeker
from app.schemas.common import PaginatedResponse
from app.services.job_service import JobService
from app.services.saved_job_service import SavedJobService
from app.models.user import User

router = APIRouter(prefix="/jobs", tags=["Public Jobs"])


@router.get("")
async def search_jobs(
    q: Optional[str] = Query(default=None),
    location: Optional[str] = Query(default=None),
    employment_type: Optional[str] = Query(default=None),
    work_model: Optional[str] = Query(default=None),
    experience_level: Optional[str] = Query(default=None),
    salary_min: Optional[int] = Query(default=None),
    salary_max: Optional[int] = Query(default=None),
    salary_currency: Optional[str] = Query(default=None),
    date_posted: Optional[int] = Query(default=None),
    sort: Optional[str] = Query(default="newest"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
):
    """Search & list published jobs with filters and pagination."""
    jobs, total = await JobService.search_jobs(
        db=db, q=q, location=location, employment_type=employment_type,
        work_model=work_model, experience_level=experience_level,
        salary_min=salary_min, salary_max=salary_max, date_posted=date_posted,
        sort=sort, page=page, page_size=page_size,
    )
    pages = (total + page_size - 1) // page_size if total > 0 else 0
    return {"items": jobs, "total": total, "page": page, "page_size": page_size, "pages": pages}


@router.get("/{job_id}")
async def get_job_detail(
    job_id: int,
    db: AsyncSession = Depends(get_db),
):
    """Get published job detail."""
    return await JobService.get_public_job(db=db, job_id=job_id)


@router.post("/{job_id}/apply", status_code=201)
async def apply_to_job(
    job_id: int,
    data: dict = None,
    user: User = Depends(get_job_seeker),
    db: AsyncSession = Depends(get_db),
):
    """Apply to a published job."""
    from app.services.application_service import ApplicationService
    cover_letter = data.get("cover_letter") if data else None
    application = await ApplicationService.apply_to_job(
        db=db, job_id=job_id, seeker_id=user.id, cover_letter=cover_letter,
    )
    return {
        "application_id": application.id,
        "status": application.status.value if hasattr(application.status, 'value') else application.status,
        "message": "Application submitted successfully",
    }


@router.post("/{job_id}/save")
async def toggle_save_job(
    job_id: int,
    user: User = Depends(get_job_seeker),
    db: AsyncSession = Depends(get_db),
):
    """Save or unsave a job (toggle)."""
    saved = await SavedJobService.toggle_save(db=db, seeker_id=user.id, job_id=job_id)
    return {
        "is_saved": saved,
        "message": "Job saved" if saved else "Job unsaved",
    }
