from typing import List, Optional
from datetime import datetime, timezone

from sqlalchemy import select, func, and_
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.endorsement import SkillEndorsement
from app.models.user import User
from app.models.profile import JobSeekerProfile, EmployerProfile
from app.core.exceptions import NotFoundError, ConflictError, ValidationError


class EndorsementService:

    @staticmethod
    async def endorse_skill(
        db: AsyncSession,
        endorsed_user_id: int,
        endorser_id: int,
        skill_name: str,
    ) -> SkillEndorsement:
        """Endorse a skill for a user."""
        if endorsed_user_id == endorser_id:
            raise ValidationError(message="Cannot endorse your own skill")

        # Verify endorsed user exists
        user_result = await db.execute(
            select(User).where(User.id == endorsed_user_id, User.is_active == True)
        )
        if not user_result.scalar_one_or_none():
            raise NotFoundError(message="User not found")

        # Check for existing endorsement
        existing = await db.execute(
            select(SkillEndorsement).where(
                and_(
                    SkillEndorsement.endorsed_user_id == endorsed_user_id,
                    SkillEndorsement.endorser_id == endorser_id,
                    SkillEndorsement.skill_name == skill_name,
                )
            )
        )
        if existing.scalar_one_or_none():
            raise ConflictError(message="You have already endorsed this skill for this user")

        endorsement = SkillEndorsement(
            endorsed_user_id=endorsed_user_id,
            endorser_id=endorser_id,
            skill_name=skill_name,
        )
        db.add(endorsement)
        await db.commit()
        await db.refresh(endorsement)
        return endorsement

    @staticmethod
    async def unendorse_skill(
        db: AsyncSession,
        endorsed_user_id: int,
        endorser_id: int,
        skill_name: str,
    ) -> None:
        """Remove an endorsement for a skill."""
        existing = await db.execute(
            select(SkillEndorsement).where(
                and_(
                    SkillEndorsement.endorsed_user_id == endorsed_user_id,
                    SkillEndorsement.endorser_id == endorser_id,
                    SkillEndorsement.skill_name == skill_name,
                )
            )
        )
        endorsement = existing.scalar_one_or_none()
        if not endorsement:
            raise NotFoundError(message="Endorsement not found")

        await db.delete(endorsement)
        await db.commit()

    @staticmethod
    async def get_user_endorsements(db: AsyncSession, user_id: int) -> List[dict]:
        """Get all endorsements for a user, grouped by skill with counts and endorsers."""
        # Get all endorsements for the user
        result = await db.execute(
            select(SkillEndorsement).where(
                SkillEndorsement.endorsed_user_id == user_id,
            ).order_by(SkillEndorsement.skill_name, SkillEndorsement.created_at.desc())
        )
        endorsements = list(result.scalars().all())

        # Group by skill
        skill_map: dict = {}
        for endorsement in endorsements:
            skill = endorsement.skill_name
            if skill not in skill_map:
                skill_map[skill] = {
                    "skill_name": skill,
                    "endorsement_count": 0,
                    "endorsers": [],
                }
            skill_map[skill]["endorsement_count"] += 1

            # Get endorser info
            seeker_result = await db.execute(
                select(JobSeekerProfile).where(JobSeekerProfile.user_id == endorsement.endorser_id)
            )
            seeker = seeker_result.scalar_one_or_none()
            if seeker:
                endorser_info = {
                    "user_id": endorsement.endorser_id,
                    "name": seeker.full_name,
                    "headline": seeker.headline,
                }
            else:
                emp_result = await db.execute(
                    select(EmployerProfile).where(EmployerProfile.user_id == endorsement.endorser_id)
                )
                emp = emp_result.scalar_one_or_none()
                if emp:
                    endorser_info = {
                        "user_id": endorsement.endorser_id,
                        "name": emp.company_name,
                        "headline": emp.industry,
                    }
                else:
                    endorser_info = {
                        "user_id": endorsement.endorser_id,
                        "name": "Unknown",
                        "headline": None,
                    }

            skill_map[skill]["endorsers"].append(endorser_info)

        # Sort by endorsement count descending
        result_list = sorted(
            skill_map.values(),
            key=lambda x: x["endorsement_count"],
            reverse=True,
        )

        return result_list
