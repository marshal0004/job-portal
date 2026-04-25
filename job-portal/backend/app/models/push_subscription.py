from sqlmodel import SQLModel, Field
from typing import Optional
from datetime import datetime, timezone


class PushSubscription(SQLModel, table=True):
    __tablename__ = "push_subscriptions"

    id: Optional[int] = Field(default=None, primary_key=True)
    user_id: int = Field(foreign_key="users.id", index=True)
    endpoint: str = Field(max_length=500)
    p256dh: str = Field(max_length=200)  # Public key
    auth: str = Field(max_length=100)  # Auth secret
    user_agent: Optional[str] = Field(default=None, max_length=500)
    created_at: Optional[datetime] = Field(default_factory=lambda: datetime.now(timezone.utc))
