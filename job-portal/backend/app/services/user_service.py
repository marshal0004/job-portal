import json
from typing import Optional
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession
from app.models.user import User, UserRole
from app.models.profile import JobSeekerProfile, EmployerProfile
from app.core.exceptions import NotFoundError, ForbiddenError, ValidationError


class UserService:

    @staticmethod
    async def get_me(db: AsyncSession, user: User) -> dict:
        profile = None
        if user.role == UserRole.JOB_SEEKER:
            result = await db.execute(
                select(JobSeekerProfile).where(JobSeekerProfile.user_id == user.id)
            )
            profile = result.scalar_one_or_none()
        elif user.role == UserRole.EMPLOYER:
            result = await db.execute(
                select(EmployerProfile).where(EmployerProfile.user_id == user.id)
            )
            profile = result.scalar_one_or_none()
        return {"user": user, "profile": profile}

    @staticmethod
    async def update_seeker_profile(
        db: AsyncSession, user: User, data: dict
    ) -> JobSeekerProfile:
        result = await db.execute(
            select(JobSeekerProfile).where(JobSeekerProfile.user_id == user.id)
        )
        profile = result.scalar_one_or_none()
        if not profile:
            raise NotFoundError(message="Profile not found")

        for key, value in data.items():
            if value is not None:
                setattr(profile, key, value)

        # Calculate completeness
        profile.profile_complete_pct = UserService._calculate_completeness(profile)
        await db.commit()
        await db.refresh(profile)
        return profile

    @staticmethod
    async def update_employer_profile(
        db: AsyncSession, user: User, data: dict
    ) -> EmployerProfile:
        result = await db.execute(
            select(EmployerProfile).where(EmployerProfile.user_id == user.id)
        )
        profile = result.scalar_one_or_none()
        if not profile:
            raise NotFoundError(message="Profile not found")

        for key, value in data.items():
            if value is not None:
                setattr(profile, key, value)

        await db.commit()
        await db.refresh(profile)
        return profile

    @staticmethod
    def _calculate_completeness(profile: JobSeekerProfile) -> int:
        fields = [
            profile.full_name,
            profile.location,
            profile.headline,
            profile.bio,
            profile.skills,
            profile.experience,
            profile.education,
            profile.resume_url,
        ]
        filled = sum(1 for f in fields if f)
        return int((filled / len(fields)) * 100)

    @staticmethod
    async def get_seeker_public_profile(db: AsyncSession, user_id: int) -> dict:
        result = await db.execute(select(User).where(User.id == user_id))
        user = result.scalar_one_or_none()
        if not user:
            raise NotFoundError(message="User not found")

        result = await db.execute(
            select(JobSeekerProfile).where(JobSeekerProfile.user_id == user_id)
        )
        profile = result.scalar_one_or_none()
        return {"user": user, "profile": profile}

    @staticmethod
    async def export_user_data(db: AsyncSession, user: User) -> dict:
        """GDPR data export"""
        data = {"user": {"id": user.id, "email": user.email, "role": user.role.value}}
        if user.role == UserRole.JOB_SEEKER:
            result = await db.execute(
                select(JobSeekerProfile).where(JobSeekerProfile.user_id == user.id)
            )
            profile = result.scalar_one_or_none()
            if profile:
                data["profile"] = {
                    "full_name": profile.full_name,
                    "location": profile.location,
                    "headline": profile.headline,
                    "bio": profile.bio,
                    "skills": profile.skills,
                    "experience": profile.experience,
                    "education": profile.education,
                }
        elif user.role == UserRole.EMPLOYER:
            result = await db.execute(
                select(EmployerProfile).where(EmployerProfile.user_id == user.id)
            )
            profile = result.scalar_one_or_none()
            if profile:
                data["profile"] = {
                    "company_name": profile.company_name,
                    "website": profile.website,
                    "location": profile.location,
                    "description": profile.description,
                }
        return data

    @staticmethod
    async def delete_user(db: AsyncSession, user: User) -> None:
        """GDPR account deletion - anonymize PII"""
        user.email = f"deleted_{user.id}@anonymized.invalid"
        user.password_hash = ""
        user.is_active = False
        user.oauth_sub = None

        if user.role == UserRole.JOB_SEEKER:
            result = await db.execute(
                select(JobSeekerProfile).where(JobSeekerProfile.user_id == user.id)
            )
            profile = result.scalar_one_or_none()
            if profile:
                profile.full_name = "Deleted User"
                profile.resume_url = None
                profile.bio = None
                profile.headline = None
        await db.commit()
