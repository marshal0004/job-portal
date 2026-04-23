from fastapi import APIRouter, Depends, Query
from sqlalchemy import select, func, desc, and_, or_
from sqlalchemy.ext.asyncio import AsyncSession
from typing import Optional

from app.db.session import get_db
from app.api.v1.deps import get_current_user, get_current_verified_user
from app.models.user import User
from app.models.group import Group, GroupMember, GroupPost, GroupRole
from app.core.exceptions import NotFoundError, ForbiddenError, ValidationError, ConflictError

router = APIRouter(prefix="/groups", tags=["Groups"])


@router.get("")
async def list_groups(
    search: Optional[str] = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
):
    """List groups (public, optional search)."""
    offset = (page - 1) * page_size

    query_filter = Group.is_private == False
    if search:
        from sqlalchemy import or_
        query_filter = and_(
            Group.is_private == False,
            or_(
                Group.name.ilike(f"%{search}%"),
                Group.description.ilike(f"%{search}%"),
            ),
        )

    count_result = await db.execute(select(func.count(Group.id)).where(query_filter))
    total = count_result.scalar() or 0

    result = await db.execute(
        select(Group)
        .where(query_filter)
        .order_by(desc(Group.members_count), desc(Group.created_at))
        .offset(offset)
        .limit(page_size)
    )
    groups = result.scalars().all()

    items = [_group_to_dict(g) for g in groups]

    pages = (total + page_size - 1) // page_size if total > 0 else 0
    return {"items": items, "total": total, "page": page, "page_size": page_size, "pages": pages}


@router.get("/{group_id}")
async def get_group_detail(
    group_id: int,
    db: AsyncSession = Depends(get_db),
):
    """Get group detail (public)."""
    result = await db.execute(select(Group).where(Group.id == group_id))
    group = result.scalar_one_or_none()
    if not group:
        raise NotFoundError(message="Group not found")

    group_dict = _group_to_dict(group)
    creator = await db.execute(select(User).where(User.id == group.creator_id))
    creator_obj = creator.scalar_one_or_none()
    group_dict["creator"] = {
        "id": creator_obj.id, "email": creator_obj.email
    } if creator_obj else None

    return group_dict


@router.post("", status_code=201)
async def create_group(
    data: dict,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Create a new group."""
    name = data.get("name", "").strip()
    if not name:
        raise ValidationError(message="Group name is required")

    description = data.get("description")
    cover_image_url = data.get("cover_image_url")
    is_private = data.get("is_private", False)

    group = Group(
        name=name,
        description=description,
        cover_image_url=cover_image_url,
        creator_id=user.id,
        is_private=is_private,
        members_count=1,
    )
    db.add(group)
    await db.flush()

    # Creator becomes a member with CREATOR role
    member = GroupMember(
        group_id=group.id,
        user_id=user.id,
        role=GroupRole.CREATOR,
    )
    db.add(member)
    await db.commit()
    await db.refresh(group)

    return {"id": group.id, "message": "Group created successfully"}


@router.put("/{group_id}")
async def update_group(
    group_id: int,
    data: dict,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Update a group (creator/admin only)."""
    result = await db.execute(select(Group).where(Group.id == group_id))
    group = result.scalar_one_or_none()
    if not group:
        raise NotFoundError(message="Group not found")

    # Check user is creator or admin of the group
    member_result = await db.execute(
        select(GroupMember).where(
            GroupMember.group_id == group_id,
            GroupMember.user_id == user.id,
            GroupMember.role.in_([GroupRole.CREATOR, GroupRole.ADMIN]),
        )
    )
    member = member_result.scalar_one_or_none()
    if not member:
        raise ForbiddenError(message="Only group creator or admin can update the group")

    if "name" in data and data["name"].strip():
        group.name = data["name"].strip()
    if "description" in data:
        group.description = data["description"]
    if "cover_image_url" in data:
        group.cover_image_url = data["cover_image_url"]
    if "is_private" in data:
        group.is_private = data["is_private"]

    await db.commit()
    await db.refresh(group)
    return {"id": group.id, "message": "Group updated successfully"}


@router.post("/{group_id}/join", status_code=201)
async def join_group(
    group_id: int,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Join a group."""
    result = await db.execute(select(Group).where(Group.id == group_id))
    group = result.scalar_one_or_none()
    if not group:
        raise NotFoundError(message="Group not found")

    # Check if already a member
    existing = await db.execute(
        select(GroupMember).where(
            GroupMember.group_id == group_id, GroupMember.user_id == user.id
        )
    )
    if existing.scalar_one_or_none():
        raise ConflictError(message="Already a member of this group")

    member = GroupMember(
        group_id=group_id,
        user_id=user.id,
        role=GroupRole.MEMBER,
    )
    db.add(member)
    group.members_count = (group.members_count or 0) + 1
    await db.commit()

    return {"message": "Joined group successfully"}


@router.delete("/{group_id}/leave")
async def leave_group(
    group_id: int,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Leave a group."""
    result = await db.execute(select(Group).where(Group.id == group_id))
    group = result.scalar_one_or_none()
    if not group:
        raise NotFoundError(message="Group not found")

    member_result = await db.execute(
        select(GroupMember).where(
            GroupMember.group_id == group_id, GroupMember.user_id == user.id
        )
    )
    member = member_result.scalar_one_or_none()
    if not member:
        raise NotFoundError(message="Not a member of this group")

    if member.role == GroupRole.CREATOR:
        raise ValidationError(message="Group creator cannot leave. Transfer ownership first.")

    await db.delete(member)
    group.members_count = max(0, (group.members_count or 1) - 1)
    await db.commit()
    return {"message": "Left group successfully"}


@router.get("/{group_id}/members")
async def get_group_members(
    group_id: int,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
):
    """Get group members (public)."""
    offset = (page - 1) * page_size

    # Verify group exists
    group_result = await db.execute(select(Group).where(Group.id == group_id))
    if not group_result.scalar_one_or_none():
        raise NotFoundError(message="Group not found")

    count_result = await db.execute(
        select(func.count(GroupMember.id)).where(GroupMember.group_id == group_id)
    )
    total = count_result.scalar() or 0

    result = await db.execute(
        select(GroupMember)
        .where(GroupMember.group_id == group_id)
        .order_by(GroupMember.joined_at)
        .offset(offset)
        .limit(page_size)
    )
    members = result.scalars().all()

    items = []
    for m in members:
        user = await db.execute(select(User).where(User.id == m.user_id))
        user_obj = user.scalar_one_or_none()
        items.append({
            "id": m.id,
            "user_id": m.user_id,
            "role": m.role.value if hasattr(m.role, "value") else m.role,
            "joined_at": m.joined_at.isoformat() if m.joined_at else None,
            "user": {"id": user_obj.id, "email": user_obj.email} if user_obj else None,
        })

    pages = (total + page_size - 1) // page_size if total > 0 else 0
    return {"items": items, "total": total, "page": page, "page_size": page_size, "pages": pages}


@router.post("/{group_id}/posts", status_code=201)
async def create_group_post(
    group_id: int,
    data: dict,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Create a post in a group (members only)."""
    result = await db.execute(select(Group).where(Group.id == group_id))
    group = result.scalar_one_or_none()
    if not group:
        raise NotFoundError(message="Group not found")

    # Check user is a member
    member_result = await db.execute(
        select(GroupMember).where(
            GroupMember.group_id == group_id, GroupMember.user_id == user.id
        )
    )
    if not member_result.scalar_one_or_none():
        raise ForbiddenError(message="Only group members can post")

    content = data.get("content", "").strip()
    if not content:
        raise ValidationError(message="Post content is required")

    post = GroupPost(
        group_id=group_id,
        author_id=user.id,
        content=content,
    )
    db.add(post)
    await db.commit()
    await db.refresh(post)

    return {
        "id": post.id,
        "group_id": post.group_id,
        "author_id": post.author_id,
        "content": post.content,
        "created_at": post.created_at.isoformat() if post.created_at else None,
        "message": "Group post created successfully",
    }


@router.get("/{group_id}/posts")
async def get_group_posts(
    group_id: int,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
):
    """Get group posts (public)."""
    offset = (page - 1) * page_size

    # Verify group exists
    group_result = await db.execute(select(Group).where(Group.id == group_id))
    if not group_result.scalar_one_or_none():
        raise NotFoundError(message="Group not found")

    count_result = await db.execute(
        select(func.count(GroupPost.id)).where(GroupPost.group_id == group_id)
    )
    total = count_result.scalar() or 0

    result = await db.execute(
        select(GroupPost)
        .where(GroupPost.group_id == group_id)
        .order_by(desc(GroupPost.created_at))
        .offset(offset)
        .limit(page_size)
    )
    posts = result.scalars().all()

    items = []
    for p in posts:
        author = await db.execute(select(User).where(User.id == p.author_id))
        author_obj = author.scalar_one_or_none()
        items.append({
            "id": p.id,
            "group_id": p.group_id,
            "author_id": p.author_id,
            "author": {"id": author_obj.id, "email": author_obj.email} if author_obj else None,
            "content": p.content,
            "created_at": p.created_at.isoformat() if p.created_at else None,
            "updated_at": p.updated_at.isoformat() if p.updated_at else None,
        })

    pages = (total + page_size - 1) // page_size if total > 0 else 0
    return {"items": items, "total": total, "page": page, "page_size": page_size, "pages": pages}


def _group_to_dict(group: Group) -> dict:
    return {
        "id": group.id,
        "name": group.name,
        "description": group.description,
        "cover_image_url": group.cover_image_url,
        "creator_id": group.creator_id,
        "is_private": group.is_private,
        "members_count": group.members_count,
        "created_at": group.created_at.isoformat() if group.created_at else None,
        "updated_at": group.updated_at.isoformat() if group.updated_at else None,
    }
