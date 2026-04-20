"""SavedJob repository."""

from typing import Optional

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlmodel import col

from app.models.saved_job import SavedJob


class SavedJobRepo:
    def __init__(self, session: AsyncSession):
        self.session = session

    async def get_by_id(self, saved_id: int) -> Optional[SavedJob]:
        result = await self.session.execute(select(SavedJob).where(SavedJob.id == saved_id))
        return result.scalar_one_or_none()

    async def get_by_seeker_and_job(self, seeker_id: int, job_id: int) -> Optional[SavedJob]:
        result = await self.session.execute(
            select(SavedJob).where(SavedJob.seeker_id == seeker_id, SavedJob.job_id == job_id)
        )
        return result.scalar_one_or_none()

    async def create(self, saved: SavedJob) -> SavedJob:
        self.session.add(saved)
        await self.session.flush()
        return saved

    async def delete(self, saved_id: int) -> None:
        saved = await self.get_by_id(saved_id)
        if saved:
            await self.session.delete(saved)

    async def delete_by_seeker_and_job(self, seeker_id: int, job_id: int) -> bool:
        saved = await self.get_by_seeker_and_job(seeker_id, job_id)
        if saved:
            await self.session.delete(saved)
            return True
        return False

    async def list_by_seeker(
        self, seeker_id: int, page: int = 1, page_size: int = 20
    ) -> tuple[list[SavedJob], int]:
        count_q = select(func.count()).select_from(SavedJob).where(SavedJob.seeker_id == seeker_id)
        total = (await self.session.execute(count_q)).scalar() or 0

        query = (
            select(SavedJob)
            .where(SavedJob.seeker_id == seeker_id)
            .order_by(col(SavedJob.id).desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
        result = await self.session.execute(query)
        return list(result.scalars().all()), total
