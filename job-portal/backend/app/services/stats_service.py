from datetime import datetime, timedelta, timezone
from typing import List, Dict, Any

from sqlalchemy import select, func, and_, distinct, case
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.job import Job, JobStatus, EmploymentType, ExperienceLevel, WorkModel
from app.models.user import User, UserRole
from app.models.profile import EmployerProfile
from app.models.application import Application
import json


class StatsService:

    @staticmethod
    async def get_platform_stats(db: AsyncSession) -> Dict[str, Any]:
        """Get platform-wide statistics for the homepage."""
        now = datetime.now(timezone.utc)
        today_start = now.replace(hour=0, minute=0, second=0, microsecond=0)

        # Total published jobs
        total_jobs_result = await db.scalar(
            select(func.count(Job.id)).where(Job.status == JobStatus.PUBLISHED)
        )

        # Total companies (employers with profiles)
        total_companies_result = await db.scalar(
            select(func.count(EmployerProfile.user_id))
        )

        # Total job seekers
        total_seekers_result = await db.scalar(
            select(func.count(User.id)).where(User.role == UserRole.JOB_SEEKER, User.is_active == True)
        )

        # Total applications
        total_applications_result = await db.scalar(
            select(func.count(Application.id))
        )

        # Remote jobs count
        remote_jobs_result = await db.scalar(
            select(func.count(Job.id)).where(
                Job.status == JobStatus.PUBLISHED,
                Job.remote_flag == True,
            )
        )

        # New jobs today
        new_jobs_today_result = await db.scalar(
            select(func.count(Job.id)).where(
                Job.status == JobStatus.PUBLISHED,
                Job.published_at >= today_start,
            )
        )

        # Top categories (based on employment_type as a proxy for category)
        top_categories_result = await db.execute(
            select(
                Job.employment_type,
                func.count(Job.id).label("count"),
            )
            .where(Job.status == JobStatus.PUBLISHED)
            .group_by(Job.employment_type)
            .order_by(func.count(Job.id).desc())
            .limit(5)
        )
        top_categories = [
            {
                "category": row.employment_type.value if hasattr(row.employment_type, 'value') else row.employment_type,
                "count": row.count,
            }
            for row in top_categories_result
        ]

        # Top locations
        top_locations_result = await db.execute(
            select(
                Job.location,
                func.count(Job.id).label("count"),
            )
            .where(
                Job.status == JobStatus.PUBLISHED,
                Job.location.isnot(None),
                Job.location != "",
            )
            .group_by(Job.location)
            .order_by(func.count(Job.id).desc())
            .limit(5)
        )
        top_locations = [
            {"location": row.location, "count": row.count}
            for row in top_locations_result
        ]

        return {
            "total_jobs": total_jobs_result or 0,
            "total_companies": total_companies_result or 0,
            "total_seekers": total_seekers_result or 0,
            "total_applications": total_applications_result or 0,
            "remote_jobs_count": remote_jobs_result or 0,
            "new_jobs_today": new_jobs_today_result or 0,
            "top_categories": top_categories,
            "top_locations": top_locations,
        }
