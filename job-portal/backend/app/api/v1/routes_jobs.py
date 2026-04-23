import json
from fastapi import APIRouter, Depends, Query
from sqlalchemy import select, func, or_
from sqlalchemy.ext.asyncio import AsyncSession
from typing import Optional

from app.db.session import get_db
from app.api.v1.deps import get_current_verified_user, get_job_seeker, get_current_user
from app.schemas.common import PaginatedResponse
from app.services.job_service import JobService
from app.services.saved_job_service import SavedJobService
from app.models.user import User
from app.models.job import Job, JobStatus
from app.models.profile import EmployerProfile, JobSeekerProfile
from app.models.application import Application, ApplicationStatus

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


@router.get("/suggestions")
async def get_job_suggestions(
    q: str = Query(default="", min_length=1, max_length=100),
    db: AsyncSession = Depends(get_db),
):
    """Get autocomplete suggestions for job search."""
    if not q or len(q.strip()) < 2:
        return {"titles": [], "locations": []}

    search_term = f"%{q.strip()}%"

    # Get unique job titles
    titles_result = await db.execute(
        select(Job.title)
        .where(
            Job.status == JobStatus.PUBLISHED,
            Job.title.ilike(search_term),
        )
        .distinct()
        .limit(10)
    )
    titles = [row[0] for row in titles_result.all()]

    # Get unique locations
    locations_result = await db.execute(
        select(Job.location)
        .where(
            Job.status == JobStatus.PUBLISHED,
            Job.location != None,
            Job.location.ilike(search_term),
        )
        .distinct()
        .limit(5)
    )
    locations = [row[0] for row in locations_result.all() if row[0]]

    return {"titles": titles, "locations": locations}


@router.get("/{job_id}")
async def get_job_detail(
    job_id: int,
    db: AsyncSession = Depends(get_db),
):
    """Get published job detail."""
    return await JobService.get_public_job(db=db, job_id=job_id)


@router.get("/{job_id}/similar")
async def get_similar_jobs(
    job_id: int,
    db: AsyncSession = Depends(get_db),
):
    """Get similar jobs based on skills overlap and type."""
    # Get the source job
    result = await db.execute(
        select(Job).where(Job.id == job_id, Job.status == JobStatus.PUBLISHED)
    )
    source_job = result.scalar_one_or_none()
    if not source_job:
        return {"items": []}

    # Parse source job skills
    source_skills = set()
    if source_job.required_skills:
        try:
            skills = json.loads(source_job.required_skills) if isinstance(source_job.required_skills, str) else source_job.required_skills
            source_skills = {s.lower().strip() for s in skills}
        except (json.JSONDecodeError, TypeError):
            pass

    # Find similar published jobs (exclude the source job)
    query = select(Job).where(
        Job.status == JobStatus.PUBLISHED,
        Job.id != job_id,
    )

    # Filter by same employment type or work model for relevance
    if source_job.employment_type:
        query = query.where(
            or_(
                Job.employment_type == source_job.employment_type,
                Job.work_model == source_job.work_model,
            )
        )

    result = await db.execute(query.limit(50))
    candidates = list(result.scalars().all())

    # Score candidates by skill overlap
    scored = []
    for job in candidates:
        job_skills = set()
        if job.required_skills:
            try:
                skills = json.loads(job.required_skills) if isinstance(job.required_skills, str) else job.required_skills
                job_skills = {s.lower().strip() for s in skills}
            except (json.JSONDecodeError, TypeError):
                pass

        overlap = len(source_skills & job_skills) if source_skills and job_skills else 0
        scored.append((job, overlap))

    # Sort by overlap count descending
    scored.sort(key=lambda x: x[1], reverse=True)

    # Take top 5
    similar = []
    for job, score in scored[:5]:
        emp_result = await db.execute(
            select(EmployerProfile).where(EmployerProfile.user_id == job.employer_id)
        )
        emp = emp_result.scalar_one_or_none()

        similar.append({
            "id": job.id,
            "title": job.title,
            "location": job.location,
            "employment_type": job.employment_type.value if hasattr(job.employment_type, 'value') else job.employment_type,
            "work_model": job.work_model.value if hasattr(job.work_model, 'value') else job.work_model,
            "salary_min": job.salary_min,
            "salary_max": job.salary_max,
            "salary_currency": job.salary_currency,
            "remote_flag": job.remote_flag,
            "required_skills": job.required_skills,
            "company_name": emp.company_name if emp else None,
            "company_logo_url": emp.logo_url if emp else None,
            "published_at": job.published_at.isoformat() if job.published_at else None,
            "skill_overlap": score,
        })

    return {"items": similar}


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


@router.post("/{job_id}/share")
async def share_job(
    job_id: int,
    data: dict,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Track a job share event."""
    platform = data.get("platform", "copy_link")
    # For now, just return success - could add a ShareEvent model later
    return {
        "message": f"Job share tracked on {platform}",
        "platform": platform,
    }


@router.post("/{job_id}/easy-apply", status_code=201)
async def easy_apply(
    job_id: int,
    user: User = Depends(get_job_seeker),
    db: AsyncSession = Depends(get_db),
):
    """One-click apply using stored profile data (job seekers only)."""
    from app.core.exceptions import ConflictError, NotFoundError

    # Get the job
    job_result = await db.execute(
        select(Job).where(Job.id == job_id, Job.status == JobStatus.PUBLISHED)
    )
    job = job_result.scalar_one_or_none()
    if not job:
        raise NotFoundError(message="Job not found or not published")

    # Check if already applied
    existing = await db.execute(
        select(Application).where(
            Application.job_id == job_id,
            Application.seeker_id == user.id,
        )
    )
    if existing.scalar_one_or_none():
        raise ConflictError(message="You have already applied to this job")

    # Get seeker profile for auto-fill
    profile_result = await db.execute(
        select(JobSeekerProfile).where(JobSeekerProfile.user_id == user.id)
    )
    profile = profile_result.scalar_one_or_none()

    # Auto-fill from profile data
    resume_url = None
    skills_json = None
    if profile:
        resume_url = profile.resume_url
        skills_json = profile.skills

    # Create application with auto-filled data
    application = Application(
        job_id=job_id,
        seeker_id=user.id,
        status=ApplicationStatus.APPLIED,
        resume_url=resume_url,
        cover_letter=None,
        job_title_snapshot=job.title,
        company_name_snapshot=None,
    )

    # Get company name from employer profile
    if job.employer_id:
        emp_result = await db.execute(
            select(EmployerProfile).where(EmployerProfile.user_id == job.employer_id)
        )
        emp = emp_result.scalar_one_or_none()
        if emp:
            application.company_name_snapshot = emp.company_name

    db.add(application)
    await db.commit()
    await db.refresh(application)

    return {
        "application_id": application.id,
        "status": application.status.value if hasattr(application.status, "value") else application.status,
        "resume_url": application.resume_url,
        "job_title": application.job_title_snapshot,
        "company_name": application.company_name_snapshot,
        "message": "Easy apply submitted successfully using your profile data",
    }
