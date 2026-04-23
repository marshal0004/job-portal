from sqlmodel import SQLModel, Field
from typing import Optional
from datetime import datetime, timezone


class Notification(SQLModel, table=True):
    __tablename__ = "notifications"

    id: Optional[int] = Field(default=None, primary_key=True)
    user_id: int = Field(foreign_key="users.id", index=True)
    type: str = Field(max_length=50)
    title: str = Field(max_length=255)
    body: Optional[str] = Field(default=None)
    link: Optional[str] = Field(default=None, max_length=500)
    is_read: bool = Field(default=False)
    category: Optional[str] = Field(default=None, max_length=50)  # application, job_alert, system, marketing
    created_at: Optional[datetime] = Field(default_factory=lambda: datetime.now(timezone.utc))
    read_at: Optional[datetime] = Field(default=None)
