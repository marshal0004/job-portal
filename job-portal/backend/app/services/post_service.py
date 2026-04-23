import json
from typing import List, Tuple, Optional
from datetime import datetime, timezone

from sqlalchemy import select, func, and_, or_
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.post import Post, PostType, PostLike, PostComment
from app.models.user import User
from app.models.profile import JobSeekerProfile, EmployerProfile
from app.models.notification import Notification
from app.core.exceptions import NotFoundError, ForbiddenError, ValidationError


class PostService:

    @staticmethod
    async def _get_author_info(db: AsyncSession, author_id: int) -> dict:
        """Helper to get author name, headline, and logo URL."""
        user_result = await db.execute(
            select(User).where(User.id == author_id)
        )
        user = user_result.scalar_one_or_none()

        seeker_result = await db.execute(
            select(JobSeekerProfile).where(JobSeekerProfile.user_id == author_id)
        )
        seeker = seeker_result.scalar_one_or_none()

        if seeker:
            return {
                "author_name": seeker.full_name,
                "author_headline": seeker.headline,
                "author_logo": None,  # JobSeekerProfile has no logo field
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
            "author_name": user.email if user else "Unknown",
            "author_headline": None,
            "author_logo": None,
        }

    @staticmethod
    async def create_post(
        db: AsyncSession,
        author_id: int,
        content: Optional[str] = None,
        post_type: PostType = PostType.TEXT,
        media_url: Optional[str] = None,
        article_url: Optional[str] = None,
        article_title: Optional[str] = None,
        article_description: Optional[str] = None,
        shared_post_id: Optional[int] = None,
        shared_job_id: Optional[int] = None,
    ) -> Post:
        """Create a new post."""
        if not content and not media_url and not article_url and not shared_post_id and not shared_job_id:
            raise ValidationError(message="Post must have content, media, article, or shared item")

        # Validate shared_post_id if provided
        if shared_post_id:
            result = await db.execute(select(Post).where(Post.id == shared_post_id, Post.is_deleted == False))
            if not result.scalar_one_or_none():
                raise NotFoundError(message="Shared post not found")

        post = Post(
            author_id=author_id,
            content=content,
            post_type=post_type,
            media_url=media_url,
            article_url=article_url,
            article_title=article_title,
            article_description=article_description,
            shared_post_id=shared_post_id,
            shared_job_id=shared_job_id,
        )
        db.add(post)

        # If sharing a post, increment shares_count
        if shared_post_id:
            shared_result = await db.execute(select(Post).where(Post.id == shared_post_id))
            shared_post = shared_result.scalar_one_or_none()
            if shared_post:
                shared_post.shares_count += 1

        await db.commit()
        await db.refresh(post)
        return post

    @staticmethod
    async def get_feed(
        db: AsyncSession,
        user_id: int,
        page: int = 1,
        page_size: int = 20,
    ) -> Tuple[List[dict], int]:
        """Get feed with posts from user + their connections."""
        from app.models.connection import Connection, ConnectionStatus

        # Get user's connection IDs
        conn_result = await db.execute(
            select(Connection).where(
                and_(
                    or_(
                        Connection.requester_id == user_id,
                        Connection.recipient_id == user_id,
                    ),
                    Connection.status == ConnectionStatus.ACCEPTED,
                )
            )
        )
        connections = list(conn_result.scalars().all())

        connection_ids = set()
        for conn in connections:
            if conn.requester_id == user_id:
                connection_ids.add(conn.recipient_id)
            else:
                connection_ids.add(conn.requester_id)

        # Include own posts
        author_ids = list(connection_ids | {user_id})

        query = select(Post).where(
            Post.author_id.in_(author_ids),
            Post.is_deleted == False,
        )

        count_query = select(func.count()).select_from(query.subquery())
        total = await db.scalar(count_query)

        offset = (page - 1) * page_size
        query = query.order_by(Post.created_at.desc()).offset(offset).limit(page_size)
        result = await db.execute(query)
        posts = list(result.scalars().all())

        # Get user's likes for these posts
        post_ids = [p.id for p in posts]
        liked_post_ids = set()
        if post_ids:
            likes_result = await db.execute(
                select(PostLike.post_id).where(
                    PostLike.user_id == user_id,
                    PostLike.post_id.in_(post_ids),
                )
            )
            liked_post_ids = {row[0] for row in likes_result.all()}

        items = []
        for post in posts:
            author_info = await PostService._get_author_info(db, post.author_id)
            items.append({
                "id": post.id,
                "author_id": post.author_id,
                "content": post.content,
                "post_type": post.post_type.value if hasattr(post.post_type, "value") else post.post_type,
                "media_url": post.media_url,
                "article_url": post.article_url,
                "article_title": post.article_title,
                "article_description": post.article_description,
                "shared_post_id": post.shared_post_id,
                "shared_job_id": post.shared_job_id,
                "likes_count": post.likes_count,
                "comments_count": post.comments_count,
                "shares_count": post.shares_count,
                "is_liked_by_user": post.id in liked_post_ids,
                "created_at": post.created_at.isoformat() if post.created_at else None,
                "updated_at": post.updated_at.isoformat() if post.updated_at else None,
                **author_info,
            })

        return items, total or 0

    @staticmethod
    async def get_user_posts(
        db: AsyncSession,
        user_id: int,
        page: int = 1,
        page_size: int = 20,
    ) -> Tuple[List[dict], int]:
        """Get posts by a specific user."""
        query = select(Post).where(
            Post.author_id == user_id,
            Post.is_deleted == False,
        )

        count_query = select(func.count()).select_from(query.subquery())
        total = await db.scalar(count_query)

        offset = (page - 1) * page_size
        query = query.order_by(Post.created_at.desc()).offset(offset).limit(page_size)
        result = await db.execute(query)
        posts = list(result.scalars().all())

        author_info = await PostService._get_author_info(db, user_id)

        items = []
        for post in posts:
            items.append({
                "id": post.id,
                "author_id": post.author_id,
                "content": post.content,
                "post_type": post.post_type.value if hasattr(post.post_type, "value") else post.post_type,
                "media_url": post.media_url,
                "article_url": post.article_url,
                "article_title": post.article_title,
                "article_description": post.article_description,
                "shared_post_id": post.shared_post_id,
                "shared_job_id": post.shared_job_id,
                "likes_count": post.likes_count,
                "comments_count": post.comments_count,
                "shares_count": post.shares_count,
                "is_liked_by_user": False,
                "created_at": post.created_at.isoformat() if post.created_at else None,
                "updated_at": post.updated_at.isoformat() if post.updated_at else None,
                **author_info,
            })

        return items, total or 0

    @staticmethod
    async def get_post_detail(db: AsyncSession, post_id: int) -> dict:
        """Get detailed post information."""
        result = await db.execute(
            select(Post).where(Post.id == post_id, Post.is_deleted == False)
        )
        post = result.scalar_one_or_none()
        if not post:
            raise NotFoundError(message="Post not found")

        author_info = await PostService._get_author_info(db, post.author_id)

        return {
            "id": post.id,
            "author_id": post.author_id,
            "content": post.content,
            "post_type": post.post_type.value if hasattr(post.post_type, "value") else post.post_type,
            "media_url": post.media_url,
            "article_url": post.article_url,
            "article_title": post.article_title,
            "article_description": post.article_description,
            "shared_post_id": post.shared_post_id,
            "shared_job_id": post.shared_job_id,
            "likes_count": post.likes_count,
            "comments_count": post.comments_count,
            "shares_count": post.shares_count,
            "created_at": post.created_at.isoformat() if post.created_at else None,
            "updated_at": post.updated_at.isoformat() if post.updated_at else None,
            **author_info,
        }

    @staticmethod
    async def update_post(
        db: AsyncSession,
        post_id: int,
        author_id: int,
        content: Optional[str] = None,
    ) -> Post:
        """Update a post's content."""
        result = await db.execute(
            select(Post).where(Post.id == post_id, Post.is_deleted == False)
        )
        post = result.scalar_one_or_none()
        if not post:
            raise NotFoundError(message="Post not found")
        if post.author_id != author_id:
            raise ForbiddenError(message="You can only edit your own posts")

        if content is not None:
            post.content = content
        post.updated_at = datetime.now(timezone.utc)

        await db.commit()
        await db.refresh(post)
        return post

    @staticmethod
    async def delete_post(db: AsyncSession, post_id: int, author_id: int) -> None:
        """Soft-delete a post."""
        result = await db.execute(
            select(Post).where(Post.id == post_id, Post.is_deleted == False)
        )
        post = result.scalar_one_or_none()
        if not post:
            raise NotFoundError(message="Post not found")
        if post.author_id != author_id:
            raise ForbiddenError(message="You can only delete your own posts")

        post.is_deleted = True
        post.updated_at = datetime.now(timezone.utc)
        await db.commit()

    @staticmethod
    async def toggle_like(db: AsyncSession, post_id: int, user_id: int) -> bool:
        """Toggle like on a post. Returns True if liked, False if unliked."""
        result = await db.execute(
            select(Post).where(Post.id == post_id, Post.is_deleted == False)
        )
        post = result.scalar_one_or_none()
        if not post:
            raise NotFoundError(message="Post not found")

        existing = await db.execute(
            select(PostLike).where(
                and_(PostLike.post_id == post_id, PostLike.user_id == user_id)
            )
        )
        like = existing.scalar_one_or_none()

        if like:
            # Unlike
            await db.delete(like)
            post.likes_count = max(0, post.likes_count - 1)
            await db.commit()
            return False
        else:
            # Like
            like = PostLike(post_id=post_id, user_id=user_id)
            db.add(like)
            post.likes_count += 1

            # Create notification for post author
            if post.author_id != user_id:
                notification = Notification(
                    user_id=post.author_id,
                    type="post_like",
                    title="Post Liked",
                    body="Someone liked your post",
                    link=f"/posts/{post_id}",
                )
                db.add(notification)

            await db.commit()
            return True

    @staticmethod
    async def add_comment(
        db: AsyncSession,
        post_id: int,
        author_id: int,
        content: str,
        parent_id: Optional[int] = None,
    ) -> PostComment:
        """Add a comment to a post."""
        result = await db.execute(
            select(Post).where(Post.id == post_id, Post.is_deleted == False)
        )
        post = result.scalar_one_or_none()
        if not post:
            raise NotFoundError(message="Post not found")

        # Validate parent comment if provided
        if parent_id:
            parent_result = await db.execute(
                select(PostComment).where(PostComment.id == parent_id, PostComment.post_id == post_id)
            )
            if not parent_result.scalar_one_or_none():
                raise NotFoundError(message="Parent comment not found")

        comment = PostComment(
            post_id=post_id,
            author_id=author_id,
            content=content,
            parent_id=parent_id,
        )
        db.add(comment)
        post.comments_count += 1

        # Create notification for post author
        if post.author_id != author_id:
            notification = Notification(
                user_id=post.author_id,
                type="post_comment",
                title="New Comment",
                body="Someone commented on your post",
                link=f"/posts/{post_id}",
            )
            db.add(notification)

        await db.commit()
        await db.refresh(comment)
        return comment

    @staticmethod
    async def get_comments(
        db: AsyncSession,
        post_id: int,
        page: int = 1,
        page_size: int = 20,
    ) -> Tuple[List[dict], int]:
        """Get comments for a post."""
        query = select(PostComment).where(
            PostComment.post_id == post_id,
            PostComment.is_deleted == False,
        )

        count_query = select(func.count()).select_from(query.subquery())
        total = await db.scalar(count_query)

        offset = (page - 1) * page_size
        query = query.order_by(PostComment.created_at.asc()).offset(offset).limit(page_size)
        result = await db.execute(query)
        comments = list(result.scalars().all())

        items = []
        for comment in comments:
            author_info = await PostService._get_author_info(db, comment.author_id)
            items.append({
                "id": comment.id,
                "post_id": comment.post_id,
                "author_id": comment.author_id,
                "content": comment.content,
                "parent_id": comment.parent_id,
                "created_at": comment.created_at.isoformat() if comment.created_at else None,
                "updated_at": comment.updated_at.isoformat() if comment.updated_at else None,
                **author_info,
            })

        return items, total or 0

    @staticmethod
    async def share_post(
        db: AsyncSession,
        post_id: int,
        user_id: int,
        content: Optional[str] = None,
    ) -> Post:
        """Share a post (creates a new post with shared_post_id)."""
        result = await db.execute(
            select(Post).where(Post.id == post_id, Post.is_deleted == False)
        )
        original = result.scalar_one_or_none()
        if not original:
            raise NotFoundError(message="Post not found")

        shared_post = Post(
            author_id=user_id,
            content=content,
            post_type=PostType.SHARED_POST,
            shared_post_id=post_id,
        )
        db.add(shared_post)
        original.shares_count += 1

        # Create notification for original post author
        if original.author_id != user_id:
            notification = Notification(
                user_id=original.author_id,
                type="post_share",
                title="Post Shared",
                body="Someone shared your post",
                link=f"/posts/{post_id}",
            )
            db.add(notification)

        await db.commit()
        await db.refresh(shared_post)
        return shared_post
