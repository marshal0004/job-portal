"""Tests for /applications/* endpoints — Sprint 2 stubs."""

import pytest
from httpx import AsyncClient


class TestApplications:
    @pytest.mark.asyncio
    async def test_apply_not_implemented(self, client: AsyncClient, seeker_token: str):
        resp = await client.post(
            "/api/v1/jobs/1/apply",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert resp.status_code == 501

    @pytest.mark.asyncio
    async def test_list_my_applications_not_implemented(self, client: AsyncClient, seeker_token: str):
        resp = await client.get(
            "/api/v1/me/applications",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert resp.status_code == 501

    @pytest.mark.asyncio
    async def test_withdraw_not_implemented(self, client: AsyncClient, seeker_token: str):
        resp = await client.delete(
            "/api/v1/me/applications/1",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert resp.status_code == 501
