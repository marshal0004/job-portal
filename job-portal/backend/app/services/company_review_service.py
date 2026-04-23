from typing import Optional, List, Tuple
from datetime import datetime, timezone

from sqlalchemy import select, func, and_
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.company_review import CompanyReview
from app.models.user import User
from app.models.profile import JobSeekerProfile, EmployerProfile
from app.core.exceptions import NotFoundError, ForbiddenError, ValidationError, ConflictError


class CompanyReviewService:

    @staticmethod
    async def create_review(db: AsyncSession, reviewer_id: int, data: dict) -> CompanyReview:
        """Create a new company review. Only job seekers can review."""
        # Check employer exists
        result = await db.execute(
            select(User).where(User.id == data["employer_id"], User.is_active == True)
        )
        employer = result.scalar_one_or_none()
        if not employer:
            raise NotFoundError(message="Employer not found")

        # Check for existing review by same reviewer for same employer
        existing = await db.execute(
            select(CompanyReview).where(
                CompanyReview.employer_id == data["employer_id"],
                CompanyReview.reviewer_id == reviewer_id,
            )
        )
        if existing.scalar_one_or_none():
            raise ConflictError(message="You have already reviewed this company")

        review = CompanyReview(
            employer_id=data["employer_id"],
            reviewer_id=reviewer_id,
            rating=data["rating"],
            title=data["title"],
            review_text=data["review_text"],
            is_current_employee=data.get("is_current_employee", False),
            job_title=data["job_title"],
            pros=data.get("pros"),
            cons=data.get("cons"),
            is_approved=False,
        )
        db.add(review)
        await db.commit()
        await db.refresh(review)
        return review

    @staticmethod
    async def get_review_by_id(db: AsyncSession, review_id: int) -> Optional[CompanyReview]:
        result = await db.execute(select(CompanyReview).where(CompanyReview.id == review_id))
        return result.scalar_one_or_none()

    @staticmethod
    async def get_review_detail(db: AsyncSession, review_id: int) -> dict:
        review = await CompanyReviewService.get_review_by_id(db, review_id)
        if not review:
            raise NotFoundError(message="Review not found")

        # Get reviewer name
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
            "is_current_employee": review.is_current_employee,
            "job_title": review.job_title,
            "pros": review.pros,
            "cons": review.cons,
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
    ) -> Tuple[List[dict], int]:
        """Get all approved reviews for a company."""
        query = select(CompanyReview).where(
            CompanyReview.employer_id == employer_id,
            CompanyReview.is_approved == True,
        )

        # Count
        count_query = select(func.count()).select_from(query.subquery())
        total = await db.scalar(count_query)

        # Paginate
        offset = (page - 1) * page_size
        query = query.order_by(CompanyReview.created_at.desc()).offset(offset).limit(page_size)
        result = await db.execute(query)
        reviews = list(result.scalars().all())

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
                "is_current_employee": review.is_current_employee,
                "job_title": review.job_title,
                "pros": review.pros,
                "cons": review.cons,
                "is_approved": review.is_approved,
                "created_at": review.created_at.isoformat() if review.created_at else None,
                "updated_at": review.updated_at.isoformat() if review.updated_at else None,
                "reviewer_name": profile.full_name if profile else "Anonymous",
            })

        return review_list, total or 0

    @staticmethod
    async def get_average_rating(db: AsyncSession, employer_id: int) -> dict:
        """Get average rating for a company."""
        result = await db.execute(
            select(
                func.avg(CompanyReview.rating).label("avg_rating"),
                func.count(CompanyReview.id).label("total_reviews"),
            ).where(
                CompanyReview.employer_id == employer_id,
                CompanyReview.is_approved == True,
            )
        )
        row = result.one()
        return {
            "average_rating": round(float(row.avg_rating), 2) if row.avg_rating else 0.0,
            "total_reviews": row.total_reviews or 0,
        }

    @staticmethod
    async def get_company_review_summary(db: AsyncSession, employer_id: int) -> dict:
        """Get review summary with average rating and count by stars."""
        # Get average
        avg_result = await db.execute(
            select(
                func.avg(CompanyReview.rating).label("avg_rating"),
                func.count(CompanyReview.id).label("total_reviews"),
            ).where(
                CompanyReview.employer_id == employer_id,
                CompanyReview.is_approved == True,
            )
        )
        avg_row = avg_result.one()

        # Get count by star rating
        star_counts = {}
        for star in range(1, 6):
            count_result = await db.execute(
                select(func.count(CompanyReview.id)).where(
                    CompanyReview.employer_id == employer_id,
                    CompanyReview.is_approved == True,
                    CompanyReview.rating == star,
                )
            )
            star_counts[str(star)] = count_result.scalar() or 0

        return {
            "employer_id": employer_id,
            "average_rating": round(float(avg_row.avg_rating), 2) if avg_row.avg_rating else 0.0,
            "total_reviews": avg_row.total_reviews or 0,
            "rating_distribution": star_counts,
        }

    @staticmethod
    async def update_review(
        db: AsyncSession, review_id: int, reviewer_id: int, data: dict
    ) -> CompanyReview:
        review = await CompanyReviewService.get_review_by_id(db, review_id)
        if not review:
            raise NotFoundError(message="Review not found")
        if review.reviewer_id != reviewer_id:
            raise ForbiddenError(message="You can only edit your own reviews")

        for key, value in data.items():
            if value is not None:
                setattr(review, key, value)

        # Reset approval on edit
        review.is_approved = False
        review.updated_at = datetime.now(timezone.utc)
        await db.commit()
        await db.refresh(review)
        return review

    @staticmethod
    async def delete_review(db: AsyncSession, review_id: int, user_id: int, is_admin: bool = False) -> None:
        review = await CompanyReviewService.get_review_by_id(db, review_id)
        if not review:
            raise NotFoundError(message="Review not found")
        if not is_admin and review.reviewer_id != user_id:
            raise ForbiddenError(message="You can only delete your own reviews")

        await db.delete(review)
        await db.commit()
