import json
from fastapi import APIRouter, Depends, Query
from sqlalchemy import select, func, desc
from sqlalchemy.ext.asyncio import AsyncSession
from typing import Optional
from datetime import datetime, timezone

from app.db.session import get_db
from app.api.v1.deps import get_current_user
from app.models.user import User
from app.models.skill_assessment import SkillAssessment, AssessmentAttempt, AssessmentStatus
from app.models.assessment import Assessment, SkillAssessmentAttempt, AttemptStatus, SkillBadge
from app.core.exceptions import NotFoundError, ForbiddenError, ValidationError, ConflictError

router = APIRouter(prefix="/assessments", tags=["Skill Assessments"])


@router.get("")
async def list_assessments(
    category: Optional[str] = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
):
    """List available assessments (public, optional category filter)."""
    offset = (page - 1) * page_size

    query_filter = SkillAssessment.is_active == True
    if category:
        query_filter = SkillAssessment.category == category

    count_result = await db.execute(select(func.count(SkillAssessment.id)).where(query_filter))
    total = count_result.scalar() or 0

    result = await db.execute(
        select(SkillAssessment)
        .where(query_filter)
        .order_by(SkillAssessment.category, SkillAssessment.name)
        .offset(offset)
        .limit(page_size)
    )
    assessments = result.scalars().all()

    items = []
    for a in assessments:
        items.append({
            "id": a.id,
            "name": a.name,
            "title": a.name,
            "description": a.description,
            "category": a.category,
            "difficulty": a.difficulty,
            "passing_score": a.passing_score,
            "time_limit_minutes": a.time_limit_minutes,
            "question_count": len(json.loads(a.questions)) if a.questions else 0,
        })

    pages = (total + page_size - 1) // page_size if total > 0 else 0
    return {"items": items, "total": total, "page": page, "page_size": page_size, "pages": pages}


@router.get("/{assessment_id}")
async def get_assessment_detail(
    assessment_id: int,
    db: AsyncSession = Depends(get_db),
):
    """Get assessment detail (public, questions without answers)."""
    result = await db.execute(select(SkillAssessment).where(SkillAssessment.id == assessment_id))
    assessment = result.scalar_one_or_none()
    if not assessment:
        raise NotFoundError(message="Assessment not found")

    # Parse questions but strip correct answers
    questions = []
    try:
        raw_questions = json.loads(assessment.questions) if assessment.questions else []
        for i, q in enumerate(raw_questions):
            question = {
                "id": i,
                "q": q.get("q"),
                "options": q.get("options"),
            }
            questions.append(question)
    except (json.JSONDecodeError, TypeError):
        questions = []

    return {
        "id": assessment.id,
        "name": assessment.name,
        "title": assessment.name,
        "description": assessment.description,
        "category": assessment.category,
        "difficulty": assessment.difficulty,
        "passing_score": assessment.passing_score,
        "time_limit_minutes": assessment.time_limit_minutes,
        "questions": questions,
    }


@router.post("/{assessment_id}/start", status_code=201)
async def start_attempt(
    assessment_id: int,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Start an assessment attempt."""
    result = await db.execute(select(SkillAssessment).where(SkillAssessment.id == assessment_id))
    assessment = result.scalar_one_or_none()
    if not assessment:
        raise NotFoundError(message="Assessment not found")
    if not assessment.is_active:
        raise ValidationError(message="Assessment is not currently active")

    # Check for existing in-progress attempt
    existing = await db.execute(
        select(AssessmentAttempt).where(
            AssessmentAttempt.assessment_id == assessment_id,
            AssessmentAttempt.user_id == user.id,
            AssessmentAttempt.status == AssessmentStatus.IN_PROGRESS,
        )
    )
    if existing.scalar_one_or_none():
        raise ConflictError(message="You already have an in-progress attempt for this assessment")

    attempt = AssessmentAttempt(
        assessment_id=assessment_id,
        user_id=user.id,
        status=AssessmentStatus.IN_PROGRESS,
        started_at=datetime.now(timezone.utc),
    )
    db.add(attempt)
    await db.commit()
    await db.refresh(attempt)

    # Return questions without answers
    questions = []
    try:
        raw_questions = json.loads(assessment.questions) if assessment.questions else []
        for i, q in enumerate(raw_questions):
            questions.append({
                "id": i,
                "q": q.get("q"),
                "options": q.get("options"),
            })
    except (json.JSONDecodeError, TypeError):
        questions = []

    return {
        "attempt_id": attempt.id,
        "assessment_id": assessment_id,
        "questions": questions,
        "time_limit_minutes": assessment.time_limit_minutes,
        "started_at": attempt.started_at.isoformat() if attempt.started_at else None,
    }


@router.post("/attempts/{attempt_id}/submit")
async def submit_attempt(
    attempt_id: int,
    data: dict,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Submit answers for an assessment attempt."""
    result = await db.execute(
        select(AssessmentAttempt).where(AssessmentAttempt.id == attempt_id)
    )
    attempt = result.scalar_one_or_none()
    if not attempt:
        raise NotFoundError(message="Attempt not found")
    if attempt.user_id != user.id:
        raise ForbiddenError(message="Not your attempt")
    if attempt.status != AssessmentStatus.IN_PROGRESS:
        raise ValidationError(message="Attempt is not in progress")

    # Get the assessment
    assessment_result = await db.execute(
        select(SkillAssessment).where(SkillAssessment.id == attempt.assessment_id)
    )
    assessment = assessment_result.scalar_one_or_none()
    if not assessment:
        raise NotFoundError(message="Assessment not found")

    # Calculate score
    answers = data.get("answers", [])
    correct_count = 0
    total_questions = 0

    try:
        questions = json.loads(assessment.questions) if assessment.questions else []
        total_questions = len(questions)

        # Build answer map - answers is array of selected option indices
        for i, q in enumerate(questions):
            correct = q.get("correct")
            if i < len(answers) and answers[i] == correct:
                correct_count += 1
    except (json.JSONDecodeError, TypeError):
        pass

    score = int((correct_count / total_questions) * 100) if total_questions > 0 else 0

    # Update attempt
    attempt.answers = json.dumps(answers)
    attempt.score = score
    attempt.status = AssessmentStatus.COMPLETED
    attempt.completed_at = datetime.now(timezone.utc)
    
    # Increment assessment attempts count
    assessment.attempts_count = (assessment.attempts_count or 0) + 1
    
    await db.commit()

    passed = score >= assessment.passing_score
    badge = None
    if passed:
        existing_badge = await db.execute(
            select(SkillBadge).where(
                SkillBadge.user_id == user.id,
                SkillBadge.skill_name == assessment.name,
            )
        )
        existing = existing_badge.scalar_one_or_none()
        if existing:
            if score > existing.score:
                existing.score = score
                existing.assessment_id = assessment.id
                existing.earned_at = datetime.now(timezone.utc)
                await db.commit()
                badge = {"id": existing.id, "skill_name": existing.skill_name, "score": existing.score}
        else:
            new_badge = SkillBadge(
                user_id=user.id,
                skill_name=assessment.name,
                assessment_id=assessment.id,
                score=score,
            )
            db.add(new_badge)
            await db.commit()
            badge = {"skill_name": assessment.name, "score": score}

    return {
        "attempt_id": attempt.id,
        "score": score,
        "correct_count": correct_count,
        "total_questions": total_questions,
        "passing_score": assessment.passing_score,
        "passed": passed,
        "badge": badge,
    }


@router.get("/my-attempts")
async def get_my_attempts(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Get my assessment attempts."""
    offset = (page - 1) * page_size

    count_result = await db.execute(
        select(func.count(AssessmentAttempt.id)).where(AssessmentAttempt.user_id == user.id)
    )
    total = count_result.scalar() or 0

    result = await db.execute(
        select(AssessmentAttempt)
        .where(AssessmentAttempt.user_id == user.id)
        .order_by(desc(AssessmentAttempt.started_at))
        .offset(offset)
        .limit(page_size)
    )
    attempts = result.scalars().all()

    items = []
    for a in attempts:
        assessment_result = await db.execute(select(SkillAssessment).where(SkillAssessment.id == a.assessment_id))
        assessment_obj = assessment_result.scalar_one_or_none()
        items.append({
            "id": a.id,
            "assessment_id": a.assessment_id,
            "assessment_name": assessment_obj.name if assessment_obj else None,
            "category": assessment_obj.category if assessment_obj else None,
            "status": a.status.value if hasattr(a.status, "value") else a.status,
            "score": a.score,
            "started_at": a.started_at.isoformat() if a.started_at else None,
            "completed_at": a.completed_at.isoformat() if a.completed_at else None,
        })

    pages = (total + page_size - 1) // page_size if total > 0 else 0
    return {"items": items, "total": total, "page": page, "page_size": page_size, "pages": pages}


@router.get("/my-badges")
async def get_my_badges(
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Get my earned skill badges."""
    result = await db.execute(
        select(SkillBadge)
        .where(SkillBadge.user_id == user.id)
        .order_by(desc(SkillBadge.earned_at))
    )
    badges = result.scalars().all()

    items = []
    for b in badges:
        items.append({
            "id": b.id,
            "skill_name": b.skill_name,
            "score": b.score,
            "earned_at": b.earned_at.isoformat() if b.earned_at else None,
        })

    return {"items": items, "total": len(items)}
