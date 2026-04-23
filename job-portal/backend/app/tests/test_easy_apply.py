"""Tests for /jobs/{job_id}/easy-apply endpoint."""

import pytest
from httpx import AsyncClient

from app.models.job import Job
from app.models.application import Application


class TestEasyApply:
    @pytest.mark.asyncio
    async def test_easy_apply_success(
        self, client: AsyncClient, published_job: Job, seeker_token: str
    ):
        resp = await client.post(
            f"/api/v1/jobs/{published_job.id}/easy-apply",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert resp.status_code == 201
        data = resp.json()
        assert "application_id" in data
        assert data["status"] == "APPLIED"
        assert "job_title" in data
        assert "message" in data

    @pytest.mark.asyncio
    async def test_easy_apply_duplicate(
        self, client: AsyncClient, published_job: Job, seeker_token: str
    ):
        # Apply first
        await client.post(
            f"/api/v1/jobs/{published_job.id}/easy-apply",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        # Try applying again
        resp = await client.post(
            f"/api/v1/jobs/{published_job.id}/easy-apply",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert resp.status_code == 409

    @pytest.mark.asyncio
    async def test_easy_apply_non_published_job(
        self, client: AsyncClient, draft_job: Job, seeker_token: str
    ):
        resp = await client.post(
            f"/api/v1/jobs/{draft_job.id}/easy-apply",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert resp.status_code == 404

    @pytest.mark.asyncio
    async def test_easy_apply_nonexistent_job(
        self, client: AsyncClient, seeker_token: str
    ):
        resp = await client.post(
            "/api/v1/jobs/99999/easy-apply",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert resp.status_code == 404

    @pytest.mark.asyncio
    async def test_easy_apply_unauthenticated(
        self, client: AsyncClient, published_job: Job
    ):
        resp = await client.post(
            f"/api/v1/jobs/{published_job.id}/easy-apply",
        )
        assert resp.status_code == 401

    @pytest.mark.asyncio
    async def test_easy_apply_employer_forbidden(
        self, client: AsyncClient, published_job: Job, employer_token: str
    ):
        resp = await client.post(
            f"/api/v1/jobs/{published_job.id}/easy-apply",
            headers={"Authorization": f"Bearer {employer_token}"},
        )
        # Employers should be blocked (requires job seeker role)
        assert resp.status_code == 403

    @pytest.mark.asyncio
    async def test_easy_apply_auto_fills_profile_data(
        self, client: AsyncClient, published_job: Job, seeker_token: str
    ):
        resp = await client.post(
            f"/api/v1/jobs/{published_job.id}/easy-apply",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert resp.status_code == 201
        data = resp.json()
        # Should include job title and company name from auto-fill
        assert data["job_title"] is not None
