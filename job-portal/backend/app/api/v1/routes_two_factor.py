"""Two-Factor Authentication (TOTP) routes."""

import hashlib
import json
from datetime import datetime, timedelta, timezone
from typing import Optional

from fastapi import APIRouter, Depends, Response
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.session import get_db
from app.api.v1.deps import get_current_user
from app.models.user import User
from app.models.two_factor import TwoFactorSecret
from app.models.token import RefreshToken
from app.services.two_factor_service import TwoFactorService
from app.core.security import (
    verify_password, create_access_token, generate_refresh_token,
)
from app.core.config import settings
from app.core.exceptions import (
    AuthError, NotFoundError, ConflictError,
)


# ---------------------------------------------------------------------------
#  Request / Response Schemas
# ---------------------------------------------------------------------------

class TwoFactorSetupResponse(BaseModel):
    secret: str
    qr_code_url: str
    qr_code_image: str  # base64 data URI


class TwoFactorVerifyRequest(BaseModel):
    code: str = Field(min_length=6, max_length=6, description="6-digit TOTP code")


class TwoFactorDisableRequest(BaseModel):
    password: Optional[str] = Field(
        None, description="Current password (required if no TOTP code)"
    )
    code: Optional[str] = Field(
        None, description="TOTP code (alternative to password)"
    )


class TwoFactorLoginRequest(BaseModel):
    user_id: int = Field(..., description="User ID from the initial login response")
    code: str = Field(
        min_length=6, max_length=8,
        description="6-digit TOTP code or 8-character backup code",
    )


class TwoFactorLoginResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in: int


class BackupCodesResponse(BaseModel):
    backup_codes: list[str]


# ---------------------------------------------------------------------------
#  Router
# ---------------------------------------------------------------------------

router = APIRouter(prefix="/auth/2fa", tags=["2FA"])


@router.post("/setup", response_model=TwoFactorSetupResponse)
async def setup_two_factor(
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Start 2FA setup: generate a TOTP secret and QR code.

    The secret is stored but **not enabled** until the user verifies
    with a valid TOTP code via ``POST /auth/2fa/verify``.
    """
    # Check if 2FA is already enabled
    result = await db.execute(
        select(TwoFactorSecret).where(TwoFactorSecret.user_id == user.id)
    )
    existing = result.scalar_one_or_none()

    if existing and existing.is_enabled:
        raise ConflictError(
            message="2FA is already enabled. Disable it first to reconfigure.",
            code="TWO_FACTOR_ALREADY_ENABLED",
        )

    # Generate new secret
    secret = TwoFactorService.generate_secret()
    qr_code_url = TwoFactorService.generate_qr_code_url(secret, user.email)
    qr_code_image = TwoFactorService.generate_qr_code_image(qr_code_url)

    if existing:
        # Update existing (disabled) record
        existing.secret = secret
        existing.updated_at = datetime.now(timezone.utc)
    else:
        # Create new record
        tf_secret = TwoFactorSecret(
            user_id=user.id,
            secret=secret,
            is_enabled=False,
        )
        db.add(tf_secret)

    await db.commit()

    return TwoFactorSetupResponse(
        secret=secret,
        qr_code_url=qr_code_url,
        qr_code_image=qr_code_image,
    )


@router.post("/verify")
async def verify_and_enable_two_factor(
    data: TwoFactorVerifyRequest,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Verify a TOTP code and enable 2FA for the current user.

    Returns backup codes that should be saved — they won't be shown again.
    """
    result = await db.execute(
        select(TwoFactorSecret).where(TwoFactorSecret.user_id == user.id)
    )
    tf_secret = result.scalar_one_or_none()

    if not tf_secret:
        raise NotFoundError(message="2FA not set up. Call /auth/2fa/setup first.")

    if tf_secret.is_enabled:
        raise ConflictError(
            message="2FA is already enabled.",
            code="TWO_FACTOR_ALREADY_ENABLED",
        )

    # Verify the TOTP code
    if not TwoFactorService.verify_totp(tf_secret.secret, data.code):
        raise AuthError(message="Invalid TOTP code", code="INVALID_TOTP_CODE")

    # Generate backup codes
    backup_codes = TwoFactorService.generate_backup_codes()
    hashed_codes = TwoFactorService.hash_backup_codes(backup_codes)

    # Enable 2FA
    tf_secret.is_enabled = True
    tf_secret.backup_codes = json.dumps(hashed_codes)
    tf_secret.verified_at = datetime.now(timezone.utc)
    tf_secret.updated_at = datetime.now(timezone.utc)
    await db.commit()

    return {
        "message": "2FA enabled successfully",
        "backup_codes": backup_codes,
    }


@router.post("/disable")
async def disable_two_factor(
    data: TwoFactorDisableRequest,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Disable 2FA for the current user.

    Requires either the current password or a valid TOTP code for verification.
    """
    result = await db.execute(
        select(TwoFactorSecret).where(TwoFactorSecret.user_id == user.id)
    )
    tf_secret = result.scalar_one_or_none()

    if not tf_secret or not tf_secret.is_enabled:
        raise NotFoundError(message="2FA is not enabled for this account.")

    # Verify using TOTP code or password
    verified = False

    if data.code:
        verified = TwoFactorService.verify_totp(tf_secret.secret, data.code)

    if not verified and data.password:
        if user.password_hash:
            verified = verify_password(data.password, user.password_hash)

    if not verified:
        raise AuthError(
            message="Invalid TOTP code or password",
            code="INVALID_2FA_CREDENTIALS",
        )

    # Disable 2FA
    tf_secret.is_enabled = False
    tf_secret.backup_codes = None
    tf_secret.updated_at = datetime.now(timezone.utc)
    await db.commit()

    return {"message": "2FA disabled successfully"}


@router.post("/backup-codes", response_model=BackupCodesResponse)
async def regenerate_backup_codes(
    data: TwoFactorVerifyRequest,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Regenerate backup codes for the current user.

    Requires a valid TOTP code for verification.  Old backup codes are
    invalidated immediately.
    """
    result = await db.execute(
        select(TwoFactorSecret).where(TwoFactorSecret.user_id == user.id)
    )
    tf_secret = result.scalar_one_or_none()

    if not tf_secret or not tf_secret.is_enabled:
        raise NotFoundError(message="2FA is not enabled for this account.")

    # Verify TOTP code
    if not TwoFactorService.verify_totp(tf_secret.secret, data.code):
        raise AuthError(message="Invalid TOTP code", code="INVALID_TOTP_CODE")

    # Generate new backup codes
    backup_codes = TwoFactorService.generate_backup_codes()
    hashed_codes = TwoFactorService.hash_backup_codes(backup_codes)

    tf_secret.backup_codes = json.dumps(hashed_codes)
    tf_secret.updated_at = datetime.now(timezone.utc)
    await db.commit()

    return BackupCodesResponse(backup_codes=backup_codes)


@router.post("/login", response_model=TwoFactorLoginResponse)
async def two_factor_login(
    data: TwoFactorLoginRequest,
    response: Response,
    db: AsyncSession = Depends(get_db),
):
    """Complete login with a TOTP code or backup code after initial authentication.

    If the user has 2FA enabled, the normal login flow returns a special
    response indicating that 2FA is required.  The frontend should then
    call this endpoint with the user_id and a TOTP or backup code.
    """
    # Fetch user
    result = await db.execute(
        select(User).where(User.id == data.user_id)
    )
    user = result.scalar_one_or_none()

    if not user or not user.is_active:
        raise AuthError(message="Invalid user", code="INVALID_USER")

    # Fetch 2FA record
    tf_result = await db.execute(
        select(TwoFactorSecret).where(TwoFactorSecret.user_id == user.id)
    )
    tf_secret = tf_result.scalar_one_or_none()

    if not tf_secret or not tf_secret.is_enabled:
        raise AuthError(
            message="2FA is not enabled for this account",
            code="TWO_FACTOR_NOT_ENABLED",
        )

    # Try TOTP code first
    code_valid = TwoFactorService.verify_totp(tf_secret.secret, data.code)

    # If TOTP fails, try backup code
    if not code_valid and tf_secret.backup_codes:
        is_valid, updated_codes = TwoFactorService.verify_backup_code(
            tf_secret.backup_codes, data.code
        )
        if is_valid:
            code_valid = True
            tf_secret.backup_codes = updated_codes
            tf_secret.updated_at = datetime.now(timezone.utc)

    if not code_valid:
        raise AuthError(
            message="Invalid TOTP code or backup code",
            code="INVALID_2FA_CODE",
        )

    # Update last login
    user.last_login_at = datetime.now(timezone.utc)
    user.failed_login_attempts = 0
    user.locked_until = None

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
        token_hash=hashlib.sha256(raw_refresh.encode()).hexdigest(),
        expires_at=datetime.now(timezone.utc) + timedelta(
            days=settings.REFRESH_TOKEN_EXPIRE_DAYS
        ),
    )
    db.add(refresh)
    await db.commit()

    # Set refresh token in httpOnly cookie
    response.set_cookie(
        key="refresh_token",
        value=raw_refresh,
        httponly=True,
        secure=settings.APP_ENV == "production",
        samesite="strict",
        max_age=settings.REFRESH_TOKEN_EXPIRE_DAYS * 24 * 60 * 60,
        path="/api/v1/auth",
    )

    return TwoFactorLoginResponse(
        access_token=access_token,
        token_type="bearer",
        expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
    )
