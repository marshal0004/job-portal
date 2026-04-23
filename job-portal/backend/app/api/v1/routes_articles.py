import json
from fastapi import APIRouter, Depends, Query
from sqlalchemy import select, func, desc, or_, and_
from sqlalchemy.ext.asyncio import AsyncSession
from typing import Optional

from app.db.session import get_db
from app.api.v1.deps import get_current_user
from app.models.user import User
from app.models.article import Article, ArticleLike
from app.core.exceptions import NotFoundError, ForbiddenError, ValidationError

router = APIRouter(prefix="/articles", tags=["Articles"])


@router.get("")
async def list_articles(
    tag: Optional[str] = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
):
    """List published articles (public, optional tag filter)."""
    offset = (page - 1) * page_size

    base_filter = Article.is_published == True
    if tag:
        # Filter by tag (tags stored as JSON array string)
        base_filter = and_(base_filter, Article.tags.contains(tag))

    count_result = await db.execute(
        select(func.count(Article.id)).where(base_filter)
    )
    total = count_result.scalar() or 0

    result = await db.execute(
        select(Article)
        .where(base_filter)
        .order_by(desc(Article.published_at))
        .offset(offset)
        .limit(page_size)
    )
    articles = result.scalars().all()

    items = []
    for article in articles:
        article_dict = _article_to_dict(article)
        author = await db.execute(select(User).where(User.id == article.author_id))
        author_obj = author.scalar_one_or_none()
        article_dict["author"] = {
            "id": author_obj.id, "email": author_obj.email
        } if author_obj else None
        items.append(article_dict)

    pages = (total + page_size - 1) // page_size if total > 0 else 0
    return {"items": items, "total": total, "page": page, "page_size": page_size, "pages": pages}


@router.get("/{article_id}")
async def get_article_detail(
    article_id: int,
    db: AsyncSession = Depends(get_db),
):
    """Get article detail (public)."""
    result = await db.execute(select(Article).where(Article.id == article_id))
    article = result.scalar_one_or_none()
    if not article:
        raise NotFoundError(message="Article not found")

    # Increment view count
    article.view_count = (article.view_count or 0) + 1
    await db.commit()
    await db.refresh(article)

    article_dict = _article_to_dict(article)
    author = await db.execute(select(User).where(User.id == article.author_id))
    author_obj = author.scalar_one_or_none()
    article_dict["author"] = {
        "id": author_obj.id, "email": author_obj.email
    } if author_obj else None

    return article_dict


@router.post("", status_code=201)
async def create_article(
    data: dict,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Create a new article."""
    title = data.get("title", "").strip()
    content = data.get("content", "").strip()
    if not title:
        raise ValidationError(message="Article title is required")
    if not content:
        raise ValidationError(message="Article content is required")

    summary = data.get("summary")
    tags = data.get("tags")  # list of strings
    cover_image_url = data.get("cover_image_url")
    is_published = data.get("is_published", False)

    tags_json = json.dumps(tags) if tags and isinstance(tags, list) else None

    from datetime import datetime, timezone
    article = Article(
        author_id=user.id,
        title=title,
        content=content,
        summary=summary,
        tags=tags_json,
        cover_image_url=cover_image_url,
        is_published=is_published,
        published_at=datetime.now(timezone.utc) if is_published else None,
    )
    db.add(article)
    await db.commit()
    await db.refresh(article)

    return {"id": article.id, "message": "Article created successfully"}


@router.put("/{article_id}")
async def update_article(
    article_id: int,
    data: dict,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Update an article (author only)."""
    result = await db.execute(select(Article).where(Article.id == article_id))
    article = result.scalar_one_or_none()
    if not article:
        raise NotFoundError(message="Article not found")
    if article.author_id != user.id:
        raise ForbiddenError(message="Only the author can edit this article")

    if "title" in data and data["title"].strip():
        article.title = data["title"].strip()
    if "content" in data and data["content"].strip():
        article.content = data["content"].strip()
    if "summary" in data:
        article.summary = data["summary"]
    if "tags" in data:
        tags = data["tags"]
        article.tags = json.dumps(tags) if tags and isinstance(tags, list) else None
    if "cover_image_url" in data:
        article.cover_image_url = data["cover_image_url"]
    if "is_published" in data:
        from datetime import datetime, timezone
        article.is_published = data["is_published"]
        if data["is_published"] and not article.published_at:
            article.published_at = datetime.now(timezone.utc)

    await db.commit()
    await db.refresh(article)
    return {"id": article.id, "message": "Article updated successfully"}


@router.delete("/{article_id}")
async def delete_article(
    article_id: int,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Delete an article (author only)."""
    result = await db.execute(select(Article).where(Article.id == article_id))
    article = result.scalar_one_or_none()
    if not article:
        raise NotFoundError(message="Article not found")
    if article.author_id != user.id:
        raise ForbiddenError(message="Only the author can delete this article")

    # Delete associated likes
    likes = (await db.execute(select(ArticleLike).where(ArticleLike.article_id == article_id))).scalars().all()
    for like in likes:
        await db.delete(like)

    await db.delete(article)
    await db.commit()
    return {"message": "Article deleted successfully"}


@router.post("/{article_id}/like")
async def toggle_like_article(
    article_id: int,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Toggle like on an article."""
    result = await db.execute(select(Article).where(Article.id == article_id))
    article = result.scalar_one_or_none()
    if not article:
        raise NotFoundError(message="Article not found")

    existing = await db.execute(
        select(ArticleLike).where(
            ArticleLike.article_id == article_id, ArticleLike.user_id == user.id
        )
    )
    existing_like = existing.scalar_one_or_none()

    if existing_like:
        await db.delete(existing_like)
        article.like_count = max(0, (article.like_count or 0) - 1)
        await db.commit()
        return {"is_liked": False, "like_count": article.like_count, "message": "Like removed"}
    else:
        new_like = ArticleLike(article_id=article_id, user_id=user.id)
        db.add(new_like)
        article.like_count = (article.like_count or 0) + 1
        await db.commit()
        return {"is_liked": True, "like_count": article.like_count, "message": "Article liked"}


def _article_to_dict(article: Article) -> dict:
    tags = None
    if article.tags:
        try:
            tags = json.loads(article.tags) if isinstance(article.tags, str) else article.tags
        except (json.JSONDecodeError, TypeError):
            tags = None

    return {
        "id": article.id,
        "author_id": article.author_id,
        "title": article.title,
        "content": article.content,
        "summary": article.summary,
        "tags": tags,
        "cover_image_url": article.cover_image_url,
        "is_published": article.is_published,
        "like_count": article.like_count,
        "view_count": article.view_count,
        "published_at": article.published_at.isoformat() if article.published_at else None,
        "created_at": article.created_at.isoformat() if article.created_at else None,
        "updated_at": article.updated_at.isoformat() if article.updated_at else None,
    }
