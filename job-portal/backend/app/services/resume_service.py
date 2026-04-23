import json
from typing import List, Optional

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.profile import JobSeekerProfile
from app.core.exceptions import NotFoundError


class ResumeService:

    @staticmethod
    def _analyze_resume(profile: JobSeekerProfile) -> dict:
        """Analyze a job seeker profile and return a resume score."""
        score = 0
        breakdown = {}
        suggestions = []

        # Contact Info (10 pts) - check for full_name, location, email implied
        contact_score = 0
        if profile.full_name:
            contact_score += 3
        if profile.location:
            contact_score += 2
        if profile.linkedin_url:
            contact_score += 2
        if profile.portfolio_url:
            contact_score += 2
        if profile.github_url:
            contact_score += 1
        score += contact_score
        breakdown["contact_info"] = {"score": contact_score, "max": 10}
        if contact_score < 7:
            suggestions.append("Add more contact information: LinkedIn, portfolio URL, or GitHub profile")

        # Summary/Headline (15 pts)
        summary_score = 0
        if profile.headline:
            summary_score += 7
        if profile.bio:
            summary_score += 8
        score += summary_score
        breakdown["summary"] = {"score": summary_score, "max": 15}
        if summary_score < 10:
            if not profile.headline:
                suggestions.append("Add a professional headline to make your profile stand out")
            if not profile.bio:
                suggestions.append("Write a compelling bio/summary that highlights your key strengths")

        # Experience (25 pts)
        exp_score = 0
        exp_list = []
        if profile.experience:
            try:
                exp_list = json.loads(profile.experience) if isinstance(profile.experience, str) else profile.experience
            except (json.JSONDecodeError, TypeError):
                exp_list = []

        if isinstance(exp_list, list) and len(exp_list) > 0:
            exp_count = len(exp_list)
            if exp_count >= 3:
                exp_score += 15
            elif exp_count >= 2:
                exp_score += 12
            elif exp_count >= 1:
                exp_score += 8

            # Check for descriptions in experience
            has_descriptions = any(
                isinstance(exp, dict) and exp.get("description") for exp in exp_list
            )
            if has_descriptions:
                exp_score += 10
            else:
                suggestions.append("Add detailed descriptions to your work experience entries")
        else:
            suggestions.append("Add your work experience to strengthen your resume")

        score += exp_score
        breakdown["experience"] = {"score": exp_score, "max": 25}

        # Education (15 pts)
        edu_score = 0
        edu_list = []
        if profile.education:
            try:
                edu_list = json.loads(profile.education) if isinstance(profile.education, str) else profile.education
            except (json.JSONDecodeError, TypeError):
                edu_list = []

        if isinstance(edu_list, list) and len(edu_list) > 0:
            edu_score += 10
            has_details = any(
                isinstance(edu, dict) and (edu.get("degree") or edu.get("field")) for edu in edu_list
            )
            if has_details:
                edu_score += 5
            else:
                suggestions.append("Add degree and field details to your education entries")
        else:
            suggestions.append("Add your educational background")

        score += edu_score
        breakdown["education"] = {"score": edu_score, "max": 15}

        # Skills (20 pts)
        skills_score = 0
        skills_list = []
        if profile.skills:
            try:
                skills_list = json.loads(profile.skills) if isinstance(profile.skills, str) else profile.skills
            except (json.JSONDecodeError, TypeError):
                skills_list = []

        if isinstance(skills_list, list) and len(skills_list) > 0:
            skill_count = len(skills_list)
            if skill_count >= 8:
                skills_score += 15
            elif skill_count >= 5:
                skills_score += 12
            elif skill_count >= 3:
                skills_score += 8
            else:
                skills_score += 4
            # Diverse skills bonus
            if skill_count >= 5:
                skills_score += 5
        else:
            suggestions.append("Add relevant skills to help employers find your profile")

        score += skills_score
        breakdown["skills"] = {"score": skills_score, "max": 20}

        # Resume File (15 pts)
        resume_score = 0
        if profile.resume_url:
            resume_score += 10
        else:
            suggestions.append("Upload your resume file for employers to review")

        # Completeness bonus
        if profile.profile_complete_pct >= 80:
            resume_score += 5
        elif profile.profile_complete_pct >= 50:
            resume_score += 3

        score += resume_score
        breakdown["resume_file"] = {"score": resume_score, "max": 15}

        # Cap at 100
        score = min(score, 100)

        return {
            "overall_score": score,
            "breakdown": breakdown,
            "suggestions": suggestions[:8],
        }

    @staticmethod
    async def score_resume(db: AsyncSession, user_id: int) -> dict:
        """Score a user's resume/profile."""
        result = await db.execute(
            select(JobSeekerProfile).where(JobSeekerProfile.user_id == user_id)
        )
        profile = result.scalar_one_or_none()
        if not profile:
            raise NotFoundError(message="Job seeker profile not found")

        return ResumeService._analyze_resume(profile)

    @staticmethod
    async def get_resume_suggestions(db: AsyncSession, user_id: int) -> List[str]:
        """Get resume improvement suggestions."""
        result = await db.execute(
            select(JobSeekerProfile).where(JobSeekerProfile.user_id == user_id)
        )
        profile = result.scalar_one_or_none()
        if not profile:
            raise NotFoundError(message="Job seeker profile not found")

        analysis = ResumeService._analyze_resume(profile)
        return analysis["suggestions"]
