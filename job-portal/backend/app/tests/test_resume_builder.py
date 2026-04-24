"""Tests for /resumes/* endpoints: CRUD, ATS score, set primary."""

import pytest
from httpx import AsyncClient

from app.models.user import User


class TestCreateResume:
    @pytest.mark.asyncio
    async def test_create_resume_success(self, client: AsyncClient, seeker_token: str):
        resp = await client.post(
            "/api/v1/resumes",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={
                "title": "My Professional Resume",
                "summary": "Experienced software developer with 5+ years of experience in Python and web development.",
                "skills": ["Python", "FastAPI", "PostgreSQL", "Docker", "React"],
                "experience": [
                    {"company": "Acme Inc", "role": "Senior Developer", "years": "2020-2024"}
                ],
                "education": [
                    {"institution": "MIT", "degree": "BS Computer Science", "year": "2020"}
                ],
                "is_primary": True,
            },
        )
        assert resp.status_code == 201
        data = resp.json()
        assert "id" in data
        assert "message" in data

    @pytest.mark.asyncio
    async def test_create_resume_missing_title(self, client: AsyncClient, seeker_token: str):
        resp = await client.post(
            "/api/v1/resumes",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={"summary": "Just a summary"},
        )
        assert resp.status_code == 422

    @pytest.mark.asyncio
    async def test_create_resume_empty_title(self, client: AsyncClient, seeker_token: str):
        resp = await client.post(
            "/api/v1/resumes",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={"title": "   "},
        )
        assert resp.status_code == 422

    @pytest.mark.asyncio
    async def test_create_resume_employer_forbidden(
        self, client: AsyncClient, employer_token: str
    ):
        resp = await client.post(
            "/api/v1/resumes",
            headers={"Authorization": f"Bearer {employer_token}"},
            json={"title": "Employer Resume"},
        )
        assert resp.status_code == 403

    @pytest.mark.asyncio
    async def test_create_resume_with_full_data(self, client: AsyncClient, seeker_token: str):
        resp = await client.post(
            "/api/v1/resumes",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={
                "title": "Full Resume",
                "summary": "A comprehensive resume with all sections filled out properly for maximum ATS compatibility.",
                "skills": ["Python", "JavaScript", "SQL", "Docker", "AWS"],
                "experience": [
                    {"company": "Tech Co", "role": "Developer", "years": "2019-2023"},
                    {"company": "Startup", "role": "Lead Dev", "years": "2023-present"},
                ],
                "education": [
                    {"institution": "University", "degree": "BS CS", "year": "2019"}
                ],
                "certifications": ["AWS Solutions Architect"],
                "languages": ["English", "Spanish"],
                "projects": [
                    {"name": "Open Source Tool", "description": "A CLI tool for data processing"}
                ],
                "is_primary": False,
            },
        )
        assert resp.status_code == 201


class TestListResumes:
    @pytest.mark.asyncio
    async def test_list_resumes_empty(self, client: AsyncClient, seeker_token: str):
        resp = await client.get(
            "/api/v1/resumes",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert resp.status_code == 200
        data = resp.json()
        assert data["items"] == []
        assert data["total"] == 0

    @pytest.mark.asyncio
    async def test_list_resumes_after_creation(self, client: AsyncClient, seeker_token: str):
        # Create a resume first
        await client.post(
            "/api/v1/resumes",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={"title": "Test Resume"},
        )

        resp = await client.get(
            "/api/v1/resumes",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert resp.status_code == 200
        data = resp.json()
        assert data["total"] >= 1


class TestGetResumeDetail:
    @pytest.mark.asyncio
    async def test_get_resume_detail(self, client: AsyncClient, seeker_token: str):
        # Create a resume first
        create_resp = await client.post(
            "/api/v1/resumes",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={
                "title": "Detail Resume",
                "summary": "Resume with details",
                "skills": ["Python"],
            },
        )
        resume_id = create_resp.json()["id"]

        resp = await client.get(
            f"/api/v1/resumes/{resume_id}",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert resp.status_code == 200
        data = resp.json()
        assert data["id"] == resume_id
        assert data["title"] == "Detail Resume"
        # Detail should include content sections
        assert "skills" in data

    @pytest.mark.asyncio
    async def test_get_resume_not_found(self, client: AsyncClient, seeker_token: str):
        resp = await client.get(
            "/api/v1/resumes/99999",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert resp.status_code == 404

    @pytest.mark.asyncio
    async def test_get_resume_other_user(
        self, client: AsyncClient, seeker_token: str, employer_token: str
    ):
        # Create a resume as seeker
        create_resp = await client.post(
            "/api/v1/resumes",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={"title": "Seeker's Resume"},
        )
        resume_id = create_resp.json()["id"]

        # Employer tries to view (but employer can't access resume endpoints)
        resp = await client.get(
            f"/api/v1/resumes/{resume_id}",
            headers={"Authorization": f"Bearer {employer_token}"},
        )
        assert resp.status_code == 403


class TestUpdateResume:
    @pytest.mark.asyncio
    async def test_update_resume_success(self, client: AsyncClient, seeker_token: str):
        # Create a resume first
        create_resp = await client.post(
            "/api/v1/resumes",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={"title": "Original Resume"},
        )
        resume_id = create_resp.json()["id"]

        resp = await client.put(
            f"/api/v1/resumes/{resume_id}",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={
                "title": "Updated Resume",
                "summary": "Updated summary for my resume.",
                "skills": ["Python", "FastAPI", "Docker"],
            },
        )
        assert resp.status_code == 200
        assert "updated" in resp.json()["message"].lower()

    @pytest.mark.asyncio
    async def test_update_resume_not_found(self, client: AsyncClient, seeker_token: str):
        resp = await client.put(
            "/api/v1/resumes/99999",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={"title": "Doesn't exist"},
        )
        assert resp.status_code == 404


class TestDeleteResume:
    @pytest.mark.asyncio
    async def test_delete_resume_success(self, client: AsyncClient, seeker_token: str):
        # Create a resume first
        create_resp = await client.post(
            "/api/v1/resumes",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={"title": "To Delete"},
        )
        resume_id = create_resp.json()["id"]

        resp = await client.delete(
            f"/api/v1/resumes/{resume_id}",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert resp.status_code == 200
        assert "deleted" in resp.json()["message"].lower()

    @pytest.mark.asyncio
    async def test_delete_resume_not_found(self, client: AsyncClient, seeker_token: str):
        resp = await client.delete(
            "/api/v1/resumes/99999",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert resp.status_code == 404

    @pytest.mark.asyncio
    async def test_delete_primary_auto_reassign(self, client: AsyncClient, seeker_token: str):
        # Create two resumes, first as primary
        await client.post(
            "/api/v1/resumes",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={"title": "Primary Resume", "is_primary": True},
        )
        create_resp2 = await client.post(
            "/api/v1/resumes",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={"title": "Secondary Resume", "is_primary": False},
        )
        resume_id2 = create_resp2.json()["id"]

        # List resumes to find the primary
        list_resp = await client.get(
            "/api/v1/resumes",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        resumes = list_resp.json()["items"]
        primary = next(r for r in resumes if r["is_primary"])
        primary_id = primary["id"]

        # Delete primary
        resp = await client.delete(
            f"/api/v1/resumes/{primary_id}",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert resp.status_code == 200

        # Check that the other resume is now primary
        list_resp2 = await client.get(
            "/api/v1/resumes",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        resumes2 = list_resp2.json()["items"]
        # At least one should be primary now
        assert any(r["is_primary"] for r in resumes2)


class TestATSScore:
    @pytest.mark.asyncio
    async def test_ats_score_minimal_resume(self, client: AsyncClient, seeker_token: str):
        # Create a minimal resume
        create_resp = await client.post(
            "/api/v1/resumes",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={"title": "Minimal Resume"},
        )
        resume_id = create_resp.json()["id"]

        resp = await client.post(
            f"/api/v1/resumes/{resume_id}/ats-score",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert resp.status_code == 200
        data = resp.json()
        assert "score" in data
        assert "max_score" in data
        assert "feedback" in data
        assert data["score"] < data["max_score"]

    @pytest.mark.asyncio
    async def test_ats_score_full_resume(self, client: AsyncClient, seeker_token: str):
        # Create a full resume
        create_resp = await client.post(
            "/api/v1/resumes",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={
                "title": "Full Resume",
                "summary": "Experienced software developer with 5+ years of building scalable web applications using Python, JavaScript, and cloud technologies.",
                "skills": ["Python", "JavaScript", "SQL", "Docker", "AWS", "React", "PostgreSQL"],
                "experience": [
                    {"company": "Tech Co", "role": "Senior Dev", "years": "2020-2024"},
                    {"company": "Startup", "role": "Developer", "years": "2018-2020"},
                ],
                "education": [
                    {"institution": "University", "degree": "BS CS", "year": "2018"}
                ],
                "certifications": ["AWS Solutions Architect"],
                "languages": ["English"],
                "projects": [
                    {"name": "API Platform", "description": "Built a REST API platform"}
                ],
            },
        )
        resume_id = create_resp.json()["id"]

        resp = await client.post(
            f"/api/v1/resumes/{resume_id}/ats-score",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert resp.status_code == 200
        data = resp.json()
        assert data["score"] >= 60  # Should score well with full data
        assert "breakdown" in data

    @pytest.mark.asyncio
    async def test_ats_score_not_found(self, client: AsyncClient, seeker_token: str):
        resp = await client.post(
            "/api/v1/resumes/99999/ats-score",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert resp.status_code == 404


class TestSetPrimaryResume:
    @pytest.mark.asyncio
    async def test_set_primary_resume(self, client: AsyncClient, seeker_token: str):
        # Create two resumes
        create_resp1 = await client.post(
            "/api/v1/resumes",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={"title": "First Resume", "is_primary": True},
        )
        create_resp2 = await client.post(
            "/api/v1/resumes",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={"title": "Second Resume", "is_primary": False},
        )
        resume_id2 = create_resp2.json()["id"]

        # Set second resume as primary
        resp = await client.put(
            f"/api/v1/resumes/{resume_id2}/set-primary",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert resp.status_code == 200

        # Verify only one primary exists
        list_resp = await client.get(
            "/api/v1/resumes",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        resumes = list_resp.json()["items"]
        primary_count = sum(1 for r in resumes if r["is_primary"])
        assert primary_count == 1
        # The second resume should now be primary
        primary = next(r for r in resumes if r["is_primary"])
        assert primary["id"] == resume_id2

    @pytest.mark.asyncio
    async def test_set_primary_not_found(self, client: AsyncClient, seeker_token: str):
        resp = await client.put(
            "/api/v1/resumes/99999/set-primary",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert resp.status_code == 404
