from fastapi import APIRouter, Depends
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession
from typing import Optional

from app.db.session import get_db
from app.models.profile import EmployerProfile
from app.models.job import Job, JobStatus

router = APIRouter(prefix="/companies", tags=["Companies"])


@router.get("")
async def list_companies(
    page: int = 1,
    page_size: int = 20,
    db: AsyncSession = Depends(get_db),
):
    """List companies (paginated)."""
    query = select(EmployerProfile)
    count_query = select(func.count()).select_from(query.subquery())
    total = await db.scalar(count_query)

    offset = (page - 1) * page_size
    query = query.order_by(EmployerProfile.company_name).offset(offset).limit(page_size)
    result = await db.execute(query)
    companies = list(result.scalars().all())

    pages = (total + page_size - 1) // page_size if total else 0
    return {"items": companies, "total": total or 0, "page": page, "page_size": page_size, "pages": pages}


@router.get("/{company_id}")
async def get_company(
    company_id: int,
    db: AsyncSession = Depends(get_db),
):
    """Get company profile + active jobs."""
    result = await db.execute(
        select(EmployerProfile).where(EmployerProfile.user_id == company_id)
    )
    company = result.scalar_one_or_none()
    if not company:
        from app.core.exceptions import NotFoundError
        raise NotFoundError(message="Company not found")

    # Get active jobs
    jobs_result = await db.execute(
        select(Job).where(
            (Job.employer_id == company_id) & (Job.status == JobStatus.PUBLISHED)
        ).order_by(Job.published_at.desc()).limit(10)
    )
    jobs = list(jobs_result.scalars().all())

    return {"company": company, "active_jobs": jobs}
