import json
from typing import List, Tuple, Optional
from datetime import datetime, timezone

from sqlalchemy import select, func, and_
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.resume import Resume, ResumeTemplate
from app.models.job import Job, JobStatus
from app.models.profile import JobSeekerProfile
from app.core.exceptions import NotFoundError, ForbiddenError, ValidationError


class ResumeBuilderService:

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
    def _to_json(value) -> Optional[str]:
        """Convert a value to JSON string for storage."""
        if value is None:
            return None
        if isinstance(value, str):
            return value
        return json.dumps(value)

    @staticmethod
    async def create_resume(
        db: AsyncSession,
        user_id: int,
        title: str,
        template: Optional[str] = None,
        summary: Optional[str] = None,
        skills: Optional[str] = None,
        experience: Optional[str] = None,
        education: Optional[str] = None,
        certifications: Optional[str] = None,
        projects: Optional[str] = None,
        languages: Optional[str] = None,
    ) -> Resume:
        """Create a new resume."""
        # Resolve template enum
        template_enum = ResumeTemplate.PROFESSIONAL
        if template:
            try:
                template_enum = ResumeTemplate(template.upper())
            except ValueError:
                template_enum = ResumeTemplate.PROFESSIONAL

        resume = Resume(
            user_id=user_id,
            title=title,
            template=template_enum,
            summary=summary,
            skills=ResumeBuilderService._to_json(skills),
            experience=ResumeBuilderService._to_json(experience),
            education=ResumeBuilderService._to_json(education),
            certifications=ResumeBuilderService._to_json(certifications),
            projects=ResumeBuilderService._to_json(projects),
            languages=ResumeBuilderService._to_json(languages),
        )
        db.add(resume)
        await db.commit()
        await db.refresh(resume)
        return resume

    @staticmethod
    async def get_resumes(db: AsyncSession, user_id: int) -> List[Resume]:
        """Get all resumes for a user."""
        result = await db.execute(
            select(Resume).where(Resume.user_id == user_id).order_by(Resume.updated_at.desc())
        )
        return list(result.scalars().all())

    @staticmethod
    async def get_resume(db: AsyncSession, resume_id: int, user_id: int) -> Resume:
        """Get a specific resume."""
        result = await db.execute(
            select(Resume).where(Resume.id == resume_id)
        )
        resume = result.scalar_one_or_none()
        if not resume:
            raise NotFoundError(message="Resume not found")
        if resume.user_id != user_id:
            raise ForbiddenError(message="Not your resume")
        return resume

    @staticmethod
    async def update_resume(
        db: AsyncSession,
        resume_id: int,
        user_id: int,
        title: Optional[str] = None,
        template: Optional[str] = None,
        summary: Optional[str] = None,
        skills: Optional[str] = None,
        experience: Optional[str] = None,
        education: Optional[str] = None,
        certifications: Optional[str] = None,
        projects: Optional[str] = None,
        languages: Optional[str] = None,
    ) -> Resume:
        """Update a resume."""
        result = await db.execute(
            select(Resume).where(Resume.id == resume_id)
        )
        resume = result.scalar_one_or_none()
        if not resume:
            raise NotFoundError(message="Resume not found")
        if resume.user_id != user_id:
            raise ForbiddenError(message="Not your resume")

        if title is not None:
            resume.title = title
        if template is not None:
            try:
                resume.template = ResumeTemplate(template.upper())
            except ValueError:
                pass
        if summary is not None:
            resume.summary = summary
        if skills is not None:
            resume.skills = ResumeBuilderService._to_json(skills)
        if experience is not None:
            resume.experience = ResumeBuilderService._to_json(experience)
        if education is not None:
            resume.education = ResumeBuilderService._to_json(education)
        if certifications is not None:
            resume.certifications = ResumeBuilderService._to_json(certifications)
        if projects is not None:
            resume.projects = ResumeBuilderService._to_json(projects)
        if languages is not None:
            resume.languages = ResumeBuilderService._to_json(languages)

        resume.updated_at = datetime.now(timezone.utc)
        await db.commit()
        await db.refresh(resume)
        return resume

    @staticmethod
    async def delete_resume(db: AsyncSession, resume_id: int, user_id: int) -> None:
        """Delete a resume."""
        result = await db.execute(
            select(Resume).where(Resume.id == resume_id)
        )
        resume = result.scalar_one_or_none()
        if not resume:
            raise NotFoundError(message="Resume not found")
        if resume.user_id != user_id:
            raise ForbiddenError(message="Not your resume")

        was_primary = resume.is_primary
        await db.delete(resume)
        await db.commit()

        # If deleted resume was primary, set another as primary
        if was_primary:
            remaining_result = await db.execute(
                select(Resume).where(Resume.user_id == user_id).limit(1)
            )
            remaining = remaining_result.scalar_one_or_none()
            if remaining:
                remaining.is_primary = True
                await db.commit()

    @staticmethod
    async def calculate_ats_score(db: AsyncSession, resume_id: int) -> int:
        """Calculate ATS compatibility score based on skills match with jobs."""
        result = await db.execute(
            select(Resume).where(Resume.id == resume_id)
        )
        resume = result.scalar_one_or_none()
        if not resume:
            raise NotFoundError(message="Resume not found")

        # Parse resume skills
        resume_skills = ResumeBuilderService._parse_json_field(resume.skills)
        resume_skills_set = {s.lower().strip() for s in resume_skills} if resume_skills else set()

        # Parse resume experience for keywords
        resume_experience = ResumeBuilderService._parse_json_field(resume.experience)
        resume_education = ResumeBuilderService._parse_json_field(resume.education)

        # Get published jobs
        jobs_result = await db.execute(
            select(Job).where(Job.status == JobStatus.PUBLISHED)
        )
        jobs = list(jobs_result.scalars().all())

        if not jobs or not resume_skills_set:
            # Basic score based on completeness
            score = 0
            if resume.summary:
                score += 10
            if resume_skills:
                score += 15
            if resume.experience:
                score += 15
            if resume.education:
                score += 10
            if resume.certifications:
                score += 5
            if resume.projects:
                score += 5
            resume.ats_score = min(score, 60)
            await db.commit()
            return resume.ats_score

        # Calculate match scores across jobs
        match_scores = []
        for job in jobs:
            job_skills = []
            if job.required_skills:
                try:
                    job_skills = json.loads(job.required_skills) if isinstance(job.required_skills, str) else job.required_skills
                except (json.JSONDecodeError, TypeError):
                    job_skills = []

            if not job_skills:
                continue

            job_skills_set = {s.lower().strip() for s in job_skills}
            if not job_skills_set:
                continue

            matched = resume_skills_set & job_skills_set
            match_pct = len(matched) / len(job_skills_set)
            match_scores.append(match_pct)

        # ATS score components
        # 1. Skill match (max 50 points)
        if match_scores:
            avg_match = sum(match_scores) / len(match_scores)
            best_match = max(match_scores)
            skill_score = int((avg_match * 0.3 + best_match * 0.7) * 50)
        else:
            skill_score = 10  # Base score for having skills

        # 2. Profile completeness (max 30 points)
        completeness = 0
        if resume.summary:
            completeness += 8
        if resume_skills and len(resume_skills) >= 3:
            completeness += 8
        if resume_experience and len(resume_experience) >= 1:
            completeness += 8
        if resume_education and len(resume_education) >= 1:
            completeness += 6

        # 3. Extra sections (max 20 points)
        extras = 0
        if resume.certifications and len(ResumeBuilderService._parse_json_field(resume.certifications)) >= 1:
            extras += 7
        if resume.projects and len(ResumeBuilderService._parse_json_field(resume.projects)) >= 1:
            extras += 7
        if resume.languages and len(ResumeBuilderService._parse_json_field(resume.languages)) >= 1:
            extras += 6

        total_score = min(skill_score + completeness + extras, 100)
        resume.ats_score = total_score
        await db.commit()
        return total_score

    @staticmethod
    async def set_primary_resume(db: AsyncSession, resume_id: int, user_id: int) -> None:
        """Set a resume as the primary resume."""
        # Unset current primary
        current_primary_result = await db.execute(
            select(Resume).where(
                and_(
                    Resume.user_id == user_id,
                    Resume.is_primary == True,
                )
            )
        )
        current_primary = current_primary_result.scalar_one_or_none()
        if current_primary:
            current_primary.is_primary = False

        # Set new primary
        result = await db.execute(
            select(Resume).where(Resume.id == resume_id)
        )
        resume = result.scalar_one_or_none()
        if not resume:
            raise NotFoundError(message="Resume not found")
        if resume.user_id != user_id:
            raise ForbiddenError(message="Not your resume")

        resume.is_primary = True
        await db.commit()
