from sqlmodel import SQLModel, Field
from typing import Optional
from datetime import datetime, timezone


class NewsletterSubscriber(SQLModel, table=True):
    __tablename__ = "newsletter_subscribers"

    id: Optional[int] = Field(default=None, primary_key=True)
    email: str = Field(unique=True, index=True, max_length=255)
    is_active: bool = Field(default=True)
    subscribed_at: Optional[datetime] = Field(
        default_factory=lambda: datetime.now(timezone.utc),
    )
    unsubscribed_at: Optional[datetime] = Field(default=None)
