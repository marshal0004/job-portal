"""Notification repository."""

from datetime import datetime, timezone
from typing import Optional

from sqlalchemy import func, select, update
from sqlalchemy.ext.asyncio import AsyncSession
from sqlmodel import col

from app.models.notification import Notification


class NotificationRepo:
    def __init__(self, session: AsyncSession):
        self.session = session

    async def get_by_id(self, notif_id: int) -> Optional[Notification]:
        result = await self.session.execute(select(Notification).where(Notification.id == notif_id))
        return result.scalar_one_or_none()

    async def create(self, notif: Notification) -> Notification:
        self.session.add(notif)
        await self.session.flush()
        return notif

    async def list_by_user(
        self, user_id: int, page: int = 1, page_size: int = 20
    ) -> tuple[list[Notification], int]:
        count_q = select(func.count()).select_from(Notification).where(Notification.user_id == user_id)
        total = (await self.session.execute(count_q)).scalar() or 0

        query = (
            select(Notification)
            .where(Notification.user_id == user_id)
            .order_by(col(Notification.id).desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
        result = await self.session.execute(query)
        return list(result.scalars().all()), total

    async def get_unread_count(self, user_id: int) -> int:
        count_q = (
            select(func.count())
            .select_from(Notification)
            .where(Notification.user_id == user_id, Notification.is_read == False)  # noqa: E712
        )
        return (await self.session.execute(count_q)).scalar() or 0

    async def mark_read(self, user_id: int, notification_ids: list[int]) -> int:
        result = await self.session.execute(
            update(Notification)
            .where(
                Notification.user_id == user_id,
                Notification.id.in_(notification_ids),
                Notification.is_read == False,  # noqa: E712
            )
            .values(is_read=True, read_at=datetime.now(timezone.utc))
        )
        return result.rowcount  # type: ignore

    async def mark_all_read(self, user_id: int) -> int:
        result = await self.session.execute(
            update(Notification)
            .where(Notification.user_id == user_id, Notification.is_read == False)  # noqa: E712
            .values(is_read=True, read_at=datetime.now(timezone.utc))
        )
        return result.rowcount  # type: ignore
