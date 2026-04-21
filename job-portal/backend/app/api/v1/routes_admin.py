from fastapi import APIRouter, Depends
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.session import get_db
from app.api.v1.deps import get_admin
from app.models.user import User, UserRole
from app.models.job import Job
from app.core.exceptions import NotFoundError

router = APIRouter(prefix="/admin", tags=["Admin"])


@router.get("/dashboard")
async def admin_dashboard(
    user: User = Depends(get_admin),
    db: AsyncSession = Depends(get_db),
):
    """Platform metrics dashboard."""
    total_users = await db.scalar(select(func.count()).select_from(User))
    total_seekers = await db.scalar(
        select(func.count()).select_from(User).where(User.role == UserRole.JOB_SEEKER)
    )
    total_employers = await db.scalar(
        select(func.count()).select_from(User).where(User.role == UserRole.EMPLOYER)
    )
    total_jobs = await db.scalar(select(func.count()).select_from(Job))
    active_jobs = await db.scalar(
        select(func.count()).select_from(Job).where(Job.status == "PUBLISHED")
    )

    return {
        "total_users": total_users or 0,
        "total_seekers": total_seekers or 0,
        "total_employers": total_employers or 0,
        "total_jobs": total_jobs or 0,
        "active_jobs": active_jobs or 0,
    }


@router.get("/users")
async def list_users(
    page: int = 1,
    page_size: int = 20,
    search: str = None,
    role: str = None,
    user: User = Depends(get_admin),
    db: AsyncSession = Depends(get_db),
):
    """List users (search, filter, paginate)."""
    query = select(User)
    if search:
        query = query.where(User.email.ilike(f"%{search}%"))
    if role:
        query = query.where(User.role == role)

    total = await db.scalar(select(func.count()).select_from(query.subquery()))
    offset = (page - 1) * page_size
    query = query.order_by(User.created_at.desc()).offset(offset).limit(page_size)
    result = await db.execute(query)
    users = list(result.scalars().all())

    pages = (total + page_size - 1) // page_size if total else 0
    return {"items": users, "total": total or 0, "page": page, "page_size": page_size, "pages": pages}


@router.patch("/users/{user_id}/status")
async def update_user_status(
    user_id: int,
    data: dict,
    user: User = Depends(get_admin),
    db: AsyncSession = Depends(get_db),
):
    """Activate or suspend a user."""
    result = await db.execute(select(User).where(User.id == user_id))
    target = result.scalar_one_or_none()
    if not target:
        raise NotFoundError(message="User not found")

    target.is_active = data.get("is_active", not target.is_active)
    await db.commit()
    return {"message": f"User {'activated' if target.is_active else 'suspended'}", "is_active": target.is_active}


@router.get("/jobs")
async def list_all_jobs(
    page: int = 1,
    page_size: int = 20,
    status: str = None,
    user: User = Depends(get_admin),
    db: AsyncSession = Depends(get_db),
):
    """List all jobs including flagged ones."""
    query = select(Job)
    if status:
        query = query.where(Job.status == status)

    total = await db.scalar(select(func.count()).select_from(query.subquery()))
    offset = (page - 1) * page_size
    query = query.order_by(Job.created_at.desc()).offset(offset).limit(page_size)
    result = await db.execute(query)
    jobs = list(result.scalars().all())

    pages = (total + page_size - 1) // page_size if total else 0
    return {"items": jobs, "total": total or 0, "page": page, "page_size": page_size, "pages": pages}


@router.patch("/jobs/{job_id}/moderate")
async def moderate_job(
    job_id: int,
    data: dict,
    user: User = Depends(get_admin),
    db: AsyncSession = Depends(get_db),
):
    """Hide or restore a job."""
    result = await db.execute(select(Job).where(Job.id == job_id))
    job = result.scalar_one_or_none()
    if not job:
        raise NotFoundError(message="Job not found")

    action = data.get("action", "hide")
    if action == "hide":
        job.status = "CLOSED"
    elif action == "restore":
        job.status = "PUBLISHED"

    await db.commit()
    return {"message": f"Job {action}n", "status": job.status}


@router.get("/audit-log")
async def get_audit_log(
    user: User = Depends(get_admin),
    db: AsyncSession = Depends(get_db),
):
    """Get platform audit log."""
    return {"items": [], "message": "Audit logging will be implemented in Growth phase"}
