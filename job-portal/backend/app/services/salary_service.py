import math
from typing import Optional, List, Dict, Any

from sqlalchemy import select, func, and_
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.job import Job, JobStatus, EmploymentType, ExperienceLevel
from app.core.exceptions import NotFoundError, ValidationError


class SalaryService:

    @staticmethod
    def _compute_stats(salary_values: List[int]) -> Dict[str, Any]:
        """Compute salary statistics from a list of values."""
        if not salary_values:
            return {
                "min": None,
                "max": None,
                "median": None,
                "p25": None,
                "p75": None,
                "average": None,
                "count": 0,
            }

        sorted_vals = sorted(salary_values)
        n = len(sorted_vals)

        def percentile(vals: List[int], p: float) -> int:
            k = (n - 1) * p
            f = math.floor(k)
            c = math.ceil(k)
            if f == c:
                return vals[int(k)]
            return int(vals[f] * (c - k) + vals[c] * (k - f))

        return {
            "min": sorted_vals[0],
            "max": sorted_vals[-1],
            "median": percentile(sorted_vals, 0.5),
            "p25": percentile(sorted_vals, 0.25),
            "p75": percentile(sorted_vals, 0.75),
            "average": round(sum(sorted_vals) / n),
            "count": n,
        }

    @staticmethod
    async def get_salary_insights(
        db: AsyncSession,
        title: Optional[str] = None,
        location: Optional[str] = None,
        experience_level: Optional[str] = None,
        employment_type: Optional[str] = None,
    ) -> Dict[str, Any]:
        """Get salary statistics based on filters."""
        query = select(Job).where(
            Job.status == JobStatus.PUBLISHED,
            Job.salary_min.isnot(None),
            Job.salary_max.isnot(None),
        )

        if title:
            kw = f"%{title}%"
            query = query.where(Job.title.ilike(kw))

        if location:
            query = query.where(Job.location.ilike(f"%{location}%"))

        if experience_level:
            query = query.where(Job.experience_level == experience_level)

        if employment_type:
            query = query.where(Job.employment_type == employment_type)

        result = await db.execute(query)
        jobs = list(result.scalars().all())

        if not jobs:
            return {
                "min": None, "max": None, "median": None,
                "p25": None, "p75": None, "average": None, "count": 0,
                "by_experience": [],
                "by_location": [],
            }

        # Build salary list using midpoint of salary range
        salary_midpoints = []
        for job in jobs:
            if job.salary_min and job.salary_max:
                salary_midpoints.append((job.salary_min + job.salary_max) // 2)

        stats = SalaryService._compute_stats(salary_midpoints)

        # Group by experience level
        experience_groups: Dict[str, List[int]] = {}
        for job in jobs:
            if job.salary_min and job.salary_max:
                level = job.experience_level.value if job.experience_level and hasattr(job.experience_level, 'value') else (job.experience_level or "UNKNOWN")
                if level not in experience_groups:
                    experience_groups[level] = []
                experience_groups[level].append(job.salary_min)
                experience_groups[level].append(job.salary_max)

        by_experience = []
        for level, values in sorted(experience_groups.items()):
            min_vals = values[::2]  # salary_min values
            max_vals = values[1::2]  # salary_max values
            by_experience.append({
                "level": level,
                "avg_min": round(sum(min_vals) / len(min_vals)) if min_vals else None,
                "avg_max": round(sum(max_vals) / len(max_vals)) if max_vals else None,
                "count": len(min_vals),
            })

        # Group by location
        location_groups: Dict[str, List[int]] = {}
        for job in jobs:
            if job.salary_min and job.salary_max and job.location:
                loc = job.location
                if loc not in location_groups:
                    location_groups[loc] = []
                location_groups[loc].append(job.salary_min)
                location_groups[loc].append(job.salary_max)

        by_location = []
        for loc, values in sorted(location_groups.items()):
            min_vals = values[::2]
            max_vals = values[1::2]
            by_location.append({
                "location": loc,
                "avg_min": round(sum(min_vals) / len(min_vals)) if min_vals else None,
                "avg_max": round(sum(max_vals) / len(max_vals)) if max_vals else None,
                "count": len(min_vals),
            })

        return {
            **stats,
            "by_experience": by_experience,
            "by_location": by_location,
        }

    @staticmethod
    async def compare_salaries(
        db: AsyncSession,
        title1: str,
        title2: str,
        location: Optional[str] = None,
    ) -> Dict[str, Any]:
        """Compare salary statistics between two job titles."""
        async def get_role_stats(title: str) -> Dict[str, Any]:
            query = select(Job).where(
                Job.status == JobStatus.PUBLISHED,
                Job.salary_min.isnot(None),
                Job.salary_max.isnot(None),
                Job.title.ilike(f"%{title}%"),
            )
            if location:
                query = query.where(Job.location.ilike(f"%{location}%"))

            result = await db.execute(query)
            jobs = list(result.scalars().all())

            salary_midpoints = []
            for job in jobs:
                if job.salary_min and job.salary_max:
                    salary_midpoints.append((job.salary_min + job.salary_max) // 2)

            stats = SalaryService._compute_stats(salary_midpoints)
            return {
                "title": title,
                "stats": stats,
            }

        role1 = await get_role_stats(title1)
        role2 = await get_role_stats(title2)

        return {
            "role1": role1,
            "role2": role2,
        }
