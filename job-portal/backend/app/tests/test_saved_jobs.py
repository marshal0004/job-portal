"""Tests for saved jobs — Sprint 2 stubs."""

import pytest
from httpx import AsyncClient


class TestSavedJobs:
    @pytest.mark.asyncio
    async def test_list_saved_jobs_not_implemented(self, client: AsyncClient, seeker_token: str):
        resp = await client.get(
            "/api/v1/me/saved-jobs",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert resp.status_code == 501

    @pytest.mark.asyncio
    async def test_save_job_not_implemented(self, client: AsyncClient, seeker_token: str):
        resp = await client.post(
            "/api/v1/jobs/1/save",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert resp.status_code == 501
