from sqlmodel import SQLModel, Field
from typing import Optional
from datetime import datetime, timezone
from enum import Enum


class AssessmentStatus(str, Enum):
    NOT_STARTED = "NOT_STARTED"
    IN_PROGRESS = "IN_PROGRESS"
    COMPLETED = "COMPLETED"


class SkillAssessment(SQLModel, table=True):
    __tablename__ = "skill_assessments"

    id: Optional[int] = Field(default=None, primary_key=True)
    name: str = Field(max_length=200)
    description: Optional[str] = Field(default=None)
    category: str = Field(max_length=100, index=True)
    difficulty: str = Field(default="intermediate", max_length=20)
    questions: str = Field()
    time_limit_minutes: int = Field(default=30)
    passing_score: int = Field(default=70)
    attempts_count: int = Field(default=0)
    is_active: bool = Field(default=True)
    created_at: Optional[datetime] = Field(default_factory=lambda: datetime.now(timezone.utc))


class AssessmentAttempt(SQLModel, table=True):
    __tablename__ = "assessment_attempts"

    id: Optional[int] = Field(default=None, primary_key=True)
    assessment_id: int = Field(foreign_key="skill_assessments.id", index=True)
    user_id: int = Field(foreign_key="users.id", index=True)
    status: AssessmentStatus = Field(default=AssessmentStatus.NOT_STARTED, max_length=20)
    answers: Optional[str] = Field(default=None)
    score: Optional[int] = Field(default=None)
    started_at: Optional[datetime] = Field(default=None)
    completed_at: Optional[datetime] = Field(default=None)
    created_at: Optional[datetime] = Field(default_factory=lambda: datetime.now(timezone.utc))
