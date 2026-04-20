from fastapi import APIRouter, Depends, Response, Request
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.session import get_db
from app.api.v1.deps import get_current_user, get_current_verified_user
from app.schemas.auth import (
    RegisterRequest, LoginRequest, TokenResponse,
    RefreshTokenResponse, VerifyEmailRequest, ForgotPasswordRequest,
    ResetPasswordRequest, ResendVerificationRequest,
)
from app.schemas.user import UserOut, MeResponse
from app.schemas.common import MessageResponse
from app.services.auth_service import AuthService
from app.services.email_service import EmailService
from app.models.user import User
from app.core.config import settings

router = APIRouter(prefix="/auth", tags=["Authentication"])


@router.post("/register", response_model=dict, status_code=201)
async def register(
    data: RegisterRequest,
    db: AsyncSession = Depends(get_db),
):
    """Register a new user (Job Seeker or Employer)."""
    user = await AuthService.register(
        db=db,
        email=data.email,
        password=data.password,
        role=data.role,
        full_name=data.full_name,
        company_name=data.company_name,
    )

    # Send verification email (async in background)
    verify_url = f"{settings.FRONTEND_URL}/verify-email?token="
    await EmailService.send_welcome_email(user.email, data.full_name or data.company_name or "", verify_url)

    return {
        "user_id": user.id,
        "email": user.email,
        "role": user.role.value,
        "message": "Verification email sent. Please check your inbox.",
    }


@router.post("/login", response_model=TokenResponse)
async def login(
    data: LoginRequest,
    response: Response,
    db: AsyncSession = Depends(get_db),
):
    """Login with email and password. Returns access token + sets refresh cookie."""
    user, access_token, raw_refresh_token = await AuthService.login(
        db=db, email=data.email, password=data.password,
    )

    # Set refresh token in httpOnly cookie
    response.set_cookie(
        key="refresh_token",
        value=raw_refresh_token,
        httponly=True,
        secure=settings.APP_ENV == "production",
        samesite="strict",
        max_age=settings.REFRESH_TOKEN_EXPIRE_DAYS * 24 * 60 * 60,
        path="/api/v1/auth",
    )

    return TokenResponse(
        access_token=access_token,
        token_type="bearer",
        expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
    )


@router.post("/refresh", response_model=RefreshTokenResponse)
async def refresh_token(
    request: Request,
    response: Response,
    db: AsyncSession = Depends(get_db),
):
    """Refresh access token using the refresh cookie."""
    raw_refresh = request.cookies.get("refresh_token")
    if not raw_refresh:
        from app.core.exceptions import AuthError
        raise AuthError(message="No refresh token provided")

    access_token, new_raw_refresh = await AuthService.refresh_access_token(
        db=db, raw_refresh_token=raw_refresh,
    )

    # Set new refresh cookie (rotation)
    response.set_cookie(
        key="refresh_token",
        value=new_raw_refresh,
        httponly=True,
        secure=settings.APP_ENV == "production",
        samesite="strict",
        max_age=settings.REFRESH_TOKEN_EXPIRE_DAYS * 24 * 60 * 60,
        path="/api/v1/auth",
    )

    return RefreshTokenResponse(
        access_token=access_token,
        token_type="bearer",
        expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
    )


@router.post("/logout", response_model=MessageResponse)
async def logout(
    request: Request,
    response: Response,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Logout - revoke refresh token."""
    raw_refresh = request.cookies.get("refresh_token")
    if raw_refresh:
        await AuthService.logout(db=db, raw_refresh_token=raw_refresh)

    response.delete_cookie(key="refresh_token", path="/api/v1/auth")
    return MessageResponse(message="Logged out successfully")


@router.post("/logout-all", response_model=MessageResponse)
async def logout_all(
    request: Request,
    response: Response,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Logout from all devices - revoke all refresh tokens."""
    await AuthService.logout_all(db=db, user_id=user.id)
    response.delete_cookie(key="refresh_token", path="/api/v1/auth")
    return MessageResponse(message="Logged out from all devices")


@router.post("/verify-email", response_model=MessageResponse)
async def verify_email(
    data: VerifyEmailRequest,
    db: AsyncSession = Depends(get_db),
):
    """Verify email address with token."""
    await AuthService.verify_email(db=db, token=data.token)
    return MessageResponse(message="Email verified successfully")


@router.post("/resend-verification", response_model=MessageResponse)
async def resend_verification(
    data: ResendVerificationRequest,
    db: AsyncSession = Depends(get_db),
):
    """Resend email verification link."""
    await AuthService.resend_verification(db=db, email=data.email)
    return MessageResponse(message="If an account exists with that email, a verification link has been sent")


@router.post("/forgot-password", response_model=MessageResponse)
async def forgot_password(
    data: ForgotPasswordRequest,
    db: AsyncSession = Depends(get_db),
):
    """Request a password reset link."""
    await AuthService.forgot_password(db=db, email=data.email)
    return MessageResponse(message="If an account exists with that email, a reset link has been sent")


@router.post("/reset-password", response_model=MessageResponse)
async def reset_password(
    data: ResetPasswordRequest,
    db: AsyncSession = Depends(get_db),
):
    """Reset password using the token from the reset email."""
    await AuthService.reset_password(db=db, token=data.token, new_password=data.new_password)
    return MessageResponse(message="Password reset successfully")
