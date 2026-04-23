from sqlmodel import SQLModel, Field
from typing import Optional
from datetime import datetime, timezone


class JobSeekerProfile(SQLModel, table=True):
    __tablename__ = "job_seeker_profiles"

    user_id: int = Field(primary_key=True, foreign_key="users.id")
    full_name: str = Field(max_length=255)
    location: Optional[str] = Field(default=None, max_length=255)
    headline: Optional[str] = Field(default=None, max_length=500)
    bio: Optional[str] = Field(default=None)
    skills: Optional[str] = Field(default=None)  # JSON array
    experience: Optional[str] = Field(default=None)  # JSON array
    education: Optional[str] = Field(default=None)  # JSON array
    resume_url: Optional[str] = Field(default=None, max_length=500)
    portfolio_url: Optional[str] = Field(default=None, max_length=500)
    github_url: Optional[str] = Field(default=None, max_length=500)
    linkedin_url: Optional[str] = Field(default=None, max_length=500)
    open_to_work: bool = Field(default=False)
    open_to_work_visibility: str = Field(default="public", max_length=20)
    profile_complete_pct: int = Field(default=0)
    career_interests: Optional[str] = None  # JSON array of interest areas
    preferred_salary_min: Optional[int] = None
    preferred_salary_max: Optional[int] = None
    willing_to_relocate: Optional[bool] = None
    updated_at: Optional[datetime] = Field(default_factory=lambda: datetime.now(timezone.utc))


class EmployerProfile(SQLModel, table=True):
    __tablename__ = "employer_profiles"

    user_id: int = Field(primary_key=True, foreign_key="users.id")
    company_name: str = Field(max_length=255)
    website: Optional[str] = Field(default=None, max_length=500)
    location: Optional[str] = Field(default=None, max_length=255)
    logo_url: Optional[str] = Field(default=None, max_length=500)
    cover_url: Optional[str] = Field(default=None, max_length=500)
    description: Optional[str] = Field(default=None)
    company_size: Optional[str] = Field(default=None, max_length=50)
    industry: Optional[str] = Field(default=None, max_length=100)
    founded_year: Optional[int] = Field(default=None)
    culture: Optional[str] = None  # Company culture description
    benefits: Optional[str] = None  # JSON array of benefits
    tech_stack: Optional[str] = None  # JSON array of technologies
    mission: Optional[str] = None  # Company mission statement
    values: Optional[str] = None  # JSON array of company values
    updated_at: Optional[datetime] = Field(default_factory=lambda: datetime.now(timezone.utc))
