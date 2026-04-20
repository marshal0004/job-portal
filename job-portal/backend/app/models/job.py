from sqlmodel import SQLModel, Field
from typing import Optional
from datetime import datetime, timezone
from enum import Enum


class JobStatus(str, Enum):
    DRAFT = "DRAFT"
    PUBLISHED = "PUBLISHED"
    CLOSED = "CLOSED"
    EXPIRED = "EXPIRED"


class EmploymentType(str, Enum):
    FULL_TIME = "FULL_TIME"
    PART_TIME = "PART_TIME"
    CONTRACT = "CONTRACT"
    INTERNSHIP = "INTERNSHIP"
    FREELANCE = "FREELANCE"


class ExperienceLevel(str, Enum):
    ENTRY = "ENTRY"
    MID = "MID"
    SENIOR = "SENIOR"
    LEAD = "LEAD"
    EXECUTIVE = "EXECUTIVE"


class WorkModel(str, Enum):
    ONSITE = "onsite"
    HYBRID = "hybrid"
    REMOTE = "remote"


class Job(SQLModel, table=True):
    __tablename__ = "jobs"

    id: Optional[int] = Field(default=None, primary_key=True)
    employer_id: int = Field(foreign_key="users.id", index=True)
    title: str = Field(max_length=255)
    description: str = Field()
    location: Optional[str] = Field(default=None, max_length=255)
    employment_type: EmploymentType = Field(max_length=50)
    experience_level: Optional[ExperienceLevel] = Field(default=None, max_length=50)
    salary_min: Optional[int] = Field(default=None)
    salary_max: Optional[int] = Field(default=None)
    salary_currency: str = Field(default="USD", max_length=10)
    remote_flag: bool = Field(default=False)
    work_model: WorkModel = Field(default=WorkModel.ONSITE, max_length=20)
    required_skills: Optional[str] = Field(default=None)  # JSON array
    status: JobStatus = Field(default=JobStatus.DRAFT, max_length=20, index=True)
    application_deadline: Optional[datetime] = Field(default=None)
    views_count: int = Field(default=0)
    apply_count: int = Field(default=0)
    created_at: Optional[datetime] = Field(
        default_factory=lambda: datetime.now(timezone.utc),
        sa_column_kwargs={"index": True},
    )
    updated_at: Optional[datetime] = Field(default_factory=lambda: datetime.now(timezone.utc))
    published_at: Optional[datetime] = Field(default=None)
    closed_at: Optional[datetime] = Field(default=None)
