from pydantic import BaseModel, Field
from typing import Optional


class VoteCreate(BaseModel):
    review_id: int
    vote_type: str = Field(max_length=10)  # "helpful" or "unhelpful"

    model_config = {"from_attributes": True}


class VoteOut(BaseModel):
    helpful_count: int = 0
    unhelpful_count: int = 0
    user_vote: Optional[str] = None  # "helpful", "unhelpful", or None

    model_config = {"from_attributes": True}
