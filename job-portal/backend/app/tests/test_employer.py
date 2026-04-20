"""Tests for /employer/* endpoints."""

import pytest
from httpx import AsyncClient

from app.models.user import User


class TestEmployerProfile:
    @pytest.mark.asyncio
    async def test_get_employer_profile(self, client: AsyncClient, employer_user: User, employer_token: str):
        resp = await client.get(
            "/api/v1/employer/profile",
            headers={"Authorization": f"Bearer {employer_token}"},
        )
        assert resp.status_code == 200
        data = resp.json()
        assert data["email"] == "employer@test.com"
        assert data["employer_profile"]["company_name"] == "TestCorp"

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
        assert data["employer_profile"]["company_name"] == "Updated Corp"

    @pytest.mark.asyncio
    async def test_seeker_cannot_access_employer(self, client: AsyncClient, seeker_token: str):
        resp = await client.get(
            "/api/v1/employer/profile",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert resp.status_code == 403


class TestEmployerJobStubs:
    @pytest.mark.asyncio
    async def test_list_employer_jobs_not_implemented(self, client: AsyncClient, employer_token: str):
        resp = await client.get(
            "/api/v1/employer/jobs",
            headers={"Authorization": f"Bearer {employer_token}"},
        )
        assert resp.status_code == 501

    @pytest.mark.asyncio
    async def test_create_job_not_implemented(self, client: AsyncClient, employer_token: str):
        resp = await client.post(
            "/api/v1/employer/jobs",
            headers={"Authorization": f"Bearer {employer_token}"},
            json={"title": "Test"},
        )
        assert resp.status_code == 501

    @pytest.mark.asyncio
    async def test_applications_not_implemented(self, client: AsyncClient, employer_token: str):
        resp = await client.get(
            "/api/v1/employer/jobs/1/applications",
            headers={"Authorization": f"Bearer {employer_token}"},
        )
        assert resp.status_code == 501
