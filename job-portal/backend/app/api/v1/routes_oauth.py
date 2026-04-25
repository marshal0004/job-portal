"""OAuth authentication routes for Google and LinkedIn."""

from fastapi import APIRouter, Depends, Response, Query, Request
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.session import get_db
from app.services.oauth_service import OAuthService
from app.core.config import settings
from app.core.exceptions import AuthError

router = APIRouter(prefix="/auth", tags=["OAuth"])


@router.get("/google")
async def google_auth():
    """Redirect to Google OAuth2 authorization URL."""
    auth_url, state = await OAuthService.get_google_auth_url()
    # In a real-world scenario you'd store `state` in a server-side session
    # or a short-lived cookie to verify on callback.  Here we pass it as a
    # query parameter in the redirect so the frontend can echo it back.
    from fastapi.responses import RedirectResponse
    response = RedirectResponse(url=auth_url)
    # Store state in a short-lived cookie for CSRF verification
    response.set_cookie(
        key="oauth_state",
        value=state,
        httponly=True,
        secure=settings.APP_ENV == "production",
        samesite="lax",
        max_age=600,  # 10 minutes
    )
    return response


@router.get("/google/callback")
async def google_callback(
    request: Request,
    response: Response,
    code: str = Query(..., description="Authorization code from Google"),
    state: str = Query(..., description="State parameter for CSRF verification"),
    db: AsyncSession = Depends(get_db),
):
    """Handle Google OAuth2 callback.

    Exchanges the authorization code for user info, finds or creates a user,
    issues tokens, and redirects to the frontend with tokens in the URL fragment.
    """
    # Verify state parameter matches (CSRF protection)
    stored_state = request.cookies.get("oauth_state")
    if stored_state and stored_state != state:
        raise AuthError(message="Invalid OAuth state parameter", code="OAUTH_INVALID_STATE")

    # Get user info from Google
    google_user = await OAuthService.handle_google_callback(code)

    # Find or create user
    user = await OAuthService.find_or_create_oauth_user(
        db=db,
        provider="google",
        sub=google_user["sub"],
        email=google_user["email"],
        name=google_user.get("name", ""),
    )

    # Create tokens
    access_token, raw_refresh_token = await OAuthService.create_tokens_for_user(db=db, user=user)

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
    # Clear the oauth_state cookie
    response.delete_cookie(key="oauth_state")

    # Redirect to frontend with access token
    redirect_url = (
        f"{settings.FRONTEND_URL}/auth/oauth/callback"
        f"?access_token={access_token}"
        f"&token_type=bearer"
        f"&expires_in={settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60}"
    )
    from fastapi.responses import RedirectResponse
    return RedirectResponse(url=redirect_url, headers=response.headers)


@router.get("/linkedin")
async def linkedin_auth():
    """Redirect to LinkedIn OAuth2 authorization URL."""
    auth_url, state = await OAuthService.get_linkedin_auth_url()
    from fastapi.responses import RedirectResponse
    response = RedirectResponse(url=auth_url)
    # Store state in a short-lived cookie for CSRF verification
    response.set_cookie(
        key="oauth_state",
        value=state,
        httponly=True,
        secure=settings.APP_ENV == "production",
        samesite="lax",
        max_age=600,  # 10 minutes
    )
    return response


@router.get("/linkedin/callback")
async def linkedin_callback(
    request: Request,
    response: Response,
    code: str = Query(..., description="Authorization code from LinkedIn"),
    state: str = Query(..., description="State parameter for CSRF verification"),
    error: str = Query(None, description="Error from LinkedIn if auth failed"),
    db: AsyncSession = Depends(get_db),
):
    """Handle LinkedIn OAuth2 callback.

    Exchanges the authorization code for user info, finds or creates a user,
    issues tokens, and redirects to the frontend with tokens in the URL fragment.
    """
    # Handle user-denied authorization
    if error:
        from fastapi.responses import RedirectResponse
        redirect_url = f"{settings.FRONTEND_URL}/auth/oauth/callback?error={error}"
        return RedirectResponse(url=redirect_url)

    # Verify state parameter matches (CSRF protection)
    stored_state = request.cookies.get("oauth_state")
    if stored_state and stored_state != state:
        raise AuthError(message="Invalid OAuth state parameter", code="OAUTH_INVALID_STATE")

    # Get user info from LinkedIn
    linkedin_user = await OAuthService.handle_linkedin_callback(code)

    # Find or create user
    user = await OAuthService.find_or_create_oauth_user(
        db=db,
        provider="linkedin",
        sub=linkedin_user["sub"],
        email=linkedin_user["email"],
        name=linkedin_user.get("name", ""),
    )

    # Create tokens
    access_token, raw_refresh_token = await OAuthService.create_tokens_for_user(db=db, user=user)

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
    # Clear the oauth_state cookie
    response.delete_cookie(key="oauth_state")

    # Redirect to frontend with access token
    redirect_url = (
        f"{settings.FRONTEND_URL}/auth/oauth/callback"
        f"?access_token={access_token}"
        f"&token_type=bearer"
        f"&expires_in={settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60}"
    )
    from fastapi.responses import RedirectResponse
    return RedirectResponse(url=redirect_url, headers=response.headers)
