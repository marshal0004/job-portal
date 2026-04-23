from sqlmodel import SQLModel, Field
from typing import Optional
from datetime import datetime, timezone


class ReviewVote(SQLModel, table=True):
    __tablename__ = "review_votes"

    id: Optional[int] = Field(default=None, primary_key=True)
    review_id: int = Field(foreign_key="company_reviews.id", index=True)
    user_id: int = Field(foreign_key="users.id", index=True)
    vote_type: str = Field(max_length=10)  # "helpful" or "unhelpful"
    created_at: Optional[datetime] = Field(default_factory=lambda: datetime.now(timezone.utc))
