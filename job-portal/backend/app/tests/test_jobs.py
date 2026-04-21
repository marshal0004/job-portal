"""Tests for /jobs/* public endpoints."""

import pytest
from httpx import AsyncClient

from app.models.job import Job


class TestPublicJobs:
    @pytest.mark.asyncio
    async def test_search_jobs(self, client: AsyncClient):
        resp = await client.get("/api/v1/jobs")
        assert resp.status_code == 200
        data = resp.json()
        assert "items" in data
        assert "total" in data
        assert "page" in data
        assert "page_size" in data
        assert "pages" in data

    @pytest.mark.asyncio
    async def test_search_jobs_with_query(self, client: AsyncClient, published_job: Job):
        resp = await client.get("/api/v1/jobs?q=Python")
        assert resp.status_code == 200
        data = resp.json()
        assert data["total"] >= 1

    @pytest.mark.asyncio
    async def test_search_jobs_empty_result(self, client: AsyncClient):
        resp = await client.get("/api/v1/jobs?q=nonexistentjobxyz123")
        assert resp.status_code == 200
        data = resp.json()
        assert data["total"] == 0

    @pytest.mark.asyncio
    async def test_get_job_detail(self, client: AsyncClient, published_job: Job):
        resp = await client.get(f"/api/v1/jobs/{published_job.id}")
        assert resp.status_code == 200
        data = resp.json()
        assert data["title"] == "Senior Python Developer"
        assert data["status"] == "PUBLISHED"

    @pytest.mark.asyncio
    async def test_get_job_detail_not_found(self, client: AsyncClient):
        resp = await client.get("/api/v1/jobs/99999")
        assert resp.status_code == 404

    @pytest.mark.asyncio
    async def test_get_job_detail_draft_not_visible(self, client: AsyncClient, draft_job: Job):
        """Draft jobs should not be visible via the public endpoint."""
        resp = await client.get(f"/api/v1/jobs/{draft_job.id}")
        assert resp.status_code == 404

    @pytest.mark.asyncio
    async def test_apply_to_job(self, client: AsyncClient, published_job: Job, seeker_token: str):
        resp = await client.post(
            f"/api/v1/jobs/{published_job.id}/apply",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={"cover_letter": "I am very interested in this position."},
        )
        assert resp.status_code == 201
        data = resp.json()
        assert "application_id" in data
        assert data["status"] == "APPLIED"

    @pytest.mark.asyncio
    async def test_apply_to_nonexistent_job(self, client: AsyncClient, seeker_token: str):
        resp = await client.post(
            "/api/v1/jobs/99999/apply",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={},
        )
        assert resp.status_code == 404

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
        # First save
        await client.post(
            f"/api/v1/jobs/{published_job.id}/save",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        # Then unsave (toggle)
        resp = await client.post(
            f"/api/v1/jobs/{published_job.id}/save",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert resp.status_code == 200
        data = resp.json()
        assert data["is_saved"] is False
