import json
from typing import List, Tuple, Optional
from datetime import datetime, timezone, timedelta

from sqlalchemy import select, func, and_, or_
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.job import Job, JobStatus, EmploymentType, ExperienceLevel, WorkModel
from app.models.profile import JobSeekerProfile
from app.models.application import Application
from app.core.exceptions import NotFoundError


class MatchingService:

    # Weight configuration for multi-signal matching
    WEIGHTS = {
        "skill_match": 0.40,
        "location_match": 0.20,
        "salary_match": 0.15,
        "experience_match": 0.15,
        "recency_bonus": 0.10,
    }

    @staticmethod
    def _parse_json_field(value: Optional[str]) -> list:
        """Parse a JSON string field into a list."""
        if not value:
            return []
        try:
            result = json.loads(value) if isinstance(value, str) else value
            return result if isinstance(result, list) else []
        except (json.JSONDecodeError, TypeError):
            return []

    @staticmethod
    def _skill_match_score(seeker_skills: List[str], job_required_skills: List[str]) -> float:
        """Compute skill match score (0.0 to 1.0)."""
        if not job_required_skills:
            return 0.5  # Neutral if no required skills

        if not seeker_skills:
            return 0.0

        seeker_set = {s.lower().strip() for s in seeker_skills}
        job_set = {s.lower().strip() for s in job_required_skills}

        if not job_set:
            return 0.5

        matched = seeker_set & job_set
        return len(matched) / len(job_set)

    @staticmethod
    def _location_match_score(
        seeker_location: Optional[str],
        job_location: Optional[str],
        remote_flag: bool,
        work_model: Optional[str] = None,
    ) -> float:
        """Compute location match score (0.0 to 1.0)."""
        if remote_flag or work_model == "remote":
            return 1.0
        if work_model == "hybrid":
            return 0.8  # Hybrid still requires some proximity

        if not seeker_location or not job_location:
            return 0.5

        seeker_lower = seeker_location.lower().strip()
        job_lower = job_location.lower().strip()

        if seeker_lower == job_lower:
            return 1.0

        # Partial match (same city/region)
        if seeker_lower in job_lower or job_lower in seeker_lower:
            return 0.7

        # Check for common city/state patterns
        seeker_parts = seeker_lower.split(",")
        job_parts = job_lower.split(",")
        if len(seeker_parts) > 1 and len(job_parts) > 1:
            if seeker_parts[-1].strip() == job_parts[-1].strip():
                return 0.6  # Same country/state

        return 0.3

    @staticmethod
    def _salary_match_score(
        seeker_salary_min: Optional[int],
        seeker_salary_max: Optional[int],
        job_salary_min: Optional[int],
        job_salary_max: Optional[int],
    ) -> float:
        """Compute salary match score (0.0 to 1.0)."""
        # If either side has no salary data, neutral
        if not job_salary_min and not job_salary_max:
            return 0.5
        if not seeker_salary_min and not seeker_salary_max:
            return 0.5

        # Calculate job midpoint
        job_mid = None
        if job_salary_min and job_salary_max:
            job_mid = (job_salary_min + job_salary_max) / 2
        elif job_salary_min:
            job_mid = job_salary_min
        elif job_salary_max:
            job_mid = job_salary_max

        # Calculate seeker midpoint
        seeker_mid = None
        if seeker_salary_min and seeker_salary_max:
            seeker_mid = (seeker_salary_min + seeker_salary_max) / 2
        elif seeker_salary_min:
            seeker_mid = seeker_salary_min
        elif seeker_salary_max:
            seeker_mid = seeker_salary_max

        if job_mid is None or seeker_mid is None:
            return 0.5

        # If job salary range overlaps with seeker's expected range
        if seeker_salary_min and job_salary_max:
            if seeker_salary_min <= job_salary_max:
                return 1.0  # Overlap exists
        if seeker_salary_max and job_salary_min:
            if seeker_salary_max >= job_salary_min:
                return 1.0

        # Calculate deviation
        deviation = abs(seeker_mid - job_mid) / seeker_mid

        if deviation <= 0.1:
            return 0.9
        elif deviation <= 0.2:
            return 0.7
        elif deviation <= 0.3:
            return 0.5
        elif deviation <= 0.5:
            return 0.3
        else:
            return 0.1

    @staticmethod
    def _experience_match_score(
        seeker_experience: Optional[str],
        job_experience_level: Optional[str],
    ) -> float:
        """Compute experience match score (0.0 to 1.0)."""
        if not job_experience_level:
            return 0.5

        level_order = {
            "ENTRY": 1, "MID": 2, "SENIOR": 3, "LEAD": 4, "EXECUTIVE": 5,
        }

        # Try to infer seeker level from experience
        seeker_level = 0
        if seeker_experience:
            try:
                exp_list = json.loads(seeker_experience) if isinstance(seeker_experience, str) else seeker_experience
                if isinstance(exp_list, list):
                    seeker_level = min(len(exp_list), 5)
            except (json.JSONDecodeError, TypeError):
                seeker_level = 0

        job_val = level_order.get(
            job_experience_level.value if hasattr(job_experience_level, "value") else job_experience_level, 0
        )

        if seeker_level == 0 or job_val == 0:
            return 0.5

        # Exact match is best
        if seeker_level == job_val:
            return 1.0
        # Seeker slightly overqualified
        if seeker_level == job_val + 1:
            return 0.8
        # Seeker slightly underqualified
        if seeker_level == job_val - 1:
            return 0.6
        # Big gap
        return 0.3

    @staticmethod
    def _recency_bonus(job: Job) -> float:
        """Compute recency bonus score (0.0 to 1.0). Newer jobs get higher scores."""
        if not job.published_at:
            return 0.5

        now = datetime.now(timezone.utc)
        days_since_publish = (now - job.published_at).days

        if days_since_publish <= 1:
            return 1.0
        elif days_since_publish <= 3:
            return 0.9
        elif days_since_publish <= 7:
            return 0.8
        elif days_since_publish <= 14:
            return 0.6
        elif days_since_publish <= 30:
            return 0.4
        elif days_since_publish <= 60:
            return 0.2
        else:
            return 0.1

    @staticmethod
    def _calculate_overall_score(
        skill_score: float,
        location_score: float,
        salary_score: float,
        experience_score: float,
        recency_score: float,
    ) -> float:
        """Calculate weighted overall match score."""
        w = MatchingService.WEIGHTS
        return (
            skill_score * w["skill_match"]
            + location_score * w["location_match"]
            + salary_score * w["salary_match"]
            + experience_score * w["experience_match"]
            + recency_score * w["recency_bonus"]
        )

    @staticmethod
    async def get_matched_jobs(
        db: AsyncSession,
        seeker_id: int,
        page: int = 1,
        page_size: int = 20,
    ) -> Tuple[List[dict], int]:
        """Get enhanced multi-signal matched jobs for a seeker."""
        # Get seeker profile
        profile_result = await db.execute(
            select(JobSeekerProfile).where(JobSeekerProfile.user_id == seeker_id)
        )
        profile = profile_result.scalar_one_or_none()
        if not profile:
            raise NotFoundError(message="Job seeker profile not found")

        # Parse seeker data
        seeker_skills = MatchingService._parse_json_field(profile.skills)
        seeker_location = profile.location
        seeker_salary_min = profile.preferred_salary_min
        seeker_salary_max = profile.preferred_salary_max
        seeker_experience = profile.experience

        # Get jobs seeker already applied to
        applied_result = await db.execute(
            select(Application.job_id).where(Application.seeker_id == seeker_id)
        )
        applied_job_ids = {row[0] for row in applied_result.all()}

        # Get all published jobs
        jobs_result = await db.execute(
            select(Job).where(Job.status == JobStatus.PUBLISHED)
        )
        jobs = list(jobs_result.scalars().all())

        # Score each job
        scored_jobs = []
        for job in jobs:
            job_skills = MatchingService._parse_json_field(job.required_skills)

            skill_score = MatchingService._skill_match_score(seeker_skills, job_skills)
            location_score = MatchingService._location_match_score(
                seeker_location, job.location, job.remote_flag,
                job.work_model.value if job.work_model and hasattr(job.work_model, "value") else None,
            )
            salary_score = MatchingService._salary_match_score(
                seeker_salary_min, seeker_salary_max,
                job.salary_min, job.salary_max,
            )
            experience_score = MatchingService._experience_match_score(
                seeker_experience, job.experience_level,
            )
            recency_score = MatchingService._recency_bonus(job)

            overall_score = MatchingService._calculate_overall_score(
                skill_score, location_score, salary_score,
                experience_score, recency_score,
            )

            scored_jobs.append((job, overall_score, {
                "skill_score": round(skill_score, 3),
                "location_score": round(location_score, 3),
                "salary_score": round(salary_score, 3),
                "experience_score": round(experience_score, 3),
                "recency_score": round(recency_score, 3),
            }))

        # Sort by score descending
        scored_jobs.sort(key=lambda x: x[1], reverse=True)

        total = len(scored_jobs)
        offset = (page - 1) * page_size
        paginated = scored_jobs[offset:offset + page_size]

        # Get employer profile info
        from app.models.profile import EmployerProfile

        items = []
        for job, score, breakdown in paginated:
            emp_result = await db.execute(
                select(EmployerProfile).where(EmployerProfile.user_id == job.employer_id)
            )
            emp = emp_result.scalar_one_or_none()

            items.append({
                "id": job.id,
                "employer_id": job.employer_id,
                "title": job.title,
                "description": job.description[:200] + "..." if len(job.description) > 200 else job.description,
                "location": job.location,
                "employment_type": job.employment_type.value if hasattr(job.employment_type, "value") else job.employment_type,
                "experience_level": job.experience_level.value if job.experience_level and hasattr(job.experience_level, "value") else job.experience_level,
                "salary_min": job.salary_min,
                "salary_max": job.salary_max,
                "salary_currency": job.salary_currency,
                "remote_flag": job.remote_flag,
                "work_model": job.work_model.value if hasattr(job.work_model, "value") else job.work_model,
                "required_skills": MatchingService._parse_json_field(job.required_skills),
                "company_name": emp.company_name if emp else None,
                "company_logo_url": emp.logo_url if emp else None,
                "match_score": round(score, 3),
                "match_breakdown": breakdown,
                "already_applied": job.id in applied_job_ids,
                "published_at": job.published_at.isoformat() if job.published_at else None,
            })

        return items, total

    @staticmethod
    async def get_match_insights(db: AsyncSession, seeker_id: int) -> dict:
        """Get match insights for a seeker's profile."""
        profile_result = await db.execute(
            select(JobSeekerProfile).where(JobSeekerProfile.user_id == seeker_id)
        )
        profile = profile_result.scalar_one_or_none()
        if not profile:
            raise NotFoundError(message="Job seeker profile not found")

        seeker_skills = MatchingService._parse_json_field(profile.skills)
        seeker_salary_min = profile.preferred_salary_min
        seeker_salary_max = profile.preferred_salary_max

        # Get all published jobs
        jobs_result = await db.execute(
            select(Job).where(Job.status == JobStatus.PUBLISHED)
        )
        jobs = list(jobs_result.scalars().all())

        # Top skills in demand
        skill_demand: dict = {}
        for job in jobs:
            job_skills = MatchingService._parse_json_field(job.required_skills)
            for skill in job_skills:
                skill_lower = skill.lower().strip()
                skill_demand[skill_lower] = skill_demand.get(skill_lower, 0) + 1

        top_skills = sorted(skill_demand.items(), key=lambda x: x[1], reverse=True)[:10]

        # Skills the seeker has vs missing top skills
        seeker_skills_set = {s.lower().strip() for s in seeker_skills} if seeker_skills else set()
        missing_skills = [
            {"skill": skill, "demand_count": count}
            for skill, count in top_skills
            if skill not in seeker_skills_set
        ]
        matching_skills = [
            {"skill": skill, "demand_count": count}
            for skill, count in top_skills
            if skill in seeker_skills_set
        ]

        # Salary range for profile
        salary_ranges = {
            "entry": {"min": 0, "max": 0, "count": 0},
            "mid": {"min": 0, "max": 0, "count": 0},
            "senior": {"min": 0, "max": 0, "count": 0},
            "lead": {"min": 0, "max": 0, "count": 0},
        }
        for job in jobs:
            if job.salary_min and job.salary_max:
                level = job.experience_level.value if job.experience_level and hasattr(job.experience_level, "value") else None
                level_key = level.lower() if level and level.lower() in salary_ranges else "mid"
                if level_key not in salary_ranges:
                    level_key = "mid"
                r = salary_ranges[level_key]
                if r["count"] == 0:
                    r["min"] = job.salary_min
                    r["max"] = job.salary_max
                else:
                    r["min"] = min(r["min"], job.salary_min)
                    r["max"] = max(r["max"], job.salary_max)
                r["count"] += 1

        # Profile match percentage (how many jobs they're a good fit for)
        good_fit_count = 0
        for job in jobs:
            job_skills = MatchingService._parse_json_field(job.required_skills)
            skill_score = MatchingService._skill_match_score(seeker_skills, job_skills)
            if skill_score >= 0.5:
                good_fit_count += 1

        total_jobs = len(jobs)
        profile_match_pct = round((good_fit_count / total_jobs) * 100) if total_jobs > 0 else 0

        return {
            "top_skills_in_demand": [
                {"skill": skill, "demand_count": count} for skill, count in top_skills
            ],
            "matching_skills": matching_skills,
            "missing_skills": missing_skills,
            "salary_ranges": salary_ranges,
            "your_salary_range": {
                "min": seeker_salary_min,
                "max": seeker_salary_max,
            },
            "profile_match_percentage": profile_match_pct,
            "total_jobs_analyzed": total_jobs,
            "good_fit_jobs": good_fit_count,
        }

    @staticmethod
    async def calculate_job_fit(
        db: AsyncSession,
        seeker_id: int,
        job_id: int,
    ) -> dict:
        """Calculate detailed breakdown of match score for a specific job."""
        profile_result = await db.execute(
            select(JobSeekerProfile).where(JobSeekerProfile.user_id == seeker_id)
        )
        profile = profile_result.scalar_one_or_none()
        if not profile:
            raise NotFoundError(message="Job seeker profile not found")

        job_result = await db.execute(
            select(Job).where(Job.id == job_id)
        )
        job = job_result.scalar_one_or_none()
        if not job:
            raise NotFoundError(message="Job not found")

        seeker_skills = MatchingService._parse_json_field(profile.skills)
        job_skills = MatchingService._parse_json_field(job.required_skills)

        # Calculate individual scores
        skill_score = MatchingService._skill_match_score(seeker_skills, job_skills)
        location_score = MatchingService._location_match_score(
            profile.location, job.location, job.remote_flag,
            job.work_model.value if job.work_model and hasattr(job.work_model, "value") else None,
        )
        salary_score = MatchingService._salary_match_score(
            profile.preferred_salary_min, profile.preferred_salary_max,
            job.salary_min, job.salary_max,
        )
        experience_score = MatchingService._experience_match_score(
            profile.experience, job.experience_level,
        )
        recency_score = MatchingService._recency_bonus(job)

        overall_score = MatchingService._calculate_overall_score(
            skill_score, location_score, salary_score,
            experience_score, recency_score,
        )

        # Skill details
        seeker_skills_set = {s.lower().strip() for s in seeker_skills} if seeker_skills else set()
        job_skills_set = {s.lower().strip() for s in job_skills} if job_skills else set()
        matched_skills = list(seeker_skills_set & job_skills_set)
        missing_skills = list(job_skills_set - seeker_skills_set)
        extra_skills = list(seeker_skills_set - job_skills_set)

        # Determine fit level
        if overall_score >= 0.8:
            fit_level = "excellent"
        elif overall_score >= 0.6:
            fit_level = "good"
        elif overall_score >= 0.4:
            fit_level = "fair"
        else:
            fit_level = "poor"

        return {
            "job_id": job.id,
            "job_title": job.title,
            "seeker_id": seeker_id,
            "overall_score": round(overall_score, 3),
            "fit_level": fit_level,
            "breakdown": {
                "skill_match": {
                    "score": round(skill_score, 3),
                    "weight": MatchingService.WEIGHTS["skill_match"],
                    "weighted_score": round(skill_score * MatchingService.WEIGHTS["skill_match"], 3),
                    "matched_skills": matched_skills,
                    "missing_skills": missing_skills,
                    "extra_skills": extra_skills[:10],
                },
                "location_match": {
                    "score": round(location_score, 3),
                    "weight": MatchingService.WEIGHTS["location_match"],
                    "weighted_score": round(location_score * MatchingService.WEIGHTS["location_match"], 3),
                    "seeker_location": profile.location,
                    "job_location": job.location,
                    "remote_flag": job.remote_flag,
                },
                "salary_match": {
                    "score": round(salary_score, 3),
                    "weight": MatchingService.WEIGHTS["salary_match"],
                    "weighted_score": round(salary_score * MatchingService.WEIGHTS["salary_match"], 3),
                    "seeker_range": {
                        "min": profile.preferred_salary_min,
                        "max": profile.preferred_salary_max,
                    },
                    "job_range": {
                        "min": job.salary_min,
                        "max": job.salary_max,
                        "currency": job.salary_currency,
                    },
                },
                "experience_match": {
                    "score": round(experience_score, 3),
                    "weight": MatchingService.WEIGHTS["experience_match"],
                    "weighted_score": round(experience_score * MatchingService.WEIGHTS["experience_match"], 3),
                    "job_level": job.experience_level.value if job.experience_level and hasattr(job.experience_level, "value") else None,
                },
                "recency_bonus": {
                    "score": round(recency_score, 3),
                    "weight": MatchingService.WEIGHTS["recency_bonus"],
                    "weighted_score": round(recency_score * MatchingService.WEIGHTS["recency_bonus"], 3),
                    "published_at": job.published_at.isoformat() if job.published_at else None,
                },
            },
            "recommendations": [],
        }
