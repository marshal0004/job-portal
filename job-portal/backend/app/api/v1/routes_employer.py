from fastapi import APIRouter, Depends, UploadFile, File
from sqlalchemy.ext.asyncio import AsyncSession
from typing import Optional

from app.db.session import get_db
from app.api.v1.deps import get_employer, get_current_verified_user
from app.schemas.common import MessageResponse, PaginatedResponse
from app.schemas.job import JobCreate, JobUpdate
from app.services.job_service import JobService
from app.services.application_service import ApplicationService
from app.services.file_service import FileService
from app.models.user import User

router = APIRouter(prefix="/employer", tags=["Employer"])


@router.get("/profile")
async def get_employer_profile(
    user: User = Depends(get_employer),
    db: AsyncSession = Depends(get_db),
):
    """Get employer profile."""
    from app.services.user_service import UserService
    return await UserService.get_me(db=db, user=user)


@router.put("/profile")
async def update_employer_profile(
    data: dict,
    user: User = Depends(get_employer),
    db: AsyncSession = Depends(get_db),
):
    """Update employer profile."""
    from app.services.user_service import UserService
    profile = await UserService.update_employer_profile(
        db=db, user=user, data=data,
    )
    return profile


@router.post("/logo")
async def upload_logo(
    file: UploadFile = File(...),
    user: User = Depends(get_employer),
    db: AsyncSession = Depends(get_db),
):
    """Upload company logo."""
    logo_url = await FileService.upload_logo(file, user.id)
    # Update profile
    from sqlalchemy import select
    from app.models.profile import EmployerProfile
    result = await db.execute(
        select(EmployerProfile).where(EmployerProfile.user_id == user.id)
    )
    profile = result.scalar_one_or_none()
    if profile:
        profile.logo_url = logo_url
        await db.commit()
    return {"logo_url": logo_url, "message": "Logo uploaded successfully"}


@router.get("/jobs")
async def get_employer_jobs(
    page: int = 1,
    page_size: int = 20,
    status: Optional[str] = None,
    user: User = Depends(get_employer),
    db: AsyncSession = Depends(get_db),
):
    """List own jobs (paginated + filters)."""
    jobs, total = await JobService.get_employer_jobs(
        db=db, employer_id=user.id, page=page, page_size=page_size, status=status,
    )
    pages = (total + page_size - 1) // page_size
    return {"items": jobs, "total": total, "page": page, "page_size": page_size, "pages": pages}


@router.post("/jobs", status_code=201)
async def create_job(
    data: JobCreate,
    user: User = Depends(get_employer),
    db: AsyncSession = Depends(get_db),
):
    """Create a new job posting."""
    job = await JobService.create_job(db=db, employer_id=user.id, data=data.model_dump(exclude_unset=True))
    return job


@router.get("/jobs/{job_id}")
async def get_employer_job(
    job_id: int,
    user: User = Depends(get_employer),
    db: AsyncSession = Depends(get_db),
):
    """Get job detail (employer view - includes drafts)."""
    job = await JobService.get_job_by_id(db=db, job_id=job_id)
    if not job:
        from app.core.exceptions import NotFoundError
        raise NotFoundError(message="Job not found")
    if job.employer_id != user.id:
        from app.core.exceptions import ForbiddenError
        raise ForbiddenError(message="Not your job")
    return job


@router.put("/jobs/{job_id}")
async def update_job(
    job_id: int,
    data: JobUpdate,
    user: User = Depends(get_employer),
    db: AsyncSession = Depends(get_db),
):
    """Update a job posting."""
    job = await JobService.update_job(
        db=db, job_id=job_id, employer_id=user.id, data=data.model_dump(exclude_unset=True),
    )
    return job


@router.delete("/jobs/{job_id}")
async def delete_job(
    job_id: int,
    user: User = Depends(get_employer),
    db: AsyncSession = Depends(get_db),
):
    """Delete a draft job."""
    await JobService.delete_job(db=db, job_id=job_id, employer_id=user.id)
    return {"message": "Job deleted successfully"}


@router.patch("/jobs/{job_id}/status")
async def update_job_status(
    job_id: int,
    data: dict,
    user: User = Depends(get_employer),
    db: AsyncSession = Depends(get_db),
):
    """Publish or close a job."""
    status = data.get("status")
    if status == "PUBLISHED":
        job = await JobService.publish_job(db=db, job_id=job_id, employer_id=user.id)
    elif status == "CLOSED":
        job = await JobService.close_job(db=db, job_id=job_id, employer_id=user.id)
    else:
        from app.core.exceptions import ValidationError
        raise ValidationError(message="Invalid status. Use PUBLISHED or CLOSED.")
    return job


@router.get("/jobs/{job_id}/applications")
async def get_job_applicants(
    job_id: int,
    page: int = 1,
    page_size: int = 20,
    status: Optional[str] = None,
    user: User = Depends(get_employer),
    db: AsyncSession = Depends(get_db),
):
    """Get applicants for a job."""
    applicants, total = await ApplicationService.get_job_applicants(
        db=db, job_id=job_id, employer_id=user.id, page=page, page_size=page_size, status=status,
    )
    pages = (total + page_size - 1) // page_size
    return {"items": applicants, "total": total, "page": page, "page_size": page_size, "pages": pages}


@router.get("/jobs/{job_id}/stats")
async def get_job_stats(
    job_id: int,
    user: User = Depends(get_employer),
    db: AsyncSession = Depends(get_db),
):
    """Get job analytics (views, apply rate)."""
    return await JobService.get_job_stats(db=db, job_id=job_id, employer_id=user.id)


@router.get("/applications/{app_id}")
async def get_applicant_detail(
    app_id: int,
    user: User = Depends(get_employer),
    db: AsyncSession = Depends(get_db),
):
    """Get full applicant detail + profile."""
    return await ApplicationService.get_application_detail(
        db=db, app_id=app_id, user_id=user.id,
    )


@router.patch("/applications/{app_id}/status")
async def update_application_status(
    app_id: int,
    data: dict,
    user: User = Depends(get_employer),
    db: AsyncSession = Depends(get_db),
):
    """Update application status."""
    from app.models.application import ApplicationStatus
    new_status = ApplicationStatus(data["status"])
    application = await ApplicationService.update_application_status(
        db=db, app_id=app_id, employer_id=user.id, new_status=new_status,
        note=data.get("note"),
    )
    return application


@router.put("/applications/{app_id}/notes")
async def update_recruiter_notes(
    app_id: int,
    data: dict,
    user: User = Depends(get_employer),
    db: AsyncSession = Depends(get_db),
):
    """Save recruiter notes on an applicant."""
    application = await ApplicationService.update_recruiter_notes(
        db=db, app_id=app_id, employer_id=user.id,
        notes=data.get("recruiter_notes"), tags=data.get("recruiter_tags"),
    )
    return application


@router.post("/applications/bulk-status")
async def bulk_status_update(
    data: dict,
    user: User = Depends(get_employer),
    db: AsyncSession = Depends(get_db),
):
    """Bulk update application statuses."""
    from app.models.application import ApplicationStatus
    new_status = ApplicationStatus(data["status"])
    count = await ApplicationService.bulk_status_update(
        db=db, application_ids=data["application_ids"],
        employer_id=user.id, new_status=new_status,
    )
    return {"message": f"{count} applications updated", "updated_count": count}
