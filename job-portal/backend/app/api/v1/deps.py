from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.security import decode_access_token
from app.models.user import User, UserRole
from app.db.session import get_db
from app.core.exceptions import AuthError, ForbiddenError, EmailNotVerifiedError

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/v1/auth/login")


async def get_current_user(
    token: str = Depends(oauth2_scheme),
    db: AsyncSession = Depends(get_db),
) -> User:
    payload = decode_access_token(token)
    if not payload:
        raise AuthError(message="Invalid or expired token")
    user_id = payload.get("sub")
    if not user_id:
        raise AuthError(message="Invalid token payload")
    result = await db.execute(select(User).where(User.id == int(user_id)))
    user = result.scalar_one_or_none()
    if not user or not user.is_active:
        raise AuthError(message="User not found or inactive")
    return user


async def get_current_verified_user(user: User = Depends(get_current_user)) -> User:
    if not user.email_verified:
        raise EmailNotVerifiedError()
    return user


async def get_job_seeker(user: User = Depends(get_current_verified_user)) -> User:
    if user.role != UserRole.JOB_SEEKER:
        raise ForbiddenError(message="Job seekers only")
    return user


async def get_employer(user: User = Depends(get_current_verified_user)) -> User:
    if user.role != UserRole.EMPLOYER:
        raise ForbiddenError(message="Employers only")
    return user


async def get_admin(user: User = Depends(get_current_user)) -> User:
    if user.role != UserRole.ADMIN:
        raise ForbiddenError(message="Admins only")
    return user
