from sqlmodel import SQLModel, Field
from typing import Optional
from datetime import datetime, timezone


class ProfileView(SQLModel, table=True):
    __tablename__ = "profile_views"

    id: Optional[int] = Field(default=None, primary_key=True)
    profile_owner_id: int = Field(foreign_key="users.id", index=True)
    viewer_id: int = Field(foreign_key="users.id", index=True)
    created_at: Optional[datetime] = Field(default_factory=lambda: datetime.now(timezone.utc))
