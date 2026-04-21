"""Tests for saved jobs."""

import pytest
from httpx import AsyncClient

from app.models.job import Job


class TestSavedJobs:
    @pytest.mark.asyncio
    async def test_list_saved_jobs_empty(self, client: AsyncClient, seeker_token: str):
        resp = await client.get(
            "/api/v1/me/saved-jobs",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert resp.status_code == 200
        data = resp.json()
        assert data["items"] == []
        assert data["total"] == 0

    @pytest.mark.asyncio
    async def test_save_job(self, client: AsyncClient, published_job: Job, seeker_token: str):
        resp = await client.post(
            f"/api/v1/jobs/{published_job.id}/save",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert resp.status_code == 200
        data = resp.json()
        assert data["is_saved"] is True

    @pytest.mark.asyncio
    async def test_unsave_job(self, client: AsyncClient, published_job: Job, seeker_token: str):
        # Save first
        await client.post(
            f"/api/v1/jobs/{published_job.id}/save",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        # Unsave (toggle)
        resp = await client.post(
            f"/api/v1/jobs/{published_job.id}/save",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert resp.status_code == 200
        data = resp.json()
        assert data["is_saved"] is False

    @pytest.mark.asyncio
    async def test_list_saved_jobs_after_save(self, client: AsyncClient, published_job: Job, seeker_token: str):
        # Save a job
        await client.post(
            f"/api/v1/jobs/{published_job.id}/save",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        # List saved jobs
        resp = await client.get(
            "/api/v1/me/saved-jobs",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert resp.status_code == 200
        data = resp.json()
        assert data["total"] >= 1
