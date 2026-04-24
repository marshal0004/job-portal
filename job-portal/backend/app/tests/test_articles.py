"""Tests for /articles/* endpoints: CRUD, like."""

import pytest
from httpx import AsyncClient

from app.models.user import User


class TestCreateArticle:
    @pytest.mark.asyncio
    async def test_create_article_success(self, client: AsyncClient, seeker_token: str):
        resp = await client.post(
            "/api/v1/articles",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={
                "title": "My First Article",
                "content": "This is the content of my first article. It is quite interesting!",
                "summary": "A brief summary",
                "is_published": True,
            },
        )
        assert resp.status_code == 201
        data = resp.json()
        assert "id" in data
        assert "message" in data

    @pytest.mark.asyncio
    async def test_create_article_draft(self, client: AsyncClient, seeker_token: str):
        resp = await client.post(
            "/api/v1/articles",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={
                "title": "Draft Article",
                "content": "Draft content here",
                "is_published": False,
            },
        )
        assert resp.status_code == 201

    @pytest.mark.asyncio
    async def test_create_article_missing_title(self, client: AsyncClient, seeker_token: str):
        resp = await client.post(
            "/api/v1/articles",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={"content": "Content without title"},
        )
        assert resp.status_code == 422

    @pytest.mark.asyncio
    async def test_create_article_missing_content(self, client: AsyncClient, seeker_token: str):
        resp = await client.post(
            "/api/v1/articles",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={"title": "Title without content"},
        )
        assert resp.status_code == 422

    @pytest.mark.asyncio
    async def test_create_article_with_tags(self, client: AsyncClient, seeker_token: str):
        resp = await client.post(
            "/api/v1/articles",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={
                "title": "Article with Tags",
                "content": "Content with tags",
                "tags": ["python", "fastapi", "web"],
                "is_published": True,
            },
        )
        assert resp.status_code == 201

    @pytest.mark.asyncio
    async def test_create_article_unauthenticated(self, client: AsyncClient):
        resp = await client.post(
            "/api/v1/articles",
            json={"title": "Test", "content": "Test"},
        )
        assert resp.status_code == 401


class TestListArticles:
    @pytest.mark.asyncio
    async def test_list_articles_empty(self, client: AsyncClient):
        resp = await client.get("/api/v1/articles")
        assert resp.status_code == 200
        data = resp.json()
        assert "items" in data
        assert "total" in data

    @pytest.mark.asyncio
    async def test_list_articles_after_publish(self, client: AsyncClient, seeker_token: str):
        # Create a published article
        await client.post(
            "/api/v1/articles",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={
                "title": "Published Article",
                "content": "Published content",
                "is_published": True,
            },
        )

        resp = await client.get("/api/v1/articles")
        assert resp.status_code == 200
        data = resp.json()
        assert data["total"] >= 1

    @pytest.mark.asyncio
    async def test_list_articles_public(self, client: AsyncClient, seeker_token: str):
        # Should be accessible without auth
        resp = await client.get("/api/v1/articles")
        assert resp.status_code == 200

    @pytest.mark.asyncio
    async def test_list_articles_pagination(self, client: AsyncClient):
        resp = await client.get("/api/v1/articles?page=1&page_size=5")
        assert resp.status_code == 200
        data = resp.json()
        assert data["page_size"] == 5


class TestGetArticleDetail:
    @pytest.mark.asyncio
    async def test_get_article_detail(self, client: AsyncClient, seeker_token: str):
        # Create an article first
        create_resp = await client.post(
            "/api/v1/articles",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={
                "title": "Detail Article",
                "content": "Detail content",
                "is_published": True,
            },
        )
        article_id = create_resp.json()["id"]

        resp = await client.get(f"/api/v1/articles/{article_id}")
        assert resp.status_code == 200
        data = resp.json()
        assert data["id"] == article_id
        assert data["title"] == "Detail Article"

    @pytest.mark.asyncio
    async def test_get_article_detail_not_found(self, client: AsyncClient):
        resp = await client.get("/api/v1/articles/99999")
        assert resp.status_code == 404


class TestUpdateArticle:
    @pytest.mark.asyncio
    async def test_update_article_success(self, client: AsyncClient, seeker_token: str):
        # Create an article first
        create_resp = await client.post(
            "/api/v1/articles",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={
                "title": "Original Title",
                "content": "Original content",
                "is_published": False,
            },
        )
        article_id = create_resp.json()["id"]

        resp = await client.put(
            f"/api/v1/articles/{article_id}",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={"title": "Updated Title"},
        )
        assert resp.status_code == 200
        assert "updated" in resp.json()["message"].lower()

    @pytest.mark.asyncio
    async def test_update_article_not_author(
        self, client: AsyncClient, seeker_token: str, employer_token: str
    ):
        # Create article as seeker
        create_resp = await client.post(
            "/api/v1/articles",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={
                "title": "Seeker Article",
                "content": "Seeker content",
            },
        )
        article_id = create_resp.json()["id"]

        # Try to update as employer
        resp = await client.put(
            f"/api/v1/articles/{article_id}",
            headers={"Authorization": f"Bearer {employer_token}"},
            json={"title": "Hacked Title"},
        )
        assert resp.status_code == 403

    @pytest.mark.asyncio
    async def test_update_article_not_found(self, client: AsyncClient, seeker_token: str):
        resp = await client.put(
            "/api/v1/articles/99999",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={"title": "Doesn't exist"},
        )
        assert resp.status_code == 404


class TestDeleteArticle:
    @pytest.mark.asyncio
    async def test_delete_article_success(self, client: AsyncClient, seeker_token: str):
        # Create an article first
        create_resp = await client.post(
            "/api/v1/articles",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={
                "title": "To Delete",
                "content": "Delete me",
            },
        )
        article_id = create_resp.json()["id"]

        resp = await client.delete(
            f"/api/v1/articles/{article_id}",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert resp.status_code == 200
        assert "deleted" in resp.json()["message"].lower()

    @pytest.mark.asyncio
    async def test_delete_article_not_author(
        self, client: AsyncClient, seeker_token: str, employer_token: str
    ):
        # Create article as seeker
        create_resp = await client.post(
            "/api/v1/articles",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={
                "title": "Seeker Article",
                "content": "Seeker content",
            },
        )
        article_id = create_resp.json()["id"]

        # Try to delete as employer
        resp = await client.delete(
            f"/api/v1/articles/{article_id}",
            headers={"Authorization": f"Bearer {employer_token}"},
        )
        assert resp.status_code == 403

    @pytest.mark.asyncio
    async def test_delete_article_not_found(self, client: AsyncClient, seeker_token: str):
        resp = await client.delete(
            "/api/v1/articles/99999",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert resp.status_code == 404


class TestLikeArticle:
    @pytest.mark.asyncio
    async def test_like_article(self, client: AsyncClient, seeker_token: str):
        # Create an article first
        create_resp = await client.post(
            "/api/v1/articles",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={
                "title": "Likeable Article",
                "content": "Like me!",
                "is_published": True,
            },
        )
        article_id = create_resp.json()["id"]

        resp = await client.post(
            f"/api/v1/articles/{article_id}/like",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert resp.status_code == 200
        data = resp.json()
        assert data["is_liked"] is True

    @pytest.mark.asyncio
    async def test_unlike_article(self, client: AsyncClient, seeker_token: str):
        # Create an article first
        create_resp = await client.post(
            "/api/v1/articles",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={
                "title": "Likeable Article",
                "content": "Like me!",
                "is_published": True,
            },
        )
        article_id = create_resp.json()["id"]

        # Like first
        await client.post(
            f"/api/v1/articles/{article_id}/like",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        # Unlike (toggle)
        resp = await client.post(
            f"/api/v1/articles/{article_id}/like",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert resp.status_code == 200
        data = resp.json()
        assert data["is_liked"] is False

    @pytest.mark.asyncio
    async def test_like_nonexistent_article(self, client: AsyncClient, seeker_token: str):
        resp = await client.post(
            "/api/v1/articles/99999/like",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert resp.status_code == 404
