from fastapi import APIRouter, Depends, Query
from sqlalchemy import select, func, desc, and_
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.session import get_db
from app.api.v1.deps import get_current_user
from app.models.user import User
from app.models.endorsement import SkillEndorsement
from app.models.profile import JobSeekerProfile
from app.core.exceptions import NotFoundError, ValidationError

router = APIRouter(prefix="/endorsements", tags=["Skill Endorsements"])


@router.post("", status_code=201)
async def endorse_skill(
    data: dict,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Endorse a skill for another user."""
    endorsed_user_id = data.get("user_id")
    skill_name = data.get("skill_name", "").strip()

    if not endorsed_user_id:
        raise ValidationError(message="user_id is required")
    if not skill_name:
        raise ValidationError(message="skill_name is required")
    if endorsed_user_id == user.id:
        raise ValidationError(message="Cannot endorse yourself")

    # Check target user exists
    target = await db.execute(select(User).where(User.id == endorsed_user_id))
    if not target.scalar_one_or_none():
        raise NotFoundError(message="User not found")

    # Check for duplicate endorsement
    existing = await db.execute(
        select(SkillEndorsement).where(
            SkillEndorsement.endorser_id == user.id,
            SkillEndorsement.endorsed_user_id == endorsed_user_id,
            SkillEndorsement.skill_name == skill_name,
        )
    )
    if existing.scalar_one_or_none():
        raise ValidationError(message="You have already endorsed this skill for this user")

    endorsement = SkillEndorsement(
        endorser_id=user.id,
        endorsed_user_id=endorsed_user_id,
        skill_name=skill_name,
    )
    db.add(endorsement)
    await db.commit()
    await db.refresh(endorsement)

    return {
        "id": endorsement.id,
        "endorsed_user_id": endorsed_user_id,
        "skill_name": skill_name,
        "message": "Skill endorsed successfully",
    }


@router.delete("")
async def remove_endorsement(
    data: dict,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Remove an endorsement."""
    endorsed_user_id = data.get("user_id")
    skill_name = data.get("skill_name", "").strip()

    if not endorsed_user_id or not skill_name:
        raise ValidationError(message="user_id and skill_name are required")

    result = await db.execute(
        select(SkillEndorsement).where(
            SkillEndorsement.endorser_id == user.id,
            SkillEndorsement.endorsed_user_id == endorsed_user_id,
            SkillEndorsement.skill_name == skill_name,
        )
    )
    endorsement = result.scalar_one_or_none()
    if not endorsement:
        raise NotFoundError(message="Endorsement not found")

    await db.delete(endorsement)
    await db.commit()
    return {"message": "Endorsement removed successfully"}


@router.get("/user/{user_id}")
async def get_user_endorsements(
    user_id: int,
    db: AsyncSession = Depends(get_db),
):
    """Get a user's endorsements grouped by skill (public)."""
    # Get all endorsements for this user
    result = await db.execute(
        select(SkillEndorsement)
        .where(SkillEndorsement.endorsed_user_id == user_id)
        .order_by(SkillEndorsement.skill_name)
    )
    endorsements = result.scalars().all()

    # Group by skill with counts and endorser details
    skill_map = {}
    for e in endorsements:
        skill = e.skill_name
        if skill not in skill_map:
            skill_map[skill] = {"skill_name": skill, "count": 0, "endorsers": []}
        skill_map[skill]["count"] += 1

        endorser = await db.execute(select(User).where(User.id == e.endorser_id))
        endorser_obj = endorser.scalar_one_or_none()
        if endorser_obj:
            skill_map[skill]["endorsers"].append({
                "id": endorser_obj.id,
                "email": endorser_obj.email,
            })

    items = list(skill_map.values())
    items.sort(key=lambda x: x["count"], reverse=True)

    return {"items": items, "total": len(items)}
