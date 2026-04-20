from typing import List, Tuple
from sqlalchemy import select, func, and_
from sqlalchemy.ext.asyncio import AsyncSession
from app.models.saved_job import SavedJob
from app.core.exceptions import NotFoundError, ForbiddenError


class SavedJobService:

    @staticmethod
    async def toggle_save(db, seeker_id: int, job_id: int) -> bool:
        """Returns True if saved, False if unsaved."""
        result = await db.execute(
            select(SavedJob).where(
                and_(SavedJob.seeker_id == seeker_id, SavedJob.job_id == job_id)
            )
        )
        existing = result.scalar_one_or_none()

        if existing:
            await db.delete(existing)
            await db.commit()
            return False
        else:
            saved = SavedJob(seeker_id=seeker_id, job_id=job_id)
            db.add(saved)
            await db.commit()
            return True

    @staticmethod
    async def get_saved_jobs(
        db: AsyncSession, seeker_id: int, page: int = 1, page_size: int = 20
    ) -> Tuple[List[SavedJob], int]:
        query = select(SavedJob).where(SavedJob.seeker_id == seeker_id)
        count_query = select(func.count()).select_from(query.subquery())
        total = await db.scalar(count_query)

        offset = (page - 1) * page_size
        query = query.order_by(SavedJob.created_at.desc()).offset(offset).limit(page_size)
        result = await db.execute(query)
        saved_jobs = list(result.scalars().all())
        return saved_jobs, total or 0
