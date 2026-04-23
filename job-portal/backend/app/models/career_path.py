from sqlmodel import SQLModel, Field
from typing import Optional
from datetime import datetime, timezone


class CareerPath(SQLModel, table=True):
    __tablename__ = "career_paths"

    id: Optional[int] = Field(default=None, primary_key=True)
    title: str = Field(max_length=255)
    description: str = Field()
    skills_required: Optional[str] = Field(default=None)  # JSON array
    avg_salary_min: Optional[int] = Field(default=None)
    avg_salary_max: Optional[int] = Field(default=None)
    growth_outlook: Optional[str] = Field(default=None, max_length=20)  # HIGH, MEDIUM, LOW
    education_required: Optional[str] = Field(default=None, max_length=255)
    milestones: Optional[str] = Field(default=None)  # JSON array
    related_roles: Optional[str] = Field(default=None)  # JSON array
    category: Optional[str] = Field(default=None, max_length=100)
    created_at: Optional[datetime] = Field(default_factory=lambda: datetime.now(timezone.utc))
