import json
from typing import List, Tuple, Optional

from sqlalchemy import select, func, and_, or_
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.job import Job, JobStatus, EmploymentType, ExperienceLevel, WorkModel
from app.models.profile import JobSeekerProfile, EmployerProfile
from app.core.exceptions import NotFoundError


class RecommendationService:

    @staticmethod
    def _skill_match_score(seeker_skills: List[str], job_required_skills: List[str]) -> float:
        """
        Compute a skill match score based on overlap between seeker skills and job required skills.
        Returns a score from 0.0 to 1.0 representing the fraction of required skills matched.
        """
        if not job_required_skills:
            return 0.5  # Neutral score if no required skills specified

        if not seeker_skills:
            return 0.0

        # Normalize skills to lowercase for matching
        seeker_set = {s.lower().strip() for s in seeker_skills}
        job_set = {s.lower().strip() for s in job_required_skills}

        if not job_set:
            return 0.5

        matched = seeker_set & job_set
        return len(matched) / len(job_set)

    @staticmethod
    def _location_match_score(seeker_location: Optional[str], job_location: Optional[str], remote_flag: bool) -> float:
        """Compute location match score."""
        if remote_flag:
            return 1.0
        if not seeker_location or not job_location:
            return 0.5
        if seeker_location.lower().strip() == job_location.lower().strip():
            return 1.0
        # Partial match (same city/region)
        if seeker_location.lower() in job_location.lower() or job_location.lower() in seeker_location.lower():
            return 0.7
        return 0.3

    @staticmethod
    def _experience_match_score(
        seeker_level: Optional[str], job_level: Optional[str]
    ) -> float:
        """Compute experience level match score."""
        if not seeker_level or not job_level:
            return 0.5

        level_order = {
            "ENTRY": 1, "MID": 2, "SENIOR": 3, "LEAD": 4, "EXECUTIVE": 5,
        }

        seeker_val = level_order.get(seeker_level, 0) if seeker_level else 0
        job_val = level_order.get(job_level, 0) if job_level else 0

        if seeker_val == 0 or job_val == 0:
            return 0.5

        # Exact match is best
        if seeker_val == job_val:
            return 1.0
        # Seeker slightly overqualified (good)
        if seeker_val == job_val + 1:
            return 0.8
        # Seeker slightly underqualified (ok)
        if seeker_val == job_val - 1:
            return 0.6
        # Big gap
        return 0.3

    @staticmethod
    def _job_to_dict(job: Job, company_name: Optional[str] = None, company_logo_url: Optional[str] = None, match_score: float = 0.0) -> dict:
        return {
            "id": job.id,
            "employer_id": job.employer_id,
            "title": job.title,
            "description": job.description[:200] + "..." if len(job.description) > 200 else job.description,
            "location": job.location,
            "employment_type": job.employment_type.value if hasattr(job.employment_type, 'value') else job.employment_type,
            "experience_level": job.experience_level.value if job.experience_level and hasattr(job.experience_level, 'value') else job.experience_level,
            "salary_min": job.salary_min,
            "salary_max": job.salary_max,
            "salary_currency": job.salary_currency,
            "remote_flag": job.remote_flag,
            "work_model": job.work_model.value if hasattr(job.work_model, 'value') else job.work_model,
            "required_skills": job.required_skills,
            "status": job.status.value if hasattr(job.status, 'value') else job.status,
            "views_count": job.views_count,
            "apply_count": job.apply_count,
            "published_at": job.published_at.isoformat() if job.published_at else None,
            "created_at": job.created_at.isoformat() if job.created_at else None,
            "company_name": company_name,
            "company_logo_url": company_logo_url,
            "match_score": round(match_score, 3),
        }

    @staticmethod
    async def get_recommendations(
        db: AsyncSession,
        seeker_id: int,
        page: int = 1,
        page_size: int = 20,
    ) -> Tuple[List[dict], int]:
        """Get personalized job recommendations for a job seeker."""
        # Get seeker profile
        profile_result = await db.execute(
            select(JobSeekerProfile).where(JobSeekerProfile.user_id == seeker_id)
        )
        profile = profile_result.scalar_one_or_none()
        if not profile:
            raise NotFoundError(message="Job seeker profile not found")

        # Parse seeker skills
        seeker_skills = []
        if profile.skills:
            try:
                seeker_skills = json.loads(profile.skills) if isinstance(profile.skills, str) else profile.skills
            except (json.JSONDecodeError, TypeError):
                seeker_skills = []

        # Get seeker location and experience level
        seeker_location = profile.location

        # Get all published jobs
        query = select(Job).where(Job.status == JobStatus.PUBLISHED)
        result = await db.execute(query)
        jobs = list(result.scalars().all())

        # Score each job
        scored_jobs = []
        for job in jobs:
            # Parse job required skills
            job_skills = []
            if job.required_skills:
                try:
                    job_skills = json.loads(job.required_skills) if isinstance(job.required_skills, str) else job.required_skills
                except (json.JSONDecodeError, TypeError):
                    job_skills = []

            # Compute scores
            skill_score = RecommendationService._skill_match_score(seeker_skills, job_skills)
            location_score = RecommendationService._location_match_score(
                seeker_location, job.location, job.remote_flag
            )
            experience_score = RecommendationService._experience_match_score(
                None, job.experience_level.value if job.experience_level and hasattr(job.experience_level, 'value') else None
            )

            # Weighted overall score: skills most important, then location, then experience
            overall_score = (skill_score * 0.5) + (location_score * 0.3) + (experience_score * 0.2)

            scored_jobs.append((job, overall_score))

        # Sort by score descending
        scored_jobs.sort(key=lambda x: x[1], reverse=True)

        total = len(scored_jobs)

        # Paginate
        offset = (page - 1) * page_size
        paginated = scored_jobs[offset:offset + page_size]

        # Build response with company info
        items = []
        for job, score in paginated:
            emp_result = await db.execute(
                select(EmployerProfile).where(EmployerProfile.user_id == job.employer_id)
            )
            emp = emp_result.scalar_one_or_none()
            items.append(
                RecommendationService._job_to_dict(
                    job,
                    company_name=emp.company_name if emp else None,
                    company_logo_url=emp.logo_url if emp else None,
                    match_score=score,
                )
            )

        return items, total

    @staticmethod
    async def get_trending_jobs(
        db: AsyncSession,
        page: int = 1,
        page_size: int = 20,
    ) -> Tuple[List[dict], int]:
        """Get trending/popular jobs (most viewed)."""
        query = select(Job).where(Job.status == JobStatus.PUBLISHED)

        # Count
        count_query = select(func.count()).select_from(query.subquery())
        total = await db.scalar(count_query)

        # Sort by views_count descending
        query = query.order_by(Job.views_count.desc())

        # Paginate
        offset = (page - 1) * page_size
        query = query.offset(offset).limit(page_size)

        result = await db.execute(query)
        jobs = list(result.scalars().all())

        items = []
        for job in jobs:
            emp_result = await db.execute(
                select(EmployerProfile).where(EmployerProfile.user_id == job.employer_id)
            )
            emp = emp_result.scalar_one_or_none()
            items.append(
                RecommendationService._job_to_dict(
                    job,
                    company_name=emp.company_name if emp else None,
                    company_logo_url=emp.logo_url if emp else None,
                    match_score=0.0,
                )
            )

        return items, total or 0
