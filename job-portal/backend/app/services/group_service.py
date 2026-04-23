from typing import List, Tuple, Optional
from datetime import datetime, timezone

from sqlalchemy import select, func, and_, or_
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.group import Group, GroupMember, GroupRole, GroupPost
from app.models.user import User
from app.models.profile import JobSeekerProfile, EmployerProfile
from app.models.notification import Notification
from app.core.exceptions import NotFoundError, ForbiddenError, ConflictError, ValidationError


class GroupService:

    @staticmethod
    async def _get_user_name(db: AsyncSession, user_id: int) -> str:
        """Helper to get user display name."""
        seeker_result = await db.execute(
            select(JobSeekerProfile).where(JobSeekerProfile.user_id == user_id)
        )
        seeker = seeker_result.scalar_one_or_none()
        if seeker:
            return seeker.full_name

        emp_result = await db.execute(
            select(EmployerProfile).where(EmployerProfile.user_id == user_id)
        )
        emp = emp_result.scalar_one_or_none()
        if emp:
            return emp.company_name

        return "Unknown"

    @staticmethod
    async def _get_member_info(db: AsyncSession, user_id: int) -> dict:
        """Helper to get member profile info."""
        seeker_result = await db.execute(
            select(JobSeekerProfile).where(JobSeekerProfile.user_id == user_id)
        )
        seeker = seeker_result.scalar_one_or_none()
        if seeker:
            return {
                "user_id": user_id,
                "name": seeker.full_name,
                "headline": seeker.headline,
                "logo_url": None,
            }

        emp_result = await db.execute(
            select(EmployerProfile).where(EmployerProfile.user_id == user_id)
        )
        emp = emp_result.scalar_one_or_none()
        if emp:
            return {
                "user_id": user_id,
                "name": emp.company_name,
                "headline": emp.industry,
                "logo_url": emp.logo_url,
            }

        return {
            "user_id": user_id,
            "name": "Unknown",
            "headline": None,
            "logo_url": None,
        }

    @staticmethod
    async def create_group(
        db: AsyncSession,
        creator_id: int,
        name: str,
        description: Optional[str] = None,
        is_private: bool = False,
        cover_image_url: Optional[str] = None,
    ) -> Group:
        """Create a new group."""
        group = Group(
            creator_id=creator_id,
            name=name,
            description=description,
            is_private=is_private,
            cover_image_url=cover_image_url,
            members_count=1,  # Creator is first member
        )
        db.add(group)
        await db.flush()

        # Add creator as admin
        member = GroupMember(
            group_id=group.id,
            user_id=creator_id,
            role=GroupRole.ADMIN,
        )
        db.add(member)

        await db.commit()
        await db.refresh(group)
        return group

    @staticmethod
    async def get_groups(
        db: AsyncSession,
        page: int = 1,
        page_size: int = 20,
        search: Optional[str] = None,
    ) -> Tuple[List[dict], int]:
        """Get groups with optional search."""
        query = select(Group)

        if search:
            query = query.where(
                or_(
                    Group.name.ilike(f"%{search}%"),
                    Group.description.ilike(f"%{search}%"),
                )
            )

        count_query = select(func.count()).select_from(query.subquery())
        total = await db.scalar(count_query)

        offset = (page - 1) * page_size
        query = query.order_by(Group.members_count.desc()).offset(offset).limit(page_size)
        result = await db.execute(query)
        groups = list(result.scalars().all())

        items = []
        for group in groups:
            creator_name = await GroupService._get_user_name(db, group.creator_id)
            items.append({
                "id": group.id,
                "creator_id": group.creator_id,
                "creator_name": creator_name,
                "name": group.name,
                "description": group.description,
                "is_private": group.is_private,
                "cover_image_url": group.cover_image_url,
                "members_count": group.members_count,
                "posts_count": group.posts_count,
                "created_at": group.created_at.isoformat() if group.created_at else None,
            })

        return items, total or 0

    @staticmethod
    async def get_group(db: AsyncSession, group_id: int) -> dict:
        """Get group detail."""
        result = await db.execute(
            select(Group).where(Group.id == group_id)
        )
        group = result.scalar_one_or_none()
        if not group:
            raise NotFoundError(message="Group not found")

        creator_name = await GroupService._get_user_name(db, group.creator_id)

        return {
            "id": group.id,
            "creator_id": group.creator_id,
            "creator_name": creator_name,
            "name": group.name,
            "description": group.description,
            "is_private": group.is_private,
            "cover_image_url": group.cover_image_url,
            "members_count": group.members_count,
            "posts_count": group.posts_count,
            "created_at": group.created_at.isoformat() if group.created_at else None,
            "updated_at": group.updated_at.isoformat() if group.updated_at else None,
        }

    @staticmethod
    async def update_group(
        db: AsyncSession,
        group_id: int,
        user_id: int,
        name: Optional[str] = None,
        description: Optional[str] = None,
        is_private: Optional[bool] = None,
        cover_image_url: Optional[str] = None,
    ) -> Group:
        """Update a group (only admin/moderator can update)."""
        result = await db.execute(
            select(Group).where(Group.id == group_id)
        )
        group = result.scalar_one_or_none()
        if not group:
            raise NotFoundError(message="Group not found")

        # Check if user is admin or moderator
        member_result = await db.execute(
            select(GroupMember).where(
                and_(
                    GroupMember.group_id == group_id,
                    GroupMember.user_id == user_id,
                    GroupMember.role.in_([GroupRole.ADMIN, GroupRole.MODERATOR]),
                )
            )
        )
        if not member_result.scalar_one_or_none():
            raise ForbiddenError(message="Only group admins or moderators can update the group")

        if name is not None:
            group.name = name
        if description is not None:
            group.description = description
        if is_private is not None:
            group.is_private = is_private
        if cover_image_url is not None:
            group.cover_image_url = cover_image_url

        group.updated_at = datetime.now(timezone.utc)
        await db.commit()
        await db.refresh(group)
        return group

    @staticmethod
    async def join_group(
        db: AsyncSession,
        group_id: int,
        user_id: int,
    ) -> GroupMember:
        """Join a group."""
        result = await db.execute(
            select(Group).where(Group.id == group_id)
        )
        group = result.scalar_one_or_none()
        if not group:
            raise NotFoundError(message="Group not found")

        # Check if already a member
        existing = await db.execute(
            select(GroupMember).where(
                and_(
                    GroupMember.group_id == group_id,
                    GroupMember.user_id == user_id,
                )
            )
        )
        if existing.scalar_one_or_none():
            raise ConflictError(message="Already a member of this group")

        member = GroupMember(
            group_id=group_id,
            user_id=user_id,
            role=GroupRole.MEMBER,
        )
        db.add(member)
        group.members_count += 1

        await db.commit()
        await db.refresh(member)
        return member

    @staticmethod
    async def leave_group(
        db: AsyncSession,
        group_id: int,
        user_id: int,
    ) -> None:
        """Leave a group."""
        result = await db.execute(
            select(Group).where(Group.id == group_id)
        )
        group = result.scalar_one_or_none()
        if not group:
            raise NotFoundError(message="Group not found")

        member_result = await db.execute(
            select(GroupMember).where(
                and_(
                    GroupMember.group_id == group_id,
                    GroupMember.user_id == user_id,
                )
            )
        )
        member = member_result.scalar_one_or_none()
        if not member:
            raise NotFoundError(message="Not a member of this group")

        # Don't allow the last admin to leave
        if member.role == GroupRole.ADMIN:
            admin_count_result = await db.execute(
                select(func.count()).select_from(
                    select(GroupMember).where(
                        and_(
                            GroupMember.group_id == group_id,
                            GroupMember.role == GroupRole.ADMIN,
                        )
                    ).subquery()
                )
            )
            admin_count = admin_count_result.scalar() or 0
            if admin_count <= 1:
                raise ValidationError(message="Cannot leave group as the last admin. Transfer ownership first.")

        await db.delete(member)
        group.members_count = max(0, group.members_count - 1)
        await db.commit()

    @staticmethod
    async def get_group_members(
        db: AsyncSession,
        group_id: int,
        page: int = 1,
        page_size: int = 20,
    ) -> Tuple[List[dict], int]:
        """Get members of a group."""
        query = select(GroupMember).where(GroupMember.group_id == group_id)

        count_query = select(func.count()).select_from(query.subquery())
        total = await db.scalar(count_query)

        offset = (page - 1) * page_size
        query = query.order_by(GroupMember.joined_at.asc()).offset(offset).limit(page_size)
        result = await db.execute(query)
        members = list(result.scalars().all())

        items = []
        for member in members:
            member_info = await GroupService._get_member_info(db, member.user_id)
            items.append({
                "id": member.id,
                "group_id": member.group_id,
                "user_id": member.user_id,
                "role": member.role.value if hasattr(member.role, "value") else member.role,
                "joined_at": member.joined_at.isoformat() if member.joined_at else None,
                **member_info,
            })

        return items, total or 0

    @staticmethod
    async def create_group_post(
        db: AsyncSession,
        group_id: int,
        author_id: int,
        content: str,
    ) -> GroupPost:
        """Create a post in a group."""
        result = await db.execute(
            select(Group).where(Group.id == group_id)
        )
        group = result.scalar_one_or_none()
        if not group:
            raise NotFoundError(message="Group not found")

        # Verify user is a member
        member_result = await db.execute(
            select(GroupMember).where(
                and_(
                    GroupMember.group_id == group_id,
                    GroupMember.user_id == author_id,
                )
            )
        )
        if not member_result.scalar_one_or_none():
            raise ForbiddenError(message="Only group members can post")

        post = GroupPost(
            group_id=group_id,
            author_id=author_id,
            content=content,
        )
        db.add(post)
        group.posts_count += 1

        await db.commit()
        await db.refresh(post)
        return post

    @staticmethod
    async def get_group_posts(
        db: AsyncSession,
        group_id: int,
        page: int = 1,
        page_size: int = 20,
    ) -> Tuple[List[dict], int]:
        """Get posts in a group."""
        query = select(GroupPost).where(
            GroupPost.group_id == group_id,
            GroupPost.is_deleted == False,
        )

        count_query = select(func.count()).select_from(query.subquery())
        total = await db.scalar(count_query)

        offset = (page - 1) * page_size
        query = query.order_by(GroupPost.created_at.desc()).offset(offset).limit(page_size)
        result = await db.execute(query)
        posts = list(result.scalars().all())

        items = []
        for post in posts:
            author_info = await GroupService._get_member_info(db, post.author_id)
            items.append({
                "id": post.id,
                "group_id": post.group_id,
                "author_id": post.author_id,
                "content": post.content,
                "created_at": post.created_at.isoformat() if post.created_at else None,
                "updated_at": post.updated_at.isoformat() if post.updated_at else None,
                **author_info,
            })

        return items, total or 0
