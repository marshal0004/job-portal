"""Tests for /matching/* endpoints: matched jobs, insights, job fit."""

import json
import pytest
from httpx import AsyncClient

from app.models.user import User
from app.models.job import Job, JobStatus, EmploymentType, WorkModel
from sqlalchemy.ext.asyncio import AsyncSession


async def _create_published_job_with_skills(
    db_session: AsyncSession, employer_user: User, skills: list, location: str = "San Francisco, CA"
) -> Job:
    """Helper to create a published job with specific skills."""
    job = Job(
        employer_id=employer_user.id,
        title="Senior Python Developer",
        description="We need a Python developer.",
        location=location,
        employment_type=EmploymentType.FULL_TIME,
        experience_level="SENIOR",
        salary_min=120000,
        salary_max=180000,
        salary_currency="USD",
        remote_flag=True,
        work_model=WorkModel.REMOTE,
        required_skills=json.dumps(skills),
        status=JobStatus.PUBLISHED,
    )
    db_session.add(job)
    await db_session.commit()
    await db_session.refresh(job)
    return job


class TestGetMatchedJobs:
    @pytest.mark.asyncio
    async def test_matched_jobs_empty(self, client: AsyncClient, seeker_token: str):
        resp = await client.get(
            "/api/v1/matching/jobs",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert resp.status_code == 200
        data = resp.json()
        assert "items" in data
        assert "total" in data

    @pytest.mark.asyncio
    async def test_matched_jobs_with_published_jobs(
        self, client: AsyncClient, seeker_token: str, employer_user: User, db_session: AsyncSession
    ):
        # Create a published job
        await _create_published_job_with_skills(
            db_session, employer_user, ["Python", "FastAPI", "PostgreSQL"]
        )

        resp = await client.get(
            "/api/v1/matching/jobs",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert resp.status_code == 200
        data = resp.json()
        assert data["total"] >= 1
        # Each item should have match_score and match_details
        for item in data["items"]:
            assert "match_score" in item
            assert "match_details" in item

    @pytest.mark.asyncio
    async def test_matched_jobs_employer_forbidden(
        self, client: AsyncClient, employer_token: str
    ):
        resp = await client.get(
            "/api/v1/matching/jobs",
            headers={"Authorization": f"Bearer {employer_token}"},
        )
        assert resp.status_code == 403

    @pytest.mark.asyncio
    async def test_matched_jobs_pagination(
        self, client: AsyncClient, seeker_token: str
    ):
        resp = await client.get(
            "/api/v1/matching/jobs?page=1&page_size=5",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert resp.status_code == 200


class TestGetMatchInsights:
    @pytest.mark.asyncio
    async def test_match_insights(self, client: AsyncClient, seeker_token: str):
        resp = await client.get(
            "/api/v1/matching/insights",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert resp.status_code == 200
        data = resp.json()
        assert "profile_completeness" in data
        assert "total_skills" in data
        assert "skills_in_demand" in data
        assert "missing_high_demand_skills" in data
        assert "top_demanded_skills" in data
        assert "total_published_jobs" in data
        assert "recommendations" in data

    @pytest.mark.asyncio
    async def test_match_insights_with_jobs(
        self, client: AsyncClient, seeker_token: str, employer_user: User, db_session: AsyncSession
    ):
        # Create a published job
        await _create_published_job_with_skills(
            db_session, employer_user, ["Python", "Docker", "AWS"]
        )

        resp = await client.get(
            "/api/v1/matching/insights",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert resp.status_code == 200
        data = resp.json()
        assert data["total_published_jobs"] >= 1
        assert len(data["top_demanded_skills"]) >= 1

    @pytest.mark.asyncio
    async def test_match_insights_employer_forbidden(
        self, client: AsyncClient, employer_token: str
    ):
        resp = await client.get(
            "/api/v1/matching/insights",
            headers={"Authorization": f"Bearer {employer_token}"},
        )
        assert resp.status_code == 403


class TestGetJobFitScore:
    @pytest.mark.asyncio
    async def test_job_fit_score(
        self, client: AsyncClient, seeker_token: str, employer_user: User, db_session: AsyncSession
    ):
        # Create a published job
        job = await _create_published_job_with_skills(
            db_session, employer_user, ["Python", "FastAPI", "Docker"]
        )

        resp = await client.get(
            f"/api/v1/matching/jobs/{job.id}/fit",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert resp.status_code == 200
        data = resp.json()
        assert "overall_fit_score" in data
        assert "breakdown" in data
        assert "skill_fit" in data["breakdown"]
        assert "location_fit" in data["breakdown"]
        assert "salary_fit" in data["breakdown"]
        assert "recommendations" in data

    @pytest.mark.asyncio
    async def test_job_fit_score_not_found(self, client: AsyncClient, seeker_token: str):
        resp = await client.get(
            "/api/v1/matching/jobs/99999/fit",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert resp.status_code == 404

    @pytest.mark.asyncio
    async def test_job_fit_score_employer_forbidden(
        self, client: AsyncClient, employer_token: str, employer_user: User, db_session: AsyncSession
    ):
        job = await _create_published_job_with_skills(
            db_session, employer_user, ["Python"]
        )

        resp = await client.get(
            f"/api/v1/matching/jobs/{job.id}/fit",
            headers={"Authorization": f"Bearer {employer_token}"},
        )
        assert resp.status_code == 403
