from sqlmodel import SQLModel, Field
from typing import Optional
from datetime import datetime, timezone


class JobAlert(SQLModel, table=True):
    __tablename__ = "job_alerts"

    id: Optional[int] = Field(default=None, primary_key=True)
    user_id: int = Field(foreign_key="users.id")
    name: Optional[str] = Field(default=None, max_length=255)
    keywords: Optional[str] = Field(default=None, max_length=255)
    location: Optional[str] = Field(default=None, max_length=255)
    employment_type: Optional[str] = Field(default=None, max_length=50)
    remote_only: bool = Field(default=False)
    salary_min: Optional[int] = Field(default=None)
    experience_level: Optional[str] = Field(default=None, max_length=50)
    frequency: str = Field(default="daily", max_length=20)
    is_active: bool = Field(default=True)
    last_sent_at: Optional[datetime] = Field(default=None)
    created_at: Optional[datetime] = Field(default_factory=lambda: datetime.now(timezone.utc))
