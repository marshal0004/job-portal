"""Tests for /employer/* endpoints."""

import pytest
from httpx import AsyncClient

from app.models.user import User
from app.models.job import Job


class TestEmployerProfile:
    @pytest.mark.asyncio
    async def test_get_employer_profile(self, client: AsyncClient, employer_user: User, employer_token: str):
        resp = await client.get(
            "/api/v1/employer/profile",
            headers={"Authorization": f"Bearer {employer_token}"},
        )
        assert resp.status_code == 200
        data = resp.json()
        # The endpoint returns {"user": user, "profile": profile}
        assert data["user"]["email"] == "employer@test.com"
        assert data["profile"]["company_name"] == "TestCorp"

    @pytest.mark.asyncio
    async def test_update_employer_profile(self, client: AsyncClient, employer_user: User, employer_token: str):
        resp = await client.put(
            "/api/v1/employer/profile",
            headers={"Authorization": f"Bearer {employer_token}"},
            json={
                "company_name": "Updated Corp",
                "website": "https://updated.com",
                "industry": "Technology",
            },
        )
        assert resp.status_code == 200
        data = resp.json()
        # The endpoint returns the profile directly
        assert data["company_name"] == "Updated Corp"

    @pytest.mark.asyncio
    async def test_seeker_cannot_access_employer(self, client: AsyncClient, seeker_token: str):
        resp = await client.get(
            "/api/v1/employer/profile",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert resp.status_code == 403


class TestEmployerJobs:
    @pytest.mark.asyncio
    async def test_list_employer_jobs(self, client: AsyncClient, employer_token: str):
        resp = await client.get(
            "/api/v1/employer/jobs",
            headers={"Authorization": f"Bearer {employer_token}"},
        )
        assert resp.status_code == 200
        data = resp.json()
        assert "items" in data
        assert "total" in data
        assert "page" in data
        assert "page_size" in data

    @pytest.mark.asyncio
    async def test_create_job(self, client: AsyncClient, employer_token: str):
        resp = await client.post(
            "/api/v1/employer/jobs",
            headers={"Authorization": f"Bearer {employer_token}"},
            json={
                "title": "Software Engineer",
                "description": "Build amazing things. We are looking for a talented software engineer to join our growing team and help build the future.",
                "location": "NYC",
                "employment_type": "FULL_TIME",
            },
        )
        assert resp.status_code == 201
        data = resp.json()
        assert data["title"] == "Software Engineer"
        assert data["status"] == "DRAFT"

    @pytest.mark.asyncio
    async def test_get_employer_job(self, client: AsyncClient, employer_token: str, published_job: Job):
        resp = await client.get(
            f"/api/v1/employer/jobs/{published_job.id}",
            headers={"Authorization": f"Bearer {employer_token}"},
        )
        assert resp.status_code == 200
        data = resp.json()
        assert data["title"] == "Senior Python Developer"

    @pytest.mark.asyncio
    async def test_update_job(self, client: AsyncClient, employer_token: str, draft_job: Job):
        resp = await client.put(
            f"/api/v1/employer/jobs/{draft_job.id}",
            headers={"Authorization": f"Bearer {employer_token}"},
            json={"title": "Updated Title"},
        )
        assert resp.status_code == 200
        data = resp.json()
        assert data["title"] == "Updated Title"

    @pytest.mark.asyncio
    async def test_publish_job(self, client: AsyncClient, employer_token: str, draft_job: Job):
        resp = await client.patch(
            f"/api/v1/employer/jobs/{draft_job.id}/status",
            headers={"Authorization": f"Bearer {employer_token}"},
            json={"status": "PUBLISHED"},
        )
        assert resp.status_code == 200
        data = resp.json()
        assert data["status"] == "PUBLISHED"

    @pytest.mark.asyncio
    async def test_close_job(self, client: AsyncClient, employer_token: str, published_job: Job):
        resp = await client.patch(
            f"/api/v1/employer/jobs/{published_job.id}/status",
            headers={"Authorization": f"Bearer {employer_token}"},
            json={"status": "CLOSED"},
        )
        assert resp.status_code == 200
        data = resp.json()
        assert data["status"] == "CLOSED"

    @pytest.mark.asyncio
    async def test_applications(self, client: AsyncClient, employer_token: str, published_job: Job):
        resp = await client.get(
            f"/api/v1/employer/jobs/{published_job.id}/applications",
            headers={"Authorization": f"Bearer {employer_token}"},
        )
        assert resp.status_code == 200
        data = resp.json()
        assert "items" in data
        assert "total" in data

    @pytest.mark.asyncio
    async def test_applications_nonexistent_job(self, client: AsyncClient, employer_token: str):
        resp = await client.get(
            "/api/v1/employer/jobs/99999/applications",
            headers={"Authorization": f"Bearer {employer_token}"},
        )
        assert resp.status_code == 404

    @pytest.mark.asyncio
    async def test_delete_draft_job(self, client: AsyncClient, employer_token: str, draft_job: Job):
        resp = await client.delete(
            f"/api/v1/employer/jobs/{draft_job.id}",
            headers={"Authorization": f"Bearer {employer_token}"},
        )
        assert resp.status_code == 200
