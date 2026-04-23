from pydantic import BaseModel, Field
from typing import Optional
from datetime import datetime


class InterviewReviewCreate(BaseModel):
    employer_id: int
    rating: int = Field(ge=1, le=5)
    title: str = Field(max_length=255)
    review_text: str = Field(min_length=10)
    interview_rounds: Optional[int] = None
    interview_duration: Optional[str] = None
    difficulty: Optional[str] = None  # EASY, MEDIUM, HARD
    interview_result: Optional[str] = None  # OFFER, NO_OFFER, PENDING
    job_title: str = Field(max_length=255)
    interview_questions: Optional[str] = None  # JSON array
    tips: Optional[str] = None

    model_config = {"from_attributes": True}


class InterviewReviewUpdate(BaseModel):
    rating: Optional[int] = Field(default=None, ge=1, le=5)
    title: Optional[str] = Field(default=None, max_length=255)
    review_text: Optional[str] = Field(default=None, min_length=10)
    interview_rounds: Optional[int] = None
    interview_duration: Optional[str] = None
    difficulty: Optional[str] = None
    interview_result: Optional[str] = None
    job_title: Optional[str] = Field(default=None, max_length=255)
    interview_questions: Optional[str] = None
    tips: Optional[str] = None


class InterviewReviewOut(BaseModel):
    id: int
    employer_id: int
    reviewer_id: int
    rating: int
    title: str
    review_text: str
    interview_rounds: Optional[int] = None
    interview_duration: Optional[str] = None
    difficulty: Optional[str] = None
    interview_result: Optional[str] = None
    job_title: str
    interview_questions: Optional[str] = None
    tips: Optional[str] = None
    is_approved: bool
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None
    reviewer_name: Optional[str] = None

    model_config = {"from_attributes": True}


class InterviewSummaryOut(BaseModel):
    employer_id: int
    total_reviews: int = 0
    average_rating: float = 0.0
    average_rounds: float = 0.0
    difficulty_distribution: dict = {}
    result_distribution: dict = {}
    offer_rate: float = 0.0

    model_config = {"from_attributes": True}
