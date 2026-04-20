import json
from datetime import datetime, timedelta, timezone
from typing import Optional, Tuple, List

from sqlalchemy import select, func, and_, or_
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.job import Job, JobStatus, EmploymentType, ExperienceLevel, WorkModel
from app.models.profile import EmployerProfile
from app.models.user import User
from app.core.exceptions import NotFoundError, ForbiddenError, ValidationError, ConflictError


class JobService:

    @staticmethod
    async def create_job(db: AsyncSession, employer_id: int, data: dict) -> Job:
        # Validate salary
        if data.get("salary_min") and data.get("salary_max"):
            if data["salary_max"] < data["salary_min"]:
                raise ValidationError(message="salary_max must be >= salary_min", field="salary_max")

        job = Job(
            employer_id=employer_id,
            **data,
        )
        db.add(job)
        await db.commit()
        await db.refresh(job)
        return job

    @staticmethod
    async def get_employer_jobs(
        db: AsyncSession, employer_id: int, page: int = 1, page_size: int = 20,
        status: Optional[str] = None,
    ) -> Tuple[List[Job], int]:
        query = select(Job).where(Job.employer_id == employer_id)
        if status:
            query = query.where(Job.status == status)

        # Count
        count_query = select(func.count()).select_from(query.subquery())
        total = await db.scalar(count_query)

        # Paginate
        offset = (page - 1) * page_size
        query = query.order_by(Job.created_at.desc()).offset(offset).limit(page_size)
        result = await db.execute(query)
        jobs = list(result.scalars().all())
        return jobs, total or 0

    @staticmethod
    async def get_job_by_id(db: AsyncSession, job_id: int) -> Optional[Job]:
        result = await db.execute(select(Job).where(Job.id == job_id))
        return result.scalar_one_or_none()

    @staticmethod
    async def get_public_job(db: AsyncSession, job_id: int) -> Job:
        job = await JobService.get_job_by_id(db, job_id)
        if not job or job.status != JobStatus.PUBLISHED:
            raise NotFoundError(message="Job not found")
        # Increment view count
        job.views_count += 1
        await db.commit()
        await db.refresh(job)
        return job

    @staticmethod
    async def update_job(db: AsyncSession, job_id: int, employer_id: int, data: dict) -> Job:
        job = await JobService.get_job_by_id(db, job_id)
        if not job:
            raise NotFoundError(message="Job not found")
        if job.employer_id != employer_id:
            raise ForbiddenError(message="Not your job")

        for key, value in data.items():
            if value is not None:
                setattr(job, key, value)

        # Validate salary
        if job.salary_min and job.salary_max and job.salary_max < job.salary_min:
            raise ValidationError(message="salary_max must be >= salary_min", field="salary_max")

        await db.commit()
        await db.refresh(job)
        return job

    @staticmethod
    async def delete_job(db: AsyncSession, job_id: int, employer_id: int) -> None:
        job = await JobService.get_job_by_id(db, job_id)
        if not job:
            raise NotFoundError(message="Job not found")
        if job.employer_id != employer_id:
            raise ForbiddenError(message="Not your job")
        if job.status != JobStatus.DRAFT:
            raise ValidationError(message="Only draft jobs can be deleted")
        await db.delete(job)
        await db.commit()

    @staticmethod
    async def publish_job(db: AsyncSession, job_id: int, employer_id: int) -> Job:
        job = await JobService.get_job_by_id(db, job_id)
        if not job:
            raise NotFoundError(message="Job not found")
        if job.employer_id != employer_id:
            raise ForbiddenError(message="Not your job")
        if job.status != JobStatus.DRAFT:
            raise ValidationError(message="Only draft jobs can be published")

        job.status = JobStatus.PUBLISHED
        job.published_at = datetime.now(timezone.utc)
        await db.commit()
        await db.refresh(job)
        return job

    @staticmethod
    async def close_job(db: AsyncSession, job_id: int, employer_id: int) -> Job:
        job = await JobService.get_job_by_id(db, job_id)
        if not job:
            raise NotFoundError(message="Job not found")
        if job.employer_id != employer_id:
            raise ForbiddenError(message="Not your job")
        if job.status != JobStatus.PUBLISHED:
            raise ValidationError(message="Only published jobs can be closed")

        job.status = JobStatus.CLOSED
        job.closed_at = datetime.now(timezone.utc)
        await db.commit()
        await db.refresh(job)
        return job

    @staticmethod
    async def search_jobs(
        db: AsyncSession,
        q: Optional[str] = None,
        location: Optional[str] = None,
        employment_type: Optional[str] = None,
        work_model: Optional[str] = None,
        experience_level: Optional[str] = None,
        salary_min: Optional[int] = None,
        salary_max: Optional[int] = None,
        date_posted: Optional[int] = None,
        sort: str = "newest",
        page: int = 1,
        page_size: int = 20,
    ) -> Tuple[List[dict], int]:
        query = select(Job).where(Job.status == JobStatus.PUBLISHED)

        # Join employer profile for company info
        query = query.outerjoin(EmployerProfile, Job.employer_id == EmployerProfile.user_id)

        # Keyword search
        if q:
            kw = f"%{q}%"
            query = query.where(
                or_(Job.title.ilike(kw), Job.description.ilike(kw))
            )

        if location:
            query = query.where(Job.location.ilike(f"%{location}%"))

        if employment_type:
            types = [t.strip() for t in employment_type.split(",")]
            query = query.where(Job.employment_type.in_(types))

        if work_model:
            if work_model == "remote":
                query = query.where(Job.remote_flag == True)
            else:
                query = query.where(Job.work_model == work_model)

        if salary_min:
            query = query.where(Job.salary_max >= salary_min)

        if salary_max:
            query = query.where(Job.salary_min <= salary_max)

        if experience_level:
            query = query.where(Job.experience_level == experience_level)

        if date_posted:
            cutoff = datetime.now(timezone.utc) - timedelta(days=date_posted)
            query = query.where(Job.published_at >= cutoff)

        # Count
        count_query = select(func.count()).select_from(query.subquery())
        total = await db.scalar(count_query)

        # Sort
        if sort == "newest":
            query = query.order_by(Job.published_at.desc())
        elif sort == "salary_desc":
            query = query.order_by(Job.salary_max.desc().nullslast())
        elif sort == "salary_asc":
            query = query.order_by(Job.salary_min.asc().nullslast())
        else:
            query = query.order_by(Job.published_at.desc())

        # Paginate
        offset = (page - 1) * page_size
        query = query.offset(offset).limit(page_size)

        result = await db.execute(query)
        jobs = list(result.scalars().all())

        # Build response with company info
        job_list = []
        for job in jobs:
            # Get employer profile
            emp_result = await db.execute(
                select(EmployerProfile).where(EmployerProfile.user_id == job.employer_id)
            )
            emp = emp_result.scalar_one_or_none()

            job_dict = {
                "id": job.id,
                "employer_id": job.employer_id,
                "title": job.title,
                "description": job.description[:200] + "..." if len(job.description) > 200 else job.description,
                "location": job.location,
                "employment_type": job.employment_type.value if hasattr(job.employment_type, 'value') else job.employment_type,
                "experience_level": job.experience_level.value if job.experience_level and hasattr(job.experience_level, 'value') else job.experience_level,
                "salary_min": job.salary_min,
                "salary_max": job.salary_max,
                "salary_currency": job.salary_currency,
                "remote_flag": job.remote_flag,
                "work_model": job.work_model.value if hasattr(job.work_model, 'value') else job.work_model,
                "required_skills": job.required_skills,
                "status": job.status.value if hasattr(job.status, 'value') else job.status,
                "views_count": job.views_count,
                "apply_count": job.apply_count,
                "published_at": job.published_at.isoformat() if job.published_at else None,
                "created_at": job.created_at.isoformat() if job.created_at else None,
                "company_name": emp.company_name if emp else None,
                "company_logo_url": emp.logo_url if emp else None,
            }
            job_list.append(job_dict)

        return job_list, total or 0

    @staticmethod
    async def get_job_stats(db: AsyncSession, job_id: int, employer_id: int) -> dict:
        job = await JobService.get_job_by_id(db, job_id)
        if not job:
            raise NotFoundError(message="Job not found")
        if job.employer_id != employer_id:
            raise ForbiddenError(message="Not your job")
        return {
            "views_count": job.views_count,
            "apply_count": job.apply_count,
            "status": job.status.value if hasattr(job.status, 'value') else job.status,
        }
