from typing import List, Tuple
from datetime import datetime, timezone
from sqlalchemy import select, func, and_
from sqlalchemy.ext.asyncio import AsyncSession
from app.models.notification import Notification
from app.core.exceptions import NotFoundError


class NotificationService:

    @staticmethod
    async def create_notification(
        db: AsyncSession,
        user_id: int,
        type: str,
        title: str,
        body: str = None,
        link: str = None,
    ) -> Notification:
        notification = Notification(
            user_id=user_id,
            type=type,
            title=title,
            body=body,
            link=link,
        )
        db.add(notification)
        await db.commit()
        await db.refresh(notification)
        return notification

    @staticmethod
    async def get_notifications(
        db: AsyncSession, user_id: int, page: int = 1, page_size: int = 20
    ) -> Tuple[List[Notification], int]:
        query = select(Notification).where(Notification.user_id == user_id)
        count_query = select(func.count()).select_from(query.subquery())
        total = await db.scalar(count_query)

        offset = (page - 1) * page_size
        query = query.order_by(Notification.created_at.desc()).offset(offset).limit(page_size)
        result = await db.execute(query)
        notifications = list(result.scalars().all())
        return notifications, total or 0

    @staticmethod
    async def get_unread_count(db: AsyncSession, user_id: int) -> int:
        result = await db.scalar(
            select(func.count()).select_from(
                select(Notification).where(
                    and_(Notification.user_id == user_id, Notification.is_read == False)
                ).subquery()
            )
        )
        return result or 0

    @staticmethod
    async def mark_read(
        db: AsyncSession, user_id: int, notification_ids: List[int] = None
    ) -> int:
        if notification_ids:
            query = select(Notification).where(
                and_(
                    Notification.user_id == user_id,
                    Notification.id.in_(notification_ids),
                )
            )
        else:
            query = select(Notification).where(
                and_(Notification.user_id == user_id, Notification.is_read == False)
            )

        result = await db.execute(query)
        notifications = list(result.scalars().all())
        now = datetime.now(timezone.utc)
        count = 0
        for n in notifications:
            n.is_read = True
            n.read_at = now
            count += 1
        await db.commit()
        return count
