"""Tests for /posts/* endpoints: feed, create post, like, comment, share."""

import pytest
from httpx import AsyncClient

from app.models.user import User


class TestCreatePost:
    @pytest.mark.asyncio
    async def test_create_post_success(self, client: AsyncClient, seeker_token: str):
        resp = await client.post(
            "/api/v1/posts",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={"content": "Hello world! This is my first post."},
        )
        assert resp.status_code == 201
        data = resp.json()
        assert "id" in data
        assert "message" in data

    @pytest.mark.asyncio
    async def test_create_post_empty_content(self, client: AsyncClient, seeker_token: str):
        resp = await client.post(
            "/api/v1/posts",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={"content": "   "},
        )
        assert resp.status_code == 422

    @pytest.mark.asyncio
    async def test_create_post_missing_content(self, client: AsyncClient, seeker_token: str):
        resp = await client.post(
            "/api/v1/posts",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={},
        )
        assert resp.status_code == 422

    @pytest.mark.asyncio
    async def test_create_post_unauthenticated(self, client: AsyncClient):
        resp = await client.post(
            "/api/v1/posts",
            json={"content": "Should fail without auth"},
        )
        assert resp.status_code == 401

    @pytest.mark.asyncio
    async def test_create_post_with_image(self, client: AsyncClient, seeker_token: str):
        resp = await client.post(
            "/api/v1/posts",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={
                "content": "Check out this photo!",
                "post_type": "IMAGE",
                "image_url": "https://example.com/photo.jpg",
            },
        )
        assert resp.status_code == 201


class TestGetFeed:
    @pytest.mark.asyncio
    async def test_get_feed_empty(self, client: AsyncClient, seeker_token: str):
        resp = await client.get(
            "/api/v1/posts/feed",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert resp.status_code == 200
        data = resp.json()
        assert "items" in data
        assert "total" in data
        assert "page" in data

    @pytest.mark.asyncio
    async def test_get_feed_with_posts(self, client: AsyncClient, seeker_token: str):
        # Create a post first
        await client.post(
            "/api/v1/posts",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={"content": "Feed post content"},
        )
        resp = await client.get(
            "/api/v1/posts/feed",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert resp.status_code == 200
        data = resp.json()
        assert data["total"] >= 1

    @pytest.mark.asyncio
    async def test_get_feed_unauthenticated(self, client: AsyncClient):
        resp = await client.get("/api/v1/posts/feed")
        assert resp.status_code == 401

    @pytest.mark.asyncio
    async def test_get_feed_pagination(self, client: AsyncClient, seeker_token: str):
        resp = await client.get(
            "/api/v1/posts/feed?page=1&page_size=5",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert resp.status_code == 200
        data = resp.json()
        assert data["page_size"] == 5


class TestGetPostDetail:
    @pytest.mark.asyncio
    async def test_get_post_detail(self, client: AsyncClient, seeker_token: str):
        # Create a post first
        create_resp = await client.post(
            "/api/v1/posts",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={"content": "Detail test post"},
        )
        post_id = create_resp.json()["id"]

        resp = await client.get(f"/api/v1/posts/{post_id}")
        assert resp.status_code == 200
        data = resp.json()
        assert data["id"] == post_id
        assert data["content"] == "Detail test post"

    @pytest.mark.asyncio
    async def test_get_post_detail_not_found(self, client: AsyncClient):
        resp = await client.get("/api/v1/posts/99999")
        assert resp.status_code == 404


class TestGetUserPosts:
    @pytest.mark.asyncio
    async def test_get_user_posts(self, client: AsyncClient, seeker_user: User, seeker_token: str):
        # Create a post first
        await client.post(
            "/api/v1/posts",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={"content": "User post content"},
        )
        resp = await client.get(f"/api/v1/posts/user/{seeker_user.id}")
        assert resp.status_code == 200
        data = resp.json()
        assert data["total"] >= 1

    @pytest.mark.asyncio
    async def test_get_user_posts_empty(self, client: AsyncClient, employer_user: User):
        resp = await client.get(f"/api/v1/posts/user/{employer_user.id}")
        assert resp.status_code == 200
        data = resp.json()
        assert data["total"] == 0


class TestUpdatePost:
    @pytest.mark.asyncio
    async def test_update_post_success(self, client: AsyncClient, seeker_token: str):
        # Create a post first
        create_resp = await client.post(
            "/api/v1/posts",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={"content": "Original content"},
        )
        post_id = create_resp.json()["id"]

        resp = await client.put(
            f"/api/v1/posts/{post_id}",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={"content": "Updated content"},
        )
        assert resp.status_code == 200
        assert "updated" in resp.json()["message"].lower()

    @pytest.mark.asyncio
    async def test_update_post_not_author(
        self, client: AsyncClient, seeker_token: str, employer_token: str
    ):
        # Create a post as seeker
        create_resp = await client.post(
            "/api/v1/posts",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={"content": "Seeker's post"},
        )
        post_id = create_resp.json()["id"]

        # Try to update as employer
        resp = await client.put(
            f"/api/v1/posts/{post_id}",
            headers={"Authorization": f"Bearer {employer_token}"},
            json={"content": "Hacked content"},
        )
        assert resp.status_code == 403

    @pytest.mark.asyncio
    async def test_update_post_not_found(self, client: AsyncClient, seeker_token: str):
        resp = await client.put(
            "/api/v1/posts/99999",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={"content": "Doesn't exist"},
        )
        assert resp.status_code == 404


class TestDeletePost:
    @pytest.mark.asyncio
    async def test_delete_post_success(self, client: AsyncClient, seeker_token: str):
        # Create a post first
        create_resp = await client.post(
            "/api/v1/posts",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={"content": "To be deleted"},
        )
        post_id = create_resp.json()["id"]

        resp = await client.delete(
            f"/api/v1/posts/{post_id}",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert resp.status_code == 200
        assert "deleted" in resp.json()["message"].lower()

    @pytest.mark.asyncio
    async def test_delete_post_not_author(
        self, client: AsyncClient, seeker_token: str, employer_token: str
    ):
        # Create a post as seeker
        create_resp = await client.post(
            "/api/v1/posts",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={"content": "Seeker's post"},
        )
        post_id = create_resp.json()["id"]

        # Try to delete as employer
        resp = await client.delete(
            f"/api/v1/posts/{post_id}",
            headers={"Authorization": f"Bearer {employer_token}"},
        )
        assert resp.status_code == 403

    @pytest.mark.asyncio
    async def test_delete_post_not_found(self, client: AsyncClient, seeker_token: str):
        resp = await client.delete(
            "/api/v1/posts/99999",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert resp.status_code == 404


class TestLikePost:
    @pytest.mark.asyncio
    async def test_like_post(self, client: AsyncClient, seeker_token: str):
        # Create a post first
        create_resp = await client.post(
            "/api/v1/posts",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={"content": "Likeable post"},
        )
        post_id = create_resp.json()["id"]

        resp = await client.post(
            f"/api/v1/posts/{post_id}/like",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert resp.status_code == 200
        data = resp.json()
        assert data["is_liked"] is True

    @pytest.mark.asyncio
    async def test_unlike_post(self, client: AsyncClient, seeker_token: str):
        # Create a post first
        create_resp = await client.post(
            "/api/v1/posts",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={"content": "Likeable post"},
        )
        post_id = create_resp.json()["id"]

        # Like it first
        await client.post(
            f"/api/v1/posts/{post_id}/like",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        # Unlike (toggle)
        resp = await client.post(
            f"/api/v1/posts/{post_id}/like",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert resp.status_code == 200
        data = resp.json()
        assert data["is_liked"] is False

    @pytest.mark.asyncio
    async def test_like_nonexistent_post(self, client: AsyncClient, seeker_token: str):
        resp = await client.post(
            "/api/v1/posts/99999/like",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert resp.status_code == 404


class TestCommentPost:
    @pytest.mark.asyncio
    async def test_add_comment(self, client: AsyncClient, seeker_token: str):
        # Create a post first
        create_resp = await client.post(
            "/api/v1/posts",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={"content": "Commentable post"},
        )
        post_id = create_resp.json()["id"]

        resp = await client.post(
            f"/api/v1/posts/{post_id}/comment",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={"content": "Great post!"},
        )
        assert resp.status_code == 201
        data = resp.json()
        assert data["content"] == "Great post!"
        assert data["post_id"] == post_id

    @pytest.mark.asyncio
    async def test_add_comment_empty_content(self, client: AsyncClient, seeker_token: str):
        # Create a post first
        create_resp = await client.post(
            "/api/v1/posts",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={"content": "Commentable post"},
        )
        post_id = create_resp.json()["id"]

        resp = await client.post(
            f"/api/v1/posts/{post_id}/comment",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={"content": "   "},
        )
        assert resp.status_code == 422

    @pytest.mark.asyncio
    async def test_get_comments(self, client: AsyncClient, seeker_token: str):
        # Create a post first
        create_resp = await client.post(
            "/api/v1/posts",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={"content": "Post with comments"},
        )
        post_id = create_resp.json()["id"]

        # Add a comment
        await client.post(
            f"/api/v1/posts/{post_id}/comment",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={"content": "First comment"},
        )

        resp = await client.get(f"/api/v1/posts/{post_id}/comments")
        assert resp.status_code == 200
        data = resp.json()
        assert data["total"] >= 1

    @pytest.mark.asyncio
    async def test_comment_nonexistent_post(self, client: AsyncClient, seeker_token: str):
        resp = await client.post(
            "/api/v1/posts/99999/comment",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={"content": "Should fail"},
        )
        assert resp.status_code == 404


class TestSharePost:
    @pytest.mark.asyncio
    async def test_share_post(self, client: AsyncClient, seeker_token: str):
        # Create a post first
        create_resp = await client.post(
            "/api/v1/posts",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={"content": "Shareable post"},
        )
        post_id = create_resp.json()["id"]

        resp = await client.post(
            f"/api/v1/posts/{post_id}/share",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={"content": "Check this out!"},
        )
        assert resp.status_code == 201
        data = resp.json()
        assert data["shared_post_id"] == post_id

    @pytest.mark.asyncio
    async def test_share_nonexistent_post(self, client: AsyncClient, seeker_token: str):
        resp = await client.post(
            "/api/v1/posts/99999/share",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={"content": "Should fail"},
        )
        assert resp.status_code == 404

    @pytest.mark.asyncio
    async def test_share_post_without_content(self, client: AsyncClient, seeker_token: str):
        # Create a post first
        create_resp = await client.post(
            "/api/v1/posts",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={"content": "Shareable post"},
        )
        post_id = create_resp.json()["id"]

        resp = await client.post(
            f"/api/v1/posts/{post_id}/share",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert resp.status_code == 201
