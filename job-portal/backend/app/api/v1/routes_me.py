from fastapi import APIRouter, Depends, UploadFile, File, Body
from sqlalchemy.ext.asyncio import AsyncSession
from typing import Optional
from pydantic import BaseModel

from app.db.session import get_db
from app.api.v1.deps import get_current_user, get_current_verified_user, get_job_seeker
from app.schemas.user import (
    UserOut, SeekerProfileOut, EmployerProfileOut,
    SeekerProfileUpdate, EmployerProfileUpdate, MeResponse,
)
from app.schemas.common import MessageResponse, PaginatedResponse


class MarkReadRequest(BaseModel):
    notification_ids: Optional[list[int]] = None


from app.services.user_service import UserService
from app.services.file_service import FileService
from app.models.user import User, UserRole

router = APIRouter(prefix="/me", tags=["Current User"])


@router.get("", response_model=MeResponse)
async def get_me(
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Get current user info and profile."""
    return await UserService.get_me(db=db, user=user)


@router.put("/profile")
async def update_profile(
    data: SeekerProfileUpdate,
    user: User = Depends(get_job_seeker),
    db: AsyncSession = Depends(get_db),
):
    """Update job seeker profile."""
    profile = await UserService.update_seeker_profile(
        db=db, user=user, data=data.model_dump(exclude_unset=True),
    )
    return profile


@router.post("/resume")
async def upload_resume(
    file: UploadFile = File(...),
    user: User = Depends(get_job_seeker),
    db: AsyncSession = Depends(get_db),
):
    """Upload resume file (PDF/DOCX, max 5MB)."""
    resume_url = await FileService.upload_resume(file, user.id)
    # Update profile
    from sqlalchemy import select
    from app.models.profile import JobSeekerProfile
    result = await db.execute(
        select(JobSeekerProfile).where(JobSeekerProfile.user_id == user.id)
    )
    profile = result.scalar_one_or_none()
    if profile:
        profile.resume_url = resume_url
        profile.profile_complete_pct = UserService._calculate_completeness(profile)
        await db.commit()
    return {"resume_url": resume_url, "message": "Resume uploaded successfully"}


@router.delete("/resume")
async def delete_resume(
    user: User = Depends(get_job_seeker),
    db: AsyncSession = Depends(get_db),
):
    """Delete uploaded resume."""
    from sqlalchemy import select
    from app.models.profile import JobSeekerProfile
    result = await db.execute(
        select(JobSeekerProfile).where(JobSeekerProfile.user_id == user.id)
    )
    profile = result.scalar_one_or_none()
    if profile and profile.resume_url:
        await FileService.delete_file(profile.resume_url)
        profile.resume_url = None
        profile.profile_complete_pct = UserService._calculate_completeness(profile)
        await db.commit()
    return {"message": "Resume deleted successfully"}


@router.get("/applications")
async def get_my_applications(
    page: int = 1,
    page_size: int = 20,
    user: User = Depends(get_job_seeker),
    db: AsyncSession = Depends(get_db),
):
    """List own applications (paginated)."""
    from app.services.application_service import ApplicationService
    applications, total = await ApplicationService.get_seeker_applications(
        db=db, seeker_id=user.id, page=page, page_size=page_size,
    )
    pages = (total + page_size - 1) // page_size
    return {
        "items": applications,
        "total": total,
        "page": page,
        "page_size": page_size,
        "pages": pages,
    }


@router.get("/applications/{app_id}")
async def get_application_detail(
    app_id: int,
    user: User = Depends(get_current_verified_user),
    db: AsyncSession = Depends(get_db),
):
    """Get application detail with status history."""
    from app.services.application_service import ApplicationService
    return await ApplicationService.get_application_detail(
        db=db, app_id=app_id, user_id=user.id,
    )


@router.delete("/applications/{app_id}")
async def withdraw_application(
    app_id: int,
    user: User = Depends(get_job_seeker),
    db: AsyncSession = Depends(get_db),
):
    """Withdraw an application."""
    from app.services.application_service import ApplicationService
    await ApplicationService.withdraw_application(
        db=db, app_id=app_id, seeker_id=user.id,
    )
    return {"message": "Application withdrawn successfully"}


@router.get("/saved-jobs")
async def get_saved_jobs(
    page: int = 1,
    page_size: int = 20,
    user: User = Depends(get_job_seeker),
    db: AsyncSession = Depends(get_db),
):
    """List saved jobs (paginated)."""
    from app.services.saved_job_service import SavedJobService
    saved_jobs, total = await SavedJobService.get_saved_jobs(
        db=db, seeker_id=user.id, page=page, page_size=page_size,
    )
    pages = (total + page_size - 1) // page_size
    return {
        "items": saved_jobs,
        "total": total,
        "page": page,
        "page_size": page_size,
        "pages": pages,
    }


@router.get("/notifications")
async def get_notifications(
    page: int = 1,
    page_size: int = 20,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """List notifications (paginated)."""
    from app.services.notification_service import NotificationService
    notifications, total = await NotificationService.get_notifications(
        db=db, user_id=user.id, page=page, page_size=page_size,
    )
    pages = (total + page_size - 1) // page_size
    return {
        "items": notifications,
        "total": total,
        "page": page,
        "page_size": page_size,
        "pages": pages,
    }


@router.post("/notifications/mark-read")
async def mark_notifications_read(
    data: MarkReadRequest = None,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Mark notification(s) as read. If no IDs provided, marks all as read."""
    from app.services.notification_service import NotificationService
    notification_ids = data.notification_ids if data else None
    count = await NotificationService.mark_read(
        db=db, user_id=user.id, notification_ids=notification_ids,
    )
    return {"message": f"{count} notifications marked as read"}


@router.get("/notifications/count")
async def get_unread_count(
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Get unread notification count."""
    from app.services.notification_service import NotificationService
    count = await NotificationService.get_unread_count(db=db, user_id=user.id)
    return {"count": count}


@router.get("/alerts")
async def get_alerts(
    user: User = Depends(get_job_seeker),
    db: AsyncSession = Depends(get_db),
):
    """List job alerts."""
    from app.services.alert_service import AlertService
    alerts = await AlertService.get_alerts(db=db, user_id=user.id)
    return {"items": alerts}


@router.post("/alerts", status_code=201)
async def create_alert(
    data: dict,
    user: User = Depends(get_job_seeker),
    db: AsyncSession = Depends(get_db),
):
    """Create a new job alert."""
    from app.services.alert_service import AlertService
    alert = await AlertService.create_alert(db=db, user_id=user.id, data=data)
    return alert


@router.put("/alerts/{alert_id}")
async def update_alert(
    alert_id: int,
    data: dict,
    user: User = Depends(get_job_seeker),
    db: AsyncSession = Depends(get_db),
):
    """Update a job alert."""
    from app.services.alert_service import AlertService
    alert = await AlertService.update_alert(
        db=db, alert_id=alert_id, user_id=user.id, data=data,
    )
    return alert


@router.delete("/alerts/{alert_id}")
async def delete_alert(
    alert_id: int,
    user: User = Depends(get_job_seeker),
    db: AsyncSession = Depends(get_db),
):
    """Delete a job alert."""
    from app.services.alert_service import AlertService
    await AlertService.delete_alert(db=db, alert_id=alert_id, user_id=user.id)
    return {"message": "Alert deleted successfully"}


@router.get("/export")
async def export_data(
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Export all user data (GDPR data portability)."""
    return await UserService.export_user_data(db=db, user=user)


@router.delete("")
async def delete_account(
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Request account deletion (GDPR right to erasure)."""
    await UserService.delete_user(db=db, user=user)
    return {"message": "Account deletion requested. PII will be removed within 30 days."}
