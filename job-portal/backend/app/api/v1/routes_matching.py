import json
from fastapi import APIRouter, Depends, Query
from sqlalchemy import select, func, desc
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.session import get_db
from app.api.v1.deps import get_job_seeker
from app.models.user import User
from app.models.profile import JobSeekerProfile
from app.models.job import Job, JobStatus
from app.models.application import Application, ApplicationStatus
from app.models.connection import Connection, ConnectionStatus
from app.core.exceptions import NotFoundError

router = APIRouter(prefix="/matching", tags=["AI Job Matching"])


@router.get("/jobs")
async def get_matched_jobs(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    user: User = Depends(get_job_seeker),
    db: AsyncSession = Depends(get_db),
):
    """Get AI-matched jobs for the current user (job seekers only)."""
    offset = (page - 1) * page_size

    # Get seeker profile
    profile_result = await db.execute(
        select(JobSeekerProfile).where(JobSeekerProfile.user_id == user.id)
    )
    profile = profile_result.scalar_one_or_none()
    if not profile:
        return {"items": [], "total": 0, "page": page, "page_size": page_size, "pages": 0}

    # Parse profile data
    seeker_skills = set()
    if profile.skills:
        try:
            skills = json.loads(profile.skills) if isinstance(profile.skills, str) else profile.skills
            seeker_skills = {s.lower().strip() for s in skills if isinstance(s, str)}
        except (json.JSONDecodeError, TypeError):
            pass

    # Get published jobs
    jobs_result = await db.execute(
        select(Job).where(Job.status == JobStatus.PUBLISHED)
    )
    all_jobs = jobs_result.scalars().all()

    # Get jobs already applied to
    applied_result = await db.execute(
        select(Application.job_id).where(Application.seeker_id == user.id)
    )
    applied_ids = {row[0] for row in applied_result.all()}

    # Score each job
    scored_jobs = []
    for job in all_jobs:
        if job.id in applied_ids:
            continue

        score = 0
        match_details = {}

        # Skills overlap (0-50 pts)
        job_skills = set()
        if job.required_skills:
            try:
                skills = json.loads(job.required_skills) if isinstance(job.required_skills, str) else job.required_skills
                job_skills = {s.lower().strip() for s in skills if isinstance(s, str)}
            except (json.JSONDecodeError, TypeError):
                pass

        if seeker_skills and job_skills:
            overlap = seeker_skills & job_skills
            skill_score = int((len(overlap) / len(job_skills)) * 50) if job_skills else 0
            score += skill_score
            match_details["skill_overlap"] = len(overlap)
            match_details["skill_total"] = len(job_skills)
            match_details["matched_skills"] = list(overlap)
        else:
            match_details["skill_overlap"] = 0

        # Location match (0-15 pts)
        if profile.location and job.location:
            loc_lower = profile.location.lower()
            job_loc_lower = job.location.lower()
            if loc_lower == job_loc_lower:
                score += 15
                match_details["location_match"] = "exact"
            elif any(part in job_loc_lower for part in loc_lower.split(",")):
                score += 10
                match_details["location_match"] = "partial"
            else:
                match_details["location_match"] = "none"
        elif job.remote_flag:
            score += 10
            match_details["location_match"] = "remote"
        else:
            match_details["location_match"] = "unknown"

        # Salary match (0-20 pts)
        if profile.preferred_salary_min and job.salary_max:
            if job.salary_max >= profile.preferred_salary_min:
                score += 20
                match_details["salary_match"] = "above_min"
            elif job.salary_max >= profile.preferred_salary_min * 0.8:
                score += 10
                match_details["salary_match"] = "near_min"
            else:
                match_details["salary_match"] = "below_min"
        else:
            match_details["salary_match"] = "unknown"

        # Work model preference (0-10 pts)
        if profile.willing_to_relocate and job.work_model:
            score += 5
        match_details["work_model"] = job.work_model.value if hasattr(job.work_model, "value") else job.work_model

        # Recency bonus (0-5 pts)
        if job.published_at:
            from datetime import datetime, timezone
            days_old = (datetime.now(timezone.utc) - job.published_at).days
            if days_old <= 3:
                score += 5
            elif days_old <= 7:
                score += 3
            elif days_old <= 14:
                score += 1

        scored_jobs.append((job, score, match_details))

    # Sort by score descending
    scored_jobs.sort(key=lambda x: x[1], reverse=True)

    total = len(scored_jobs)
    paged = scored_jobs[offset : offset + page_size]

    items = []
    for job, score, details in paged:
        items.append({
            "id": job.id,
            "title": job.title,
            "location": job.location,
            "employment_type": job.employment_type.value if hasattr(job.employment_type, "value") else job.employment_type,
            "work_model": job.work_model.value if hasattr(job.work_model, "value") else job.work_model,
            "salary_min": job.salary_min,
            "salary_max": job.salary_max,
            "salary_currency": job.salary_currency,
            "remote_flag": job.remote_flag,
            "required_skills": job.required_skills,
            "published_at": job.published_at.isoformat() if job.published_at else None,
            "match_score": score,
            "match_details": details,
        })

    pages = (total + page_size - 1) // page_size if total > 0 else 0
    return {"items": items, "total": total, "page": page, "page_size": page_size, "pages": pages}


@router.get("/insights")
async def get_match_insights(
    user: User = Depends(get_job_seeker),
    db: AsyncSession = Depends(get_db),
):
    """Get match insights for the current user (job seekers only)."""
    # Get seeker profile
    profile_result = await db.execute(
        select(JobSeekerProfile).where(JobSeekerProfile.user_id == user.id)
    )
    profile = profile_result.scalar_one_or_none()

    # Parse skills
    seeker_skills = set()
    if profile and profile.skills:
        try:
            skills = json.loads(profile.skills) if isinstance(profile.skills, str) else profile.skills
            seeker_skills = {s.lower().strip() for s in skills if isinstance(s, str)}
        except (json.JSONDecodeError, TypeError):
            pass

    # Get all published jobs
    jobs_result = await db.execute(
        select(Job).where(Job.status == JobStatus.PUBLISHED)
    )
    all_jobs = jobs_result.scalars().all()

    # Analyze market demand for skills
    skill_demand = {}
    for job in all_jobs:
        if job.required_skills:
            try:
                skills = json.loads(job.required_skills) if isinstance(job.required_skills, str) else job.required_skills
                for s in skills:
                    s_lower = s.lower().strip()
                    skill_demand[s_lower] = skill_demand.get(s_lower, 0) + 1
            except (json.JSONDecodeError, TypeError):
                pass

    # Top in-demand skills
    top_demanded = sorted(skill_demand.items(), key=lambda x: x[1], reverse=True)[:20]

    # Skills the user has that are in demand
    skills_in_demand = {s: skill_demand[s] for s in seeker_skills if s in skill_demand}

    # Skills in demand that the user lacks
    missing_skills = {s: count for s, count in top_demanded if s not in seeker_skills}

    # Profile completeness
    completeness = 0
    if profile:
        completeness = profile.profile_complete_pct or 0

    return {
        "profile_completeness": completeness,
        "total_skills": len(seeker_skills),
        "skills_in_demand": skills_in_demand,
        "missing_high_demand_skills": dict(list(missing_skills.items())[:10]),
        "top_demanded_skills": [{"skill": s, "job_count": c} for s, c in top_demanded],
        "total_published_jobs": len(all_jobs),
        "recommendations": _generate_recommendations(seeker_skills, missing_skills, completeness),
    }


@router.get("/jobs/{job_id}/fit")
async def get_job_fit_score(
    job_id: int,
    user: User = Depends(get_job_seeker),
    db: AsyncSession = Depends(get_db),
):
    """Get detailed fit score for a specific job (job seekers only)."""
    # Get job
    job_result = await db.execute(select(Job).where(Job.id == job_id))
    job = job_result.scalar_one_or_none()
    if not job:
        raise NotFoundError(message="Job not found")

    # Get seeker profile
    profile_result = await db.execute(
        select(JobSeekerProfile).where(JobSeekerProfile.user_id == user.id)
    )
    profile = profile_result.scalar_one_or_none()

    # Parse skills
    seeker_skills = set()
    if profile and profile.skills:
        try:
            skills = json.loads(profile.skills) if isinstance(profile.skills, str) else profile.skills
            seeker_skills = {s.lower().strip() for s in skills if isinstance(s, str)}
        except (json.JSONDecodeError, TypeError):
            pass

    job_skills = set()
    if job.required_skills:
        try:
            skills = json.loads(job.required_skills) if isinstance(job.required_skills, str) else job.required_skills
            job_skills = {s.lower().strip() for s in skills if isinstance(s, str)}
        except (json.JSONDecodeError, TypeError):
            pass

    # Calculate fit breakdown
    matched_skills = seeker_skills & job_skills
    missing_skills = job_skills - seeker_skills
    extra_skills = seeker_skills - job_skills

    skill_fit_pct = int((len(matched_skills) / len(job_skills)) * 100) if job_skills else 0

    # Overall fit score (weighted)
    overall_score = skill_fit_pct  # Simplified - primarily based on skills

    # Location fit
    location_fit = "unknown"
    if profile and profile.location and job.location:
        if profile.location.lower() == job.location.lower():
            location_fit = "exact"
        elif job.remote_flag:
            location_fit = "remote_available"
        else:
            location_fit = "different"

    # Salary fit
    salary_fit = "unknown"
    if profile and profile.preferred_salary_min and job.salary_max:
        if job.salary_max >= profile.preferred_salary_min:
            salary_fit = "meets_expectations"
        elif job.salary_max >= profile.preferred_salary_min * 0.8:
            salary_fit = "near_expectations"
        else:
            salary_fit = "below_expectations"

    return {
        "job_id": job.id,
        "job_title": job.title,
        "overall_fit_score": overall_score,
        "breakdown": {
            "skill_fit": {
                "score": skill_fit_pct,
                "matched": list(matched_skills),
                "missing": list(missing_skills),
                "extra": list(extra_skills),
                "total_required": len(job_skills),
                "total_matched": len(matched_skills),
            },
            "location_fit": location_fit,
            "salary_fit": salary_fit,
        },
        "recommendations": [
            f"Add these skills to your profile: {', '.join(list(missing_skills)[:5])}" if missing_skills else "Your skills match well with this job",
            "Update your location preference" if location_fit == "different" else "Location is a good match",
        ],
    }


def _generate_recommendations(seeker_skills: set, missing_skills: dict, completeness: int) -> list:
    """Generate actionable recommendations for the user."""
    recs = []
    if completeness < 50:
        recs.append("Complete your profile to improve match accuracy")
    if completeness < 80:
        recs.append("Add more details to your profile for better job matching")

    if len(seeker_skills) < 5:
        recs.append("Add more skills to your profile (aim for 5+)")

    if missing_skills:
        top_missing = list(missing_skills.keys())[:3]
        recs.append(f"Consider learning these in-demand skills: {', '.join(top_missing)}")

    if not recs:
        recs.append("Your profile is well-optimized for job matching!")

    return recs
