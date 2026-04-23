"""Tests for recommendation endpoints: /recommendations/*"""

import pytest
from httpx import AsyncClient

from app.models.user import User


class TestRecommendations:
    @pytest.mark.asyncio
    async def test_get_recommendations_authenticated(
        self,
        client: AsyncClient,
        seeker_user: User,
        seeker_token: str,
    ):
        """Authenticated seeker can get personalized recommendations"""
        resp = await client.get(
            "/api/v1/recommendations",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert resp.status_code == 200
        data = resp.json()
        assert "items" in data
        assert "total" in data
        assert "page" in data
        assert "page_size" in data
        assert "pages" in data

    @pytest.mark.asyncio
    async def test_get_recommendations_unauthenticated(self, client: AsyncClient):
        """Unauthenticated users cannot get recommendations"""
        resp = await client.get("/api/v1/recommendations")
        assert resp.status_code in [401, 403]

    @pytest.mark.asyncio
    async def test_get_recommendations_employer_forbidden(
        self,
        client: AsyncClient,
        employer_token: str,
    ):
        """Employers cannot get job recommendations"""
        resp = await client.get(
            "/api/v1/recommendations",
            headers={"Authorization": f"Bearer {employer_token}"},
        )
        assert resp.status_code == 403

    @pytest.mark.asyncio
    async def test_get_recommendations_pagination(
        self,
        client: AsyncClient,
        seeker_user: User,
        seeker_token: str,
    ):
        """Recommendations support pagination"""
        resp = await client.get(
            "/api/v1/recommendations",
            params={"page": 1, "page_size": 5},
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert resp.status_code == 200
        data = resp.json()
        assert data["page"] == 1
        assert data["page_size"] == 5

    @pytest.mark.asyncio
    async def test_get_recommendations_with_published_jobs(
        self,
        client: AsyncClient,
        seeker_user: User,
        seeker_token: str,
        published_job,
    ):
        """Recommendations include published jobs"""
        resp = await client.get(
            "/api/v1/recommendations",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert resp.status_code == 200
        data = resp.json()
        assert data["total"] >= 1
        assert len(data["items"]) >= 1
        # Check item structure
        item = data["items"][0]
        assert "id" in item
        assert "title" in item
        assert "match_score" in item


class TestTrendingJobs:
    @pytest.mark.asyncio
    async def test_get_trending_jobs(self, client: AsyncClient):
        """Anyone can get trending jobs"""
        resp = await client.get("/api/v1/recommendations/trending")
        assert resp.status_code == 200
        data = resp.json()
        assert "items" in data
        assert "total" in data
        assert "page" in data
        assert "page_size" in data
        assert "pages" in data

    @pytest.mark.asyncio
    async def test_get_trending_jobs_with_limit(self, client: AsyncClient):
        """Trending jobs respects page_size parameter"""
        resp = await client.get(
            "/api/v1/recommendations/trending", params={"page_size": 5}
        )
        assert resp.status_code == 200
        data = resp.json()
        assert data["page_size"] == 5

    @pytest.mark.asyncio
    async def test_get_trending_jobs_with_published_jobs(
        self, client: AsyncClient, published_job
    ):
        """Trending jobs include published jobs"""
        resp = await client.get("/api/v1/recommendations/trending")
        assert resp.status_code == 200
        data = resp.json()
        assert data["total"] >= 1

    @pytest.mark.asyncio
    async def test_get_trending_jobs_pagination(self, client: AsyncClient):
        """Trending jobs support pagination"""
        resp = await client.get(
            "/api/v1/recommendations/trending", params={"page": 1, "page_size": 10}
        )
        assert resp.status_code == 200
        data = resp.json()
        assert data["page"] == 1
        assert data["page_size"] == 10
