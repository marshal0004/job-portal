import hashlib
from datetime import datetime, timedelta, timezone
from typing import Optional, Tuple

from sqlalchemy import select, and_, func
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.security import (
    hash_password, verify_password, create_access_token,
    generate_refresh_token, generate_verification_token,
    generate_password_reset_token,
)
from app.core.config import settings
from app.core.exceptions import (
    ConflictError, AuthError, NotFoundError,
    AccountLockedError, EmailNotVerifiedError, ValidationError,
)
from app.models.user import User, UserRole
from app.models.profile import JobSeekerProfile, EmployerProfile
from app.models.token import RefreshToken, EmailVerificationToken, PasswordResetToken


def _hash_token(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


class AuthService:

    @staticmethod
    async def register(
        db: AsyncSession,
        email: str,
        password: str,
        role: UserRole,
        full_name: Optional[str] = None,
        company_name: Optional[str] = None,
    ) -> User:
        # Check duplicate email (case-insensitive)
        result = await db.execute(
            select(User).where(func.lower(User.email) == email.lower())
        )
        if result.scalar_one_or_none():
            raise ConflictError(message="Email already registered", code="EMAIL_EXISTS")

        # Validate role-specific fields
        if role == UserRole.JOB_SEEKER and not full_name:
            raise ValidationError(message="Full name is required for job seekers", field="full_name")
        if role == UserRole.EMPLOYER and not company_name:
            raise ValidationError(message="Company name is required for employers", field="company_name")

        # Create user
        user = User(
            email=email.lower(),
            password_hash=hash_password(password),
            role=role,
            email_verified=settings.AUTO_VERIFY_EMAIL,  # Auto-verify in dev
            is_active=True,
        )
        db.add(user)
        await db.flush()

        # Create profile
        if role == UserRole.JOB_SEEKER:
            profile = JobSeekerProfile(
                user_id=user.id,
                full_name=full_name,
            )
        else:
            profile = EmployerProfile(
                user_id=user.id,
                company_name=company_name,
            )
        db.add(profile)

        # Create email verification token
        token = generate_verification_token()
        verification = EmailVerificationToken(
            user_id=user.id,
            token=token,
            expires_at=datetime.now(timezone.utc) + timedelta(hours=24),
        )
        db.add(verification)
        await db.commit()
        await db.refresh(user)

        return user

    @staticmethod
    async def login(
        db: AsyncSession,
        email: str,
        password: str,
    ) -> Tuple[User, str, str]:
        """Returns (user, access_token, raw_refresh_token)"""
        result = await db.execute(
            select(User).where(func.lower(User.email) == email.lower())
        )
        user = result.scalar_one_or_none()

        if not user:
            raise AuthError(message="Invalid email or password")

        # Check lockout
        if user.locked_until and user.locked_until > datetime.now(timezone.utc):
            raise AccountLockedError(
                message=f"Account locked until {user.locked_until.isoformat()}. Try again later."
            )

        # Verify password
        if not verify_password(password, user.password_hash):
            user.failed_login_attempts += 1
            if user.failed_login_attempts >= 5:
                user.locked_until = datetime.now(timezone.utc) + timedelta(minutes=15)
            await db.commit()
            raise AuthError(message="Invalid email or password")

        # Reset failed attempts
        user.failed_login_attempts = 0
        user.locked_until = None
        user.last_login_at = datetime.now(timezone.utc)

        # Create access token
        access_token = create_access_token({
            "sub": str(user.id),
            "role": user.role.value,
            "email": user.email,
        })

        # Create refresh token
        raw_refresh = generate_refresh_token()
        refresh = RefreshToken(
            user_id=user.id,
            token_hash=_hash_token(raw_refresh),
            expires_at=datetime.now(timezone.utc) + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS),
        )
        db.add(refresh)
        await db.commit()

        return user, access_token, raw_refresh

    @staticmethod
    async def refresh_access_token(
        db: AsyncSession,
        raw_refresh_token: str,
    ) -> Tuple[str, str]:
        """Returns (new_access_token, new_raw_refresh_token)"""
        token_hash = _hash_token(raw_refresh_token)
        result = await db.execute(
            select(RefreshToken).where(
                and_(
                    RefreshToken.token_hash == token_hash,
                    RefreshToken.revoked_at.is_(None),
                    RefreshToken.expires_at > datetime.now(timezone.utc),
                )
            )
        )
        refresh = result.scalar_one_or_none()

        if not refresh:
            raise AuthError(message="Invalid or expired refresh token")

        # Revoke old refresh token (rotation)
        refresh.revoked_at = datetime.now(timezone.utc)

        # Load user
        user_result = await db.execute(select(User).where(User.id == refresh.user_id))
        user = user_result.scalar_one_or_none()
        if not user or not user.is_active:
            raise AuthError(message="User not found or inactive")

        # Create new tokens
        access_token = create_access_token({
            "sub": str(user.id),
            "role": user.role.value,
            "email": user.email,
        })

        new_raw_refresh = generate_refresh_token()
        new_refresh = RefreshToken(
            user_id=user.id,
            token_hash=_hash_token(new_raw_refresh),
            expires_at=datetime.now(timezone.utc) + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS),
        )
        db.add(new_refresh)
        await db.commit()

        return access_token, new_raw_refresh

    @staticmethod
    async def logout(db: AsyncSession, raw_refresh_token: str) -> None:
        token_hash = _hash_token(raw_refresh_token)
        result = await db.execute(
            select(RefreshToken).where(RefreshToken.token_hash == token_hash)
        )
        refresh = result.scalar_one_or_none()
        if refresh:
            refresh.revoked_at = datetime.now(timezone.utc)
            await db.commit()

    @staticmethod
    async def logout_all(db: AsyncSession, user_id: int) -> None:
        result = await db.execute(
            select(RefreshToken).where(
                and_(
                    RefreshToken.user_id == user_id,
                    RefreshToken.revoked_at.is_(None),
                )
            )
        )
        tokens = result.scalars().all()
        now = datetime.now(timezone.utc)
        for token in tokens:
            token.revoked_at = now
        await db.commit()

    @staticmethod
    async def verify_email(db: AsyncSession, token: str) -> User:
        result = await db.execute(
            select(EmailVerificationToken).where(
                and_(
                    EmailVerificationToken.token == token,
                    EmailVerificationToken.used_at.is_(None),
                    EmailVerificationToken.expires_at > datetime.now(timezone.utc),
                )
            )
        )
        verification = result.scalar_one_or_none()

        if not verification:
            raise ValidationError(message="Invalid or expired verification token")

        # Mark token as used
        verification.used_at = datetime.now(timezone.utc)

        # Verify user email
        user_result = await db.execute(select(User).where(User.id == verification.user_id))
        user = user_result.scalar_one_or_none()
        if not user:
            raise NotFoundError(message="User not found")

        user.email_verified = True
        await db.commit()
        await db.refresh(user)

        return user

    @staticmethod
    async def resend_verification(db: AsyncSession, email: str) -> None:
        result = await db.execute(
            select(User).where(func.lower(User.email) == email.lower())
        )
        user = result.scalar_one_or_none()
        if not user or user.email_verified:
            # Don't reveal whether email exists
            return

        token = generate_verification_token()
        verification = EmailVerificationToken(
            user_id=user.id,
            token=token,
            expires_at=datetime.now(timezone.utc) + timedelta(hours=24),
        )
        db.add(verification)
        await db.commit()

    @staticmethod
    async def forgot_password(db: AsyncSession, email: str) -> None:
        result = await db.execute(
            select(User).where(func.lower(User.email) == email.lower())
        )
        user = result.scalar_one_or_none()
        if not user:
            # Don't reveal whether email exists
            return

        token = generate_password_reset_token()
        reset = PasswordResetToken(
            user_id=user.id,
            token=token,
            expires_at=datetime.now(timezone.utc) + timedelta(hours=1),
        )
        db.add(reset)
        await db.commit()

    @staticmethod
    async def reset_password(db: AsyncSession, token: str, new_password: str) -> None:
        result = await db.execute(
            select(PasswordResetToken).where(
                and_(
                    PasswordResetToken.token == token,
                    PasswordResetToken.used_at.is_(None),
                    PasswordResetToken.expires_at > datetime.now(timezone.utc),
                )
            )
        )
        reset = result.scalar_one_or_none()

        if not reset:
            raise ValidationError(message="Invalid or expired reset token")

        # Mark token as used
        reset.used_at = datetime.now(timezone.utc)

        # Update password
        user_result = await db.execute(select(User).where(User.id == reset.user_id))
        user = user_result.scalar_one_or_none()
        if not user:
            raise NotFoundError(message="User not found")

        user.password_hash = hash_password(new_password)
        user.failed_login_attempts = 0
        user.locked_until = None
        await db.commit()
