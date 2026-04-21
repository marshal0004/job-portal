"""Tests for /admin/* endpoints."""

import pytest
from httpx import AsyncClient

from app.models.user import User


class TestAdmin:
    @pytest.mark.asyncio
    async def test_dashboard(self, client: AsyncClient, admin_token: str):
        resp = await client.get(
            "/api/v1/admin/dashboard",
            headers={"Authorization": f"Bearer {admin_token}"},
        )
        assert resp.status_code == 200
        data = resp.json()
        assert "total_users" in data
        assert "total_seekers" in data
        assert "total_employers" in data
        assert "total_jobs" in data
        assert "active_jobs" in data

    @pytest.mark.asyncio
    async def test_list_users(self, client: AsyncClient, admin_token: str):
        resp = await client.get(
            "/api/v1/admin/users",
            headers={"Authorization": f"Bearer {admin_token}"},
        )
        assert resp.status_code == 200
        data = resp.json()
        assert "items" in data
        assert "total" in data
        assert "page" in data
        assert "page_size" in data
        assert "pages" in data

    @pytest.mark.asyncio
    async def test_list_users_with_search(self, client: AsyncClient, admin_token: str):
        resp = await client.get(
            "/api/v1/admin/users?search=admin",
            headers={"Authorization": f"Bearer {admin_token}"},
        )
        assert resp.status_code == 200
        data = resp.json()
        assert data["total"] >= 1

    @pytest.mark.asyncio
    async def test_update_user_status(self, client: AsyncClient, admin_token: str, seeker_user: User):
        resp = await client.patch(
            f"/api/v1/admin/users/{seeker_user.id}/status",
            headers={"Authorization": f"Bearer {admin_token}"},
            json={"is_active": False},
        )
        assert resp.status_code == 200
        data = resp.json()
        assert data["is_active"] is False

    @pytest.mark.asyncio
    async def test_update_user_status_nonexistent(self, client: AsyncClient, admin_token: str):
        resp = await client.patch(
            "/api/v1/admin/users/99999/status",
            headers={"Authorization": f"Bearer {admin_token}"},
            json={"is_active": False},
        )
        assert resp.status_code == 404

    @pytest.mark.asyncio
    async def test_list_all_jobs(self, client: AsyncClient, admin_token: str):
        resp = await client.get(
            "/api/v1/admin/jobs",
            headers={"Authorization": f"Bearer {admin_token}"},
        )
        assert resp.status_code == 200
        data = resp.json()
        assert "items" in data
        assert "total" in data

    @pytest.mark.asyncio
    async def test_moderate_job_hide(self, client: AsyncClient, admin_token: str, published_job):
        resp = await client.patch(
            f"/api/v1/admin/jobs/{published_job.id}/moderate",
            headers={"Authorization": f"Bearer {admin_token}"},
            json={"action": "hide"},
        )
        assert resp.status_code == 200
        data = resp.json()
        assert data["status"] == "CLOSED"

    @pytest.mark.asyncio
    async def test_moderate_job_restore(self, client: AsyncClient, admin_token: str, published_job):
        resp = await client.patch(
            f"/api/v1/admin/jobs/{published_job.id}/moderate",
            headers={"Authorization": f"Bearer {admin_token}"},
            json={"action": "restore"},
        )
        assert resp.status_code == 200
        data = resp.json()
        assert data["status"] == "PUBLISHED"

    @pytest.mark.asyncio
    async def test_moderate_job_nonexistent(self, client: AsyncClient, admin_token: str):
        resp = await client.patch(
            "/api/v1/admin/jobs/99999/moderate",
            headers={"Authorization": f"Bearer {admin_token}"},
            json={"action": "hide"},
        )
        assert resp.status_code == 404

    @pytest.mark.asyncio
    async def test_seeker_cannot_access_admin(self, client: AsyncClient, seeker_token: str):
        resp = await client.get(
            "/api/v1/admin/dashboard",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert resp.status_code == 403

    @pytest.mark.asyncio
    async def test_unauthenticated_cannot_access_admin(self, client: AsyncClient):
        resp = await client.get("/api/v1/admin/dashboard")
        assert resp.status_code == 401
