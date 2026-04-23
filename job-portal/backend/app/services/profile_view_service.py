from typing import List, Tuple, Optional
from datetime import datetime, timezone, timedelta

from sqlalchemy import select, func, and_
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.profile_view import ProfileView
from app.models.user import User
from app.models.profile import JobSeekerProfile, EmployerProfile
from app.core.exceptions import NotFoundError


class ProfileViewService:

    @staticmethod
    async def record_view(
        db: AsyncSession,
        profile_owner_id: int,
        viewer_id: int,
    ) -> None:
        """Record a profile view (skip if same user)."""
        if profile_owner_id == viewer_id:
            return

        # Verify profile owner exists
        owner_result = await db.execute(
            select(User).where(User.id == profile_owner_id, User.is_active == True)
        )
        if not owner_result.scalar_one_or_none():
            return

        profile_view = ProfileView(
            profile_owner_id=profile_owner_id,
            viewer_id=viewer_id,
        )
        db.add(profile_view)
        await db.commit()

    @staticmethod
    async def get_profile_views(
        db: AsyncSession,
        user_id: int,
        page: int = 1,
        page_size: int = 20,
    ) -> Tuple[List[dict], int]:
        """Get profile views with viewer info."""
        query = select(ProfileView).where(
            ProfileView.profile_owner_id == user_id,
        )

        count_query = select(func.count()).select_from(query.subquery())
        total = await db.scalar(count_query)

        offset = (page - 1) * page_size
        query = query.order_by(ProfileView.created_at.desc()).offset(offset).limit(page_size)
        result = await db.execute(query)
        views = list(result.scalars().all())

        items = []
        for view in views:
            # Get viewer profile info
            seeker_result = await db.execute(
                select(JobSeekerProfile).where(JobSeekerProfile.user_id == view.viewer_id)
            )
            seeker = seeker_result.scalar_one_or_none()

            viewer_name = None
            viewer_headline = None
            viewer_logo = None
            viewer_location = None

            if seeker:
                viewer_name = seeker.full_name
                viewer_headline = seeker.headline
                viewer_location = seeker.location
            else:
                emp_result = await db.execute(
                    select(EmployerProfile).where(EmployerProfile.user_id == view.viewer_id)
                )
                emp = emp_result.scalar_one_or_none()
                if emp:
                    viewer_name = emp.company_name
                    viewer_headline = emp.industry
                    viewer_logo = emp.logo_url
                    viewer_location = emp.location

            items.append({
                "id": view.id,
                "viewer_id": view.viewer_id,
                "viewer_name": viewer_name,
                "viewer_headline": viewer_headline,
                "viewer_logo": viewer_logo,
                "viewer_location": viewer_location,
                "viewed_at": view.created_at.isoformat() if view.created_at else None,
            })

        return items, total or 0

    @staticmethod
    async def get_view_stats(db: AsyncSession, user_id: int) -> dict:
        """Get profile view statistics."""
        now = datetime.now(timezone.utc)
        week_ago = now - timedelta(days=7)
        month_ago = now - timedelta(days=30)

        # Total views
        total = await db.scalar(
            select(func.count()).select_from(
                select(ProfileView).where(
                    ProfileView.profile_owner_id == user_id,
                ).subquery()
            )
        )

        # Views this week
        this_week = await db.scalar(
            select(func.count()).select_from(
                select(ProfileView).where(
                    and_(
                        ProfileView.profile_owner_id == user_id,
                        ProfileView.created_at >= week_ago,
                    )
                ).subquery()
            )
        )

        # Views this month
        this_month = await db.scalar(
            select(func.count()).select_from(
                select(ProfileView).where(
                    and_(
                        ProfileView.profile_owner_id == user_id,
                        ProfileView.created_at >= month_ago,
                    )
                ).subquery()
            )
        )

        # Unique viewers
        unique_viewers = await db.scalar(
            select(func.count(func.distinct(ProfileView.viewer_id))).where(
                ProfileView.profile_owner_id == user_id,
            )
        )

        # Views by day for last 7 days
        daily_views = []
        for i in range(7):
            day_start = now - timedelta(days=6 - i)
            day_end = day_start + timedelta(days=1)
            day_count = await db.scalar(
                select(func.count()).select_from(
                    select(ProfileView).where(
                        and_(
                            ProfileView.profile_owner_id == user_id,
                            ProfileView.created_at >= day_start,
                            ProfileView.created_at < day_end,
                        )
                    ).subquery()
                )
            )
            daily_views.append({
                "date": day_start.strftime("%Y-%m-%d"),
                "views": day_count or 0,
            })

        return {
            "total_views": total or 0,
            "views_this_week": this_week or 0,
            "views_this_month": this_month or 0,
            "unique_viewers": unique_viewers or 0,
            "daily_views": daily_views,
        }
