"""Tests for /groups/* endpoints: CRUD, join/leave, group posts."""

import pytest
from httpx import AsyncClient

from app.models.user import User


class TestCreateGroup:
    @pytest.mark.asyncio
    async def test_create_group_success(self, client: AsyncClient, seeker_token: str):
        resp = await client.post(
            "/api/v1/groups",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={"name": "Python Developers", "description": "A group for Python devs"},
        )
        assert resp.status_code == 201
        data = resp.json()
        assert "id" in data
        assert "message" in data

    @pytest.mark.asyncio
    async def test_create_group_missing_name(self, client: AsyncClient, seeker_token: str):
        resp = await client.post(
            "/api/v1/groups",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={"description": "No name group"},
        )
        assert resp.status_code == 422

    @pytest.mark.asyncio
    async def test_create_group_empty_name(self, client: AsyncClient, seeker_token: str):
        resp = await client.post(
            "/api/v1/groups",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={"name": "   "},
        )
        assert resp.status_code == 422

    @pytest.mark.asyncio
    async def test_create_private_group(self, client: AsyncClient, seeker_token: str):
        resp = await client.post(
            "/api/v1/groups",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={"name": "Private Group", "is_private": True},
        )
        assert resp.status_code == 201

    @pytest.mark.asyncio
    async def test_create_group_unauthenticated(self, client: AsyncClient):
        resp = await client.post(
            "/api/v1/groups",
            json={"name": "No auth group"},
        )
        assert resp.status_code == 401


class TestListGroups:
    @pytest.mark.asyncio
    async def test_list_groups_empty(self, client: AsyncClient):
        resp = await client.get("/api/v1/groups")
        assert resp.status_code == 200
        data = resp.json()
        assert "items" in data
        assert "total" in data

    @pytest.mark.asyncio
    async def test_list_groups_after_creation(self, client: AsyncClient, seeker_token: str):
        # Create a public group
        await client.post(
            "/api/v1/groups",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={"name": "Public Group", "is_private": False},
        )

        resp = await client.get("/api/v1/groups")
        assert resp.status_code == 200
        data = resp.json()
        assert data["total"] >= 1

    @pytest.mark.asyncio
    async def test_list_groups_with_search(self, client: AsyncClient, seeker_token: str):
        # Create a group
        await client.post(
            "/api/v1/groups",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={"name": "React Developers", "description": "React community"},
        )

        resp = await client.get("/api/v1/groups?search=React")
        assert resp.status_code == 200
        data = resp.json()
        assert data["total"] >= 1

    @pytest.mark.asyncio
    async def test_list_groups_public_access(self, client: AsyncClient):
        resp = await client.get("/api/v1/groups")
        assert resp.status_code == 200


class TestGetGroupDetail:
    @pytest.mark.asyncio
    async def test_get_group_detail(self, client: AsyncClient, seeker_token: str):
        # Create a group first
        create_resp = await client.post(
            "/api/v1/groups",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={"name": "Detail Group"},
        )
        group_id = create_resp.json()["id"]

        resp = await client.get(f"/api/v1/groups/{group_id}")
        assert resp.status_code == 200
        data = resp.json()
        assert data["id"] == group_id
        assert data["name"] == "Detail Group"

    @pytest.mark.asyncio
    async def test_get_group_detail_not_found(self, client: AsyncClient):
        resp = await client.get("/api/v1/groups/99999")
        assert resp.status_code == 404


class TestUpdateGroup:
    @pytest.mark.asyncio
    async def test_update_group_by_creator(self, client: AsyncClient, seeker_token: str):
        # Create a group
        create_resp = await client.post(
            "/api/v1/groups",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={"name": "Updatable Group"},
        )
        group_id = create_resp.json()["id"]

        resp = await client.put(
            f"/api/v1/groups/{group_id}",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={"name": "Updated Group Name", "description": "Updated description"},
        )
        assert resp.status_code == 200

    @pytest.mark.asyncio
    async def test_update_group_not_member(
        self, client: AsyncClient, seeker_token: str, employer_token: str
    ):
        # Create group as seeker
        create_resp = await client.post(
            "/api/v1/groups",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={"name": "Seeker's Group"},
        )
        group_id = create_resp.json()["id"]

        # Try to update as employer (not a member)
        resp = await client.put(
            f"/api/v1/groups/{group_id}",
            headers={"Authorization": f"Bearer {employer_token}"},
            json={"name": "Hacked Group"},
        )
        assert resp.status_code == 403

    @pytest.mark.asyncio
    async def test_update_group_not_found(self, client: AsyncClient, seeker_token: str):
        resp = await client.put(
            "/api/v1/groups/99999",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={"name": "Doesn't exist"},
        )
        assert resp.status_code == 404


class TestJoinGroup:
    @pytest.mark.asyncio
    async def test_join_group_success(
        self, client: AsyncClient, seeker_token: str, employer_token: str
    ):
        # Create a group as seeker
        create_resp = await client.post(
            "/api/v1/groups",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={"name": "Joinable Group", "is_private": False},
        )
        group_id = create_resp.json()["id"]

        # Employer joins
        resp = await client.post(
            f"/api/v1/groups/{group_id}/join",
            headers={"Authorization": f"Bearer {employer_token}"},
        )
        assert resp.status_code == 201
        assert "joined" in resp.json()["message"].lower()

    @pytest.mark.asyncio
    async def test_join_group_already_member(self, client: AsyncClient, seeker_token: str):
        # Create a group - creator is already a member
        create_resp = await client.post(
            "/api/v1/groups",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={"name": "My Group"},
        )
        group_id = create_resp.json()["id"]

        # Try to join own group
        resp = await client.post(
            f"/api/v1/groups/{group_id}/join",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert resp.status_code == 409

    @pytest.mark.asyncio
    async def test_join_group_not_found(self, client: AsyncClient, seeker_token: str):
        resp = await client.post(
            "/api/v1/groups/99999/join",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert resp.status_code == 404


class TestLeaveGroup:
    @pytest.mark.asyncio
    async def test_leave_group_success(
        self, client: AsyncClient, seeker_token: str, employer_token: str
    ):
        # Create a group as seeker
        create_resp = await client.post(
            "/api/v1/groups",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={"name": "Leaveable Group"},
        )
        group_id = create_resp.json()["id"]

        # Employer joins
        await client.post(
            f"/api/v1/groups/{group_id}/join",
            headers={"Authorization": f"Bearer {employer_token}"},
        )

        # Employer leaves
        resp = await client.delete(
            f"/api/v1/groups/{group_id}/leave",
            headers={"Authorization": f"Bearer {employer_token}"},
        )
        assert resp.status_code == 200

    @pytest.mark.asyncio
    async def test_leave_group_not_member(
        self, client: AsyncClient, seeker_token: str, employer_token: str
    ):
        # Create a group as seeker
        create_resp = await client.post(
            "/api/v1/groups",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={"name": "My Group"},
        )
        group_id = create_resp.json()["id"]

        # Employer tries to leave without joining
        resp = await client.delete(
            f"/api/v1/groups/{group_id}/leave",
            headers={"Authorization": f"Bearer {employer_token}"},
        )
        assert resp.status_code == 404

    @pytest.mark.asyncio
    async def test_creator_cannot_leave(self, client: AsyncClient, seeker_token: str):
        # Create a group as seeker
        create_resp = await client.post(
            "/api/v1/groups",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={"name": "Creator's Group"},
        )
        group_id = create_resp.json()["id"]

        # Creator tries to leave
        resp = await client.delete(
            f"/api/v1/groups/{group_id}/leave",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert resp.status_code == 422


class TestGroupMembers:
    @pytest.mark.asyncio
    async def test_get_group_members(self, client: AsyncClient, seeker_token: str):
        # Create a group
        create_resp = await client.post(
            "/api/v1/groups",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={"name": "Members Group"},
        )
        group_id = create_resp.json()["id"]

        resp = await client.get(f"/api/v1/groups/{group_id}/members")
        assert resp.status_code == 200
        data = resp.json()
        assert data["total"] >= 1  # Creator is a member

    @pytest.mark.asyncio
    async def test_get_group_members_not_found(self, client: AsyncClient):
        resp = await client.get("/api/v1/groups/99999/members")
        assert resp.status_code == 404


class TestGroupPosts:
    @pytest.mark.asyncio
    async def test_create_group_post(self, client: AsyncClient, seeker_token: str):
        # Create a group
        create_resp = await client.post(
            "/api/v1/groups",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={"name": "Postable Group"},
        )
        group_id = create_resp.json()["id"]

        resp = await client.post(
            f"/api/v1/groups/{group_id}/posts",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={"content": "Hello group! This is my first post."},
        )
        assert resp.status_code == 201
        data = resp.json()
        assert data["content"] == "Hello group! This is my first post."
        assert data["group_id"] == group_id

    @pytest.mark.asyncio
    async def test_create_group_post_empty_content(
        self, client: AsyncClient, seeker_token: str
    ):
        # Create a group
        create_resp = await client.post(
            "/api/v1/groups",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={"name": "Empty Post Group"},
        )
        group_id = create_resp.json()["id"]

        resp = await client.post(
            f"/api/v1/groups/{group_id}/posts",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={"content": "   "},
        )
        assert resp.status_code == 422

    @pytest.mark.asyncio
    async def test_create_group_post_non_member(
        self, client: AsyncClient, seeker_token: str, employer_token: str
    ):
        # Create a group as seeker
        create_resp = await client.post(
            "/api/v1/groups",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={"name": "Exclusive Group"},
        )
        group_id = create_resp.json()["id"]

        # Employer (not a member) tries to post
        resp = await client.post(
            f"/api/v1/groups/{group_id}/posts",
            headers={"Authorization": f"Bearer {employer_token}"},
            json={"content": "Should not work"},
        )
        assert resp.status_code == 403

    @pytest.mark.asyncio
    async def test_get_group_posts(self, client: AsyncClient, seeker_token: str):
        # Create a group and post
        create_resp = await client.post(
            "/api/v1/groups",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={"name": "Post List Group"},
        )
        group_id = create_resp.json()["id"]

        await client.post(
            f"/api/v1/groups/{group_id}/posts",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={"content": "Group post content"},
        )

        resp = await client.get(f"/api/v1/groups/{group_id}/posts")
        assert resp.status_code == 200
        data = resp.json()
        assert data["total"] >= 1

    @pytest.mark.asyncio
    async def test_get_group_posts_not_found(self, client: AsyncClient):
        resp = await client.get("/api/v1/groups/99999/posts")
        assert resp.status_code == 404
