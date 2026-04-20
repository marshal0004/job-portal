"""Tests for /admin/* endpoints — Sprint 3 stubs."""

import pytest
from httpx import AsyncClient


class TestAdmin:
    @pytest.mark.asyncio
    async def test_dashboard_not_implemented(self, client: AsyncClient, admin_token: str):
        resp = await client.get(
            "/api/v1/admin/dashboard",
            headers={"Authorization": f"Bearer {admin_token}"},
        )
        assert resp.status_code == 501

    @pytest.mark.asyncio
    async def test_list_users_not_implemented(self, client: AsyncClient, admin_token: str):
        resp = await client.get(
            "/api/v1/admin/users",
            headers={"Authorization": f"Bearer {admin_token}"},
        )
        assert resp.status_code == 501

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
