"""Job repository — async CRUD for Job."""

from datetime import datetime, timezone
from typing import Optional

from sqlalchemy import func, select, update
from sqlalchemy.ext.asyncio import AsyncSession
from sqlmodel import col

from app.models.job import Job, JobStatus
from app.models.profile import EmployerProfile


class JobRepo:
    def __init__(self, session: AsyncSession):
        self.session = session

    async def get_by_id(self, job_id: int) -> Optional[Job]:
        result = await self.session.execute(select(Job).where(Job.id == job_id))
        return result.scalar_one_or_none()

    async def create(self, job: Job) -> Job:
        self.session.add(job)
        await self.session.flush()
        return job

    async def update(self, job_id: int, data: dict) -> Job:
        job = await self.get_by_id(job_id)
        if job is None:
            raise ValueError(f"Job not found: {job_id}")
        for key, value in data.items():
            setattr(job, key, value)
        job.updated_at = datetime.now(timezone.utc)
        self.session.add(job)
        await self.session.flush()
        return job

    async def delete(self, job_id: int) -> None:
        job = await self.get_by_id(job_id)
        if job:
            await self.session.delete(job)

    async def increment_views(self, job_id: int) -> None:
        await self.session.execute(
            update(Job).where(Job.id == job_id).values(views_count=Job.views_count + 1)
        )

    async def increment_applies(self, job_id: int) -> None:
        await self.session.execute(
            update(Job).where(Job.id == job_id).values(apply_count=Job.apply_count + 1)
        )

    async def list_employer_jobs(
        self, employer_id: int, page: int = 1, page_size: int = 20
    ) -> tuple[list[Job], int]:
        count_q = select(func.count()).select_from(Job).where(Job.employer_id == employer_id)
        total = (await self.session.execute(count_q)).scalar() or 0

        query = (
            select(Job)
            .where(Job.employer_id == employer_id)
            .order_by(col(Job.id).desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
        result = await self.session.execute(query)
        return list(result.scalars().all()), total

    async def search_published(
        self,
        q: Optional[str] = None,
        location: Optional[str] = None,
        employment_type: Optional[str] = None,
        work_model: Optional[str] = None,
        experience_level: Optional[str] = None,
        salary_min: Optional[int] = None,
        salary_max: Optional[int] = None,
        salary_currency: Optional[str] = None,
        date_posted: Optional[int] = None,
        sort: str = "newest",
        page: int = 1,
        page_size: int = 20,
    ) -> tuple[list[Job], int]:
        """Search published jobs with filters."""
        base = select(Job).where(Job.status == JobStatus.PUBLISHED)
        count_base = select(func.count()).select_from(Job).where(Job.status == JobStatus.PUBLISHED)

        if q:
            base = base.where(Job.title.ilike(f"%{q}%"))
            count_base = count_base.where(Job.title.ilike(f"%{q}%"))
        if location:
            base = base.where(Job.location.ilike(f"%{location}%"))
            count_base = count_base.where(Job.location.ilike(f"%{location}%"))
        if employment_type:
            base = base.where(Job.employment_type == employment_type)
            count_base = count_base.where(Job.employment_type == employment_type)
        if work_model:
            base = base.where(Job.work_model == work_model)
            count_base = count_base.where(Job.work_model == work_model)
        if experience_level:
            base = base.where(Job.experience_level == experience_level)
            count_base = count_base.where(Job.experience_level == experience_level)
        if salary_min is not None:
            base = base.where(Job.salary_min >= salary_min)
            count_base = count_base.where(Job.salary_min >= salary_min)
        if salary_max is not None:
            base = base.where(Job.salary_max <= salary_max)
            count_base = count_base.where(Job.salary_max <= salary_max)
        if salary_currency:
            base = base.where(Job.salary_currency == salary_currency)
            count_base = count_base.where(Job.salary_currency == salary_currency)
        if date_posted is not None:
            cutoff = datetime.now(timezone.utc) - __import__("datetime").timedelta(days=date_posted)
            base = base.where(Job.published_at >= cutoff)
            count_base = count_base.where(Job.published_at >= cutoff)

        total = (await self.session.execute(count_base)).scalar() or 0

        # Sorting
        if sort == "oldest":
            base = base.order_by(col(Job.published_at).asc())
        elif sort == "salary_high":
            base = base.order_by(col(Job.salary_max).desc().nullslast())
        elif sort == "salary_low":
            base = base.order_by(col(Job.salary_min).asc().nullsfirst())
        else:  # newest
            base = base.order_by(col(Job.published_at).desc().nullslast())

        base = base.offset((page - 1) * page_size).limit(page_size)
        result = await self.session.execute(base)
        return list(result.scalars().all()), total

    async def list_all_jobs(
        self, page: int = 1, page_size: int = 20
    ) -> tuple[list[Job], int]:
        count_q = select(func.count()).select_from(Job)
        total = (await self.session.execute(count_q)).scalar() or 0
        query = select(Job).order_by(col(Job.id).desc()).offset((page - 1) * page_size).limit(page_size)
        result = await self.session.execute(query)
        return list(result.scalars().all()), total

    async def get_employer_profile_for_job(self, employer_id: int) -> Optional[EmployerProfile]:
        result = await self.session.execute(
            select(EmployerProfile).where(EmployerProfile.user_id == employer_id)
        )
        return result.scalar_one_or_none()

    async def list_company_jobs(
        self, employer_id: int, page: int = 1, page_size: int = 20
    ) -> tuple[list[Job], int]:
        count_q = (
            select(func.count())
            .select_from(Job)
            .where(Job.employer_id == employer_id, Job.status == JobStatus.PUBLISHED)
        )
        total = (await self.session.execute(count_q)).scalar() or 0
        query = (
            select(Job)
            .where(Job.employer_id == employer_id, Job.status == JobStatus.PUBLISHED)
            .order_by(col(Job.published_at).desc().nullslast())
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
        result = await self.session.execute(query)
        return list(result.scalars().all()), total
