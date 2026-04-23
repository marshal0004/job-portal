import json
from fastapi import APIRouter, Depends, Query
from sqlalchemy import select, func, desc, and_
from sqlalchemy.ext.asyncio import AsyncSession
from typing import Optional

from app.db.session import get_db
from app.api.v1.deps import get_current_user, get_current_verified_user
from app.models.user import User
from app.models.post import Post, PostLike, PostComment, PostType
from app.models.connection import Connection, ConnectionStatus
from app.core.exceptions import NotFoundError, ForbiddenError, ValidationError

router = APIRouter(prefix="/posts", tags=["Feed & Posts"])


@router.get("/feed")
async def get_feed(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Get personalized feed based on user's connections and interests."""
    offset = (page - 1) * page_size

    # Get user's connections
    conn_result = await db.execute(
        select(Connection.recipient_id).where(
            Connection.requester_id == user.id,
            Connection.status == ConnectionStatus.ACCEPTED,
        )
    )
    connected_ids_1 = [row[0] for row in conn_result.all()]

    conn_result2 = await db.execute(
        select(Connection.requester_id).where(
            Connection.recipient_id == user.id,
            Connection.status == ConnectionStatus.ACCEPTED,
        )
    )
    connected_ids_2 = [row[0] for row in conn_result2.all()]

    author_ids = list(set(connected_ids_1 + connected_ids_2 + [user.id]))

    # Query posts from connections and self
    count_result = await db.execute(
        select(func.count(Post.id)).where(Post.author_id.in_(author_ids))
    )
    total = count_result.scalar() or 0

    result = await db.execute(
        select(Post)
        .where(Post.author_id.in_(author_ids))
        .order_by(desc(Post.created_at))
        .offset(offset)
        .limit(page_size)
    )
    posts = result.scalars().all()

    # Enrich posts with author info
    items = []
    for post in posts:
        post_dict = _post_to_dict(post)
        author = await db.execute(
            select(User).where(User.id == post.author_id)
        )
        author_obj = author.scalar_one_or_none()
        post_dict["author"] = _user_summary(author_obj) if author_obj else None

        # Check if current user liked the post
        like_result = await db.execute(
            select(PostLike).where(
                PostLike.post_id == post.id, PostLike.user_id == user.id
            )
        )
        post_dict["is_liked"] = like_result.scalar_one_or_none() is not None
        items.append(post_dict)

    pages = (total + page_size - 1) // page_size if total > 0 else 0
    return {"items": items, "total": total, "page": page, "page_size": page_size, "pages": pages}


@router.get("/user/{user_id}")
async def get_user_posts(
    user_id: int,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
):
    """Get a user's posts (public)."""
    offset = (page - 1) * page_size

    count_result = await db.execute(
        select(func.count(Post.id)).where(Post.author_id == user_id)
    )
    total = count_result.scalar() or 0

    result = await db.execute(
        select(Post)
        .where(Post.author_id == user_id)
        .order_by(desc(Post.created_at))
        .offset(offset)
        .limit(page_size)
    )
    posts = result.scalars().all()

    items = [_post_to_dict(p) for p in posts]

    pages = (total + page_size - 1) // page_size if total > 0 else 0
    return {"items": items, "total": total, "page": page, "page_size": page_size, "pages": pages}


@router.get("/{post_id}")
async def get_post_detail(
    post_id: int,
    db: AsyncSession = Depends(get_db),
):
    """Get post detail (public)."""
    result = await db.execute(select(Post).where(Post.id == post_id))
    post = result.scalar_one_or_none()
    if not post:
        raise NotFoundError(message="Post not found")

    post_dict = _post_to_dict(post)

    author = await db.execute(select(User).where(User.id == post.author_id))
    author_obj = author.scalar_one_or_none()
    post_dict["author"] = _user_summary(author_obj) if author_obj else None

    return post_dict


@router.post("", status_code=201)
async def create_post(
    data: dict,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Create a new post."""
    content = data.get("content", "").strip()
    if not content:
        raise ValidationError(message="Post content is required")

    post_type = data.get("post_type", "TEXT")
    image_url = data.get("image_url")
    link_url = data.get("article_url")
    link_title = data.get("article_title")
    link_description = data.get("article_description")

    post = Post(
        author_id=user.id,
        content=content,
        post_type=post_type,
        image_url=image_url,
        link_url=link_url,
        link_title=link_title,
        link_description=link_description,
    )
    db.add(post)
    await db.commit()
    await db.refresh(post)

    return {"id": post.id, "message": "Post created successfully"}


@router.put("/{post_id}")
async def update_post(
    post_id: int,
    data: dict,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Update a post (author only)."""
    result = await db.execute(select(Post).where(Post.id == post_id))
    post = result.scalar_one_or_none()
    if not post:
        raise NotFoundError(message="Post not found")
    if post.author_id != user.id:
        raise ForbiddenError(message="Only the author can edit this post")

    if "content" in data and data["content"].strip():
        post.content = data["content"].strip()
    if "image_url" in data:
        post.media_url = data["image_url"]
    if "article_url" in data:
        post.article_url = data["article_url"]
    if "article_title" in data:
        post.article_title = data["article_title"]
    if "article_description" in data:
        post.article_description = data["article_description"]

    await db.commit()
    await db.refresh(post)
    return {"id": post.id, "message": "Post updated successfully"}


@router.delete("/{post_id}")
async def delete_post(
    post_id: int,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Delete a post (author only)."""
    result = await db.execute(select(Post).where(Post.id == post_id))
    post = result.scalar_one_or_none()
    if not post:
        raise NotFoundError(message="Post not found")
    if post.author_id != user.id:
        raise ForbiddenError(message="Only the author can delete this post")

    # Delete associated likes and comments
    await db.execute(
        select(PostLike).where(PostLike.post_id == post_id)
    )
    likes = (await db.execute(select(PostLike).where(PostLike.post_id == post_id))).scalars().all()
    for like in likes:
        await db.delete(like)

    comments = (await db.execute(select(PostComment).where(PostComment.post_id == post_id))).scalars().all()
    for comment in comments:
        await db.delete(comment)

    await db.delete(post)
    await db.commit()
    return {"message": "Post deleted successfully"}


@router.post("/{post_id}/like")
async def toggle_like(
    post_id: int,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Toggle like on a post."""
    result = await db.execute(select(Post).where(Post.id == post_id))
    post = result.scalar_one_or_none()
    if not post:
        raise NotFoundError(message="Post not found")

    existing = await db.execute(
        select(PostLike).where(
            PostLike.post_id == post_id, PostLike.user_id == user.id
        )
    )
    existing_like = existing.scalar_one_or_none()

    if existing_like:
        await db.delete(existing_like)
        post.likes_count = max(0, (post.likes_count or 0) - 1)
        await db.commit()
        return {"is_liked": False, "likes_count": post.likes_count, "message": "Like removed"}
    else:
        new_like = PostLike(post_id=post_id, user_id=user.id)
        db.add(new_like)
        post.likes_count = (post.likes_count or 0) + 1
        await db.commit()
        return {"is_liked": True, "likes_count": post.likes_count, "message": "Post liked"}


@router.post("/{post_id}/comment", status_code=201)
async def add_comment(
    post_id: int,
    data: dict,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Add a comment to a post."""
    result = await db.execute(select(Post).where(Post.id == post_id))
    post = result.scalar_one_or_none()
    if not post:
        raise NotFoundError(message="Post not found")

    content = data.get("content", "").strip()
    if not content:
        raise ValidationError(message="Comment content is required")

    parent_id = data.get("parent_id")
    comment = PostComment(
        post_id=post_id,
        author_id=user.id,
        content=content,
        parent_id=parent_id,
    )
    db.add(comment)
    post.comments_count = (post.comments_count or 0) + 1
    await db.commit()
    await db.refresh(comment)

    return {
        "id": comment.id,
        "post_id": comment.post_id,
        "content": comment.content,
        "author_id": comment.author_id,
        "parent_id": comment.parent_id,
        "created_at": comment.created_at.isoformat() if comment.created_at else None,
        "message": "Comment added successfully",
    }


@router.get("/{post_id}/comments")
async def get_comments(
    post_id: int,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
):
    """Get comments for a post (public)."""
    offset = (page - 1) * page_size

    count_result = await db.execute(
        select(func.count(PostComment.id)).where(PostComment.post_id == post_id)
    )
    total = count_result.scalar() or 0

    result = await db.execute(
        select(PostComment)
        .where(PostComment.post_id == post_id)
        .order_by(PostComment.created_at)
        .offset(offset)
        .limit(page_size)
    )
    comments = result.scalars().all()

    items = []
    for c in comments:
        author = await db.execute(select(User).where(User.id == c.author_id))
        author_obj = author.scalar_one_or_none()
        items.append({
            "id": c.id,
            "post_id": c.post_id,
            "content": c.content,
            "author_id": c.author_id,
            "author": _user_summary(author_obj) if author_obj else None,
            "parent_id": c.parent_id,
            "created_at": c.created_at.isoformat() if c.created_at else None,
            "updated_at": c.updated_at.isoformat() if c.updated_at else None,
        })

    pages = (total + page_size - 1) // page_size if total > 0 else 0
    return {"items": items, "total": total, "page": page, "page_size": page_size, "pages": pages}


@router.post("/{post_id}/share", status_code=201)
async def share_post(
    post_id: int,
    data: dict = None,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Share/repost a post."""
    result = await db.execute(select(Post).where(Post.id == post_id))
    original_post = result.scalar_one_or_none()
    if not original_post:
        raise NotFoundError(message="Post not found")

    content = (data or {}).get("content", "").strip()

    # Create a share post
    share_post = Post(
        author_id=user.id,
        content=content,
        post_type=PostType.SHARED_POST,
        shared_post_id=post_id,
    )
    db.add(share_post)

    # Increment share count on original
    original_post.shares_count = (original_post.shares_count or 0) + 1
    await db.commit()
    await db.refresh(share_post)

    return {
        "id": share_post.id,
        "shared_post_id": post_id,
        "message": "Post shared successfully",
    }


def _post_to_dict(post: Post) -> dict:
    return {
        "id": post.id,
        "author_id": post.author_id,
        "content": post.content,
        "post_type": post.post_type.value if hasattr(post.post_type, "value") else post.post_type,
        "image_url": post.media_url,
        "article_url": post.article_url,
        "article_title": post.article_title,
        "article_description": post.article_description,
        "shared_post_id": post.shared_post_id,
        "likes_count": post.likes_count,
        "comments_count": post.comments_count,
        "shares_count": post.shares_count,
        "created_at": post.created_at.isoformat() if post.created_at else None,
        "updated_at": post.updated_at.isoformat() if post.updated_at else None,
    }


def _user_summary(user: User) -> dict:
    return {
        "id": user.id,
        "email": user.email,
    }
