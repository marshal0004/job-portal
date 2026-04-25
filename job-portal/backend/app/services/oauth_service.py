"""OAuth service for Google and LinkedIn authentication."""

import hashlib
import secrets
import urllib.parse
from datetime import datetime, timedelta, timezone
from typing import Optional, Tuple

import httpx
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.security import create_access_token, generate_refresh_token
from app.core.exceptions import AuthError, ConflictError, NotFoundError
from app.models.user import User, UserRole
from app.models.profile import JobSeekerProfile
from app.models.token import RefreshToken


def _hash_token(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


class OAuthService:
    """Handles OAuth2 authentication flows for Google and LinkedIn."""

    # ------------------------------------------------------------------ #
    #  Google OAuth
    # ------------------------------------------------------------------ #

    @staticmethod
    async def get_google_auth_url(state: Optional[str] = None) -> Tuple[str, str]:
        """Generate Google OAuth2 authorization URL.

        Args:
            state: Optional CSRF state parameter. If not provided, a random one is generated.

        Returns:
            Tuple of (authorization_url, state) where state should be stored for verification.
        """
        if not settings.google_oauth_enabled:
            raise AuthError(message="Google OAuth is not configured", code="OAUTH_NOT_CONFIGURED")

        if not state:
            state = secrets.token_urlsafe(32)

        params = {
            "client_id": settings.GOOGLE_CLIENT_ID,
            "redirect_uri": settings.GOOGLE_REDIRECT_URI,
            "scope": "openid email profile",
            "response_type": "code",
            "state": state,
            "access_type": "offline",
            "prompt": "consent",
        }
        base_url = "https://accounts.google.com/o/oauth2/v2/auth"
        return f"{base_url}?{urllib.parse.urlencode(params)}", state

    @staticmethod
    async def handle_google_callback(code: str) -> dict:
        """Exchange authorization code for tokens and fetch user info from Google.

        Args:
            code: Authorization code received from Google OAuth callback.

        Returns:
            Dict with keys: sub, email, name, picture

        Raises:
            AuthError: If code exchange fails or user info cannot be retrieved.
        """
        if not settings.google_oauth_enabled:
            raise AuthError(message="Google OAuth is not configured", code="OAUTH_NOT_CONFIGURED")

        # Exchange code for access token
        token_url = "https://oauth2.googleapis.com/token"
        token_data = {
            "client_id": settings.GOOGLE_CLIENT_ID,
            "client_secret": settings.GOOGLE_CLIENT_SECRET,
            "code": code,
            "redirect_uri": settings.GOOGLE_REDIRECT_URI,
            "grant_type": "authorization_code",
        }

        async with httpx.AsyncClient(timeout=30.0) as client:
            try:
                token_response = await client.post(token_url, data=token_data)
                token_response.raise_for_status()
            except httpx.HTTPStatusError as exc:
                raise AuthError(
                    message=f"Failed to exchange Google authorization code: {exc.response.text}",
                    code="OAUTH_TOKEN_ERROR",
                )
            except httpx.RequestError as exc:
                raise AuthError(
                    message=f"Google OAuth token request failed: {str(exc)}",
                    code="OAUTH_NETWORK_ERROR",
                )

            token_json = token_response.json()
            access_token = token_json.get("access_token")
            if not access_token:
                raise AuthError(message="No access token in Google response", code="OAUTH_TOKEN_ERROR")

            # Fetch user info
            userinfo_url = "https://www.googleapis.com/oauth2/v3/userinfo"
            headers = {"Authorization": f"Bearer {access_token}"}

            try:
                userinfo_response = await client.get(userinfo_url, headers=headers)
                userinfo_response.raise_for_status()
            except httpx.HTTPStatusError as exc:
                raise AuthError(
                    message=f"Failed to fetch Google user info: {exc.response.text}",
                    code="OAUTH_USERINFO_ERROR",
                )
            except httpx.RequestError as exc:
                raise AuthError(
                    message=f"Google user info request failed: {str(exc)}",
                    code="OAUTH_NETWORK_ERROR",
                )

        userinfo = userinfo_response.json()

        sub = userinfo.get("sub")
        email = userinfo.get("email")
        name = userinfo.get("name", "")

        if not sub or not email:
            raise AuthError(
                message="Google user info missing required fields (sub, email)",
                code="OAUTH_USERINFO_INCOMPLETE",
            )

        return {
            "sub": sub,
            "email": email.lower(),
            "name": name,
            "picture": userinfo.get("picture"),
            "email_verified": userinfo.get("email_verified", False),
        }

    # ------------------------------------------------------------------ #
    #  LinkedIn OAuth
    # ------------------------------------------------------------------ #

    @staticmethod
    async def get_linkedin_auth_url(state: Optional[str] = None) -> Tuple[str, str]:
        """Generate LinkedIn OAuth2 authorization URL.

        Args:
            state: Optional CSRF state parameter. If not provided, a random one is generated.

        Returns:
            Tuple of (authorization_url, state).
        """
        if not settings.linkedin_oauth_enabled:
            raise AuthError(message="LinkedIn OAuth is not configured", code="OAUTH_NOT_CONFIGURED")

        if not state:
            state = secrets.token_urlsafe(32)

        params = {
            "client_id": settings.LINKEDIN_CLIENT_ID,
            "redirect_uri": settings.LINKEDIN_REDIRECT_URI,
            "scope": "r_liteprofile r_emailaddress",
            "response_type": "code",
            "state": state,
        }
        base_url = "https://www.linkedin.com/oauth/v2/authorization"
        return f"{base_url}?{urllib.parse.urlencode(params)}", state

    @staticmethod
    async def handle_linkedin_callback(code: str) -> dict:
        """Exchange authorization code for tokens and fetch user info from LinkedIn.

        Args:
            code: Authorization code received from LinkedIn OAuth callback.

        Returns:
            Dict with keys: sub, email, first_name, last_name

        Raises:
            AuthError: If code exchange fails or user info cannot be retrieved.
        """
        if not settings.linkedin_oauth_enabled:
            raise AuthError(message="LinkedIn OAuth is not configured", code="OAUTH_NOT_CONFIGURED")

        # Exchange code for access token
        token_url = "https://www.linkedin.com/oauth/v2/accessToken"
        token_data = {
            "client_id": settings.LINKEDIN_CLIENT_ID,
            "client_secret": settings.LINKEDIN_CLIENT_SECRET,
            "code": code,
            "redirect_uri": settings.LINKEDIN_REDIRECT_URI,
            "grant_type": "authorization_code",
        }
        token_headers = {
            "Content-Type": "application/x-www-form-urlencoded",
        }

        async with httpx.AsyncClient(timeout=30.0) as client:
            try:
                token_response = await client.post(
                    token_url, data=token_data, headers=token_headers
                )
                token_response.raise_for_status()
            except httpx.HTTPStatusError as exc:
                raise AuthError(
                    message=f"Failed to exchange LinkedIn authorization code: {exc.response.text}",
                    code="OAUTH_TOKEN_ERROR",
                )
            except httpx.RequestError as exc:
                raise AuthError(
                    message=f"LinkedIn OAuth token request failed: {str(exc)}",
                    code="OAUTH_NETWORK_ERROR",
                )

            token_json = token_response.json()
            access_token = token_json.get("access_token")
            if not access_token:
                raise AuthError(
                    message="No access token in LinkedIn response",
                    code="OAUTH_TOKEN_ERROR",
                )

            auth_headers = {"Authorization": f"Bearer {access_token}"}

            # Fetch email
            email_url = (
                "https://api.linkedin.com/v2/emailAddress"
                "?q=members&projection=(elements*(handle~))"
            )
            try:
                email_response = await client.get(email_url, headers=auth_headers)
                email_response.raise_for_status()
            except httpx.HTTPStatusError as exc:
                raise AuthError(
                    message=f"Failed to fetch LinkedIn email: {exc.response.text}",
                    code="OAUTH_USERINFO_ERROR",
                )
            except httpx.RequestError as exc:
                raise AuthError(
                    message=f"LinkedIn email request failed: {str(exc)}",
                    code="OAUTH_NETWORK_ERROR",
                )

            # Fetch profile (id, name)
            profile_url = (
                "https://api.linkedin.com/v2/me"
                "?projection=(id,localizedFirstName,localizedLastName)"
            )
            try:
                profile_response = await client.get(profile_url, headers=auth_headers)
                profile_response.raise_for_status()
            except httpx.HTTPStatusError as exc:
                raise AuthError(
                    message=f"Failed to fetch LinkedIn profile: {exc.response.text}",
                    code="OAUTH_USERINFO_ERROR",
                )
            except httpx.RequestError as exc:
                raise AuthError(
                    message=f"LinkedIn profile request failed: {str(exc)}",
                    code="OAUTH_NETWORK_ERROR",
                )

        profile_data = profile_response.json()
        email_data = email_response.json()

        # Extract email
        email = None
        try:
            elements = email_data.get("elements", [])
            if elements:
                handle = elements[0].get("handle~", {})
                email = handle.get("emailAddress")
        except (KeyError, IndexError):
            pass

        sub = profile_data.get("id")
        first_name = profile_data.get("localizedFirstName", "")
        last_name = profile_data.get("localizedLastName", "")

        if not sub or not email:
            raise AuthError(
                message="LinkedIn user info missing required fields (id, email)",
                code="OAUTH_USERINFO_INCOMPLETE",
            )

        return {
            "sub": sub,
            "email": email.lower(),
            "first_name": first_name,
            "last_name": last_name,
            "name": f"{first_name} {last_name}".strip(),
        }

    # ------------------------------------------------------------------ #
    #  Find or Create OAuth User
    # ------------------------------------------------------------------ #

    @staticmethod
    async def find_or_create_oauth_user(
        db: AsyncSession,
        provider: str,
        sub: str,
        email: str,
        name: str,
    ) -> User:
        """Find an existing user by OAuth provider+sub or email, or create a new one.

        Logic:
        1. Look for a user with matching oauth_provider + oauth_sub → return that user.
        2. Look for a user with matching email → link OAuth to that account and return.
        3. Otherwise, create a new user with the given OAuth details.

        Args:
            db: Async database session.
            provider: OAuth provider name (e.g. "google", "linkedin").
            sub: Unique user identifier from the provider.
            email: User email from the provider.
            name: Display name from the provider.

        Returns:
            The found or newly created User object.

        Raises:
            ConflictError: If a user with the same OAuth provider but different sub exists.
        """
        # 1. Try to find by provider + sub
        result = await db.execute(
            select(User).where(
                User.oauth_provider == provider,
                User.oauth_sub == sub,
            )
        )
        user = result.scalar_one_or_none()
        if user:
            return user

        # 2. Try to find by email (link existing account)
        result = await db.execute(
            select(User).where(func.lower(User.email) == email.lower())
        )
        user = result.scalar_one_or_none()
        if user:
            # Link OAuth to existing account
            user.oauth_provider = provider
            user.oauth_sub = sub
            # Auto-verify email if OAuth provider confirms it
            user.email_verified = True
            await db.commit()
            await db.refresh(user)
            return user

        # 3. Create new user
        user = User(
            email=email.lower(),
            password_hash=None,  # OAuth users may not have a password
            role=UserRole.JOB_SEEKER,
            oauth_provider=provider,
            oauth_sub=sub,
            email_verified=True,  # OAuth providers verify emails
            is_active=True,
        )
        db.add(user)
        await db.flush()

        # Create job seeker profile with the name from OAuth
        profile = JobSeekerProfile(
            user_id=user.id,
            full_name=name or "",
        )
        db.add(profile)
        await db.commit()
        await db.refresh(user)

        return user

    @staticmethod
    async def create_tokens_for_user(
        db: AsyncSession,
        user: User,
    ) -> Tuple[str, str]:
        """Create access token and refresh token for an OAuth-authenticated user.

        Args:
            db: Async database session.
            user: The authenticated User.

        Returns:
            Tuple of (access_token, raw_refresh_token).
        """
        # Update last login
        user.last_login_at = datetime.now(timezone.utc)

        access_token = create_access_token({
            "sub": str(user.id),
            "role": user.role.value,
            "email": user.email,
        })

        raw_refresh = generate_refresh_token()
        refresh = RefreshToken(
            user_id=user.id,
            token_hash=_hash_token(raw_refresh),
            expires_at=datetime.now(timezone.utc) + timedelta(
                days=settings.REFRESH_TOKEN_EXPIRE_DAYS
            ),
        )
        db.add(refresh)
        await db.commit()

        return access_token, raw_refresh
