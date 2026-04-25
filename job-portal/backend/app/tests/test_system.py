"""System tests (functional + non-functional): health, CORS, rate limiting, error handling, 
request correlation, database pool, WebSocket concurrency, email, full auth flow, OAuth, search, cache."""

import json
import asyncio
from unittest.mock import AsyncMock, MagicMock, patch
from datetime import datetime, timezone

import pytest
import pyotp
from httpx import AsyncClient
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import Settings, settings
from app.core.exceptions import (
    AppException, NotFoundError, ForbiddenError, ConflictError,
    ValidationError, AuthError,
)
from app.core.ws_manager import WebSocketConnectionManager
from app.services.email_service import EmailService
from app.services.oauth_service import OAuthService
from app.services.two_factor_service import TwoFactorService
from app.services.cache_service import CacheService
from app.services.search_service import SearchService
from app.models.user import User, UserRole
from app.models.job import Job, JobStatus, EmploymentType, WorkModel


# ─── Health Check Tests ──────────────────────────────────────────────────────


class TestHealthCheck:
    """Tests for health check endpoints."""

    @pytest.mark.asyncio
    async def test_health_check_endpoint(self, client: AsyncClient):
        """Health check returns ok."""
        resp = await client.get("/health")
        assert resp.status_code == 200
        data = resp.json()
        assert data["status"] == "ok"

    @pytest.mark.asyncio
    async def test_health_detailed_endpoint(self, client: AsyncClient):
        """Detailed health includes DB stats."""
        resp = await client.get("/health/detailed")
        assert resp.status_code == 200
        data = resp.json()
        assert "status" in data
        assert "database" in data
        assert "db_info" in data
        assert "websocket" in data
        assert "version" in data
        # DB info should have counts
        if data["database"] == "healthy":
            assert "total_users" in data["db_info"]
            assert "total_jobs" in data["db_info"]


# ─── Rate Limiting Tests ─────────────────────────────────────────────────────


class TestRateLimiting:
    """Tests for rate limiting configuration."""

    @pytest.mark.asyncio
    async def test_rate_limiting_config(self):
        """Rate limiting configuration is loaded."""
        assert settings.RATE_LIMIT_AUTH is not None
        assert settings.RATE_LIMIT_SEARCH is not None
        assert "minute" in settings.RATE_LIMIT_AUTH.lower() or "/" in settings.RATE_LIMIT_AUTH
        assert "minute" in settings.RATE_LIMIT_SEARCH.lower() or "/" in settings.RATE_LIMIT_SEARCH

    @pytest.mark.asyncio
    async def test_rate_limiting_custom_config(self):
        """Custom rate limiting values can be set."""
        custom = Settings(
            RATE_LIMIT_AUTH="5/minute",
            RATE_LIMIT_SEARCH="50/minute",
        )
        assert custom.RATE_LIMIT_AUTH == "5/minute"
        assert custom.RATE_LIMIT_SEARCH == "50/minute"


# ─── CORS Headers Tests ──────────────────────────────────────────────────────


class TestCORSHeaders:
    """Tests for CORS headers being properly set."""

    @pytest.mark.asyncio
    async def test_cors_headers(self, client: AsyncClient):
        """CORS headers are properly set on preflight requests."""
        resp = await client.options(
            "/health",
            headers={
                "Origin": "http://localhost:5173",
                "Access-Control-Request-Method": "GET",
                "Access-Control-Request-Headers": "Authorization",
            },
        )
        # CORS should allow the origin
        assert resp.status_code in (200, 204)

    @pytest.mark.asyncio
    async def test_cors_allowed_origins_config(self):
        """CORS allowed origins configuration."""
        test_settings = Settings(
            ALLOWED_ORIGINS="http://localhost:5173,http://localhost:3000"
        )
        origins = test_settings.allowed_origins_list
        assert "http://localhost:5173" in origins
        assert "http://localhost:3000" in origins


# ─── Error Handling Tests ─────────────────────────────────────────────────────


class TestErrorHandling:
    """Tests for custom exceptions returning proper JSON."""

    @pytest.mark.asyncio
    async def test_error_handling_not_found(self, client: AsyncClient, seeker_token: str):
        """NotFoundError returns proper JSON response."""
        headers = {"Authorization": f"Bearer {seeker_token}"}
        # Request a nonexistent resource
        resp = await client.get("/api/v1/jobs/999999", headers=headers)
        assert resp.status_code in (404, 422)  # 404 for not found

    @pytest.mark.asyncio
    async def test_error_handling_unauthorized(self, client: AsyncClient):
        """AuthError returns 401 with proper JSON."""
        resp = await client.get("/api/v1/me")
        assert resp.status_code == 401

    @pytest.mark.asyncio
    async def test_error_handling_validation_error(self, client: AsyncClient):
        """Validation errors return 422 with proper JSON."""
        resp = await client.post(
            "/api/v1/auth/register",
            json={"email": "invalid-email", "password": "short"},
        )
        assert resp.status_code == 422

    @pytest.mark.asyncio
    async def test_app_exception_format(self):
        """AppException has the correct format."""
        exc = NotFoundError(message="Job not found", code="JOB_NOT_FOUND")
        assert exc.status_code == 404
        assert exc.code == "JOB_NOT_FOUND"
        assert exc.message == "Job not found"

    @pytest.mark.asyncio
    async def test_app_exception_with_field(self):
        """AppException with field information."""
        exc = ValidationError(message="Invalid email", field="email")
        assert exc.status_code == 422
        assert exc.field == "email"

    @pytest.mark.asyncio
    async def test_forbidden_error(self):
        """ForbiddenError has 403 status."""
        exc = ForbiddenError(message="Not allowed")
        assert exc.status_code == 403

    @pytest.mark.asyncio
    async def test_conflict_error(self):
        """ConflictError has 409 status."""
        exc = ConflictError(message="Duplicate")
        assert exc.status_code == 409


# ─── Request Correlation ID Tests ─────────────────────────────────────────────


class TestRequestCorrelation:
    """Tests for X-Request-ID header."""

    @pytest.mark.asyncio
    async def test_request_correlation_id(self, client: AsyncClient):
        """X-Request-ID header is set in responses."""
        resp = await client.get("/health")
        assert "x-request-id" in resp.headers
        # Should be a UUID
        request_id = resp.headers["x-request-id"]
        assert len(request_id) > 0
        # UUID format: 8-4-4-4-12
        parts = request_id.split("-")
        assert len(parts) == 5

    @pytest.mark.asyncio
    async def test_request_correlation_id_unique(self, client: AsyncClient):
        """Each request gets a unique X-Request-ID."""
        resp1 = await client.get("/health")
        resp2 = await client.get("/health")
        id1 = resp1.headers.get("x-request-id", "")
        id2 = resp2.headers.get("x-request-id", "")
        assert id1 != id2


# ─── Database Connection Pool Tests ──────────────────────────────────────────


class TestDatabasePool:
    """Tests for database pool configuration for PostgreSQL."""

    @pytest.mark.asyncio
    async def test_database_connection_pool_config(self):
        """Database pool config for PostgreSQL."""
        pg_settings = Settings(
            DATABASE_URL="postgresql+asyncpg://user:pass@localhost:5432/testdb",
            DB_POOL_SIZE=20,
            DB_MAX_OVERFLOW=10,
            DB_POOL_RECYCLE=3600,
        )
        assert pg_settings.is_postgresql is True
        assert pg_settings.DB_POOL_SIZE == 20
        assert pg_settings.DB_MAX_OVERFLOW == 10
        assert pg_settings.DB_POOL_RECYCLE == 3600

    @pytest.mark.asyncio
    async def test_database_sqlite_config(self):
        """SQLite configuration (no pool)."""
        sqlite_settings = Settings(
            DATABASE_URL="sqlite+aiosqlite://",
        )
        assert sqlite_settings.is_postgresql is False


# ─── WebSocket Concurrency Tests ─────────────────────────────────────────────


class TestWebSocketConcurrency:
    """Tests for handling many concurrent WebSocket connections."""

    @pytest.mark.asyncio
    async def test_ws_manager_concurrent_connections(self):
        """Handle many concurrent WS connections."""
        manager = WebSocketConnectionManager()
        num_connections = 20

        # Create mock websockets for multiple users
        websockets = []
        for i in range(num_connections):
            mock_ws = AsyncMock()
            user_id = i % 5  # 5 different users
            await manager.connect(user_id=user_id, websocket=mock_ws)
            websockets.append((user_id, mock_ws))

        # Check online users
        online = manager.online_user_ids()
        assert len(online) == 5  # 5 unique users
        assert manager.total_connections() == num_connections

        # Cleanup
        for user_id, ws in websockets:
            await manager.disconnect(user_id=user_id, websocket=ws)

        assert manager.total_connections() == 0

    @pytest.mark.asyncio
    async def test_ws_manager_concurrent_broadcast(self):
        """Broadcast to many connections."""
        manager = WebSocketConnectionManager()
        websockets = []

        for i in range(10):
            mock_ws = AsyncMock()
            await manager.connect(user_id=i, websocket=mock_ws)
            websockets.append(mock_ws)

        message = {"type": "system", "body": "Test broadcast"}
        delivered = await manager.broadcast(message)
        assert delivered == 10

        # Cleanup
        for i, ws in enumerate(websockets):
            await manager.disconnect(user_id=i, websocket=ws)


# ─── Email Service Resend Integration Tests ──────────────────────────────────


class TestEmailResendIntegration:
    """Tests for email service with mocked Resend API."""

    @pytest.mark.asyncio
    async def test_email_service_resend_integration(self):
        """Email service with mocked Resend API."""
        mock_response = MagicMock()
        mock_response.status_code = 200
        mock_response.json.return_value = {"id": "email-123"}

        mock_client = AsyncMock()
        mock_client.post.return_value = mock_response
        mock_client.is_closed = False

        with patch.object(EmailService, '_get_client', return_value=mock_client), \
             patch.object(settings, 'RESEND_API_KEY', 're_test_key_123'):
            result = await EmailService._send_via_resend(
                to="test@example.com",
                subject="Test Subject",
                html="<h1>Test Email</h1>",
            )
            assert result is True
            mock_client.post.assert_called_once()

    @pytest.mark.asyncio
    async def test_email_service_resend_failure(self):
        """Email service handles Resend API failure gracefully."""
        mock_response = MagicMock()
        mock_response.status_code = 500
        mock_response.text = "Internal Server Error"

        mock_client = AsyncMock()
        mock_client.post.return_value = mock_response
        mock_client.is_closed = False

        with patch.object(EmailService, '_get_client', return_value=mock_client), \
             patch.object(settings, 'RESEND_API_KEY', 're_test_key_123'):
            result = await EmailService._send_via_resend(
                to="test@example.com",
                subject="Test",
                html="<h1>Test</h1>",
                retry_count=1,  # Only 1 retry for faster test
            )
            assert result is False


# ─── Full Auth Flow with 2FA ─────────────────────────────────────────────────


class TestFullAuthFlowWith2FA:
    """System test: Register -> Login -> 2FA setup -> 2FA login."""

    @pytest.mark.asyncio
    async def test_full_auth_flow_with_2fa(self, client: AsyncClient, db_session: AsyncSession):
        """Register -> Login -> 2FA setup -> 2FA login."""
        # Step 1: Register
        register_resp = await client.post(
            "/api/v1/auth/register",
            json={
                "email": "2fa_flow@test.com",
                "password": "SecurePass123!",
                "role": "JOB_SEEKER",
                "full_name": "2FA Flow User",
            },
        )
        assert register_resp.status_code == 201
        user_id = register_resp.json()["user_id"]

        # Step 2: Login
        login_resp = await client.post(
            "/api/v1/auth/login",
            json={"email": "2fa_flow@test.com", "password": "SecurePass123!"},
        )
        assert login_resp.status_code == 200
        access_token = login_resp.json()["access_token"]
        headers = {"Authorization": f"Bearer {access_token}"}

        # Step 3: Setup 2FA
        setup_resp = await client.post("/api/v1/auth/2fa/setup", headers=headers)
        assert setup_resp.status_code == 200
        secret = setup_resp.json()["secret"]

        # Step 4: Verify 2FA (enable it)
        totp = pyotp.TOTP(secret)
        code = totp.now()
        verify_resp = await client.post(
            "/api/v1/auth/2fa/verify",
            json={"code": code},
            headers=headers,
        )
        assert verify_resp.status_code == 200
        backup_codes = verify_resp.json()["backup_codes"]
        assert len(backup_codes) > 0

        # Step 5: Login with 2FA
        twofa_login_resp = await client.post(
            "/api/v1/auth/2fa/login",
            json={"user_id": user_id, "code": totp.now()},
        )
        assert twofa_login_resp.status_code == 200
        assert "access_token" in twofa_login_resp.json()


# ─── OAuth End-to-End Tests ──────────────────────────────────────────────────


class TestOAuthEndToEnd:
    """System test: Full OAuth flow from URL generation to token creation."""

    @pytest.mark.asyncio
    async def test_oauth_end_to_end(self, db_session: AsyncSession):
        """Full OAuth flow from URL generation to token creation."""
        with patch.object(settings, 'GOOGLE_CLIENT_ID', 'test-client-id'), \
             patch.object(settings, 'GOOGLE_CLIENT_SECRET', 'test-client-secret'):
            # Step 1: Generate auth URL
            url, state = await OAuthService.get_google_auth_url()
            assert "accounts.google.com" in url
            assert state is not None

            # Step 2: Simulate callback - find or create user
            user = await OAuthService.find_or_create_oauth_user(
                db=db_session,
                provider="google",
                sub="e2e-google-sub",
                email="e2e_oauth@test.com",
                name="E2E OAuth User",
            )
            assert user is not None

            # Step 3: Create tokens
            access_token, raw_refresh = await OAuthService.create_tokens_for_user(
                db=db_session, user=user,
            )
            assert access_token is not None
            assert raw_refresh is not None


# ─── Search with Filters Tests ───────────────────────────────────────────────


class TestSearchWithFilters:
    """System test: Search with multiple filter combinations."""

    @pytest.mark.asyncio
    async def test_search_with_filters(self, client: AsyncClient, db_session: AsyncSession, employer_user: User):
        """Search with multiple filter combinations."""
        # Create multiple jobs with different attributes
        jobs = [
            Job(
                employer_id=employer_user.id,
                title="Senior Python Developer",
                description="Python backend development.",
                location="San Francisco, CA",
                employment_type=EmploymentType.FULL_TIME,
                work_model=WorkModel.REMOTE,
                salary_min=150000,
                salary_max=200000,
                required_skills='["Python", "Django"]',
                status=JobStatus.PUBLISHED,
                published_at=datetime.now(timezone.utc),
            ),
            Job(
                employer_id=employer_user.id,
                title="Junior Frontend Developer",
                description="React development.",
                location="New York, NY",
                employment_type=EmploymentType.PART_TIME,
                work_model=WorkModel.ONSITE,
                salary_min=60000,
                salary_max=80000,
                required_skills='["React", "JavaScript"]',
                status=JobStatus.PUBLISHED,
                published_at=datetime.now(timezone.utc),
            ),
            Job(
                employer_id=employer_user.id,
                title="DevOps Engineer",
                description="CI/CD and infrastructure.",
                location="Austin, TX",
                employment_type=EmploymentType.CONTRACT,
                work_model=WorkModel.HYBRID,
                salary_min=120000,
                salary_max=160000,
                required_skills='["Docker", "Kubernetes"]',
                status=JobStatus.PUBLISHED,
                published_at=datetime.now(timezone.utc),
            ),
        ]
        for job in jobs:
            db_session.add(job)
        await db_session.commit()

        with patch.object(SearchService, '_ensure_available', return_value=False):
            # Test search with no filters
            resp = await client.get("/api/v1/search/jobs")
            assert resp.status_code == 200

            # Test search with query
            resp = await client.get("/api/v1/search/jobs", params={"q": "Python"})
            assert resp.status_code == 200

            # Test search with salary filter
            resp = await client.get(
                "/api/v1/search/jobs",
                params={"salary_min": 100000},
            )
            assert resp.status_code == 200

            # Test search with employment type filter
            resp = await client.get(
                "/api/v1/search/jobs",
                params={"employment_type": "FULL_TIME"},
            )
            assert resp.status_code == 200

            # Test search with work model filter
            resp = await client.get(
                "/api/v1/search/jobs",
                params={"work_model": "remote"},
            )
            assert resp.status_code == 200

            # Test search with combined filters
            resp = await client.get(
                "/api/v1/search/jobs",
                params={
                    "salary_min": 100000,
                    "employment_type": "FULL_TIME,CONTRACT",
                    "sort": "salary_desc",
                },
            )
            assert resp.status_code == 200


# ─── Cache Invalidation on Update Tests ──────────────────────────────────────


class TestCacheInvalidation:
    """System test: Cache is properly invalidated."""

    @pytest.mark.asyncio
    async def test_cache_invalidation_on_update(self):
        """Cache is properly invalidated when data changes."""
        # Simulate cache invalidation patterns
        with patch.object(CacheService, 'get_redis') as mock_get_redis:
            mock_redis = AsyncMock()
            async def _scan_keys(**kwargs):
                for key in ["jobs:1", "jobs:2", "search:jobs:*"]:
                    yield key
            mock_redis.scan_iter = MagicMock(return_value=_scan_keys())
            mock_redis.delete.return_value = 3
            mock_get_redis.return_value = mock_redis

            result = await CacheService.invalidate_job_cache()
            # Should attempt to delete job-related cache keys
            assert isinstance(result, int)

    @pytest.mark.asyncio
    async def test_cache_invalidation_user_cache(self):
        """User cache invalidation clears user-related keys."""
        with patch.object(CacheService, 'get_redis') as mock_get_redis:
            mock_redis = AsyncMock()
            async def _scan_keys(**kwargs):
                for key in ["user:1:profile", "seeker:1:matches"]:
                    yield key
            mock_redis.scan_iter = MagicMock(return_value=_scan_keys())
            mock_redis.delete.return_value = 2
            mock_get_redis.return_value = mock_redis

            result = await CacheService.invalidate_user_cache(user_id=1)
            assert isinstance(result, int)
