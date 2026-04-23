from sqlmodel import SQLModel, Field
from typing import Optional
from datetime import datetime, timezone
from enum import Enum


class AttemptStatus(str, Enum):
    IN_PROGRESS = "IN_PROGRESS"
    COMPLETED = "COMPLETED"
    EXPIRED = "EXPIRED"


class Assessment(SQLModel, table=True):
    __tablename__ = "assessments"

    id: Optional[int] = Field(default=None, primary_key=True)
    title: str = Field(max_length=255)
    description: Optional[str] = Field(default=None)
    category: str = Field(max_length=100, index=True)
    questions: str  # JSON array of question objects
    passing_score: int = Field(default=70)
    time_limit_minutes: Optional[int] = Field(default=None)
    is_active: bool = Field(default=True)
    created_at: Optional[datetime] = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: Optional[datetime] = Field(default_factory=lambda: datetime.now(timezone.utc))


class SkillAssessmentAttempt(SQLModel, table=True):
    __tablename__ = "skill_assessment_attempts"

    id: Optional[int] = Field(default=None, primary_key=True)
    assessment_id: int = Field(foreign_key="assessments.id", index=True)
    user_id: int = Field(foreign_key="users.id", index=True)
    status: AttemptStatus = Field(default=AttemptStatus.IN_PROGRESS, max_length=20)
    answers: Optional[str] = Field(default=None)  # JSON array of answer objects
    score: Optional[int] = Field(default=None)
    started_at: Optional[datetime] = Field(default_factory=lambda: datetime.now(timezone.utc))
    completed_at: Optional[datetime] = Field(default=None)


class SkillBadge(SQLModel, table=True):
    __tablename__ = "skill_badges"

    id: Optional[int] = Field(default=None, primary_key=True)
    user_id: int = Field(foreign_key="users.id", index=True)
    skill_name: str = Field(max_length=100)
    assessment_id: Optional[int] = Field(default=None, foreign_key="assessments.id")
    score: int
    earned_at: Optional[datetime] = Field(default_factory=lambda: datetime.now(timezone.utc))
