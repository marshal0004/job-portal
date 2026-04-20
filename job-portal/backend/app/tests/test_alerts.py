"""Tests for job alerts — Sprint 3 stubs."""

import pytest
from httpx import AsyncClient


class TestAlerts:
    @pytest.mark.asyncio
    async def test_list_alerts_not_implemented(self, client: AsyncClient, seeker_token: str):
        resp = await client.get(
            "/api/v1/me/alerts",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert resp.status_code == 501

    @pytest.mark.asyncio
    async def test_create_alert_not_implemented(self, client: AsyncClient, seeker_token: str):
        resp = await client.post(
            "/api/v1/me/alerts",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={"keywords": "python", "location": "NYC"},
        )
        assert resp.status_code == 501

    @pytest.mark.asyncio
    async def test_update_alert_not_implemented(self, client: AsyncClient, seeker_token: str):
        resp = await client.put(
            "/api/v1/me/alerts/1",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={"keywords": "java"},
        )
        assert resp.status_code == 501

    @pytest.mark.asyncio
    async def test_delete_alert_not_implemented(self, client: AsyncClient, seeker_token: str):
        resp = await client.delete(
            "/api/v1/me/alerts/1",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert resp.status_code == 501
