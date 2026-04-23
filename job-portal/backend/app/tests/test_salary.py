"""Tests for salary insight endpoints: /salary/*"""

import pytest
from httpx import AsyncClient

from app.models.job import Job


class TestSalaryInsights:
    @pytest.mark.asyncio
    async def test_get_salary_insights(self, client: AsyncClient, published_job: Job):
        """Get salary insights with no filters"""
        resp = await client.get("/api/v1/salary/insights")
        assert resp.status_code == 200
        data = resp.json()
        assert "min" in data
        assert "max" in data
        assert "median" in data
        assert "average" in data
        assert "count" in data
        assert "p25" in data
        assert "p75" in data
        assert "by_experience" in data
        assert "by_location" in data

    @pytest.mark.asyncio
    async def test_get_salary_insights_with_title_filter(
        self, client: AsyncClient, published_job: Job
    ):
        """Get salary insights filtered by title"""
        resp = await client.get("/api/v1/salary/insights", params={"title": "Python"})
        assert resp.status_code == 200
        data = resp.json()
        assert data["count"] >= 0

    @pytest.mark.asyncio
    async def test_get_salary_insights_with_matching_title(
        self, client: AsyncClient, published_job: Job
    ):
        """Salary insights filtered by matching title returns results"""
        resp = await client.get(
            "/api/v1/salary/insights", params={"title": "Python Developer"}
        )
        assert resp.status_code == 200
        data = resp.json()
        assert data["count"] >= 1
        assert data["min"] is not None
        assert data["max"] is not None
        assert data["average"] is not None

    @pytest.mark.asyncio
    async def test_get_salary_insights_with_location_filter(
        self, client: AsyncClient, published_job: Job
    ):
        """Get salary insights filtered by location"""
        resp = await client.get(
            "/api/v1/salary/insights", params={"location": "San Francisco"}
        )
        assert resp.status_code == 200
        data = resp.json()
        assert data["count"] >= 0

    @pytest.mark.asyncio
    async def test_get_salary_insights_empty(self, client: AsyncClient):
        """Salary insights with no matching jobs returns zero stats"""
        resp = await client.get(
            "/api/v1/salary/insights", params={"title": "NonexistentJob12345"}
        )
        assert resp.status_code == 200
        data = resp.json()
        assert data["count"] == 0
        assert data["min"] is None
        assert data["max"] is None
        assert data["median"] is None
        assert data["average"] is None

    @pytest.mark.asyncio
    async def test_get_salary_insights_by_experience(
        self, client: AsyncClient, published_job: Job
    ):
        """Salary insights includes breakdown by experience level"""
        resp = await client.get("/api/v1/salary/insights")
        assert resp.status_code == 200
        data = resp.json()
        assert isinstance(data["by_experience"], list)

    @pytest.mark.asyncio
    async def test_get_salary_insights_by_location(
        self, client: AsyncClient, published_job: Job
    ):
        """Salary insights includes breakdown by location"""
        resp = await client.get("/api/v1/salary/insights")
        assert resp.status_code == 200
        data = resp.json()
        assert isinstance(data["by_location"], list)
        # Published job has location "San Francisco, CA"
        if data["by_location"]:
            loc_entry = data["by_location"][0]
            assert "location" in loc_entry
            assert "avg_min" in loc_entry
            assert "avg_max" in loc_entry
            assert "count" in loc_entry


class TestSalaryCompare:
    @pytest.mark.asyncio
    async def test_compare_salaries(self, client: AsyncClient, published_job: Job):
        """Compare salaries between two roles"""
        resp = await client.get(
            "/api/v1/salary/compare",
            params={"title1": "Python Developer", "title2": "Java Developer"},
        )
        assert resp.status_code == 200
        data = resp.json()
        assert "role1" in data
        assert "role2" in data
        assert data["role1"]["title"] == "Python Developer"
        assert data["role2"]["title"] == "Java Developer"
        assert "stats" in data["role1"]
        assert "stats" in data["role2"]

    @pytest.mark.asyncio
    async def test_compare_salaries_missing_params(self, client: AsyncClient):
        """Compare endpoint requires both title1 and title2"""
        resp = await client.get("/api/v1/salary/compare")
        assert resp.status_code == 422

    @pytest.mark.asyncio
    async def test_compare_salaries_missing_one_param(self, client: AsyncClient):
        """Compare endpoint requires both title1 and title2"""
        resp = await client.get(
            "/api/v1/salary/compare", params={"title1": "Python Developer"}
        )
        assert resp.status_code == 422

    @pytest.mark.asyncio
    async def test_compare_salaries_with_location(
        self, client: AsyncClient, published_job: Job
    ):
        """Compare salaries with location filter"""
        resp = await client.get(
            "/api/v1/salary/compare",
            params={
                "title1": "Python Developer",
                "title2": "Java Developer",
                "location": "San Francisco",
            },
        )
        assert resp.status_code == 200
        data = resp.json()
        assert "role1" in data
        assert "role2" in data

    @pytest.mark.asyncio
    async def test_compare_salaries_no_matches(self, client: AsyncClient):
        """Compare with non-existent titles returns zero counts"""
        resp = await client.get(
            "/api/v1/salary/compare",
            params={"title1": "Nonexistent1", "title2": "Nonexistent2"},
        )
        assert resp.status_code == 200
        data = resp.json()
        assert data["role1"]["stats"]["count"] == 0
        assert data["role2"]["stats"]["count"] == 0
