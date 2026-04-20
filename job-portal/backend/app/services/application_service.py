import json
from datetime import datetime, timezone
from typing import Optional, List, Tuple

from sqlalchemy import select, func, and_
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.application import Application, ApplicationStatus, ApplicationStatusHistory
from app.models.job import Job, JobStatus
from app.models.profile import JobSeekerProfile, EmployerProfile
from app.models.notification import Notification
from app.models.user import User
from app.core.exceptions import NotFoundError, ForbiddenError, ConflictError, ValidationError


class ApplicationService:

    @staticmethod
    async def apply_to_job(
        db: AsyncSession,
        job_id: int,
        seeker_id: int,
        cover_letter: Optional[str] = None,
    ) -> Application:
        # Load job
        job_result = await db.execute(select(Job).where(Job.id == job_id))
        job = job_result.scalar_one_or_none()
        if not job or job.status != JobStatus.PUBLISHED:
            raise NotFoundError(message="Job not found or not available for applications")

        # Check deadline
        if job.application_deadline and job.application_deadline < datetime.now(timezone.utc):
            raise ConflictError(message="Application deadline has passed")

        # Check duplicate
        existing = await db.execute(
            select(Application).where(
                and_(Application.job_id == job_id, Application.seeker_id == seeker_id)
            )
        )
        if existing.scalar_one_or_none():
            raise ConflictError(message="You have already applied to this job")

        # Get seeker profile for resume
        profile_result = await db.execute(
            select(JobSeekerProfile).where(JobSeekerProfile.user_id == seeker_id)
        )
        profile = profile_result.scalar_one_or_none()

        # Get employer profile for company name
        emp_result = await db.execute(
            select(EmployerProfile).where(EmployerProfile.user_id == job.employer_id)
        )
        employer = emp_result.scalar_one_or_none()

        # Create application with snapshots
        application = Application(
            job_id=job_id,
            seeker_id=seeker_id,
            status=ApplicationStatus.APPLIED,
            resume_url=profile.resume_url if profile else None,
            cover_letter=cover_letter,
            job_title_snapshot=job.title,
            company_name_snapshot=employer.company_name if employer else "Unknown",
        )
        db.add(application)
        await db.flush()

        # Create status history
        history = ApplicationStatusHistory(
            application_id=application.id,
            new_status=ApplicationStatus.APPLIED.value,
            changed_by=seeker_id,
        )
        db.add(history)

        # Increment apply count
        job.apply_count += 1

        # Create notification for employer
        notification = Notification(
            user_id=job.employer_id,
            type="new_application",
            title="New Application Received",
            body=f"A candidate has applied to '{job.title}'",
            link=f"/employer/jobs/{job_id}/applicants",
        )
        db.add(notification)

        await db.commit()
        await db.refresh(application)
        return application

    @staticmethod
    async def get_seeker_applications(
        db: AsyncSession,
        seeker_id: int,
        page: int = 1,
        page_size: int = 20,
    ) -> Tuple[List[Application], int]:
        query = select(Application).where(Application.seeker_id == seeker_id)
        count_query = select(func.count()).select_from(query.subquery())
        total = await db.scalar(count_query)

        offset = (page - 1) * page_size
        query = query.order_by(Application.created_at.desc()).offset(offset).limit(page_size)
        result = await db.execute(query)
        applications = list(result.scalars().all())
        return applications, total or 0

    @staticmethod
    async def get_application_detail(
        db: AsyncSession, app_id: int, user_id: int
    ) -> dict:
        result = await db.execute(select(Application).where(Application.id == app_id))
        application = result.scalar_one_or_none()
        if not application:
            raise NotFoundError(message="Application not found")

        # Check access
        if application.seeker_id != user_id:
            # Check if employer owns this job
            job = await db.execute(select(Job).where(Job.id == application.job_id))
            job_obj = job.scalar_one_or_none()
            if not job_obj or job_obj.employer_id != user_id:
                raise ForbiddenError(message="Access denied")

        # Get status history
        history_result = await db.execute(
            select(ApplicationStatusHistory)
            .where(ApplicationStatusHistory.application_id == app_id)
            .order_by(ApplicationStatusHistory.changed_at)
        )
        history = list(history_result.scalars().all())

        return {"application": application, "status_history": history}

    @staticmethod
    async def withdraw_application(db: AsyncSession, app_id: int, seeker_id: int) -> None:
        result = await db.execute(select(Application).where(Application.id == app_id))
        application = result.scalar_one_or_none()
        if not application:
            raise NotFoundError(message="Application not found")
        if application.seeker_id != seeker_id:
            raise ForbiddenError(message="Not your application")

        old_status = application.status
        application.status = ApplicationStatus.WITHDRAWN

        history = ApplicationStatusHistory(
            application_id=app_id,
            old_status=old_status.value if hasattr(old_status, 'value') else old_status,
            new_status=ApplicationStatus.WITHDRAWN.value,
            changed_by=seeker_id,
        )
        db.add(history)
        await db.commit()

    @staticmethod
    async def get_job_applicants(
        db: AsyncSession,
        job_id: int,
        employer_id: int,
        page: int = 1,
        page_size: int = 20,
        status: Optional[str] = None,
    ) -> Tuple[List[dict], int]:
        # Verify employer owns job
        job = await db.execute(select(Job).where(Job.id == job_id))
        job_obj = job.scalar_one_or_none()
        if not job_obj:
            raise NotFoundError(message="Job not found")
        if job_obj.employer_id != employer_id:
            raise ForbiddenError(message="Not your job")

        query = select(Application).where(Application.job_id == job_id)
        if status:
            query = query.where(Application.status == status)

        count_query = select(func.count()).select_from(query.subquery())
        total = await db.scalar(count_query)

        offset = (page - 1) * page_size
        query = query.order_by(Application.created_at.desc()).offset(offset).limit(page_size)
        result = await db.execute(query)
        applications = list(result.scalars().all())

        # Build response with seeker profile info
        applicant_list = []
        for app in applications:
            profile_result = await db.execute(
                select(JobSeekerProfile).where(JobSeekerProfile.user_id == app.seeker_id)
            )
            profile = profile_result.scalar_one_or_none()

            applicant_dict = {
                "id": app.id,
                "job_id": app.job_id,
                "seeker_id": app.seeker_id,
                "status": app.status.value if hasattr(app.status, 'value') else app.status,
                "cover_letter": app.cover_letter,
                "resume_url": app.resume_url,
                "recruiter_notes": app.recruiter_notes,
                "recruiter_tags": app.recruiter_tags,
                "created_at": app.created_at,
                "viewed_at": app.viewed_at,
                "seeker_name": profile.full_name if profile else "Unknown",
                "seeker_headline": profile.headline if profile else None,
                "seeker_skills": profile.skills if profile else None,
            }
            applicant_list.append(applicant_dict)

        return applicant_list, total or 0

    @staticmethod
    async def update_application_status(
        db: AsyncSession,
        app_id: int,
        employer_id: int,
        new_status: ApplicationStatus,
        note: Optional[str] = None,
    ) -> Application:
        result = await db.execute(select(Application).where(Application.id == app_id))
        application = result.scalar_one_or_none()
        if not application:
            raise NotFoundError(message="Application not found")

        # Verify employer owns this job
        job = await db.execute(select(Job).where(Job.id == application.job_id))
        job_obj = job.scalar_one_or_none()
        if not job_obj or job_obj.employer_id != employer_id:
            raise ForbiddenError(message="Not your job applicant")

        old_status = application.status
        application.status = new_status

        if new_status == ApplicationStatus.VIEWED and not application.viewed_at:
            application.viewed_at = datetime.now(timezone.utc)

        # Create history entry
        history = ApplicationStatusHistory(
            application_id=app_id,
            old_status=old_status.value if hasattr(old_status, 'value') else old_status,
            new_status=new_status.value if hasattr(new_status, 'value') else new_status,
            changed_by=employer_id,
            note=note,
        )
        db.add(history)

        # Notify seeker
        notification = Notification(
            user_id=application.seeker_id,
            type="app_status_change",
            title=f"Application Status Updated",
            body=f"Your application for '{application.job_title_snapshot}' has been updated to {new_status.value}",
            link=f"/seeker/applications",
        )
        db.add(notification)

        await db.commit()
        await db.refresh(application)
        return application

    @staticmethod
    async def update_recruiter_notes(
        db: AsyncSession,
        app_id: int,
        employer_id: int,
        notes: Optional[str] = None,
        tags: Optional[str] = None,
    ) -> Application:
        result = await db.execute(select(Application).where(Application.id == app_id))
        application = result.scalar_one_or_none()
        if not application:
            raise NotFoundError(message="Application not found")

        job = await db.execute(select(Job).where(Job.id == application.job_id))
        job_obj = job.scalar_one_or_none()
        if not job_obj or job_obj.employer_id != employer_id:
            raise ForbiddenError(message="Not your job applicant")

        if notes is not None:
            application.recruiter_notes = notes
        if tags is not None:
            application.recruiter_tags = tags

        await db.commit()
        await db.refresh(application)
        return application

    @staticmethod
    async def bulk_status_update(
        db: AsyncSession,
        application_ids: List[int],
        employer_id: int,
        new_status: ApplicationStatus,
    ) -> int:
        count = 0
        for app_id in application_ids:
            try:
                await ApplicationService.update_application_status(
                    db, app_id, employer_id, new_status
                )
                count += 1
            except (NotFoundError, ForbiddenError):
                continue
        return count
