"""Tests for auth endpoints: /auth/*"""

import pytest
from httpx import AsyncClient

from app.core.security import hash_password
from app.models.user import User, UserRole


class TestRegister:
    @pytest.mark.asyncio
    async def test_register_job_seeker(self, client: AsyncClient):
        resp = await client.post(
            "/api/v1/auth/register",
            json={
                "email": "newseeker@test.com",
                "password": "SecurePass123!",
                "role": "JOB_SEEKER",
                "full_name": "John Doe",
            },
        )
        assert resp.status_code == 201
        data = resp.json()
        assert data["email"] == "newseeker@test.com"
        assert data["role"] == "JOB_SEEKER"
        assert "user_id" in data

    @pytest.mark.asyncio
    async def test_register_employer(self, client: AsyncClient):
        resp = await client.post(
            "/api/v1/auth/register",
            json={
                "email": "newemployer@test.com",
                "password": "SecurePass123!",
                "role": "EMPLOYER",
                "full_name": "Jane Smith",
                "company_name": "Acme Inc",
            },
        )
        assert resp.status_code == 201
        data = resp.json()
        assert data["role"] == "EMPLOYER"

    @pytest.mark.asyncio
    async def test_register_duplicate_email(self, client: AsyncClient, seeker_user: User):
        resp = await client.post(
            "/api/v1/auth/register",
            json={
                "email": "seeker@test.com",
                "password": "SecurePass123!",
                "role": "JOB_SEEKER",
                "full_name": "Duplicate",
            },
        )
        assert resp.status_code == 409

    @pytest.mark.asyncio
    async def test_register_short_password(self, client: AsyncClient):
        resp = await client.post(
            "/api/v1/auth/register",
            json={
                "email": "short@test.com",
                "password": "123",
                "role": "JOB_SEEKER",
                "full_name": "Short Pass",
            },
        )
        assert resp.status_code == 422


class TestLogin:
    @pytest.mark.asyncio
    async def test_login_success(self, client: AsyncClient, seeker_user: User):
        resp = await client.post(
            "/api/v1/auth/login",
            json={"email": "seeker@test.com", "password": "TestPass123!"},
        )
        assert resp.status_code == 200
        data = resp.json()
        assert "access_token" in data
        assert data["token_type"] == "bearer"
        assert "refresh_token" in resp.cookies or "set-cookie" in resp.headers

    @pytest.mark.asyncio
    async def test_login_wrong_password(self, client: AsyncClient, seeker_user: User):
        resp = await client.post(
            "/api/v1/auth/login",
            json={"email": "seeker@test.com", "password": "WrongPass123!"},
        )
        assert resp.status_code == 401

    @pytest.mark.asyncio
    async def test_login_nonexistent_user(self, client: AsyncClient):
        resp = await client.post(
            "/api/v1/auth/login",
            json={"email": "nonexistent@test.com", "password": "Whatever123!"},
        )
        assert resp.status_code == 401


class TestRefreshToken:
    @pytest.mark.asyncio
    async def test_refresh_success(self, client: AsyncClient, seeker_user: User):
        # Login first
        login_resp = await client.post(
            "/api/v1/auth/login",
            json={"email": "seeker@test.com", "password": "TestPass123!"},
        )
        assert login_resp.status_code == 200

        # Refresh
        refresh_resp = await client.post("/api/v1/auth/refresh")
        assert refresh_resp.status_code == 200
        data = refresh_resp.json()
        assert "access_token" in data

    @pytest.mark.asyncio
    async def test_refresh_without_cookie(self, client: AsyncClient):
        resp = await client.post("/api/v1/auth/refresh")
        assert resp.status_code == 401


class TestLogout:
    @pytest.mark.asyncio
    async def test_logout(self, client: AsyncClient, seeker_token: str):
        resp = await client.post(
            "/api/v1/auth/logout",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert resp.status_code == 200

    @pytest.mark.asyncio
    async def test_logout_all(self, client: AsyncClient, seeker_token: str):
        resp = await client.post(
            "/api/v1/auth/logout-all",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert resp.status_code == 200


class TestEmailVerification:
    @pytest.mark.asyncio
    async def test_verify_email_invalid_token(self, client: AsyncClient):
        resp = await client.post(
            "/api/v1/auth/verify-email",
            json={"token": "invalid-token"},
        )
        # AuthService.verify_email raises ValidationError (422) for invalid tokens
        assert resp.status_code == 422

    @pytest.mark.asyncio
    async def test_resend_verification(self, client: AsyncClient, seeker_user: User, seeker_token: str):
        resp = await client.post(
            "/api/v1/auth/resend-verification",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={"email": "seeker@test.com"},
        )
        assert resp.status_code == 200


class TestPasswordReset:
    @pytest.mark.asyncio
    async def test_forgot_password(self, client: AsyncClient, seeker_user: User):
        resp = await client.post(
            "/api/v1/auth/forgot-password",
            json={"email": "seeker@test.com"},
        )
        assert resp.status_code == 200

    @pytest.mark.asyncio
    async def test_forgot_password_nonexistent_email(self, client: AsyncClient):
        resp = await client.post(
            "/api/v1/auth/forgot-password",
            json={"email": "nonexistent@test.com"},
        )
        # Should still return 200 to not reveal user existence
        assert resp.status_code == 200

    @pytest.mark.asyncio
    async def test_reset_password_invalid_token(self, client: AsyncClient):
        resp = await client.post(
            "/api/v1/auth/reset-password",
            json={"token": "invalid-token", "new_password": "NewPass123!"},
        )
        # AuthService.reset_password raises ValidationError (422) for invalid tokens
        assert resp.status_code == 422
