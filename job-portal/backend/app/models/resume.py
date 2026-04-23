from sqlmodel import SQLModel, Field
from typing import Optional
from datetime import datetime, timezone
from enum import Enum


class ResumeTemplate(str, Enum):
    PROFESSIONAL = "PROFESSIONAL"
    MODERN = "MODERN"
    MINIMAL = "MINIMAL"
    CREATIVE = "CREATIVE"


class Resume(SQLModel, table=True):
    __tablename__ = "resumes"

    id: Optional[int] = Field(default=None, primary_key=True)
    user_id: int = Field(foreign_key="users.id", index=True)
    title: str = Field(max_length=255)
    template: ResumeTemplate = Field(default=ResumeTemplate.PROFESSIONAL, max_length=20)
    summary: Optional[str] = Field(default=None)
    skills: Optional[str] = Field(default=None)
    experience: Optional[str] = Field(default=None)
    education: Optional[str] = Field(default=None)
    certifications: Optional[str] = Field(default=None)
    projects: Optional[str] = Field(default=None)
    languages: Optional[str] = Field(default=None)
    ats_score: Optional[int] = Field(default=None)
    is_primary: bool = Field(default=False)
    created_at: Optional[datetime] = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: Optional[datetime] = Field(default_factory=lambda: datetime.now(timezone.utc))
