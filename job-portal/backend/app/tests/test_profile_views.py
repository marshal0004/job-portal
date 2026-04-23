"""Tests for /profile-views/* endpoints: record view, get stats, get viewers."""

import pytest
from httpx import AsyncClient

from app.models.user import User


class TestRecordProfileView:
    @pytest.mark.asyncio
    async def test_record_view_success(
        self, client: AsyncClient, seeker_token: str, employer_user: User
    ):
        resp = await client.post(
            f"/api/v1/profile-views/{employer_user.id}",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert resp.status_code == 201
        data = resp.json()
        assert "id" in data
        assert "recorded" in data["message"].lower()

    @pytest.mark.asyncio
    async def test_record_self_view(
        self, client: AsyncClient, seeker_user: User, seeker_token: str
    ):
        resp = await client.post(
            f"/api/v1/profile-views/{seeker_user.id}",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert resp.status_code == 201
        data = resp.json()
        assert "self" in data["message"].lower() or "not recorded" in data["message"].lower()

    @pytest.mark.asyncio
    async def test_record_view_unauthenticated(self, client: AsyncClient, employer_user: User):
        resp = await client.post(f"/api/v1/profile-views/{employer_user.id}")
        assert resp.status_code == 401

    @pytest.mark.asyncio
    async def test_record_multiple_views(
        self, client: AsyncClient, seeker_token: str, employer_user: User
    ):
        # Record multiple views from the same viewer
        await client.post(
            f"/api/v1/profile-views/{employer_user.id}",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        resp = await client.post(
            f"/api/v1/profile-views/{employer_user.id}",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert resp.status_code == 201


class TestGetProfileViews:
    @pytest.mark.asyncio
    async def test_get_views_empty(self, client: AsyncClient, seeker_token: str):
        resp = await client.get(
            "/api/v1/profile-views",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert resp.status_code == 200
        data = resp.json()
        assert data["items"] == []
        assert data["total"] == 0

    @pytest.mark.asyncio
    async def test_get_views_after_viewing(
        self, client: AsyncClient, seeker_token: str, employer_token: str, employer_user: User, seeker_user: User
    ):
        # Employer views seeker's profile
        await client.post(
            f"/api/v1/profile-views/{seeker_user.id}",
            headers={"Authorization": f"Bearer {employer_token}"},
        )

        # Seeker checks who viewed their profile
        resp = await client.get(
            "/api/v1/profile-views",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert resp.status_code == 200
        data = resp.json()
        assert data["total"] >= 1
        assert len(data["items"]) >= 1

    @pytest.mark.asyncio
    async def test_get_views_pagination(self, client: AsyncClient, seeker_token: str):
        resp = await client.get(
            "/api/v1/profile-views?page=1&page_size=10",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert resp.status_code == 200
        data = resp.json()
        assert "page" in data
        assert "page_size" in data

    @pytest.mark.asyncio
    async def test_get_views_unauthenticated(self, client: AsyncClient):
        resp = await client.get("/api/v1/profile-views")
        assert resp.status_code == 401


class TestGetViewStats:
    @pytest.mark.asyncio
    async def test_get_stats_no_views(self, client: AsyncClient, seeker_token: str):
        resp = await client.get(
            "/api/v1/profile-views/stats",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert resp.status_code == 200
        data = resp.json()
        assert data["total_views"] == 0
        assert data["weekly_views"] == 0
        assert data["monthly_views"] == 0

    @pytest.mark.asyncio
    async def test_get_stats_after_view(
        self, client: AsyncClient, seeker_token: str, employer_token: str, seeker_user: User
    ):
        # Employer views seeker's profile
        await client.post(
            f"/api/v1/profile-views/{seeker_user.id}",
            headers={"Authorization": f"Bearer {employer_token}"},
        )

        resp = await client.get(
            "/api/v1/profile-views/stats",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert resp.status_code == 200
        data = resp.json()
        assert data["total_views"] >= 1
        assert "daily_views_last_7d" in data

    @pytest.mark.asyncio
    async def test_get_stats_unauthenticated(self, client: AsyncClient):
        resp = await client.get("/api/v1/profile-views/stats")
        assert resp.status_code == 401
