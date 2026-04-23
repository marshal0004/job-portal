from typing import Optional, Tuple
from sqlalchemy import select, func, and_
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.review_vote import ReviewVote
from app.models.company_review import CompanyReview
from app.core.exceptions import NotFoundError, ConflictError


class ReviewVoteService:

    @staticmethod
    async def vote(db: AsyncSession, review_id: int, user_id: int, vote_type: str) -> dict:
        """Vote on a review. Toggle if already voted, change if different type."""
        if vote_type not in ("helpful", "unhelpful"):
            raise ConflictError(message="Vote type must be 'helpful' or 'unhelpful'")

        # Check review exists
        review_result = await db.execute(
            select(CompanyReview).where(CompanyReview.id == review_id)
        )
        if not review_result.scalar_one_or_none():
            raise NotFoundError(message="Review not found")

        # Check existing vote
        existing = await db.execute(
            select(ReviewVote).where(
                ReviewVote.review_id == review_id,
                ReviewVote.user_id == user_id,
            )
        )
        existing_vote = existing.scalar_one_or_none()

        if existing_vote:
            if existing_vote.vote_type == vote_type:
                # Remove vote (toggle off)
                await db.delete(existing_vote)
                await db.commit()
                return {"action": "removed", "vote_type": vote_type}
            else:
                # Change vote type
                existing_vote.vote_type = vote_type
                await db.commit()
                return {"action": "changed", "vote_type": vote_type}
        else:
            # New vote
            vote = ReviewVote(
                review_id=review_id,
                user_id=user_id,
                vote_type=vote_type,
            )
            db.add(vote)
            await db.commit()
            return {"action": "created", "vote_type": vote_type}

    @staticmethod
    async def get_vote_counts(db: AsyncSession, review_id: int, user_id: Optional[int] = None) -> dict:
        """Get vote counts for a review, optionally including user's vote."""
        helpful_result = await db.execute(
            select(func.count(ReviewVote.id)).where(
                ReviewVote.review_id == review_id,
                ReviewVote.vote_type == "helpful",
            )
        )
        helpful_count = helpful_result.scalar() or 0

        unhelpful_result = await db.execute(
            select(func.count(ReviewVote.id)).where(
                ReviewVote.review_id == review_id,
                ReviewVote.vote_type == "unhelpful",
            )
        )
        unhelpful_count = unhelpful_result.scalar() or 0

        user_vote = None
        if user_id:
            user_vote_result = await db.execute(
                select(ReviewVote.vote_type).where(
                    ReviewVote.review_id == review_id,
                    ReviewVote.user_id == user_id,
                )
            )
            user_vote = user_vote_result.scalar_one_or_none()

        return {
            "helpful_count": helpful_count,
            "unhelpful_count": unhelpful_count,
            "user_vote": user_vote,
        }
