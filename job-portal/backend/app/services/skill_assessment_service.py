import json
from typing import List, Tuple, Optional
from datetime import datetime, timezone

from sqlalchemy import select, func, and_
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.skill_assessment import SkillAssessment, AssessmentStatus, AssessmentAttempt
from app.models.user import User
from app.models.profile import JobSeekerProfile
from app.core.exceptions import NotFoundError, ForbiddenError, ConflictError, ValidationError


class SkillAssessmentService:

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
    async def get_assessments(
        db: AsyncSession,
        category: Optional[str] = None,
        page: int = 1,
        page_size: int = 20,
    ) -> Tuple[List[dict], int]:
        """Get active assessments, optionally filtered by category."""
        query = select(SkillAssessment).where(SkillAssessment.is_active == True)

        if category:
            query = query.where(SkillAssessment.category == category)

        count_query = select(func.count()).select_from(query.subquery())
        total = await db.scalar(count_query)

        offset = (page - 1) * page_size
        query = query.order_by(SkillAssessment.created_at.desc()).offset(offset).limit(page_size)
        result = await db.execute(query)
        assessments = list(result.scalars().all())

        items = []
        for assessment in assessments:
            # Parse questions to get count
            questions = SkillAssessmentService._parse_json_field(assessment.questions)

            items.append({
                "id": assessment.id,
                "name": assessment.name,
                "description": assessment.description,
                "category": assessment.category,
                "difficulty": assessment.difficulty,
                "passing_score": assessment.passing_score,
                "time_limit_minutes": assessment.time_limit_minutes,
                "questions_count": len(questions),
                "attempts_count": assessment.attempts_count,
                "created_at": assessment.created_at.isoformat() if assessment.created_at else None,
            })

        return items, total or 0

    @staticmethod
    async def get_assessment(db: AsyncSession, assessment_id: int) -> dict:
        """Get assessment detail with questions (without correct answers)."""
        result = await db.execute(
            select(SkillAssessment).where(SkillAssessment.id == assessment_id)
        )
        assessment = result.scalar_one_or_none()
        if not assessment:
            raise NotFoundError(message="Assessment not found")

        # Parse questions and strip correct answers for security
        questions_raw = SkillAssessmentService._parse_json_field(assessment.questions)
        questions_safe = []
        for i, q in enumerate(questions_raw):
            if isinstance(q, dict):
                safe_q = {
                    "id": q.get("id", i + 1),
                    "question_text": q.get("question_text", q.get("question", "")),
                    "options": q.get("options", []),
                    "points": q.get("points", 1),
                    "order": q.get("order", i + 1),
                }
                questions_safe.append(safe_q)
            else:
                questions_safe.append({
                    "id": i + 1,
                    "question_text": str(q),
                    "options": [],
                    "points": 1,
                    "order": i + 1,
                })

        return {
            "id": assessment.id,
            "name": assessment.name,
            "description": assessment.description,
            "category": assessment.category,
            "difficulty": assessment.difficulty,
            "passing_score": assessment.passing_score,
            "time_limit_minutes": assessment.time_limit_minutes,
            "questions_count": len(questions_raw),
            "questions": questions_safe,
            "created_at": assessment.created_at.isoformat() if assessment.created_at else None,
        }

    @staticmethod
    async def start_attempt(
        db: AsyncSession,
        assessment_id: int,
        user_id: int,
    ) -> AssessmentAttempt:
        """Start an assessment attempt."""
        result = await db.execute(
            select(SkillAssessment).where(
                SkillAssessment.id == assessment_id,
                SkillAssessment.is_active == True,
            )
        )
        assessment = result.scalar_one_or_none()
        if not assessment:
            raise NotFoundError(message="Assessment not found")

        # Check for existing in-progress attempt
        existing = await db.execute(
            select(AssessmentAttempt).where(
                and_(
                    AssessmentAttempt.assessment_id == assessment_id,
                    AssessmentAttempt.user_id == user_id,
                    AssessmentAttempt.status == AssessmentStatus.IN_PROGRESS,
                )
            )
        )
        if existing.scalar_one_or_none():
            raise ConflictError(message="You already have an in-progress attempt for this assessment")

        attempt = AssessmentAttempt(
            assessment_id=assessment_id,
            user_id=user_id,
            status=AssessmentStatus.IN_PROGRESS,
            started_at=datetime.now(timezone.utc),
        )
        db.add(attempt)

        # Increment attempts count on assessment
        assessment.attempts_count += 1

        await db.commit()
        await db.refresh(attempt)
        return attempt

    @staticmethod
    async def submit_attempt(
        db: AsyncSession,
        attempt_id: int,
        user_id: int,
        answers: dict,
    ) -> AssessmentAttempt:
        """Submit an attempt and auto-grade it."""
        result = await db.execute(
            select(AssessmentAttempt).where(AssessmentAttempt.id == attempt_id)
        )
        attempt = result.scalar_one_or_none()
        if not attempt:
            raise NotFoundError(message="Attempt not found")
        if attempt.user_id != user_id:
            raise ForbiddenError(message="Not your attempt")
        if attempt.status != AssessmentStatus.IN_PROGRESS:
            raise ConflictError(message="Attempt is not in progress")

        # Get assessment with questions
        assessment_result = await db.execute(
            select(SkillAssessment).where(SkillAssessment.id == attempt.assessment_id)
        )
        assessment = assessment_result.scalar_one_or_none()
        if not assessment:
            raise NotFoundError(message="Assessment not found")

        # Parse questions for grading
        questions = SkillAssessmentService._parse_json_field(assessment.questions)

        # Auto-grade
        score = 0
        max_score = len(questions)  # Each question is 1 point by default

        for i, q in enumerate(questions):
            if isinstance(q, dict):
                q_points = q.get("points", 1)
                correct_answer = q.get("correct_answer") or q.get("correct")
                q_id = q.get("id", i + 1)
            else:
                q_points = 1
                correct_answer = None
                q_id = i + 1

            # Check answer
            user_answer = answers.get(str(q_id)) or answers.get(q_id) or answers.get(str(i)) or answers.get(i)
            if user_answer is not None and correct_answer is not None:
                if str(user_answer).strip().lower() == str(correct_answer).strip().lower():
                    score += q_points

            max_score = max(max_score, i + 1)

        # Recalculate max_score based on question points
        max_score = sum(
            q.get("points", 1) if isinstance(q, dict) else 1
            for q in questions
        ) if questions else 1

        attempt.answers = json.dumps(answers) if isinstance(answers, dict) else answers
        attempt.score = score
        attempt.status = AssessmentStatus.COMPLETED
        attempt.completed_at = datetime.now(timezone.utc)

        await db.commit()
        await db.refresh(attempt)
        return attempt

    @staticmethod
    async def get_user_attempts(
        db: AsyncSession,
        user_id: int,
        page: int = 1,
        page_size: int = 20,
    ) -> Tuple[List[dict], int]:
        """Get all attempts for a user."""
        query = select(AssessmentAttempt).where(AssessmentAttempt.user_id == user_id)

        count_query = select(func.count()).select_from(query.subquery())
        total = await db.scalar(count_query)

        offset = (page - 1) * page_size
        query = query.order_by(AssessmentAttempt.created_at.desc()).offset(offset).limit(page_size)
        result = await db.execute(query)
        attempts = list(result.scalars().all())

        items = []
        for attempt in attempts:
            # Get assessment name
            assessment_result = await db.execute(
                select(SkillAssessment).where(SkillAssessment.id == attempt.assessment_id)
            )
            assessment = assessment_result.scalar_one_or_none()

            # Parse questions for max_score
            questions = SkillAssessmentService._parse_json_field(assessment.questions) if assessment else []
            max_score = sum(
                q.get("points", 1) if isinstance(q, dict) else 1
                for q in questions
            ) if questions else 0

            score_pct = 0
            if attempt.score is not None and max_score and max_score > 0:
                score_pct = round((attempt.score / max_score) * 100)

            passed = False
            if assessment and attempt.score is not None and max_score:
                passed = score_pct >= assessment.passing_score

            items.append({
                "id": attempt.id,
                "assessment_id": attempt.assessment_id,
                "assessment_name": assessment.name if assessment else "Unknown",
                "assessment_category": assessment.category if assessment else None,
                "status": attempt.status.value if hasattr(attempt.status, "value") else attempt.status,
                "score": attempt.score,
                "max_score": max_score,
                "score_percentage": score_pct,
                "passed": passed,
                "passing_score": assessment.passing_score if assessment else None,
                "started_at": attempt.started_at.isoformat() if attempt.started_at else None,
                "completed_at": attempt.completed_at.isoformat() if attempt.completed_at else None,
            })

        return items, total or 0

    @staticmethod
    async def get_user_badges(db: AsyncSession, user_id: int) -> List[dict]:
        """Get skills where user scored >= passing_score (badges)."""
        # Get all completed attempts
        result = await db.execute(
            select(AssessmentAttempt).where(
                and_(
                    AssessmentAttempt.user_id == user_id,
                    AssessmentAttempt.status == AssessmentStatus.COMPLETED,
                )
            )
        )
        attempts = list(result.scalars().all())

        badges = []
        for attempt in attempts:
            if attempt.score is None:
                continue

            assessment_result = await db.execute(
                select(SkillAssessment).where(SkillAssessment.id == attempt.assessment_id)
            )
            assessment = assessment_result.scalar_one_or_none()
            if not assessment:
                continue

            # Parse questions for max_score
            questions = SkillAssessmentService._parse_json_field(assessment.questions)
            max_score = sum(
                q.get("points", 1) if isinstance(q, dict) else 1
                for q in questions
            ) if questions else 0

            if max_score == 0:
                continue

            score_pct = round((attempt.score / max_score) * 100)

            if score_pct >= assessment.passing_score:
                badges.append({
                    "assessment_id": assessment.id,
                    "assessment_name": assessment.name,
                    "category": assessment.category,
                    "difficulty": assessment.difficulty,
                    "score": attempt.score,
                    "max_score": max_score,
                    "score_percentage": score_pct,
                    "passing_score": assessment.passing_score,
                    "completed_at": attempt.completed_at.isoformat() if attempt.completed_at else None,
                })

        return badges
