"""User repository — async CRUD for User + profiles."""

from datetime import datetime, timezone
from typing import Optional

from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload
from sqlmodel import col

from app.models.user import User, UserRole
from app.models.profile import JobSeekerProfile, EmployerProfile
from app.models.token import RefreshToken, EmailVerificationToken, PasswordResetToken


class UserRepo:
    def __init__(self, session: AsyncSession):
        self.session = session

    # ── User ───────────────────────────────────────────────────────

    async def get_by_id(self, user_id: int) -> Optional[User]:
        result = await self.session.execute(
            select(User)
            .where(User.id == user_id)
            .options(selectinload(User.seeker_profile), selectinload(User.employer_profile))
        )
        return result.scalar_one_or_none()

    async def get_by_email(self, email: str) -> Optional[User]:
        result = await self.session.execute(
            select(User)
            .where(User.email == email)
            .options(selectinload(User.seeker_profile), selectinload(User.employer_profile))
        )
        return result.scalar_one_or_none()

    async def create(self, user: User) -> User:
        self.session.add(user)
        await self.session.flush()
        return user

    async def update_last_login(self, user_id: int) -> None:
        await self.session.execute(
            update(User)
            .where(User.id == user_id)
            .values(last_login_at=datetime.now(timezone.utc), failed_login_attempts=0)
        )

    async def increment_failed_login(self, user_id: int) -> None:
        user = await self.get_by_id(user_id)
        if user:
            user.failed_login_attempts = (user.failed_login_attempts or 0) + 1
            self.session.add(user)

    async def lock_account(self, user_id: int, locked_until: datetime) -> None:
        await self.session.execute(
            update(User).where(User.id == user_id).values(locked_until=locked_until)
        )

    async def verify_email(self, user_id: int) -> None:
        await self.session.execute(
            update(User).where(User.id == user_id).values(email_verified=True)
        )

    async def update_password(self, user_id: int, password_hash: str) -> None:
        await self.session.execute(
            update(User).where(User.id == user_id).values(password_hash=password_hash)
        )

    async def set_active(self, user_id: int, is_active: bool) -> None:
        await self.session.execute(
            update(User).where(User.id == user_id).values(is_active=is_active)
        )

    async def delete(self, user_id: int) -> None:
        user = await self.get_by_id(user_id)
        if user:
            await self.session.delete(user)

    async def list_users(
        self, page: int = 1, page_size: int = 20, role: Optional[UserRole] = None
    ) -> tuple[list[User], int]:
        query = select(User)
        count_query = select(User)
        if role:
            query = query.where(User.role == role)
            count_query = count_query.where(User.role == role)

        total_result = await self.session.execute(count_query)
        # For counting, we need a different approach with SQLModel
        from sqlalchemy import func
        count_q = select(func.count()).select_from(User)
        if role:
            count_q = count_q.where(User.role == role)
        total = (await self.session.execute(count_q)).scalar() or 0

        query = query.offset((page - 1) * page_size).limit(page_size).order_by(col(User.id).desc())
        result = await self.session.execute(query)
        users = list(result.scalars().all())
        return users, total

    # ── Job Seeker Profile ────────────────────────────────────────

    async def get_seeker_profile(self, user_id: int) -> Optional[JobSeekerProfile]:
        result = await self.session.execute(
            select(JobSeekerProfile).where(JobSeekerProfile.user_id == user_id)
        )
        return result.scalar_one_or_none()

    async def create_seeker_profile(self, profile: JobSeekerProfile) -> JobSeekerProfile:
        self.session.add(profile)
        await self.session.flush()
        return profile

    async def update_seeker_profile(self, user_id: int, data: dict) -> JobSeekerProfile:
        profile = await self.get_seeker_profile(user_id)
        if profile is None:
            raise ValueError(f"Seeker profile not found for user_id={user_id}")
        for key, value in data.items():
            if value is not None:
                setattr(profile, key, value)
        profile.updated_at = datetime.now(timezone.utc)
        self.session.add(profile)
        await self.session.flush()
        return profile

    # ── Employer Profile ──────────────────────────────────────────

    async def get_employer_profile(self, user_id: int) -> Optional[EmployerProfile]:
        result = await self.session.execute(
            select(EmployerProfile).where(EmployerProfile.user_id == user_id)
        )
        return result.scalar_one_or_none()

    async def create_employer_profile(self, profile: EmployerProfile) -> EmployerProfile:
        self.session.add(profile)
        await self.session.flush()
        return profile

    async def update_employer_profile(self, user_id: int, data: dict) -> EmployerProfile:
        profile = await self.get_employer_profile(user_id)
        if profile is None:
            raise ValueError(f"Employer profile not found for user_id={user_id}")
        for key, value in data.items():
            if value is not None:
                setattr(profile, key, value)
        profile.updated_at = datetime.now(timezone.utc)
        self.session.add(profile)
        await self.session.flush()
        return profile

    # ── Refresh Tokens ────────────────────────────────────────────

    async def create_refresh_token(self, token: RefreshToken) -> RefreshToken:
        self.session.add(token)
        await self.session.flush()
        return token

    async def get_refresh_token_by_hash(self, token_hash: str) -> Optional[RefreshToken]:
        result = await self.session.execute(
            select(RefreshToken).where(RefreshToken.token_hash == token_hash)
        )
        return result.scalar_one_or_none()

    async def revoke_refresh_token(self, token_id: int) -> None:
        await self.session.execute(
            update(RefreshToken)
            .where(RefreshToken.id == token_id)
            .values(revoked_at=datetime.now(timezone.utc))
        )

    async def revoke_all_user_tokens(self, user_id: int) -> None:
        await self.session.execute(
            update(RefreshToken)
            .where(RefreshToken.user_id == user_id, RefreshToken.revoked_at.is_(None))
            .values(revoked_at=datetime.now(timezone.utc))
        )

    # ── Verification / Reset Tokens ───────────────────────────────

    async def create_verification_token(self, token: EmailVerificationToken) -> EmailVerificationToken:
        self.session.add(token)
        await self.session.flush()
        return token

    async def get_verification_token(self, token_str: str) -> Optional[EmailVerificationToken]:
        result = await self.session.execute(
            select(EmailVerificationToken).where(EmailVerificationToken.token == token_str)
        )
        return result.scalar_one_or_none()

    async def mark_verification_used(self, token_id: int) -> None:
        await self.session.execute(
            update(EmailVerificationToken)
            .where(EmailVerificationToken.id == token_id)
            .values(used_at=datetime.now(timezone.utc))
        )

    async def create_reset_token(self, token: PasswordResetToken) -> PasswordResetToken:
        self.session.add(token)
        await self.session.flush()
        return token

    async def get_reset_token(self, token_str: str) -> Optional[PasswordResetToken]:
        result = await self.session.execute(
            select(PasswordResetToken).where(PasswordResetToken.token == token_str)
        )
        return result.scalar_one_or_none()

    async def mark_reset_used(self, token_id: int) -> None:
        await self.session.execute(
            update(PasswordResetToken)
            .where(PasswordResetToken.id == token_id)
            .values(used_at=datetime.now(timezone.utc))
        )
