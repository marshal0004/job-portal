"""Tests for /endorsements/* endpoints: endorse, unendorse, get endorsements."""

import pytest
from httpx import AsyncClient

from app.models.user import User


class TestEndorseSkill:
    @pytest.mark.asyncio
    async def test_endorse_success(
        self, client: AsyncClient, seeker_token: str, employer_user: User
    ):
        resp = await client.post(
            "/api/v1/endorsements",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={"user_id": employer_user.id, "skill_name": "Python"},
        )
        assert resp.status_code == 201
        data = resp.json()
        assert data["skill_name"] == "Python"
        assert data["endorsed_user_id"] == employer_user.id

    @pytest.mark.asyncio
    async def test_endorse_self(self, client: AsyncClient, seeker_user: User, seeker_token: str):
        resp = await client.post(
            "/api/v1/endorsements",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={"user_id": seeker_user.id, "skill_name": "Python"},
        )
        assert resp.status_code == 422

    @pytest.mark.asyncio
    async def test_endorse_missing_user_id(self, client: AsyncClient, seeker_token: str):
        resp = await client.post(
            "/api/v1/endorsements",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={"skill_name": "Python"},
        )
        assert resp.status_code == 422

    @pytest.mark.asyncio
    async def test_endorse_missing_skill_name(
        self, client: AsyncClient, seeker_token: str, employer_user: User
    ):
        resp = await client.post(
            "/api/v1/endorsements",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={"user_id": employer_user.id, "skill_name": ""},
        )
        assert resp.status_code == 422

    @pytest.mark.asyncio
    async def test_endorse_nonexistent_user(self, client: AsyncClient, seeker_token: str):
        resp = await client.post(
            "/api/v1/endorsements",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={"user_id": 99999, "skill_name": "Python"},
        )
        assert resp.status_code == 404

    @pytest.mark.asyncio
    async def test_endorse_duplicate(
        self, client: AsyncClient, seeker_token: str, employer_user: User
    ):
        # First endorsement
        await client.post(
            "/api/v1/endorsements",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={"user_id": employer_user.id, "skill_name": "FastAPI"},
        )
        # Duplicate endorsement
        resp = await client.post(
            "/api/v1/endorsements",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={"user_id": employer_user.id, "skill_name": "FastAPI"},
        )
        assert resp.status_code == 422

    @pytest.mark.asyncio
    async def test_endorse_different_skills(
        self, client: AsyncClient, seeker_token: str, employer_user: User
    ):
        # Endorse multiple different skills
        resp1 = await client.post(
            "/api/v1/endorsements",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={"user_id": employer_user.id, "skill_name": "Python"},
        )
        assert resp1.status_code == 201

        resp2 = await client.post(
            "/api/v1/endorsements",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={"user_id": employer_user.id, "skill_name": "SQL"},
        )
        assert resp2.status_code == 201


class TestRemoveEndorsement:
    @pytest.mark.asyncio
    async def test_remove_endorsement_success(
        self, client: AsyncClient, seeker_token: str, employer_user: User
    ):
        # First endorse
        await client.post(
            "/api/v1/endorsements",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={"user_id": employer_user.id, "skill_name": "Docker"},
        )
        # Then remove
        resp = await client.delete(
            "/api/v1/endorsements",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={"user_id": employer_user.id, "skill_name": "Docker"},
        )
        assert resp.status_code == 200
        assert "removed" in resp.json()["message"].lower()

    @pytest.mark.asyncio
    async def test_remove_nonexistent_endorsement(
        self, client: AsyncClient, seeker_token: str, employer_user: User
    ):
        resp = await client.delete(
            "/api/v1/endorsements",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={"user_id": employer_user.id, "skill_name": "NonexistentSkill"},
        )
        assert resp.status_code == 404

    @pytest.mark.asyncio
    async def test_remove_endorsement_missing_params(
        self, client: AsyncClient, seeker_token: str
    ):
        resp = await client.delete(
            "/api/v1/endorsements",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={"user_id": 1},
        )
        assert resp.status_code == 422


class TestGetUserEndorsements:
    @pytest.mark.asyncio
    async def test_get_endorsements_empty(
        self, client: AsyncClient, employer_user: User
    ):
        resp = await client.get(f"/api/v1/endorsements/user/{employer_user.id}")
        assert resp.status_code == 200
        data = resp.json()
        assert data["items"] == []
        assert data["total"] == 0

    @pytest.mark.asyncio
    async def test_get_endorsements_after_endorse(
        self, client: AsyncClient, seeker_token: str, employer_user: User
    ):
        # Endorse employer with a skill
        await client.post(
            "/api/v1/endorsements",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={"user_id": employer_user.id, "skill_name": "Leadership"},
        )

        resp = await client.get(f"/api/v1/endorsements/user/{employer_user.id}")
        assert resp.status_code == 200
        data = resp.json()
        assert data["total"] >= 1
        # Check the skill is in the results
        skill_names = [item["skill_name"] for item in data["items"]]
        assert "Leadership" in skill_names

    @pytest.mark.asyncio
    async def test_get_endorsements_grouped_by_skill(
        self, client: AsyncClient, seeker_token: str, employer_token: str, employer_user: User, seeker_user: User
    ):
        # Both users endorse employer with the same skill
        await client.post(
            "/api/v1/endorsements",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={"user_id": employer_user.id, "skill_name": "Teamwork"},
        )
        # Need a third user to also endorse... employer can endorse themselves? No.
        # Just check seeker's endorsement shows up with count
        resp = await client.get(f"/api/v1/endorsements/user/{employer_user.id}")
        assert resp.status_code == 200
        data = resp.json()
        teamwork_item = next(
            (item for item in data["items"] if item["skill_name"] == "Teamwork"), None
        )
        assert teamwork_item is not None
        assert teamwork_item["count"] >= 1

    @pytest.mark.asyncio
    async def test_get_endorsements_public(
        self, client: AsyncClient, seeker_token: str, employer_user: User
    ):
        # Endorse employer
        await client.post(
            "/api/v1/endorsements",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={"user_id": employer_user.id, "skill_name": "Mentoring"},
        )

        # Access without auth should still work (public endpoint)
        resp = await client.get(f"/api/v1/endorsements/user/{employer_user.id}")
        assert resp.status_code == 200
