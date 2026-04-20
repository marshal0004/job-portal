from sqlmodel import SQLModel, Field
from typing import Optional
from datetime import datetime, timezone


class SavedJob(SQLModel, table=True):
    __tablename__ = "saved_jobs"

    id: Optional[int] = Field(default=None, primary_key=True)
    seeker_id: int = Field(foreign_key="users.id", index=True)
    job_id: int = Field(foreign_key="jobs.id")
    folder: str = Field(default="default", max_length=100)
    created_at: Optional[datetime] = Field(default_factory=lambda: datetime.now(timezone.utc))
