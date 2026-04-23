from pydantic import BaseModel, Field, field_validator
from typing import Optional
from datetime import datetime


class ReviewCreate(BaseModel):
    employer_id: int
    rating: int = Field(ge=1, le=5)
    title: str = Field(max_length=255)
    review_text: str = Field(min_length=10)
    is_current_employee: bool = False
    job_title: str = Field(max_length=255)
    pros: Optional[str] = None
    cons: Optional[str] = None

    model_config = {"from_attributes": True}


class ReviewUpdate(BaseModel):
    rating: Optional[int] = Field(default=None, ge=1, le=5)
    title: Optional[str] = Field(default=None, max_length=255)
    review_text: Optional[str] = Field(default=None, min_length=10)
    is_current_employee: Optional[bool] = None
    job_title: Optional[str] = Field(default=None, max_length=255)
    pros: Optional[str] = None
    cons: Optional[str] = None


class ReviewOut(BaseModel):
    id: int
    employer_id: int
    reviewer_id: int
    rating: int
    title: str
    review_text: str
    is_current_employee: bool
    job_title: str
    pros: Optional[str] = None
    cons: Optional[str] = None
    is_approved: bool
    created_at: datetime
    updated_at: datetime
    # Joined fields
    reviewer_name: Optional[str] = None

    model_config = {"from_attributes": True}
