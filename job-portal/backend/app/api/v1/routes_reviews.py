from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession
from typing import Optional

from app.db.session import get_db
from app.api.v1.deps import get_current_verified_user, get_job_seeker, get_admin, get_current_user
from app.schemas.company_review import ReviewCreate, ReviewUpdate, ReviewOut
from app.schemas.review_vote import VoteCreate, VoteOut
from app.services.company_review_service import CompanyReviewService
from app.services.review_vote_service import ReviewVoteService
from app.models.user import User

router = APIRouter(prefix="/reviews", tags=["Company Reviews"])


@router.post("", status_code=201)
async def create_review(
    data: ReviewCreate,
    user: User = Depends(get_job_seeker),
    db: AsyncSession = Depends(get_db),
):
    """Submit a company review (job seekers only). Reviews require admin approval."""
    review = await CompanyReviewService.create_review(
        db=db, reviewer_id=user.id, data=data.model_dump(),
    )
    return {
        "id": review.id,
        "message": "Review submitted and pending approval",
    }


@router.get("/company/{employer_id}")
async def get_company_reviews(
    employer_id: int,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
):
    """Get approved reviews for a company."""
    reviews, total = await CompanyReviewService.get_reviews_by_company(
        db=db, employer_id=employer_id, page=page, page_size=page_size,
    )
    pages = (total + page_size - 1) // page_size if total > 0 else 0
    return {"items": reviews, "total": total, "page": page, "page_size": page_size, "pages": pages}


@router.get("/company/{employer_id}/summary")
async def get_company_review_summary(
    employer_id: int,
    db: AsyncSession = Depends(get_db),
):
    """Get review summary with average rating and distribution by stars."""
    return await CompanyReviewService.get_company_review_summary(db=db, employer_id=employer_id)


@router.get("/{review_id}")
async def get_review(
    review_id: int,
    db: AsyncSession = Depends(get_db),
):
    """Get a single review detail."""
    return await CompanyReviewService.get_review_detail(db=db, review_id=review_id)


@router.put("/{review_id}")
async def update_review(
    review_id: int,
    data: ReviewUpdate,
    user: User = Depends(get_job_seeker),
    db: AsyncSession = Depends(get_db),
):
    """Update your own review (reviewer only). Reverts to unapproved on edit."""
    review = await CompanyReviewService.update_review(
        db=db, review_id=review_id, reviewer_id=user.id,
        data=data.model_dump(exclude_unset=True),
    )
    return {
        "id": review.id,
        "message": "Review updated and pending re-approval",
    }


@router.delete("/{review_id}")
async def delete_review(
    review_id: int,
    user: User = Depends(get_current_verified_user),
    db: AsyncSession = Depends(get_db),
):
    """Delete a review (reviewer or admin only)."""
    is_admin = user.role.value == "ADMIN" if hasattr(user.role, 'value') else user.role == "ADMIN"
    await CompanyReviewService.delete_review(
        db=db, review_id=review_id, user_id=user.id, is_admin=is_admin,
    )
    return {"message": "Review deleted successfully"}


@router.post("/{review_id}/vote")
async def vote_review(
    review_id: int,
    data: VoteCreate,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Vote helpful or unhelpful on a review (authenticated users)."""
    result = await ReviewVoteService.vote(
        db=db, review_id=review_id, user_id=user.id, vote_type=data.vote_type,
    )
    return result


@router.get("/{review_id}/votes")
async def get_review_votes(
    review_id: int,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Get vote counts for a review."""
    return await ReviewVoteService.get_vote_counts(
        db=db, review_id=review_id, user_id=user.id,
    )
