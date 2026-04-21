"""Tests for job search functionality."""

import pytest
from httpx import AsyncClient

from app.models.job import Job


class TestJobSearch:
    @pytest.mark.asyncio
    async def test_search_jobs_no_filters(self, client: AsyncClient, published_job: Job):
        resp = await client.get("/api/v1/jobs")
        assert resp.status_code == 200
        data = resp.json()
        assert "items" in data
        assert "total" in data
        assert data["total"] >= 1

    @pytest.mark.asyncio
    async def test_search_jobs_with_keyword(self, client: AsyncClient, published_job: Job):
        resp = await client.get("/api/v1/jobs?q=Python")
        assert resp.status_code == 200
        data = resp.json()
        assert data["total"] >= 1
        # Check that results contain the keyword
        assert any("Python" in item["title"] for item in data["items"])

    @pytest.mark.asyncio
    async def test_search_jobs_with_location_filter(self, client: AsyncClient, published_job: Job):
        resp = await client.get("/api/v1/jobs?location=San+Francisco")
        assert resp.status_code == 200
        data = resp.json()
        assert data["total"] >= 1

    @pytest.mark.asyncio
    async def test_search_jobs_with_employment_type_filter(self, client: AsyncClient, published_job: Job):
        resp = await client.get("/api/v1/jobs?employment_type=FULL_TIME")
        assert resp.status_code == 200
        data = resp.json()
        assert data["total"] >= 1

    @pytest.mark.asyncio
    async def test_search_jobs_no_results(self, client: AsyncClient):
        resp = await client.get("/api/v1/jobs?q=zzz_nonexistent_job_zzz")
        assert resp.status_code == 200
        data = resp.json()
        assert data["total"] == 0
        assert data["items"] == []

    @pytest.mark.asyncio
    async def test_search_jobs_pagination(self, client: AsyncClient, published_job: Job):
        resp = await client.get("/api/v1/jobs?page=1&page_size=5")
        assert resp.status_code == 200
        data = resp.json()
        assert data["page"] == 1
        assert data["page_size"] == 5
