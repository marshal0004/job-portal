from typing import List, Tuple
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession
from app.models.job_alert import JobAlert
from app.core.exceptions import NotFoundError, ForbiddenError


class AlertService:

    @staticmethod
    async def get_alerts(db: AsyncSession, user_id: int) -> List[JobAlert]:
        result = await db.execute(
            select(JobAlert).where(JobAlert.user_id == user_id).order_by(JobAlert.created_at.desc())
        )
        return list(result.scalars().all())

    @staticmethod
    async def create_alert(db: AsyncSession, user_id: int, data: dict) -> JobAlert:
        alert = JobAlert(user_id=user_id, **data)
        db.add(alert)
        await db.commit()
        await db.refresh(alert)
        return alert

    @staticmethod
    async def update_alert(
        db: AsyncSession, alert_id: int, user_id: int, data: dict
    ) -> JobAlert:
        result = await db.execute(select(JobAlert).where(JobAlert.id == alert_id))
        alert = result.scalar_one_or_none()
        if not alert:
            raise NotFoundError(message="Alert not found")
        if alert.user_id != user_id:
            raise ForbiddenError(message="Not your alert")

        for key, value in data.items():
            if value is not None:
                setattr(alert, key, value)
        await db.commit()
        await db.refresh(alert)
        return alert

    @staticmethod
    async def delete_alert(db: AsyncSession, alert_id: int, user_id: int) -> None:
        result = await db.execute(select(JobAlert).where(JobAlert.id == alert_id))
        alert = result.scalar_one_or_none()
        if not alert:
            raise NotFoundError(message="Alert not found")
        if alert.user_id != user_id:
            raise ForbiddenError(message="Not your alert")
        await db.delete(alert)
        await db.commit()
