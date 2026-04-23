import json
from fastapi import APIRouter, Depends, Query
from sqlalchemy import select, func, text
from sqlalchemy.ext.asyncio import AsyncSession
from typing import Optional
from datetime import datetime, timezone
from calendar import monthrange

from app.db.session import get_db
from app.api.v1.deps import get_admin
from app.models.user import User, UserRole
from app.models.job import Job, JobStatus
from app.models.application import Application
from app.models.profile import EmployerProfile
from app.services.audit_service import AuditService
from app.core.exceptions import NotFoundError


def _month_start(year: int, month: int):
    """Get the start of a given month."""
    return datetime(year, month, 1, 0, 0, 0, 0, tzinfo=timezone.utc)


def _next_month_start(year: int, month: int):
    """Get the start of the next month."""
    if month == 12:
        return datetime(year + 1, 1, 1, 0, 0, 0, 0, tzinfo=timezone.utc)
    return datetime(year, month + 1, 1, 0, 0, 0, 0, tzinfo=timezone.utc)


def _get_month_range(months_ago: int):
    """Get (month_start, next_month_start) for N months ago from now."""
    now = datetime.now(timezone.utc)
    year = now.year
    month = now.month - months_ago
    while month <= 0:
        month += 12
        year -= 1
    return _month_start(year, month), _next_month_start(year, month)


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

    was_active = target.is_active
    target.is_active = data.get("is_active", not target.is_active)
    await db.commit()

    # Log the action
    action = "USER_ACTIVATED" if target.is_active else "USER_SUSPENDED"
    await AuditService.log_action(
        db=db, user_id=user.id, action=action,
        resource_type="user", resource_id=user_id,
        details=json.dumps({"was_active": was_active, "is_active": target.is_active}),
    )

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

    # Log the action
    await AuditService.log_action(
        db=db, user_id=user.id, action="JOB_MODERATED",
        resource_type="job", resource_id=job_id,
        details=json.dumps({"action": action, "new_status": job.status}),
    )

    return {"message": f"Job {action}n", "status": job.status}


@router.get("/analytics")
async def get_analytics(
    user: User = Depends(get_admin),
    db: AsyncSession = Depends(get_db),
):
    """Returns comprehensive analytics for the platform."""
    # Jobs posted per month (last 12 months)
    jobs_per_month = []
    for i in range(11, -1, -1):
        month_start, next_month = _get_month_range(i)
        count = await db.scalar(
            select(func.count(Job.id)).where(
                Job.created_at >= month_start,
                Job.created_at < next_month,
            )
        )
        jobs_per_month.append({
            "month": month_start.strftime("%Y-%m"),
            "count": count or 0,
        })

    # Applications per month (last 12 months)
    applications_per_month = []
    for i in range(11, -1, -1):
        month_start, next_month = _get_month_range(i)
        count = await db.scalar(
            select(func.count(Application.id)).where(
                Application.created_at >= month_start,
                Application.created_at < next_month,
            )
        )
        applications_per_month.append({
            "month": month_start.strftime("%Y-%m"),
            "count": count or 0,
        })

    # User registrations per month (last 12 months)
    users_per_month = []
    for i in range(11, -1, -1):
        month_start, next_month = _get_month_range(i)
        count = await db.scalar(
            select(func.count(User.id)).where(
                User.created_at >= month_start,
                User.created_at < next_month,
            )
        )
        users_per_month.append({
            "month": month_start.strftime("%Y-%m"),
            "count": count or 0,
        })

    # Top companies by job count
    top_companies_result = await db.execute(
        select(
            EmployerProfile.company_name,
            func.count(Job.id).label("job_count"),
        )
        .join(Job, Job.employer_id == EmployerProfile.user_id)
        .where(Job.status == JobStatus.PUBLISHED)
        .group_by(EmployerProfile.company_name)
        .order_by(func.count(Job.id).desc())
        .limit(10)
    )
    top_companies = [
        {"company_name": row.company_name, "job_count": row.job_count}
        for row in top_companies_result
    ]

    # Top skills in demand
    published_jobs_result = await db.execute(
        select(Job.required_skills).where(
            Job.status == JobStatus.PUBLISHED,
            Job.required_skills.isnot(None),
            Job.required_skills != "",
        )
    )
    skill_counts = {}
    for row in published_jobs_result:
        try:
            skills = json.loads(row[0])
            for skill in skills:
                skill = skill.strip()
                if skill:
                    skill_counts[skill] = skill_counts.get(skill, 0) + 1
        except (json.JSONDecodeError, TypeError):
            pass

    top_skills = sorted(skill_counts.items(), key=lambda x: x[1], reverse=True)[:20]
    top_skills_list = [{"skill": skill, "count": count} for skill, count in top_skills]

    # Platform growth metrics
    total_users = await db.scalar(select(func.count()).select_from(User)) or 0
    total_jobs = await db.scalar(select(func.count()).select_from(Job)) or 0
    total_applications = await db.scalar(select(func.count()).select_from(Application)) or 0
    active_jobs = await db.scalar(
        select(func.count()).select_from(Job).where(Job.status == JobStatus.PUBLISHED)
    ) or 0

    # This month growth
    now = datetime.now(timezone.utc)
    current_month_start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    new_users_this_month = await db.scalar(
        select(func.count(User.id)).where(User.created_at >= current_month_start)
    ) or 0
    new_jobs_this_month = await db.scalar(
        select(func.count(Job.id)).where(Job.created_at >= current_month_start)
    ) or 0
    new_applications_this_month = await db.scalar(
        select(func.count(Application.id)).where(Application.created_at >= current_month_start)
    ) or 0

    return {
        "jobs_per_month": jobs_per_month,
        "applications_per_month": applications_per_month,
        "users_per_month": users_per_month,
        "top_companies": top_companies,
        "top_skills": top_skills_list,
        "platform_growth": {
            "total_users": total_users,
            "total_jobs": total_jobs,
            "total_applications": total_applications,
            "active_jobs": active_jobs,
            "new_users_this_month": new_users_this_month,
            "new_jobs_this_month": new_jobs_this_month,
            "new_applications_this_month": new_applications_this_month,
        },
    }


@router.get("/audit-log")
async def get_audit_log(
    user_id: Optional[int] = Query(default=None),
    action: Optional[str] = Query(default=None),
    resource_type: Optional[str] = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=50, ge=1, le=100),
    user: User = Depends(get_admin),
    db: AsyncSession = Depends(get_db),
):
    """Get platform audit log with filters."""
    logs, total = await AuditService.get_audit_logs(
        db=db, user_id=user_id, action=action, resource_type=resource_type,
        page=page, page_size=page_size,
    )
    pages = (total + page_size - 1) // page_size if total > 0 else 0
    return {"items": logs, "total": total, "page": page, "page_size": page_size, "pages": pages}
