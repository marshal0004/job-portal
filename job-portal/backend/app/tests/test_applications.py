"""Tests for /applications/* endpoints."""

import pytest
from httpx import AsyncClient

from app.models.job import Job
from app.models.application import Application


class TestApplications:
    @pytest.mark.asyncio
    async def test_apply_to_job(self, client: AsyncClient, published_job: Job, seeker_token: str):
        resp = await client.post(
            f"/api/v1/jobs/{published_job.id}/apply",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={"cover_letter": "I am interested in this role."},
        )
        assert resp.status_code == 201
        data = resp.json()
        assert "application_id" in data
        assert data["status"] == "APPLIED"

    @pytest.mark.asyncio
    async def test_apply_to_job_duplicate(self, client: AsyncClient, published_job: Job, seeker_token: str):
        # Apply first
        await client.post(
            f"/api/v1/jobs/{published_job.id}/apply",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={},
        )
        # Apply again - should conflict
        resp = await client.post(
            f"/api/v1/jobs/{published_job.id}/apply",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={},
        )
        assert resp.status_code == 409

    @pytest.mark.asyncio
    async def test_list_my_applications(self, client: AsyncClient, published_job: Job, seeker_token: str):
        # Apply first
        await client.post(
            f"/api/v1/jobs/{published_job.id}/apply",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={},
        )
        # List applications
        resp = await client.get(
            "/api/v1/me/applications",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert resp.status_code == 200
        data = resp.json()
        assert "items" in data
        assert "total" in data
        assert data["total"] >= 1

    @pytest.mark.asyncio
    async def test_list_my_applications_empty(self, client: AsyncClient, seeker_token: str):
        resp = await client.get(
            "/api/v1/me/applications",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert resp.status_code == 200
        data = resp.json()
        assert data["items"] == []
        assert data["total"] == 0

    @pytest.mark.asyncio
    async def test_withdraw_application(self, client: AsyncClient, published_job: Job, seeker_token: str):
        # Apply first
        apply_resp = await client.post(
            f"/api/v1/jobs/{published_job.id}/apply",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={},
        )
        app_id = apply_resp.json()["application_id"]

        # Withdraw
        resp = await client.delete(
            f"/api/v1/me/applications/{app_id}",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert resp.status_code == 200
        assert "withdrawn" in resp.json()["message"].lower()

    @pytest.mark.asyncio
    async def test_withdraw_nonexistent_application(self, client: AsyncClient, seeker_token: str):
        resp = await client.delete(
            "/api/v1/me/applications/99999",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert resp.status_code == 404
