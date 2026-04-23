from typing import List, Optional

from sqlalchemy import select, and_
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.newsletter_subscriber import NewsletterSubscriber
from app.core.exceptions import ConflictError, NotFoundError, ValidationError
from datetime import datetime, timezone


class NewsletterService:

    @staticmethod
    async def subscribe(db: AsyncSession, email: str) -> NewsletterSubscriber:
        """Subscribe an email to the newsletter."""
        # Check if email already exists
        result = await db.execute(
            select(NewsletterSubscriber).where(NewsletterSubscriber.email == email)
        )
        existing = result.scalar_one_or_none()

        if existing:
            if existing.is_active:
                raise ConflictError(message="Email is already subscribed")
            # Reactivate
            existing.is_active = True
            existing.subscribed_at = datetime.now(timezone.utc)
            existing.unsubscribed_at = None
            await db.commit()
            await db.refresh(existing)
            return existing

        subscriber = NewsletterSubscriber(
            email=email,
            is_active=True,
        )
        db.add(subscriber)
        await db.commit()
        await db.refresh(subscriber)
        return subscriber

    @staticmethod
    async def unsubscribe(db: AsyncSession, email: str) -> None:
        """Unsubscribe an email from the newsletter."""
        result = await db.execute(
            select(NewsletterSubscriber).where(NewsletterSubscriber.email == email)
        )
        subscriber = result.scalar_one_or_none()

        if not subscriber:
            raise NotFoundError(message="Email not found in subscribers")
        if not subscriber.is_active:
            raise ValidationError(message="Email is already unsubscribed")

        subscriber.is_active = False
        subscriber.unsubscribed_at = datetime.now(timezone.utc)
        await db.commit()

    @staticmethod
    async def get_all_subscribers(
        db: AsyncSession,
        active_only: bool = True,
    ) -> List[NewsletterSubscriber]:
        """Get all newsletter subscribers."""
        query = select(NewsletterSubscriber)
        if active_only:
            query = query.where(NewsletterSubscriber.is_active == True)
        query = query.order_by(NewsletterSubscriber.subscribed_at.desc())
        result = await db.execute(query)
        return list(result.scalars().all())
