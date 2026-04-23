from sqlmodel import SQLModel, Field
from typing import Optional
from datetime import datetime, timezone


class InterviewReview(SQLModel, table=True):
    __tablename__ = "interview_reviews"

    id: Optional[int] = Field(default=None, primary_key=True)
    employer_id: int = Field(foreign_key="users.id", index=True)
    reviewer_id: int = Field(foreign_key="users.id", index=True)
    rating: int = Field(ge=1, le=5)
    title: str = Field(max_length=255)
    review_text: str = Field()
    interview_rounds: Optional[int] = Field(default=None)
    interview_duration: Optional[str] = Field(default=None, max_length=100)
    difficulty: Optional[str] = Field(default=None, max_length=20)
    interview_result: Optional[str] = Field(default=None, max_length=20)
    job_title: str = Field(max_length=255)
    interview_questions: Optional[str] = Field(default=None)
    tips: Optional[str] = Field(default=None)
    is_approved: bool = Field(default=False)
    created_at: Optional[datetime] = Field(
        default_factory=lambda: datetime.now(timezone.utc),
        sa_column_kwargs={"index": True},
    )
    updated_at: Optional[datetime] = Field(default_factory=lambda: datetime.now(timezone.utc))
