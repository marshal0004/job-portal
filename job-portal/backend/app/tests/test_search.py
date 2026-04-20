"""Tests for job search functionality — Sprint 1 stubs."""

import pytest
from httpx import AsyncClient


class TestJobSearch:
    @pytest.mark.asyncio
    async def test_search_not_implemented(self, client: AsyncClient):
        resp = await client.get("/api/v1/jobs?q=python")
        assert resp.status_code == 501

    @pytest.mark.asyncio
    async def test_search_with_filters_not_implemented(self, client: AsyncClient):
        resp = await client.get("/api/v1/jobs?location=NYC&employment_type=FULL_TIME")
        assert resp.status_code == 501
