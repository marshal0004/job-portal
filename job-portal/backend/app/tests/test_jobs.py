"""Tests for /jobs/* public endpoints."""

import pytest
from httpx import AsyncClient


class TestPublicJobs:
    @pytest.mark.asyncio
    async def test_search_jobs_not_implemented(self, client: AsyncClient):
        resp = await client.get("/api/v1/jobs")
        assert resp.status_code == 501

    @pytest.mark.asyncio
    async def test_get_job_detail_not_implemented(self, client: AsyncClient):
        resp = await client.get("/api/v1/jobs/1")
        assert resp.status_code == 501
