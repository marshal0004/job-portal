from sqlmodel import SQLModel, Field
from typing import Optional
from datetime import datetime, timezone
from enum import Enum


class ApplicationStatus(str, Enum):
    APPLIED = "APPLIED"
    VIEWED = "VIEWED"
    SHORTLISTED = "SHORTLISTED"
    INTERVIEW = "INTERVIEW"
    OFFER = "OFFER"
    REJECTED = "REJECTED"
    HIRED = "HIRED"
    WITHDRAWN = "WITHDRAWN"


class Application(SQLModel, table=True):
    __tablename__ = "applications"

    id: Optional[int] = Field(default=None, primary_key=True)
    job_id: int = Field(foreign_key="jobs.id", index=True)
    seeker_id: int = Field(foreign_key="users.id", index=True)
    status: ApplicationStatus = Field(default=ApplicationStatus.APPLIED, max_length=30)
    resume_url: Optional[str] = Field(default=None, max_length=500)
    cover_letter: Optional[str] = Field(default=None)
    job_title_snapshot: Optional[str] = Field(default=None, max_length=255)
    company_name_snapshot: Optional[str] = Field(default=None, max_length=255)
    recruiter_notes: Optional[str] = Field(default=None)
    recruiter_tags: Optional[str] = Field(default=None)  # JSON array
    created_at: Optional[datetime] = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: Optional[datetime] = Field(default_factory=lambda: datetime.now(timezone.utc))
    viewed_at: Optional[datetime] = Field(default=None)


class ApplicationStatusHistory(SQLModel, table=True):
    __tablename__ = "application_status_history"

    id: Optional[int] = Field(default=None, primary_key=True)
    application_id: int = Field(foreign_key="applications.id")
    old_status: Optional[str] = Field(default=None, max_length=30)
    new_status: str = Field(max_length=30)
    changed_by: Optional[int] = Field(default=None, foreign_key="users.id")
    changed_at: Optional[datetime] = Field(default_factory=lambda: datetime.now(timezone.utc))
    note: Optional[str] = Field(default=None)
