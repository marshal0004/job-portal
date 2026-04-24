from sqlmodel import SQLModel, Field
from typing import Optional
from datetime import datetime, timezone


class Article(SQLModel, table=True):
    __tablename__ = "articles"

    id: Optional[int] = Field(default=None, primary_key=True)
    author_id: int = Field(foreign_key="users.id", index=True)
    title: str = Field(max_length=500)
    content: str = Field()
    summary: Optional[str] = Field(default=None)
    cover_image_url: Optional[str] = Field(default=None, max_length=500)
    tags: Optional[str] = Field(default=None, max_length=1000)  # JSON array
    is_published: bool = Field(default=False)
    like_count: int = Field(default=0)
    comments_count: int = Field(default=0)
    view_count: int = Field(default=0)
    created_at: Optional[datetime] = Field(
        default_factory=lambda: datetime.now(timezone.utc),
        sa_column_kwargs={"index": True},
    )
    updated_at: Optional[datetime] = Field(default_factory=lambda: datetime.now(timezone.utc))
    published_at: Optional[datetime] = Field(default=None)


class ArticleLike(SQLModel, table=True):
    __tablename__ = "article_likes"

    id: Optional[int] = Field(default=None, primary_key=True)
    article_id: int = Field(foreign_key="articles.id", index=True)
    user_id: int = Field(foreign_key="users.id", index=True)
    created_at: Optional[datetime] = Field(default_factory=lambda: datetime.now(timezone.utc))
