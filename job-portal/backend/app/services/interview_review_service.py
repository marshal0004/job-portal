import json
from typing import List, Tuple, Optional
from datetime import datetime, timezone

from sqlalchemy import select, func, and_
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.interview_review import InterviewReview
from app.models.user import User
from app.models.profile import JobSeekerProfile, EmployerProfile
from app.core.exceptions import NotFoundError, ForbiddenError, ConflictError


class InterviewReviewService:

    @staticmethod
    async def create_review(db: AsyncSession, reviewer_id: int, data: dict) -> InterviewReview:
        """Create a new interview review. Only job seekers can review."""
        result = await db.execute(
            select(User).where(User.id == data["employer_id"], User.is_active == True)
        )
        employer = result.scalar_one_or_none()
        if not employer:
            raise NotFoundError(message="Employer not found")

        existing = await db.execute(
            select(InterviewReview).where(
                InterviewReview.employer_id == data["employer_id"],
                InterviewReview.reviewer_id == reviewer_id,
            )
        )
        if existing.scalar_one_or_none():
            raise ConflictError(message="You have already submitted an interview review for this company")

        review = InterviewReview(
            employer_id=data["employer_id"],
            reviewer_id=reviewer_id,
            rating=data["rating"],
            title=data["title"],
            review_text=data["review_text"],
            interview_rounds=data.get("interview_rounds"),
            interview_duration=data.get("interview_duration"),
            difficulty=data.get("difficulty"),
            interview_result=data.get("interview_result"),
            job_title=data["job_title"],
            interview_questions=data.get("interview_questions"),
            tips=data.get("tips"),
            is_approved=False,
        )
        db.add(review)
        await db.commit()
        await db.refresh(review)
        return review

    @staticmethod
    async def get_review_by_id(db: AsyncSession, review_id: int) -> Optional[InterviewReview]:
        result = await db.execute(select(InterviewReview).where(InterviewReview.id == review_id))
        return result.scalar_one_or_none()

    @staticmethod
    async def get_review_detail(db: AsyncSession, review_id: int) -> dict:
        review = await InterviewReviewService.get_review_by_id(db, review_id)
        if not review:
            raise NotFoundError(message="Interview review not found")

        profile_result = await db.execute(
            select(JobSeekerProfile).where(JobSeekerProfile.user_id == review.reviewer_id)
        )
        profile = profile_result.scalar_one_or_none()

        return {
            "id": review.id,
            "employer_id": review.employer_id,
            "reviewer_id": review.reviewer_id,
            "rating": review.rating,
            "title": review.title,
            "review_text": review.review_text,
            "interview_rounds": review.interview_rounds,
            "interview_duration": review.interview_duration,
            "difficulty": review.difficulty,
            "interview_result": review.interview_result,
            "job_title": review.job_title,
            "interview_questions": review.interview_questions,
            "tips": review.tips,
            "is_approved": review.is_approved,
            "created_at": review.created_at.isoformat() if review.created_at else None,
            "updated_at": review.updated_at.isoformat() if review.updated_at else None,
            "reviewer_name": profile.full_name if profile else "Anonymous",
        }

    @staticmethod
    async def get_reviews_by_company(
        db: AsyncSession,
        employer_id: int,
        page: int = 1,
        page_size: int = 20,
        difficulty: Optional[str] = None,
        result: Optional[str] = None,
    ) -> Tuple[List[dict], int]:
        """Get all approved interview reviews for a company."""
        query = select(InterviewReview).where(
            InterviewReview.employer_id == employer_id,
            InterviewReview.is_approved == True,
        )

        if difficulty:
            query = query.where(InterviewReview.difficulty == difficulty)
        if result:
            query = query.where(InterviewReview.interview_result == result)

        count_query = select(func.count()).select_from(query.subquery())
        total = await db.scalar(count_query)

        offset = (page - 1) * page_size
        query = query.order_by(InterviewReview.created_at.desc()).offset(offset).limit(page_size)
        result_set = await db.execute(query)
        reviews = list(result_set.scalars().all())

        review_list = []
        for review in reviews:
            profile_result = await db.execute(
                select(JobSeekerProfile).where(JobSeekerProfile.user_id == review.reviewer_id)
            )
            profile = profile_result.scalar_one_or_none()

            review_list.append({
                "id": review.id,
                "employer_id": review.employer_id,
                "reviewer_id": review.reviewer_id,
                "rating": review.rating,
                "title": review.title,
                "review_text": review.review_text,
                "interview_rounds": review.interview_rounds,
                "interview_duration": review.interview_duration,
                "difficulty": review.difficulty,
                "interview_result": review.interview_result,
                "job_title": review.job_title,
                "interview_questions": review.interview_questions,
                "tips": review.tips,
                "is_approved": review.is_approved,
                "created_at": review.created_at.isoformat() if review.created_at else None,
                "updated_at": review.updated_at.isoformat() if review.updated_at else None,
                "reviewer_name": profile.full_name if profile else "Anonymous",
            })

        return review_list, total or 0

    @staticmethod
    async def get_interview_summary(db: AsyncSession, employer_id: int) -> dict:
        """Get interview review summary stats."""
        # Average rating and count
        avg_result = await db.execute(
            select(
                func.avg(InterviewReview.rating).label("avg_rating"),
                func.count(InterviewReview.id).label("total_reviews"),
            ).where(
                InterviewReview.employer_id == employer_id,
                InterviewReview.is_approved == True,
            )
        )
        avg_row = avg_result.one()

        # Average rounds
        rounds_result = await db.execute(
            select(func.avg(InterviewReview.interview_rounds)).where(
                InterviewReview.employer_id == employer_id,
                InterviewReview.is_approved == True,
                InterviewReview.interview_rounds != None,
            )
        )
        avg_rounds = rounds_result.scalar() or 0.0

        # Difficulty distribution
        difficulty_dist = {}
        for diff in ["EASY", "MEDIUM", "HARD"]:
            count_result = await db.execute(
                select(func.count(InterviewReview.id)).where(
                    InterviewReview.employer_id == employer_id,
                    InterviewReview.is_approved == True,
                    InterviewReview.difficulty == diff,
                )
            )
            difficulty_dist[diff] = count_result.scalar() or 0

        # Result distribution
        result_dist = {}
        for res in ["OFFER", "NO_OFFER", "PENDING"]:
            count_result = await db.execute(
                select(func.count(InterviewReview.id)).where(
                    InterviewReview.employer_id == employer_id,
                    InterviewReview.is_approved == True,
                    InterviewReview.interview_result == res,
                )
            )
            result_dist[res] = count_result.scalar() or 0

        # Offer rate
        total_with_result = result_dist.get("OFFER", 0) + result_dist.get("NO_OFFER", 0)
        offer_rate = (result_dist.get("OFFER", 0) / total_with_result * 100) if total_with_result > 0 else 0.0

        return {
            "employer_id": employer_id,
            "total_reviews": avg_row.total_reviews or 0,
            "average_rating": round(float(avg_row.avg_rating), 2) if avg_row.avg_rating else 0.0,
            "average_rounds": round(float(avg_rounds), 1),
            "difficulty_distribution": difficulty_dist,
            "result_distribution": result_dist,
            "offer_rate": round(offer_rate, 1),
        }

    @staticmethod
    async def update_review(
        db: AsyncSession, review_id: int, reviewer_id: int, data: dict
    ) -> InterviewReview:
        review = await InterviewReviewService.get_review_by_id(db, review_id)
        if not review:
            raise NotFoundError(message="Interview review not found")
        if review.reviewer_id != reviewer_id:
            raise ForbiddenError(message="You can only edit your own reviews")

        for key, value in data.items():
            if value is not None:
                setattr(review, key, value)

        review.is_approved = False
        review.updated_at = datetime.now(timezone.utc)
        await db.commit()
        await db.refresh(review)
        return review

    @staticmethod
    async def delete_review(db: AsyncSession, review_id: int, user_id: int, is_admin: bool = False) -> None:
        review = await InterviewReviewService.get_review_by_id(db, review_id)
        if not review:
            raise NotFoundError(message="Interview review not found")
        if not is_admin and review.reviewer_id != user_id:
            raise ForbiddenError(message="You can only delete your own reviews")

        await db.delete(review)
        await db.commit()
