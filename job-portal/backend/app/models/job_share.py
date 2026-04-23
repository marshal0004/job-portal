from sqlmodel import SQLModel, Field
from typing import Optional
from datetime import datetime, timezone


class JobShare(SQLModel, table=True):
    __tablename__ = "job_shares"

    id: Optional[int] = Field(default=None, primary_key=True)
    job_id: int = Field(foreign_key="jobs.id", index=True)
    platform: str = Field(max_length=50)  # linkedin, twitter, facebook, email, copy_link
    share_count: int = Field(default=1)
    created_at: Optional[datetime] = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: Optional[datetime] = Field(default_factory=lambda: datetime.now(timezone.utc))
