from fastapi import APIRouter, Depends, Query
from sqlalchemy import select, func, desc, and_
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.session import get_db
from app.api.v1.deps import get_current_user
from app.models.user import User
from app.models.profile import JobSeekerProfile, EmployerProfile
from app.models.profile_view import ProfileView
from app.models.connection import Connection, ConnectionStatus

router = APIRouter(prefix="/profile-views", tags=["Profile Views"])


@router.get("")
async def get_profile_views(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Get who viewed my profile."""
    offset = (page - 1) * page_size

    count_result = await db.execute(
        select(func.count(ProfileView.id)).where(ProfileView.profile_owner_id == user.id)
    )
    total = count_result.scalar() or 0

    result = await db.execute(
        select(ProfileView)
        .where(ProfileView.profile_owner_id == user.id)
        .order_by(desc(ProfileView.created_at))
        .offset(offset)
        .limit(page_size)
    )
    views = result.scalars().all()

    items = []
    for view in views:
        viewer = await db.execute(select(User).where(User.id == view.viewer_id))
        viewer_obj = viewer.scalar_one_or_none()
        view_dict = {
            "id": view.id,
            "viewer_id": view.viewer_id,
            "viewed_at": view.created_at.isoformat() if view.created_at else None,
        }
        if viewer_obj:
            profile = await _get_profile_summary(viewer_obj, db)
            view_dict["viewer"] = {
                "id": viewer_obj.id,
                "email": viewer_obj.email,
                **profile,
            }
        items.append(view_dict)

    pages = (total + page_size - 1) // page_size if total > 0 else 0
    return {"items": items, "total": total, "page": page, "page_size": page_size, "pages": pages}


@router.get("/stats")
async def get_view_stats(
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Get profile view statistics."""
    from datetime import datetime, timedelta, timezone

    now = datetime.now(timezone.utc)

    # Total views
    total_result = await db.execute(
        select(func.count(ProfileView.id)).where(ProfileView.profile_owner_id == user.id)
    )
    total_views = total_result.scalar() or 0

    # Views in last 7 days
    week_ago = now - timedelta(days=7)
    week_result = await db.execute(
        select(func.count(ProfileView.id)).where(
            ProfileView.profile_owner_id == user.id,
            ProfileView.created_at >= week_ago,
        )
    )
    weekly_views = week_result.scalar() or 0

    # Views in last 30 days
    month_ago = now - timedelta(days=30)
    month_result = await db.execute(
        select(func.count(ProfileView.id)).where(
            ProfileView.profile_owner_id == user.id,
            ProfileView.created_at >= month_ago,
        )
    )
    monthly_views = month_result.scalar() or 0

    # Unique viewers in last 30 days
    unique_result = await db.execute(
        select(func.count(func.distinct(ProfileView.viewer_id))).where(
            ProfileView.profile_owner_id == user.id,
            ProfileView.created_at >= month_ago,
        )
    )
    unique_viewers = unique_result.scalar() or 0

    # Views by day for last 7 days (for chart)
    daily_views = []
    for i in range(6, -1, -1):
        day = (now - timedelta(days=i)).date()
        day_start = datetime(day.year, day.month, day.day, tzinfo=timezone.utc)
        day_end = day_start + timedelta(days=1)
        day_result = await db.execute(
            select(func.count(ProfileView.id)).where(
                ProfileView.profile_owner_id == user.id,
                ProfileView.created_at >= day_start,
                ProfileView.created_at < day_end,
            )
        )
        daily_views.append({"date": day.isoformat(), "views": day_result.scalar() or 0})

    return {
        "total_views": total_views,
        "weekly_views": weekly_views,
        "monthly_views": monthly_views,
        "unique_viewers_30d": unique_viewers,
        "daily_views_last_7d": daily_views,
    }


@router.post("/{user_id}", status_code=201)
async def record_profile_view(
    user_id: int,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Record a profile view (called when viewing someone's profile)."""
    if user_id == user.id:
        return {"message": "Self-view not recorded"}

    # Check target user exists
    target = await db.execute(select(User).where(User.id == user_id))
    if not target.scalar_one_or_none():
        return {"message": "User not found"}

    # Record the view (allow multiple views from same person)
    view = ProfileView(viewer_id=user.id, profile_owner_id=user_id)
    db.add(view)
    await db.commit()
    await db.refresh(view)

    return {"id": view.id, "message": "Profile view recorded"}


async def _get_profile_summary(user: User, db: AsyncSession) -> dict:
    from app.models.user import UserRole
    role_val = user.role.value if hasattr(user.role, "value") else user.role

    if role_val == UserRole.JOB_SEEKER.value:
        result = await db.execute(
            select(JobSeekerProfile).where(JobSeekerProfile.user_id == user.id)
        )
        profile = result.scalar_one_or_none()
        if profile:
            return {"full_name": profile.full_name, "headline": profile.headline, "location": profile.location}
    elif role_val == UserRole.EMPLOYER.value:
        result = await db.execute(
            select(EmployerProfile).where(EmployerProfile.user_id == user.id)
        )
        profile = result.scalar_one_or_none()
        if profile:
            return {"company_name": profile.company_name, "location": profile.location}
    return {}
