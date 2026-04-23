"""Tests for /assessments/* endpoints: list, start attempt, submit."""

import json
import pytest
from httpx import AsyncClient

from app.models.skill_assessment import SkillAssessment, AssessmentStatus
from app.models.assessment import Assessment, SkillBadge
from sqlalchemy.ext.asyncio import AsyncSession


async def _create_test_assessment(db_session: AsyncSession) -> SkillAssessment:
    """Helper to create a test assessment with questions."""
    questions = json.dumps([
        {"q": "What is Python?", "options": ["A snake", "A language", "A framework", "A DB"], "correct": 1},
        {"q": "What is FastAPI?", "options": ["A DB", "A framework", "A language", "A tool"], "correct": 1},
        {"q": "What does SQL stand for?", "options": ["Simple Query Lang", "Structured Query Lang", "System Query Lang", "Standard Query Lang"], "correct": 1},
    ])
    assessment = SkillAssessment(
        name="Python Basics",
        description="Test your Python knowledge",
        category="Programming",
        difficulty="intermediate",
        questions=questions,
        time_limit_minutes=30,
        passing_score=70,
        is_active=True,
    )
    db_session.add(assessment)
    await db_session.commit()
    await db_session.refresh(assessment)
    return assessment


class TestListAssessments:
    @pytest.mark.asyncio
    async def test_list_assessments_empty(self, client: AsyncClient):
        resp = await client.get("/api/v1/assessments")
        assert resp.status_code == 200
        data = resp.json()
        assert "items" in data
        assert "total" in data

    @pytest.mark.asyncio
    async def test_list_assessments_with_data(self, client: AsyncClient, db_session: AsyncSession):
        await _create_test_assessment(db_session)

        resp = await client.get("/api/v1/assessments")
        assert resp.status_code == 200
        data = resp.json()
        assert data["total"] >= 1

    @pytest.mark.asyncio
    async def test_list_assessments_by_category(self, client: AsyncClient, db_session: AsyncSession):
        await _create_test_assessment(db_session)

        resp = await client.get("/api/v1/assessments?category=Programming")
        assert resp.status_code == 200
        data = resp.json()
        assert data["total"] >= 1

    @pytest.mark.asyncio
    async def test_list_assessments_pagination(self, client: AsyncClient):
        resp = await client.get("/api/v1/assessments?page=1&page_size=5")
        assert resp.status_code == 200
        data = resp.json()
        assert data["page_size"] == 5


class TestGetAssessmentDetail:
    @pytest.mark.asyncio
    async def test_get_assessment_detail(self, client: AsyncClient, db_session: AsyncSession):
        assessment = await _create_test_assessment(db_session)

        resp = await client.get(f"/api/v1/assessments/{assessment.id}")
        assert resp.status_code == 200
        data = resp.json()
        assert data["id"] == assessment.id
        assert data["name"] == "Python Basics"
        assert "questions" in data
        # Questions should not contain correct answers
        for q in data["questions"]:
            assert "correct" not in q

    @pytest.mark.asyncio
    async def test_get_assessment_detail_not_found(self, client: AsyncClient):
        resp = await client.get("/api/v1/assessments/99999")
        assert resp.status_code == 404


class TestStartAttempt:
    @pytest.mark.asyncio
    async def test_start_attempt_success(
        self, client: AsyncClient, seeker_token: str, db_session: AsyncSession
    ):
        assessment = await _create_test_assessment(db_session)

        resp = await client.post(
            f"/api/v1/assessments/{assessment.id}/start",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert resp.status_code == 201
        data = resp.json()
        assert "attempt_id" in data
        assert "questions" in data
        assert len(data["questions"]) == 3

    @pytest.mark.asyncio
    async def test_start_attempt_not_found(self, client: AsyncClient, seeker_token: str):
        resp = await client.post(
            "/api/v1/assessments/99999/start",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert resp.status_code == 404

    @pytest.mark.asyncio
    async def test_start_attempt_duplicate(
        self, client: AsyncClient, seeker_token: str, db_session: AsyncSession
    ):
        assessment = await _create_test_assessment(db_session)

        # Start first attempt
        await client.post(
            f"/api/v1/assessments/{assessment.id}/start",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        # Try to start another while in progress
        resp = await client.post(
            f"/api/v1/assessments/{assessment.id}/start",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert resp.status_code == 409

    @pytest.mark.asyncio
    async def test_start_attempt_unauthenticated(
        self, client: AsyncClient, db_session: AsyncSession
    ):
        assessment = await _create_test_assessment(db_session)

        resp = await client.post(f"/api/v1/assessments/{assessment.id}/start")
        assert resp.status_code == 401


class TestSubmitAttempt:
    @pytest.mark.asyncio
    async def test_submit_attempt_success(
        self, client: AsyncClient, seeker_token: str, db_session: AsyncSession
    ):
        assessment = await _create_test_assessment(db_session)

        # Start an attempt
        start_resp = await client.post(
            f"/api/v1/assessments/{assessment.id}/start",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        attempt_id = start_resp.json()["attempt_id"]

        # Submit answers (all correct for this test: all answers are index 1)
        resp = await client.post(
            f"/api/v1/assessments/attempts/{attempt_id}/submit",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={"answers": [1, 1, 1]},
        )
        assert resp.status_code == 200
        data = resp.json()
        assert "score" in data
        assert data["score"] == 100  # All correct
        assert data["passed"] is True
        assert data["correct_count"] == 3

    @pytest.mark.asyncio
    async def test_submit_attempt_partial_correct(
        self, client: AsyncClient, seeker_token: str, db_session: AsyncSession
    ):
        assessment = await _create_test_assessment(db_session)

        # Start an attempt
        start_resp = await client.post(
            f"/api/v1/assessments/{assessment.id}/start",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        attempt_id = start_resp.json()["attempt_id"]

        # Submit with some wrong answers
        resp = await client.post(
            f"/api/v1/assessments/attempts/{attempt_id}/submit",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={"answers": [1, 0, 2]},  # Only first is correct
        )
        assert resp.status_code == 200
        data = resp.json()
        assert data["score"] < 100
        assert data["correct_count"] == 1

    @pytest.mark.asyncio
    async def test_submit_attempt_not_found(self, client: AsyncClient, seeker_token: str):
        resp = await client.post(
            "/api/v1/assessments/attempts/99999/submit",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={"answers": [1, 1, 1]},
        )
        assert resp.status_code == 404

    @pytest.mark.asyncio
    async def test_submit_attempt_not_owner(
        self, client: AsyncClient, seeker_token: str, employer_token: str, db_session: AsyncSession
    ):
        assessment = await _create_test_assessment(db_session)

        # Seeker starts an attempt
        start_resp = await client.post(
            f"/api/v1/assessments/{assessment.id}/start",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        attempt_id = start_resp.json()["attempt_id"]

        # Employer tries to submit seeker's attempt
        resp = await client.post(
            f"/api/v1/assessments/attempts/{attempt_id}/submit",
            headers={"Authorization": f"Bearer {employer_token}"},
            json={"answers": [1, 1, 1]},
        )
        assert resp.status_code == 403


class TestMyAttempts:
    @pytest.mark.asyncio
    async def test_get_my_attempts_empty(self, client: AsyncClient, seeker_token: str):
        resp = await client.get(
            "/api/v1/assessments/my-attempts",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert resp.status_code == 200
        data = resp.json()
        assert data["items"] == []
        assert data["total"] == 0

    @pytest.mark.asyncio
    async def test_get_my_attempts_after_submit(
        self, client: AsyncClient, seeker_token: str, db_session: AsyncSession
    ):
        assessment = await _create_test_assessment(db_session)

        # Start and submit an attempt
        start_resp = await client.post(
            f"/api/v1/assessments/{assessment.id}/start",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        attempt_id = start_resp.json()["attempt_id"]

        await client.post(
            f"/api/v1/assessments/attempts/{attempt_id}/submit",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={"answers": [1, 1, 1]},
        )

        resp = await client.get(
            "/api/v1/assessments/my-attempts",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert resp.status_code == 200
        data = resp.json()
        assert data["total"] >= 1


class TestMyBadges:
    @pytest.mark.asyncio
    async def test_get_my_badges_empty(self, client: AsyncClient, seeker_token: str):
        resp = await client.get(
            "/api/v1/assessments/my-badges",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert resp.status_code == 200
        data = resp.json()
        assert data["items"] == []
        assert data["total"] == 0

    @pytest.mark.asyncio
    async def test_get_badges_after_passing(
        self, client: AsyncClient, seeker_token: str, db_session: AsyncSession
    ):
        assessment = await _create_test_assessment(db_session)

        # Start and submit a passing attempt
        start_resp = await client.post(
            f"/api/v1/assessments/{assessment.id}/start",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        attempt_id = start_resp.json()["attempt_id"]

        await client.post(
            f"/api/v1/assessments/attempts/{attempt_id}/submit",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={"answers": [1, 1, 1]},  # All correct = 100% > 70%
        )

        resp = await client.get(
            "/api/v1/assessments/my-badges",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert resp.status_code == 200
        data = resp.json()
        assert data["total"] >= 1
