import json
from typing import List, Tuple, Optional
from datetime import datetime, timezone

from sqlalchemy import select, func, and_
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.article import Article, ArticleLike
from app.models.post import PostComment
from app.models.user import User
from app.models.profile import JobSeekerProfile, EmployerProfile
from app.models.notification import Notification
from app.core.exceptions import NotFoundError, ForbiddenError, ValidationError


class ArticleService:

    @staticmethod
    async def _get_author_info(db: AsyncSession, author_id: int) -> dict:
        """Helper to get author name, headline, and logo URL."""
        seeker_result = await db.execute(
            select(JobSeekerProfile).where(JobSeekerProfile.user_id == author_id)
        )
        seeker = seeker_result.scalar_one_or_none()

        if seeker:
            return {
                "author_name": seeker.full_name,
                "author_headline": seeker.headline,
                "author_logo": None,
            }

        emp_result = await db.execute(
            select(EmployerProfile).where(EmployerProfile.user_id == author_id)
        )
        emp = emp_result.scalar_one_or_none()
        if emp:
            return {
                "author_name": emp.company_name,
                "author_headline": emp.industry,
                "author_logo": emp.logo_url,
            }

        return {
            "author_name": "Unknown",
            "author_headline": None,
            "author_logo": None,
        }

    @staticmethod
    async def create_article(
        db: AsyncSession,
        author_id: int,
        title: str,
        content: str,
        cover_image_url: Optional[str] = None,
        tags: Optional[str] = None,
        is_published: bool = False,
    ) -> Article:
        """Create a new article."""
        article = Article(
            author_id=author_id,
            title=title,
            content=content,
            cover_image_url=cover_image_url,
            tags=tags,
            is_published=is_published,
            published_at=datetime.now(timezone.utc) if is_published else None,
        )
        db.add(article)
        await db.commit()
        await db.refresh(article)
        return article

    @staticmethod
    async def get_articles(
        db: AsyncSession,
        page: int = 1,
        page_size: int = 20,
        tag: Optional[str] = None,
    ) -> Tuple[List[dict], int]:
        """Get published articles, optionally filtered by tag."""
        query = select(Article).where(Article.is_published == True)

        if tag:
            # Filter by tag - tags are stored as JSON array string
            query = query.where(Article.tags.ilike(f'%"{tag}"%'))

        count_query = select(func.count()).select_from(query.subquery())
        total = await db.scalar(count_query)

        offset = (page - 1) * page_size
        query = query.order_by(Article.published_at.desc()).offset(offset).limit(page_size)
        result = await db.execute(query)
        articles = list(result.scalars().all())

        items = []
        for article in articles:
            author_info = await ArticleService._get_author_info(db, article.author_id)

            # Parse tags
            tags_list = []
            if article.tags:
                try:
                    tags_list = json.loads(article.tags) if isinstance(article.tags, str) else article.tags
                except (json.JSONDecodeError, TypeError):
                    tags_list = []

            items.append({
                "id": article.id,
                "author_id": article.author_id,
                "title": article.title,
                "content": article.content[:300] + "..." if len(article.content) > 300 else article.content,
                "cover_image_url": article.cover_image_url,
                "tags": tags_list,
                "likes_count": article.likes_count,
                "comments_count": article.comments_count,
                "views_count": article.views_count,
                "published_at": article.published_at.isoformat() if article.published_at else None,
                "created_at": article.created_at.isoformat() if article.created_at else None,
                **author_info,
            })

        return items, total or 0

    @staticmethod
    async def get_article(db: AsyncSession, article_id: int) -> dict:
        """Get a single article detail."""
        result = await db.execute(
            select(Article).where(Article.id == article_id)
        )
        article = result.scalar_one_or_none()
        if not article:
            raise NotFoundError(message="Article not found")

        # Increment views
        article.views_count += 1
        await db.commit()

        author_info = await ArticleService._get_author_info(db, article.author_id)

        # Parse tags
        tags_list = []
        if article.tags:
            try:
                tags_list = json.loads(article.tags) if isinstance(article.tags, str) else article.tags
            except (json.JSONDecodeError, TypeError):
                tags_list = []

        return {
            "id": article.id,
            "author_id": article.author_id,
            "title": article.title,
            "content": article.content,
            "cover_image_url": article.cover_image_url,
            "tags": tags_list,
            "is_published": article.is_published,
            "likes_count": article.likes_count,
            "comments_count": article.comments_count,
            "views_count": article.views_count,
            "published_at": article.published_at.isoformat() if article.published_at else None,
            "created_at": article.created_at.isoformat() if article.created_at else None,
            "updated_at": article.updated_at.isoformat() if article.updated_at else None,
            **author_info,
        }

    @staticmethod
    async def update_article(
        db: AsyncSession,
        article_id: int,
        author_id: int,
        title: Optional[str] = None,
        content: Optional[str] = None,
        cover_image_url: Optional[str] = None,
        tags: Optional[str] = None,
        is_published: Optional[bool] = None,
    ) -> Article:
        """Update an article."""
        result = await db.execute(
            select(Article).where(Article.id == article_id)
        )
        article = result.scalar_one_or_none()
        if not article:
            raise NotFoundError(message="Article not found")
        if article.author_id != author_id:
            raise ForbiddenError(message="You can only edit your own articles")

        if title is not None:
            article.title = title
        if content is not None:
            article.content = content
        if cover_image_url is not None:
            article.cover_image_url = cover_image_url
        if tags is not None:
            article.tags = tags
        if is_published is not None:
            article.is_published = is_published
            if is_published and not article.published_at:
                article.published_at = datetime.now(timezone.utc)

        article.updated_at = datetime.now(timezone.utc)
        await db.commit()
        await db.refresh(article)
        return article

    @staticmethod
    async def delete_article(db: AsyncSession, article_id: int, author_id: int) -> None:
        """Delete an article."""
        result = await db.execute(
            select(Article).where(Article.id == article_id)
        )
        article = result.scalar_one_or_none()
        if not article:
            raise NotFoundError(message="Article not found")
        if article.author_id != author_id:
            raise ForbiddenError(message="You can only delete your own articles")

        await db.delete(article)
        await db.commit()

    @staticmethod
    async def toggle_like(db: AsyncSession, article_id: int, user_id: int) -> bool:
        """Toggle like on an article. Returns True if liked, False if unliked."""
        result = await db.execute(
            select(Article).where(Article.id == article_id)
        )
        article = result.scalar_one_or_none()
        if not article:
            raise NotFoundError(message="Article not found")

        existing = await db.execute(
            select(ArticleLike).where(
                and_(ArticleLike.article_id == article_id, ArticleLike.user_id == user_id)
            )
        )
        like = existing.scalar_one_or_none()

        if like:
            await db.delete(like)
            article.likes_count = max(0, article.likes_count - 1)
            await db.commit()
            return False
        else:
            like = ArticleLike(article_id=article_id, user_id=user_id)
            db.add(like)
            article.likes_count += 1

            if article.author_id != user_id:
                notification = Notification(
                    user_id=article.author_id,
                    type="article_like",
                    title="Article Liked",
                    body="Someone liked your article",
                    link=f"/articles/{article_id}",
                )
                db.add(notification)

            await db.commit()
            return True

    @staticmethod
    async def add_comment(
        db: AsyncSession,
        article_id: int,
        user_id: int,
        content: str,
    ) -> PostComment:
        """Add a comment to an article. Reuses PostComment with article as post reference."""
        result = await db.execute(
            select(Article).where(Article.id == article_id)
        )
        article = result.scalar_one_or_none()
        if not article:
            raise NotFoundError(message="Article not found")

        # We use a special convention: post_id is set to a negative value
        # equal to -article_id to distinguish article comments from post comments.
        # Alternatively, we store the article comment with a dedicated reference.
        # For simplicity, we use PostComment with post_id pointing to a virtual
        # post representation. Here we create a PostComment linked via a convention.
        # Since PostComment requires a post_id, we create a placeholder approach.

        # Actually, we need to store the article_id somewhere. Let's use a convention:
        # For article comments, we'll store them with a special marker.
        # The simplest approach: create a PostComment with post_id = -article_id (negative)
        # to indicate this is an article comment, not a post comment.

        # Check if a virtual post exists for this article. For simplicity,
        # we'll create a "virtual" post per article. But since the Post table may not
        # have a corresponding entry, let's just directly create a PostComment
        # referencing a dummy post. Actually, the foreign key constraint would fail.

        # The simplest clean approach: store article comments directly.
        # Since the spec says "Reuse PostComment with article as post", we should
        # ensure there's a Post entry for each article, OR we store comments differently.
        # For now, let's create a lightweight approach: we'll store the comment
        # in the PostComment table but using a convention where we create a
        # companion Post for each Article.

        from app.models.post import Post, PostType

        # Find or create companion post for this article
        companion_result = await db.execute(
            select(Post).where(
                Post.article_url == f"article://{article_id}",
                Post.post_type == PostType.ARTICLE,
            )
        )
        companion_post = companion_result.scalar_one_or_none()

        if not companion_post:
            companion_post = Post(
                author_id=article.author_id,
                content=article.title,
                post_type=PostType.ARTICLE,
                article_url=f"article://{article_id}",
                article_title=article.title,
                likes_count=article.likes_count,
                comments_count=article.comments_count,
            )
            db.add(companion_post)
            await db.flush()

        comment = PostComment(
            post_id=companion_post.id,
            author_id=user_id,
            content=content,
        )
        db.add(comment)
        companion_post.comments_count += 1
        article.comments_count += 1

        if article.author_id != user_id:
            notification = Notification(
                user_id=article.author_id,
                type="article_comment",
                title="New Comment on Article",
                body="Someone commented on your article",
                link=f"/articles/{article_id}",
            )
            db.add(notification)

        await db.commit()
        await db.refresh(comment)
        return comment
