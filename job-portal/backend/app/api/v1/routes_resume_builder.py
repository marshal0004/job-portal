import json
from fastapi import APIRouter, Depends, Query
from sqlalchemy import select, func, desc
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.session import get_db
from app.api.v1.deps import get_job_seeker, get_current_user
from app.models.user import User
from app.models.resume import Resume
from app.models.profile import JobSeekerProfile
from app.core.exceptions import NotFoundError, ForbiddenError, ValidationError

router = APIRouter(prefix="/resumes", tags=["Resume Builder"])


@router.get("")
async def list_my_resumes(
    user: User = Depends(get_job_seeker),
    db: AsyncSession = Depends(get_db),
):
    """List my resumes (job seekers only)."""
    result = await db.execute(
        select(Resume)
        .where(Resume.user_id == user.id)
        .order_by(desc(Resume.is_primary), desc(Resume.updated_at))
    )
    resumes = result.scalars().all()

    items = [_resume_to_dict(r) for r in resumes]
    return {"items": items, "total": len(items), "page": 1, "page_size": len(items), "pages": 1}


@router.get("/{resume_id}")
async def get_resume_detail(
    resume_id: int,
    user: User = Depends(get_job_seeker),
    db: AsyncSession = Depends(get_db),
):
    """Get resume detail (owner only)."""
    result = await db.execute(select(Resume).where(Resume.id == resume_id))
    resume = result.scalar_one_or_none()
    if not resume:
        raise NotFoundError(message="Resume not found")
    if resume.user_id != user.id:
        raise ForbiddenError(message="You can only view your own resumes")

    return _resume_to_dict(resume, include_content=True)


@router.post("", status_code=201)
async def create_resume(
    data: dict,
    user: User = Depends(get_job_seeker),
    db: AsyncSession = Depends(get_db),
):
    """Create a new resume (job seekers only)."""
    title = data.get("title", "").strip()
    if not title:
        raise ValidationError(message="Resume title is required")

    summary = data.get("summary")
    skills = _to_json_str(data.get("skills"))
    experience = _to_json_str(data.get("experience"))
    education = _to_json_str(data.get("education"))
    certifications = _to_json_str(data.get("certifications"))
    languages = _to_json_str(data.get("languages"))
    projects = _to_json_str(data.get("projects"))
    is_primary = data.get("is_primary", False)

    # If setting as primary, unset existing primary
    if is_primary:
        await _unset_primary(db, user.id)

    resume = Resume(
        user_id=user.id,
        title=title,
        summary=summary,
        skills=skills,
        experience=experience,
        education=education,
        certifications=certifications,
        languages=languages,
        projects=projects,
        is_primary=is_primary,
    )
    db.add(resume)
    await db.commit()
    await db.refresh(resume)

    return {"id": resume.id, "message": "Resume created successfully"}


@router.put("/{resume_id}")
async def update_resume(
    resume_id: int,
    data: dict,
    user: User = Depends(get_job_seeker),
    db: AsyncSession = Depends(get_db),
):
    """Update a resume (owner only)."""
    result = await db.execute(select(Resume).where(Resume.id == resume_id))
    resume = result.scalar_one_or_none()
    if not resume:
        raise NotFoundError(message="Resume not found")
    if resume.user_id != user.id:
        raise ForbiddenError(message="You can only update your own resumes")

    if "title" in data and data["title"].strip():
        resume.title = data["title"].strip()
    if "summary" in data:
        resume.summary = data["summary"]
    if "skills" in data:
        resume.skills = _to_json_str(data["skills"])
    if "experience" in data:
        resume.experience = _to_json_str(data["experience"])
    if "education" in data:
        resume.education = _to_json_str(data["education"])
    if "certifications" in data:
        resume.certifications = _to_json_str(data["certifications"])
    if "languages" in data:
        resume.languages = _to_json_str(data["languages"])
    if "projects" in data:
        resume.projects = _to_json_str(data["projects"])

    await db.commit()
    await db.refresh(resume)
    return {"id": resume.id, "message": "Resume updated successfully"}


@router.delete("/{resume_id}")
async def delete_resume(
    resume_id: int,
    user: User = Depends(get_job_seeker),
    db: AsyncSession = Depends(get_db),
):
    """Delete a resume (owner only)."""
    result = await db.execute(select(Resume).where(Resume.id == resume_id))
    resume = result.scalar_one_or_none()
    if not resume:
        raise NotFoundError(message="Resume not found")
    if resume.user_id != user.id:
        raise ForbiddenError(message="You can only delete your own resumes")

    was_primary = resume.is_primary
    await db.delete(resume)
    await db.commit()

    # If deleted resume was primary, set another as primary
    if was_primary:
        first_result = await db.execute(
            select(Resume)
            .where(Resume.user_id == user.id)
            .order_by(desc(Resume.updated_at))
            .limit(1)
        )
        first = first_result.scalar_one_or_none()
        if first:
            first.is_primary = True
            await db.commit()

    return {"message": "Resume deleted successfully"}


@router.post("/{resume_id}/ats-score")
async def calculate_ats_score(
    resume_id: int,
    user: User = Depends(get_job_seeker),
    db: AsyncSession = Depends(get_db),
):
    """Calculate ATS compatibility score for a resume (owner only)."""
    result = await db.execute(select(Resume).where(Resume.id == resume_id))
    resume = result.scalar_one_or_none()
    if not resume:
        raise NotFoundError(message="Resume not found")
    if resume.user_id != user.id:
        raise ForbiddenError(message="You can only score your own resumes")

    # Simple ATS scoring algorithm
    score = 0
    max_score = 100
    feedback = []

    # Check summary (10 pts)
    if resume.summary and len(resume.summary.strip()) > 50:
        score += 10
    else:
        feedback.append("Add a professional summary (50+ characters)")

    # Check skills (20 pts)
    skills = _from_json_str(resume.skills)
    if skills and len(skills) >= 5:
        score += 20
    elif skills and len(skills) > 0:
        score += 10
        feedback.append("Add more skills (aim for 5+)")
    else:
        feedback.append("Add skills section")

    # Check experience (25 pts)
    experience = _from_json_str(resume.experience)
    if experience and len(experience) >= 2:
        score += 25
    elif experience and len(experience) > 0:
        score += 15
        feedback.append("Add more work experience entries")
    else:
        feedback.append("Add work experience section")

    # Check education (15 pts)
    education = _from_json_str(resume.education)
    if education and len(education) >= 1:
        score += 15
    else:
        feedback.append("Add education section")

    # Check certifications (10 pts)
    certifications = _from_json_str(resume.certifications)
    if certifications and len(certifications) >= 1:
        score += 10
    else:
        feedback.append("Consider adding certifications")

    # Check projects (10 pts)
    projects = _from_json_str(resume.projects)
    if projects and len(projects) >= 1:
        score += 10
    else:
        feedback.append("Consider adding projects")

    # Check languages (5 pts)
    languages = _from_json_str(resume.languages)
    if languages and len(languages) >= 1:
        score += 5
    else:
        feedback.append("Consider adding languages")

    # Keyword density bonus (5 pts)
    if resume.summary and skills:
        score += 5

    score = min(score, max_score)

    # Save score
    resume.ats_score = score
    await db.commit()

    return {
        "score": score,
        "max_score": max_score,
        "feedback": feedback,
        "breakdown": {
            "summary": bool(resume.summary and len(resume.summary.strip()) > 50),
            "skills_count": len(skills) if skills else 0,
            "experience_count": len(experience) if experience else 0,
            "education_count": len(education) if education else 0,
            "certifications_count": len(certifications) if certifications else 0,
            "projects_count": len(projects) if projects else 0,
            "languages_count": len(languages) if languages else 0,
        },
    }


@router.put("/{resume_id}/set-primary")
async def set_primary_resume(
    resume_id: int,
    user: User = Depends(get_job_seeker),
    db: AsyncSession = Depends(get_db),
):
    """Set a resume as the primary resume (owner only)."""
    result = await db.execute(select(Resume).where(Resume.id == resume_id))
    resume = result.scalar_one_or_none()
    if not resume:
        raise NotFoundError(message="Resume not found")
    if resume.user_id != user.id:
        raise ForbiddenError(message="You can only modify your own resumes")

    # Unset existing primary
    await _unset_primary(db, user.id)

    # Set new primary
    resume.is_primary = True
    await db.commit()

    return {"id": resume.id, "message": "Primary resume set successfully"}


def _resume_to_dict(resume: Resume, include_content: bool = False) -> dict:
    base = {
        "id": resume.id,
        "user_id": resume.user_id,
        "title": resume.title,
        "is_primary": resume.is_primary,
        "ats_score": resume.ats_score,
        "created_at": resume.created_at.isoformat() if resume.created_at else None,
        "updated_at": resume.updated_at.isoformat() if resume.updated_at else None,
    }
    if include_content:
        base.update({
            "summary": resume.summary,
            "skills": _from_json_str(resume.skills),
            "experience": _from_json_str(resume.experience),
            "education": _from_json_str(resume.education),
            "certifications": _from_json_str(resume.certifications),
            "languages": _from_json_str(resume.languages),
            "projects": _from_json_str(resume.projects),
        })
    return base


def _to_json_str(value) -> str | None:
    """Convert a list/dict to JSON string for storage."""
    if value is None:
        return None
    if isinstance(value, str):
        return value
    return json.dumps(value)


def _from_json_str(value) -> list | dict | None:
    """Parse a JSON string back to Python object."""
    if value is None:
        return None
    if isinstance(value, (list, dict)):
        return value
    try:
        return json.loads(value)
    except (json.JSONDecodeError, TypeError):
        return None


async def _unset_primary(db: AsyncSession, user_id: int):
    """Unset all primary resumes for a user."""
    from sqlalchemy import update
    await db.execute(
        update(Resume).where(Resume.user_id == user_id, Resume.is_primary == True).values(is_primary=False)
    )
