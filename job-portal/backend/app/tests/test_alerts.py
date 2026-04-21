"""Tests for job alerts."""

import pytest
from httpx import AsyncClient


class TestAlerts:
    @pytest.mark.asyncio
    async def test_list_alerts_empty(self, client: AsyncClient, seeker_token: str):
        resp = await client.get(
            "/api/v1/me/alerts",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert resp.status_code == 200
        data = resp.json()
        assert data["items"] == []

    @pytest.mark.asyncio
    async def test_create_alert(self, client: AsyncClient, seeker_token: str):
        resp = await client.post(
            "/api/v1/me/alerts",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={"keywords": "python", "location": "NYC"},
        )
        assert resp.status_code == 201
        data = resp.json()
        assert data["keywords"] == "python"
        assert data["location"] == "NYC"

    @pytest.mark.asyncio
    async def test_update_alert(self, client: AsyncClient, seeker_token: str):
        # Create an alert first
        create_resp = await client.post(
            "/api/v1/me/alerts",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={"keywords": "python", "location": "NYC"},
        )
        alert_id = create_resp.json()["id"]

        # Update the alert
        resp = await client.put(
            f"/api/v1/me/alerts/{alert_id}",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={"keywords": "java"},
        )
        assert resp.status_code == 200
        data = resp.json()
        assert data["keywords"] == "java"

    @pytest.mark.asyncio
    async def test_update_alert_not_found(self, client: AsyncClient, seeker_token: str):
        resp = await client.put(
            "/api/v1/me/alerts/99999",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={"keywords": "java"},
        )
        assert resp.status_code == 404

    @pytest.mark.asyncio
    async def test_delete_alert(self, client: AsyncClient, seeker_token: str):
        # Create an alert first
        create_resp = await client.post(
            "/api/v1/me/alerts",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={"keywords": "python", "location": "NYC"},
        )
        alert_id = create_resp.json()["id"]

        # Delete the alert
        resp = await client.delete(
            f"/api/v1/me/alerts/{alert_id}",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert resp.status_code == 200
        assert "deleted" in resp.json()["message"].lower()

    @pytest.mark.asyncio
    async def test_delete_alert_not_found(self, client: AsyncClient, seeker_token: str):
        resp = await client.delete(
            "/api/v1/me/alerts/99999",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert resp.status_code == 404

    @pytest.mark.asyncio
    async def test_list_alerts_after_create(self, client: AsyncClient, seeker_token: str):
        # Create an alert
        await client.post(
            "/api/v1/me/alerts",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={"keywords": "python", "location": "NYC"},
        )
        # List alerts
        resp = await client.get(
            "/api/v1/me/alerts",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert resp.status_code == 200
        data = resp.json()
        assert len(data["items"]) >= 1
