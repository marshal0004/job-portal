from sqlmodel import SQLModel, Field
from typing import Optional
from datetime import datetime, timezone
from enum import Enum


class PostType(str, Enum):
    TEXT = "TEXT"
    IMAGE = "IMAGE"
    ARTICLE = "ARTICLE"
    SHARED_POST = "SHARED_POST"
    SHARED_JOB = "SHARED_JOB"


class Post(SQLModel, table=True):
    __tablename__ = "posts"

    id: Optional[int] = Field(default=None, primary_key=True)
    author_id: int = Field(foreign_key="users.id", index=True)
    content: str = Field()
    post_type: PostType = Field(default=PostType.TEXT, max_length=20)
    media_url: Optional[str] = Field(default=None, max_length=500)
    article_url: Optional[str] = Field(default=None, max_length=500)
    article_title: Optional[str] = Field(default=None, max_length=500)
    article_description: Optional[str] = Field(default=None)
    shared_post_id: Optional[int] = Field(default=None, foreign_key="posts.id")
    shared_job_id: Optional[int] = Field(default=None, foreign_key="jobs.id")
    likes_count: int = Field(default=0)
    comments_count: int = Field(default=0)
    shares_count: int = Field(default=0)
    is_deleted: bool = Field(default=False)
    created_at: Optional[datetime] = Field(
        default_factory=lambda: datetime.now(timezone.utc),
        sa_column_kwargs={"index": True},
    )
    updated_at: Optional[datetime] = Field(default_factory=lambda: datetime.now(timezone.utc))


class PostLike(SQLModel, table=True):
    __tablename__ = "post_likes"

    id: Optional[int] = Field(default=None, primary_key=True)
    post_id: int = Field(foreign_key="posts.id", index=True)
    user_id: int = Field(foreign_key="users.id", index=True)
    created_at: Optional[datetime] = Field(default_factory=lambda: datetime.now(timezone.utc))


class PostComment(SQLModel, table=True):
    __tablename__ = "post_comments"

    id: Optional[int] = Field(default=None, primary_key=True)
    post_id: int = Field(foreign_key="posts.id", index=True)
    author_id: int = Field(foreign_key="users.id", index=True)
    parent_id: Optional[int] = Field(default=None, foreign_key="post_comments.id")
    content: str = Field(max_length=2000)
    is_deleted: bool = Field(default=False)
    likes_count: int = Field(default=0)
    created_at: Optional[datetime] = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: Optional[datetime] = Field(default_factory=lambda: datetime.now(timezone.utc))
