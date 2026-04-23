from sqlmodel import SQLModel, Field
from typing import Optional
from datetime import datetime, timezone


class SkillEndorsement(SQLModel, table=True):
    __tablename__ = "skill_endorsements"

    id: Optional[int] = Field(default=None, primary_key=True)
    endorser_id: int = Field(foreign_key="users.id", index=True)
    endorsed_user_id: int = Field(foreign_key="users.id", index=True)
    skill_name: str = Field(max_length=100)
    created_at: Optional[datetime] = Field(default_factory=lambda: datetime.now(timezone.utc))
