import json
from typing import List, Tuple, Optional

from sqlalchemy import select, func, and_
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.career_path import CareerPath
from app.models.job import Job, JobStatus
from app.models.profile import JobSeekerProfile, EmployerProfile
from app.core.exceptions import NotFoundError


class CareerService:

    @staticmethod
    async def get_career_paths(
        db: AsyncSession,
        category: Optional[str] = None,
        page: int = 1,
        page_size: int = 20,
    ) -> Tuple[List[dict], int]:
        """List career paths with optional category filter."""
        query = select(CareerPath)

        if category:
            query = query.where(CareerPath.category == category)

        count_query = select(func.count()).select_from(query.subquery())
        total = await db.scalar(count_query)

        offset = (page - 1) * page_size
        query = query.order_by(CareerPath.title).offset(offset).limit(page_size)
        result = await db.execute(query)
        paths = list(result.scalars().all())

        items = []
        for path in paths:
            items.append({
                "id": path.id,
                "title": path.title,
                "description": path.description,
                "skills_required": path.skills_required,
                "avg_salary_min": path.avg_salary_min,
                "avg_salary_max": path.avg_salary_max,
                "growth_outlook": path.growth_outlook,
                "education_required": path.education_required,
                "milestones": path.milestones,
                "related_roles": path.related_roles,
                "category": path.category,
                "created_at": path.created_at.isoformat() if path.created_at else None,
            })

        return items, total or 0

    @staticmethod
    async def get_career_path(db: AsyncSession, path_id: int) -> dict:
        """Get single career path detail."""
        result = await db.execute(select(CareerPath).where(CareerPath.id == path_id))
        path = result.scalar_one_or_none()
        if not path:
            raise NotFoundError(message="Career path not found")

        return {
            "id": path.id,
            "title": path.title,
            "description": path.description,
            "skills_required": path.skills_required,
            "avg_salary_min": path.avg_salary_min,
            "avg_salary_max": path.avg_salary_max,
            "growth_outlook": path.growth_outlook,
            "education_required": path.education_required,
            "milestones": path.milestones,
            "related_roles": path.related_roles,
            "category": path.category,
            "created_at": path.created_at.isoformat() if path.created_at else None,
        }

    @staticmethod
    async def suggest_career_paths(db: AsyncSession, seeker_id: int) -> List[dict]:
        """Suggest career paths based on seeker skills and interests."""
        profile_result = await db.execute(
            select(JobSeekerProfile).where(JobSeekerProfile.user_id == seeker_id)
        )
        profile = profile_result.scalar_one_or_none()
        if not profile:
            raise NotFoundError(message="Job seeker profile not found")

        seeker_skills = []
        if profile.skills:
            try:
                seeker_skills = json.loads(profile.skills) if isinstance(profile.skills, str) else profile.skills
            except (json.JSONDecodeError, TypeError):
                seeker_skills = []

        career_interests = []
        if profile.career_interests:
            try:
                career_interests = json.loads(profile.career_interests) if isinstance(profile.career_interests, str) else profile.career_interests
            except (json.JSONDecodeError, TypeError):
                career_interests = []

        # Get all career paths
        result = await db.execute(select(CareerPath))
        all_paths = list(result.scalars().all())

        # Score each path
        scored = []
        for path in all_paths:
            score = 0.0
            path_skills = []
            if path.skills_required:
                try:
                    path_skills = json.loads(path.skills_required) if isinstance(path.skills_required, str) else path.skills_required
                except (json.JSONDecodeError, TypeError):
                    path_skills = []

            # Skill match
            if path_skills and seeker_skills:
                seeker_set = {s.lower().strip() for s in seeker_skills}
                path_set = {s.lower().strip() for s in path_skills}
                overlap = seeker_set & path_set
                score += (len(overlap) / len(path_set)) * 0.6 if path_set else 0

            # Interest match
            if career_interests and path.category:
                interest_set = {i.lower().strip() for i in career_interests}
                if path.category.lower().strip() in interest_set:
                    score += 0.4

            scored.append((path, score))

        # Sort by score descending
        scored.sort(key=lambda x: x[1], reverse=True)

        return [
            {
                "id": path.id,
                "title": path.title,
                "description": path.description,
                "skills_required": path.skills_required,
                "avg_salary_min": path.avg_salary_min,
                "avg_salary_max": path.avg_salary_max,
                "growth_outlook": path.growth_outlook,
                "category": path.category,
                "match_score": round(score, 3),
            }
            for path, score in scored[:10]
        ]

    @staticmethod
    async def get_skill_gap(db: AsyncSession, seeker_id: int, target_role: str) -> dict:
        """Analyze skill gap between seeker skills and a target role."""
        profile_result = await db.execute(
            select(JobSeekerProfile).where(JobSeekerProfile.user_id == seeker_id)
        )
        profile = profile_result.scalar_one_or_none()
        if not profile:
            raise NotFoundError(message="Job seeker profile not found")

        seeker_skills = []
        if profile.skills:
            try:
                seeker_skills = json.loads(profile.skills) if isinstance(profile.skills, str) else profile.skills
            except (json.JSONDecodeError, TypeError):
                seeker_skills = []

        # Find matching career path or aggregate from job listings
        required_skills = set()

        # Try to find from career paths first
        path_result = await db.execute(
            select(CareerPath).where(CareerPath.title.ilike(f"%{target_role}%"))
        )
        matching_path = path_result.scalar_one_or_none()

        if matching_path and matching_path.skills_required:
            try:
                path_skills = json.loads(matching_path.skills_required) if isinstance(matching_path.skills_required, str) else matching_path.skills_required
                required_skills = {s.lower().strip() for s in path_skills}
            except (json.JSONDecodeError, TypeError):
                pass

        # Also aggregate from published jobs with similar titles
        if not required_skills:
            jobs_result = await db.execute(
                select(Job).where(
                    Job.status == JobStatus.PUBLISHED,
                    Job.title.ilike(f"%{target_role}%"),
                ).limit(20)
            )
            jobs = list(jobs_result.scalars().all())

            for job in jobs:
                if job.required_skills:
                    try:
                        job_skills = json.loads(job.required_skills) if isinstance(job.required_skills, str) else job.required_skills
                        for s in job_skills:
                            required_skills.add(s.lower().strip())
                    except (json.JSONDecodeError, TypeError):
                        pass

        # If still no required skills found, use the target role name as a skill
        if not required_skills:
            required_skills = {target_role.lower().strip()}

        seeker_set = {s.lower().strip() for s in seeker_skills}
        matching = seeker_set & required_skills
        missing = required_skills - seeker_set

        match_pct = (len(matching) / len(required_skills) * 100) if required_skills else 0

        suggestions = []
        for skill in sorted(missing):
            suggestions.append(f"Learn {skill} through online courses, certifications, or personal projects")

        return {
            "target_role": target_role,
            "current_skills": sorted(seeker_set),
            "required_skills": sorted(required_skills),
            "matching_skills": sorted(matching),
            "missing_skills": sorted(missing),
            "match_percentage": round(match_pct, 1),
            "suggestions": suggestions[:10],
        }

    @staticmethod
    async def get_job_fit_score(db: AsyncSession, seeker_id: int, job_id: int) -> dict:
        """Compute job fit score for a specific job."""
        profile_result = await db.execute(
            select(JobSeekerProfile).where(JobSeekerProfile.user_id == seeker_id)
        )
        profile = profile_result.scalar_one_or_none()
        if not profile:
            raise NotFoundError(message="Job seeker profile not found")

        job_result = await db.execute(select(Job).where(Job.id == job_id))
        job = job_result.scalar_one_or_none()
        if not job:
            raise NotFoundError(message="Job not found")

        seeker_skills = []
        if profile.skills:
            try:
                seeker_skills = json.loads(profile.skills) if isinstance(profile.skills, str) else profile.skills
            except (json.JSONDecodeError, TypeError):
                seeker_skills = []

        job_skills = []
        if job.required_skills:
            try:
                job_skills = json.loads(job.required_skills) if isinstance(job.required_skills, str) else job.required_skills
            except (json.JSONDecodeError, TypeError):
                job_skills = []

        # Skill match
        skill_match = 0.5
        if job_skills:
            seeker_set = {s.lower().strip() for s in seeker_skills}
            job_set = {s.lower().strip() for s in job_skills}
            overlap = seeker_set & job_set
            skill_match = len(overlap) / len(job_set)

        # Location match
        location_match = 0.5
        if job.remote_flag:
            location_match = 1.0
        elif profile.location and job.location:
            if profile.location.lower().strip() == job.location.lower().strip():
                location_match = 1.0
            elif profile.location.lower() in job.location.lower() or job.location.lower() in profile.location.lower():
                location_match = 0.7
            else:
                location_match = 0.3

        # Experience match
        experience_match = 0.5
        if job.experience_level:
            level_order = {"ENTRY": 1, "MID": 2, "SENIOR": 3, "LEAD": 4, "EXECUTIVE": 5}
            # Approximate from experience data
            exp_count = 0
            if profile.experience:
                try:
                    exps = json.loads(profile.experience) if isinstance(profile.experience, str) else profile.experience
                    exp_count = len(exps) if isinstance(exps, list) else 0
                except (json.JSONDecodeError, TypeError):
                    pass
            seeker_level = min(exp_count, 5) if exp_count > 0 else 0
            job_level = level_order.get(job.experience_level.value if hasattr(job.experience_level, 'value') else job.experience_level, 0)
            if seeker_level > 0 and job_level > 0:
                if seeker_level == job_level:
                    experience_match = 1.0
                elif abs(seeker_level - job_level) == 1:
                    experience_match = 0.7
                else:
                    experience_match = 0.4

        # Salary match
        salary_match = 0.5
        if profile.preferred_salary_min and job.salary_max:
            if job.salary_max >= profile.preferred_salary_min:
                salary_match = 1.0
            elif job.salary_max >= profile.preferred_salary_min * 0.8:
                salary_match = 0.7
            else:
                salary_match = 0.3
        elif job.salary_min and job.salary_max:
            salary_match = 0.5

        # Overall score (weighted)
        overall = (skill_match * 0.45) + (location_match * 0.2) + (experience_match * 0.2) + (salary_match * 0.15)

        # Strengths and improvements
        strengths = []
        improvements = []
        if skill_match >= 0.7:
            strengths.append("Strong skill alignment with job requirements")
        elif skill_match < 0.4:
            improvements.append("Consider developing skills required for this role")

        if location_match >= 0.7:
            strengths.append("Good location match")
        elif location_match < 0.4:
            improvements.append("This role may require relocation")

        if experience_match >= 0.7:
            strengths.append("Experience level is well-matched")
        elif experience_match < 0.4:
            improvements.append("Consider gaining more experience in this area")

        if salary_match >= 0.7:
            strengths.append("Salary range meets expectations")

        if not strengths:
            strengths.append("This role offers growth opportunities")
        if not improvements:
            improvements.append("You're a strong candidate for this position")

        return {
            "job_id": job.id,
            "job_title": job.title,
            "overall_score": round(overall * 100, 1),
            "skill_match": round(skill_match * 100, 1),
            "location_match": round(location_match * 100, 1),
            "experience_match": round(experience_match * 100, 1),
            "salary_match": round(salary_match * 100, 1),
            "strengths": strengths,
            "improvements": improvements,
        }
