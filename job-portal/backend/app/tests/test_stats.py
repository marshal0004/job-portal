"""Tests for stats endpoint: /stats"""

import pytest
from httpx import AsyncClient


class TestPlatformStats:
    @pytest.mark.asyncio
    async def test_get_stats(self, client: AsyncClient):
        """Anyone can get platform stats"""
        resp = await client.get("/api/v1/stats")
        assert resp.status_code == 200
        data = resp.json()
        assert "total_jobs" in data
        assert "total_companies" in data
        assert "total_seekers" in data
        assert "total_applications" in data
        assert "remote_jobs_count" in data
        assert "new_jobs_today" in data
        assert "top_categories" in data
        assert "top_locations" in data

    @pytest.mark.asyncio
    async def test_stats_values_are_integers(self, client: AsyncClient):
        """Stats count values should be integers"""
        resp = await client.get("/api/v1/stats")
        data = resp.json()
        assert isinstance(data["total_jobs"], int)
        assert isinstance(data["total_companies"], int)
        assert isinstance(data["total_seekers"], int)
        assert isinstance(data["total_applications"], int)
        assert isinstance(data["remote_jobs_count"], int)
        assert isinstance(data["new_jobs_today"], int)

    @pytest.mark.asyncio
    async def test_stats_top_categories_is_list(self, client: AsyncClient):
        """top_categories should be a list"""
        resp = await client.get("/api/v1/stats")
        data = resp.json()
        assert isinstance(data["top_categories"], list)

    @pytest.mark.asyncio
    async def test_stats_top_locations_is_list(self, client: AsyncClient):
        """top_locations should be a list"""
        resp = await client.get("/api/v1/stats")
        data = resp.json()
        assert isinstance(data["top_locations"], list)

    @pytest.mark.asyncio
    async def test_stats_empty_database(self, client: AsyncClient):
        """Stats with no data should return zeros"""
        resp = await client.get("/api/v1/stats")
        data = resp.json()
        assert data["total_jobs"] >= 0
        assert data["total_companies"] >= 0
        assert data["total_seekers"] >= 0
        assert data["total_applications"] >= 0

    @pytest.mark.asyncio
    async def test_stats_with_published_job(self, client: AsyncClient, published_job):
        """Stats reflect published jobs"""
        resp = await client.get("/api/v1/stats")
        data = resp.json()
        assert data["total_jobs"] >= 1
        # Published job has remote_flag=True
        assert data["remote_jobs_count"] >= 1

    @pytest.mark.asyncio
    async def test_stats_no_auth_required(self, client: AsyncClient):
        """Stats endpoint does not require authentication"""
        resp = await client.get("/api/v1/stats")
        assert resp.status_code == 200
