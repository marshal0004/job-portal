from sqlmodel import SQLModel, Field
from typing import Optional
from datetime import datetime, timezone
from enum import Enum


class GroupRole(str, Enum):
    CREATOR = "CREATOR"
    MEMBER = "MEMBER"
    MODERATOR = "MODERATOR"
    ADMIN = "ADMIN"


class Group(SQLModel, table=True):
    __tablename__ = "groups"

    id: Optional[int] = Field(default=None, primary_key=True)
    name: str = Field(max_length=200)
    description: Optional[str] = Field(default=None)
    cover_image_url: Optional[str] = Field(default=None, max_length=500)
    creator_id: int = Field(foreign_key="users.id", index=True)
    is_private: bool = Field(default=False)
    members_count: int = Field(default=0)
    posts_count: int = Field(default=0)
    created_at: Optional[datetime] = Field(
        default_factory=lambda: datetime.now(timezone.utc),
        sa_column_kwargs={"index": True},
    )
    updated_at: Optional[datetime] = Field(default_factory=lambda: datetime.now(timezone.utc))


class GroupMember(SQLModel, table=True):
    __tablename__ = "group_members"

    id: Optional[int] = Field(default=None, primary_key=True)
    group_id: int = Field(foreign_key="groups.id", index=True)
    user_id: int = Field(foreign_key="users.id", index=True)
    role: GroupRole = Field(default=GroupRole.MEMBER, max_length=20)
    joined_at: Optional[datetime] = Field(default_factory=lambda: datetime.now(timezone.utc))


class GroupPost(SQLModel, table=True):
    __tablename__ = "group_posts"

    id: Optional[int] = Field(default=None, primary_key=True)
    group_id: int = Field(foreign_key="groups.id", index=True)
    author_id: int = Field(foreign_key="users.id", index=True)
    content: str = Field(max_length=5000)
    is_deleted: bool = Field(default=False)
    created_at: Optional[datetime] = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: Optional[datetime] = Field(default_factory=lambda: datetime.now(timezone.utc))
