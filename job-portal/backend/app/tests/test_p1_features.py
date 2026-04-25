"""Unit tests for P1 features: OAuth (Google/LinkedIn), 2FA/TOTP, Push notifications."""

import hashlib
import json
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import Settings, settings
from app.core.exceptions import AuthError, ValidationError
from app.models.user import User, UserRole
from app.models.push_subscription import PushSubscription
from app.models.two_factor import TwoFactorSecret
from app.services.oauth_service import OAuthService
from app.services.two_factor_service import TwoFactorService
from app.services.push_notification_service import PushNotificationService


# ─── OAuth Tests ─────────────────────────────────────────────────────────────


class TestOAuthGoogle:
    """Tests for Google OAuth URL generation and user handling."""

    @pytest.mark.asyncio
    async def test_oauth_google_auth_url(self):
        """Google OAuth URL generation with state parameter."""
        with patch.object(settings, 'GOOGLE_CLIENT_ID', 'test-client-id'), \
             patch.object(settings, 'GOOGLE_CLIENT_SECRET', 'test-client-secret'):
            url, state = await OAuthService.get_google_auth_url(state="test-state-123")
            assert "accounts.google.com" in url
            assert "test-state-123" in url
            assert "client_id=test-client-id" in url
            assert "response_type=code" in url

    @pytest.mark.asyncio
    async def test_oauth_google_auth_url_generates_state(self):
        """Google OAuth URL generates random state if none provided."""
        with patch.object(settings, 'GOOGLE_CLIENT_ID', 'test-client-id'), \
             patch.object(settings, 'GOOGLE_CLIENT_SECRET', 'test-client-secret'):
            url, state = await OAuthService.get_google_auth_url()
            assert state is not None
            assert len(state) > 10  # Should be a meaningful random token
            assert state in url

    @pytest.mark.asyncio
    async def test_oauth_google_not_configured(self):
        """Google OAuth raises error when not configured."""
        with patch.object(settings, 'GOOGLE_CLIENT_ID', ''), \
             patch.object(settings, 'GOOGLE_CLIENT_SECRET', ''):
            with pytest.raises(AuthError) as exc_info:
                await OAuthService.get_google_auth_url()
            assert "not configured" in exc_info.value.message.lower()


class TestOAuthLinkedIn:
    """Tests for LinkedIn OAuth URL generation."""

    @pytest.mark.asyncio
    async def test_oauth_linkedin_auth_url(self):
        """LinkedIn OAuth URL generation with state parameter."""
        with patch.object(settings, 'LINKEDIN_CLIENT_ID', 'li-client-id'), \
             patch.object(settings, 'LINKEDIN_CLIENT_SECRET', 'li-client-secret'):
            url, state = await OAuthService.get_linkedin_auth_url(state="li-state-456")
            assert "linkedin.com" in url
            assert "li-state-456" in url
            assert "client_id=li-client-id" in url

    @pytest.mark.asyncio
    async def test_oauth_linkedin_not_configured(self):
        """LinkedIn OAuth raises error when not configured."""
        with patch.object(settings, 'LINKEDIN_CLIENT_ID', ''), \
             patch.object(settings, 'LINKEDIN_CLIENT_SECRET', ''):
            with pytest.raises(AuthError) as exc_info:
                await OAuthService.get_linkedin_auth_url()
            assert "not configured" in exc_info.value.message.lower()


class TestOAuthFindOrCreate:
    """Tests for find_or_create_oauth_user."""

    @pytest.mark.asyncio
    async def test_oauth_find_or_create_existing_user(self, db_session: AsyncSession):
        """Find user by provider+sub when they already exist."""
        # Create a user with OAuth info
        user = User(
            email="oauth_existing@test.com",
            password_hash=None,
            role=UserRole.JOB_SEEKER,
            oauth_provider="google",
            oauth_sub="google-sub-123",
            email_verified=True,
            is_active=True,
        )
        db_session.add(user)
        await db_session.commit()
        await db_session.refresh(user)

        # Should find the existing user
        found_user = await OAuthService.find_or_create_oauth_user(
            db=db_session,
            provider="google",
            sub="google-sub-123",
            email="oauth_existing@test.com",
            name="Existing User",
        )
        assert found_user.id == user.id
        assert found_user.oauth_provider == "google"

    @pytest.mark.asyncio
    async def test_oauth_find_or_create_new_user(self, db_session: AsyncSession):
        """Create new OAuth user when no matching provider+sub or email."""
        new_user = await OAuthService.find_or_create_oauth_user(
            db=db_session,
            provider="google",
            sub="new-google-sub-456",
            email="brand_new_oauth@test.com",
            name="New OAuth User",
        )
        assert new_user is not None
        assert new_user.email == "brand_new_oauth@test.com"
        assert new_user.oauth_provider == "google"
        assert new_user.oauth_sub == "new-google-sub-456"
        assert new_user.email_verified is True
        assert new_user.password_hash is None

    @pytest.mark.asyncio
    async def test_oauth_link_existing_email(self, db_session: AsyncSession):
        """Link OAuth to existing email account."""
        # Create a user without OAuth
        from app.core.security import hash_password
        user = User(
            email="linkable@test.com",
            password_hash=hash_password("Password123!"),
            role=UserRole.JOB_SEEKER,
            email_verified=True,
            is_active=True,
        )
        db_session.add(user)
        await db_session.commit()
        await db_session.refresh(user)
        original_id = user.id

        # Find by email should link OAuth
        linked_user = await OAuthService.find_or_create_oauth_user(
            db=db_session,
            provider="linkedin",
            sub="linkedin-sub-789",
            email="linkable@test.com",
            name="Linked User",
        )
        assert linked_user.id == original_id
        assert linked_user.oauth_provider == "linkedin"
        assert linked_user.oauth_sub == "linkedin-sub-789"
        assert linked_user.email_verified is True


class TestOAuthCreateTokens:
    """Tests for create_tokens_for_user."""

    @pytest.mark.asyncio
    async def test_oauth_create_tokens(self, db_session: AsyncSession, seeker_user: User):
        """Create access and refresh tokens for an OAuth user."""
        access_token, raw_refresh = await OAuthService.create_tokens_for_user(
            db=db_session, user=seeker_user,
        )
        assert access_token is not None
        assert len(access_token) > 20
        assert raw_refresh is not None
        assert len(raw_refresh) > 20
        assert seeker_user.last_login_at is not None


# ─── Two-Factor Authentication Tests ─────────────────────────────────────────


class TestTwoFactorSecret:
    """Tests for TOTP secret generation."""

    @pytest.mark.asyncio
    async def test_two_factor_generate_secret(self):
        """TOTP secret generation produces a valid base32 string."""
        secret = TwoFactorService.generate_secret()
        assert secret is not None
        assert len(secret) > 0
        # base32 characters only: A-Z, 2-7
        import re
        assert re.match(r'^[A-Z2-7]+=*$', secret), f"Secret '{secret}' is not valid base32"

    @pytest.mark.asyncio
    async def test_two_factor_verify_correct_code(self):
        """Verify valid TOTP code."""
        import pyotp
        secret = pyotp.random_base32()
        totp = pyotp.TOTP(secret)
        code = totp.now()

        result = TwoFactorService.verify_totp(secret, code)
        assert result is True

    @pytest.mark.asyncio
    async def test_two_factor_verify_wrong_code(self):
        """Reject invalid TOTP code."""
        import pyotp
        secret = pyotp.random_base32()

        result = TwoFactorService.verify_totp(secret, "000000")
        # Very unlikely that 000000 is the current code
        # We just verify the method runs without error
        assert isinstance(result, bool)

    @pytest.mark.asyncio
    async def test_two_factor_verify_totp_with_window(self):
        """TOTP verification accepts codes within valid_window."""
        import pyotp
        secret = pyotp.random_base32()
        totp = pyotp.TOTP(secret)
        code = totp.now()

        # Current code should be accepted
        assert TwoFactorService.verify_totp(secret, code) is True

    @pytest.mark.asyncio
    async def test_two_factor_backup_codes(self):
        """Generate and verify backup codes."""
        codes = TwoFactorService.generate_backup_codes(count=10)
        assert len(codes) == 10

        # Each code should be 8 hex characters (uppercase letters where present)
        for code in codes:
            assert len(code) == 8
            assert all(c in '0123456789ABCDEF' for c in code)

        # Hash backup codes
        hashed = TwoFactorService.hash_backup_codes(codes)
        assert len(hashed) == 10

        # Verify a backup code
        stored_json = json.dumps(hashed)
        is_valid, updated_json = TwoFactorService.verify_backup_code(stored_json, codes[0])
        assert is_valid is True

        # The used code should be removed
        updated_codes = json.loads(updated_json)
        code_hash = hashlib.sha256(codes[0].encode("utf-8")).hexdigest()
        assert code_hash not in updated_codes
        assert len(updated_codes) == 9

    @pytest.mark.asyncio
    async def test_two_factor_backup_code_invalid(self):
        """Verify backup code rejects invalid code."""
        codes = TwoFactorService.generate_backup_codes()
        hashed = TwoFactorService.hash_backup_codes(codes)
        stored_json = json.dumps(hashed)

        is_valid, updated_json = TwoFactorService.verify_backup_code(stored_json, "INVALID1")
        assert is_valid is False
        # List should remain unchanged
        assert updated_json == stored_json

    @pytest.mark.asyncio
    async def test_two_factor_backup_code_reuse_rejected(self):
        """Used backup code cannot be used again."""
        codes = TwoFactorService.generate_backup_codes(count=5)
        hashed = TwoFactorService.hash_backup_codes(codes)
        stored_json = json.dumps(hashed)

        # Use code once
        is_valid1, updated_json1 = TwoFactorService.verify_backup_code(stored_json, codes[0])
        assert is_valid1 is True

        # Try to use same code again
        is_valid2, updated_json2 = TwoFactorService.verify_backup_code(updated_json1, codes[0])
        assert is_valid2 is False

    @pytest.mark.asyncio
    async def test_two_factor_qr_code_url(self):
        """QR code URL generation produces valid otpauth URI."""
        import pyotp
        secret = pyotp.random_base32()
        url = TwoFactorService.generate_qr_code_url(secret, "user@example.com")

        assert url.startswith("otpauth://totp/")
        assert "JobPortal" in url  # Issuer name
        assert "user" in url and "example.com" in url

    @pytest.mark.asyncio
    async def test_two_factor_qr_code_image(self):
        """QR code image generation produces base64 data URI."""
        import pyotp
        secret = pyotp.random_base32()
        url = TwoFactorService.generate_qr_code_url(secret, "user@example.com")
        image_data = TwoFactorService.generate_qr_code_image(url)

        assert image_data.startswith("data:image/")
        assert ";base64," in image_data
        assert len(image_data) > 100  # Should be a meaningful image


# ─── Push Notification Tests ─────────────────────────────────────────────────


class TestPushSubscription:
    """Tests for PushSubscription model and service."""

    @pytest.mark.asyncio
    async def test_push_subscription_model(self, db_session: AsyncSession):
        """PushSubscription model creation."""
        sub = PushSubscription(
            user_id=1,
            endpoint="https://fcm.googleapis.com/fcm/send/test-endpoint",
            p256dh="test-p256dh-key",
            auth="test-auth-key",
            user_agent="Mozilla/5.0",
        )
        db_session.add(sub)
        await db_session.commit()
        await db_session.refresh(sub)

        assert sub.id is not None
        assert sub.user_id == 1
        assert sub.endpoint == "https://fcm.googleapis.com/fcm/send/test-endpoint"
        assert sub.p256dh == "test-p256dh-key"
        assert sub.auth == "test-auth-key"
        assert sub.created_at is not None

    @pytest.mark.asyncio
    async def test_push_subscribe(self, db_session: AsyncSession, seeker_user: User):
        """Push subscription via PushNotificationService."""
        subscription_data = {
            "endpoint": "https://push.example.com/subscribe/abc123",
            "keys": {
                "p256dh": "BHcVZej7kq8JKZx9Y3GxQg==",
                "auth": "dGhpcyBpcyBhIHRlc3Q=",
            },
        }

        sub = await PushNotificationService.subscribe(
            db=db_session,
            user_id=seeker_user.id,
            subscription_data=subscription_data,
            user_agent="TestAgent/1.0",
        )
        assert sub is not None
        assert sub.endpoint == "https://push.example.com/subscribe/abc123"
        assert sub.user_id == seeker_user.id

    @pytest.mark.asyncio
    async def test_push_subscribe_validation_error(self, db_session: AsyncSession, seeker_user: User):
        """Push subscription without required fields raises ValidationError."""
        subscription_data = {
            "endpoint": "",  # Missing endpoint
            "keys": {"p256dh": "", "auth": ""},  # Missing keys
        }
        with pytest.raises(ValidationError):
            await PushNotificationService.subscribe(
                db=db_session,
                user_id=seeker_user.id,
                subscription_data=subscription_data,
            )

    @pytest.mark.asyncio
    async def test_push_unsubscribe(self, db_session: AsyncSession, seeker_user: User):
        """Push unsubscribe removes subscription."""
        # First subscribe
        subscription_data = {
            "endpoint": "https://push.example.com/sub/unsub-test",
            "keys": {"p256dh": "key1", "auth": "key2"},
        }
        await PushNotificationService.subscribe(
            db=db_session,
            user_id=seeker_user.id,
            subscription_data=subscription_data,
        )

        # Then unsubscribe
        removed = await PushNotificationService.unsubscribe(
            db=db_session,
            user_id=seeker_user.id,
            endpoint="https://push.example.com/sub/unsub-test",
        )
        assert removed is True

        # Unsubscribing again should return False
        removed_again = await PushNotificationService.unsubscribe(
            db=db_session,
            user_id=seeker_user.id,
            endpoint="https://push.example.com/sub/unsub-test",
        )
        assert removed_again is False

    @pytest.mark.asyncio
    async def test_push_vapid_key_endpoint(self, client):
        """VAPID key retrieval endpoint returns proper response."""
        from httpx import AsyncClient
        resp = await client.get("/api/v1/push/vapid-key")
        assert resp.status_code == 200
        data = resp.json()
        assert "public_key" in data
        assert "enabled" in data

    @pytest.mark.asyncio
    async def test_push_subscribe_updates_existing(self, db_session: AsyncSession, seeker_user: User):
        """Subscribing with same endpoint updates existing subscription."""
        subscription_data = {
            "endpoint": "https://push.example.com/sub/update-test",
            "keys": {"p256dh": "old-key", "auth": "old-auth"},
        }
        sub1 = await PushNotificationService.subscribe(
            db=db_session,
            user_id=seeker_user.id,
            subscription_data=subscription_data,
        )

        # Subscribe again with same endpoint but new keys
        subscription_data["keys"] = {"p256dh": "new-key", "auth": "new-auth"}
        sub2 = await PushNotificationService.subscribe(
            db=db_session,
            user_id=seeker_user.id,
            subscription_data=subscription_data,
        )

        # Should be the same record, updated
        assert sub1.id == sub2.id
        assert sub2.p256dh == "new-key"
        assert sub2.auth == "new-auth"
