"""Application repository — async CRUD for Application + status history."""

from datetime import datetime, timezone
from typing import Optional

from sqlalchemy import func, select, update
from sqlalchemy.ext.asyncio import AsyncSession
from sqlmodel import col

from app.models.application import Application, ApplicationStatus, ApplicationStatusHistory
from app.models.user import User
from app.models.job import Job


class ApplicationRepo:
    def __init__(self, session: AsyncSession):
        self.session = session

    async def get_by_id(self, app_id: int) -> Optional[Application]:
        result = await self.session.execute(select(Application).where(Application.id == app_id))
        return result.scalar_one_or_none()

    async def get_by_job_and_seeker(self, job_id: int, seeker_id: int) -> Optional[Application]:
        result = await self.session.execute(
            select(Application).where(
                Application.job_id == job_id, Application.seeker_id == seeker_id
            )
        )
        return result.scalar_one_or_none()

    async def create(self, application: Application) -> Application:
        self.session.add(application)
        await self.session.flush()
        return application

    async def list_seeker_applications(
        self, seeker_id: int, page: int = 1, page_size: int = 20
    ) -> tuple[list[Application], int]:
        count_q = (
            select(func.count())
            .select_from(Application)
            .where(Application.seeker_id == seeker_id)
        )
        total = (await self.session.execute(count_q)).scalar() or 0

        query = (
            select(Application)
            .where(Application.seeker_id == seeker_id)
            .order_by(col(Application.id).desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
        result = await self.session.execute(query)
        return list(result.scalars().all()), total

    async def list_job_applications(
        self, job_id: int, page: int = 1, page_size: int = 20
    ) -> tuple[list[Application], int]:
        count_q = (
            select(func.count())
            .select_from(Application)
            .where(Application.job_id == job_id)
        )
        total = (await self.session.execute(count_q)).scalar() or 0

        query = (
            select(Application)
            .where(Application.job_id == job_id)
            .order_by(col(Application.id).desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
        result = await self.session.execute(query)
        return list(result.scalars().all()), total

    async def update_status(
        self, app_id: int, new_status: ApplicationStatus, changed_by: int, note: Optional[str] = None
    ) -> Application:
        app = await self.get_by_id(app_id)
        if app is None:
            raise ValueError(f"Application not found: {app_id}")

        old_status = app.status
        app.status = new_status
        app.updated_at = datetime.now(timezone.utc)
        self.session.add(app)

        # Record status history
        history = ApplicationStatusHistory(
            application_id=app_id,
            old_status=old_status.value if old_status else None,
            new_status=new_status.value,
            changed_by=changed_by,
            note=note,
        )
        self.session.add(history)
        await self.session.flush()
        return app

    async def update_recruiter_notes(
        self, app_id: int, notes: Optional[str], tags: Optional[str]
    ) -> Application:
        app = await self.get_by_id(app_id)
        if app is None:
            raise ValueError(f"Application not found: {app_id}")
        if notes is not None:
            app.recruiter_notes = notes
        if tags is not None:
            app.recruiter_tags = tags
        app.updated_at = datetime.now(timezone.utc)
        self.session.add(app)
        await self.session.flush()
        return app

    async def mark_viewed(self, app_id: int) -> None:
        await self.session.execute(
            update(Application)
            .where(Application.id == app_id, Application.viewed_at.is_(None))
            .values(viewed_at=datetime.now(timezone.utc))
        )

    async def delete(self, app_id: int) -> None:
        app = await self.get_by_id(app_id)
        if app:
            await self.session.delete(app)
