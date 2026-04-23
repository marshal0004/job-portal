from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession
from typing import Optional

from app.db.session import get_db
from app.api.v1.deps import get_current_verified_user, get_job_seeker, get_admin
from app.schemas.interview_review import InterviewReviewCreate, InterviewReviewUpdate
from app.services.interview_review_service import InterviewReviewService
from app.models.user import User

router = APIRouter(prefix="/interviews", tags=["Interview Reviews"])


@router.post("", status_code=201)
async def create_interview_review(
    data: InterviewReviewCreate,
    user: User = Depends(get_job_seeker),
    db: AsyncSession = Depends(get_db),
):
    """Submit an interview review (job seekers only). Reviews require admin approval."""
    review = await InterviewReviewService.create_review(
        db=db, reviewer_id=user.id, data=data.model_dump(),
    )
    return {
        "id": review.id,
        "message": "Interview review submitted and pending approval",
    }


@router.get("/company/{employer_id}")
async def get_company_interview_reviews(
    employer_id: int,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    difficulty: Optional[str] = Query(default=None),
    result: Optional[str] = Query(default=None),
    db: AsyncSession = Depends(get_db),
):
    """Get approved interview reviews for a company."""
    reviews, total = await InterviewReviewService.get_reviews_by_company(
        db=db, employer_id=employer_id, page=page, page_size=page_size,
        difficulty=difficulty, result=result,
    )
    pages = (total + page_size - 1) // page_size if total > 0 else 0
    return {"items": reviews, "total": total, "page": page, "page_size": page_size, "pages": pages}


@router.get("/company/{employer_id}/summary")
async def get_interview_summary(
    employer_id: int,
    db: AsyncSession = Depends(get_db),
):
    """Get interview review summary stats for a company."""
    return await InterviewReviewService.get_interview_summary(db=db, employer_id=employer_id)


@router.get("/{review_id}")
async def get_interview_review(
    review_id: int,
    db: AsyncSession = Depends(get_db),
):
    """Get a single interview review detail."""
    return await InterviewReviewService.get_review_detail(db=db, review_id=review_id)


@router.put("/{review_id}")
async def update_interview_review(
    review_id: int,
    data: InterviewReviewUpdate,
    user: User = Depends(get_job_seeker),
    db: AsyncSession = Depends(get_db),
):
    """Update your own interview review. Reverts to unapproved on edit."""
    review = await InterviewReviewService.update_review(
        db=db, review_id=review_id, reviewer_id=user.id,
        data=data.model_dump(exclude_unset=True),
    )
    return {
        "id": review.id,
        "message": "Interview review updated and pending re-approval",
    }


@router.delete("/{review_id}")
async def delete_interview_review(
    review_id: int,
    user: User = Depends(get_current_verified_user),
    db: AsyncSession = Depends(get_db),
):
    """Delete an interview review (reviewer or admin only)."""
    is_admin = user.role.value if hasattr(user.role, 'value') else user.role == "ADMIN"
    if isinstance(is_admin, str):
        is_admin = is_admin == "ADMIN"
    else:
        is_admin = user.role.value == "ADMIN" if hasattr(user.role, 'value') else False
    await InterviewReviewService.delete_review(
        db=db, review_id=review_id, user_id=user.id, is_admin=is_admin,
    )
    return {"message": "Interview review deleted successfully"}
