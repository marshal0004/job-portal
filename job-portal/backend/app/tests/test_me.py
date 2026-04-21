"""Tests for /me/* endpoints."""

import pytest
from httpx import AsyncClient

from app.models.user import User


class TestGetMe:
    @pytest.mark.asyncio
    async def test_get_me_authenticated(self, client: AsyncClient, seeker_user: User, seeker_token: str):
        resp = await client.get(
            "/api/v1/me",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert resp.status_code == 200
        data = resp.json()
        assert data["user"]["email"] == "seeker@test.com"
        assert data["user"]["role"] == "JOB_SEEKER"
        assert data["profile"] is not None
        assert data["profile"]["full_name"] == "Test Seeker"

    @pytest.mark.asyncio
    async def test_get_me_unauthenticated(self, client: AsyncClient):
        resp = await client.get("/api/v1/me")
        assert resp.status_code == 401


class TestUpdateProfile:
    @pytest.mark.asyncio
    async def test_update_seeker_profile(self, client: AsyncClient, seeker_user: User, seeker_token: str):
        resp = await client.put(
            "/api/v1/me/profile",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={
                "full_name": "Updated Name",
                "headline": "Senior Developer",
                "location": "San Francisco",
            },
        )
        assert resp.status_code == 200
        data = resp.json()
        # The endpoint returns the profile directly
        assert data["full_name"] == "Updated Name"
        assert data["headline"] == "Senior Developer"

    @pytest.mark.asyncio
    async def test_update_seeker_profile_employer_forbidden(
        self, client: AsyncClient, employer_user: User, employer_token: str
    ):
        resp = await client.put(
            "/api/v1/me/profile",
            headers={"Authorization": f"Bearer {employer_token}"},
            json={"full_name": "Hacker"},
        )
        # The /me/profile PUT route uses get_job_seeker dependency which returns 403 for employers
        assert resp.status_code == 403


class TestNotifications:
    @pytest.mark.asyncio
    async def test_list_notifications_empty(self, client: AsyncClient, seeker_token: str):
        resp = await client.get(
            "/api/v1/me/notifications",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert resp.status_code == 200
        data = resp.json()
        assert data["items"] == []
        assert data["total"] == 0

    @pytest.mark.asyncio
    async def test_unread_count(self, client: AsyncClient, seeker_token: str):
        resp = await client.get(
            "/api/v1/me/notifications/count",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert resp.status_code == 200
        assert resp.json()["count"] == 0


class TestAccountDeletion:
    @pytest.mark.asyncio
    async def test_request_account_deletion(self, client: AsyncClient, seeker_token: str):
        resp = await client.delete(
            "/api/v1/me",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert resp.status_code == 200
        assert "deletion" in resp.json()["message"].lower()


class TestDataExport:
    @pytest.mark.asyncio
    async def test_export_data(self, client: AsyncClient, seeker_token: str):
        resp = await client.get(
            "/api/v1/me/export",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert resp.status_code == 200
        data = resp.json()
        assert "user" in data
        assert data["user"]["email"] == "seeker@test.com"
