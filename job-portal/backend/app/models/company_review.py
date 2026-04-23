from sqlmodel import SQLModel, Field
from typing import Optional
from datetime import datetime, timezone


class CompanyReview(SQLModel, table=True):
    __tablename__ = "company_reviews"

    id: Optional[int] = Field(default=None, primary_key=True)
    employer_id: int = Field(foreign_key="users.id", index=True)
    reviewer_id: int = Field(foreign_key="users.id", index=True)
    rating: int = Field(ge=1, le=5)
    title: str = Field(max_length=255)
    review_text: str = Field()
    is_current_employee: bool = Field(default=False)
    job_title: str = Field(max_length=255)
    pros: Optional[str] = Field(default=None)
    cons: Optional[str] = Field(default=None)
    is_approved: bool = Field(default=False)
    created_at: Optional[datetime] = Field(
        default_factory=lambda: datetime.now(timezone.utc),
        sa_column_kwargs={"index": True},
    )
    updated_at: Optional[datetime] = Field(default_factory=lambda: datetime.now(timezone.utc))
