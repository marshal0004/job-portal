"""Tests for newsletter endpoints: /newsletter/*"""

import pytest
from httpx import AsyncClient


class TestNewsletterSubscribe:
    @pytest.mark.asyncio
    async def test_subscribe_success(self, client: AsyncClient):
        """Can subscribe to newsletter"""
        resp = await client.post(
            "/api/v1/newsletter/subscribe",
            json={"email": "test@example.com"},
        )
        assert resp.status_code == 201
        data = resp.json()
        assert data["email"] == "test@example.com"
        assert "id" in data
        assert "message" in data

    @pytest.mark.asyncio
    async def test_subscribe_invalid_email(self, client: AsyncClient):
        """Invalid email returns error"""
        resp = await client.post(
            "/api/v1/newsletter/subscribe",
            json={"email": "notanemail"},
        )
        assert resp.status_code == 422

    @pytest.mark.asyncio
    async def test_subscribe_duplicate_email(self, client: AsyncClient):
        """Duplicate email subscription returns conflict"""
        # First subscription
        first_resp = await client.post(
            "/api/v1/newsletter/subscribe",
            json={"email": "dup@example.com"},
        )
        assert first_resp.status_code == 201

        # Second subscription - should conflict since already active
        second_resp = await client.post(
            "/api/v1/newsletter/subscribe",
            json={"email": "dup@example.com"},
        )
        assert second_resp.status_code == 409

    @pytest.mark.asyncio
    async def test_subscribe_reactivated_email(self, client: AsyncClient):
        """Unsubscribed email can be reactivated"""
        # Subscribe
        await client.post(
            "/api/v1/newsletter/subscribe",
            json={"email": "reactivate@example.com"},
        )
        # Unsubscribe
        await client.post(
            "/api/v1/newsletter/unsubscribe",
            json={"email": "reactivate@example.com"},
        )
        # Re-subscribe (reactivate)
        resp = await client.post(
            "/api/v1/newsletter/subscribe",
            json={"email": "reactivate@example.com"},
        )
        assert resp.status_code == 201

    @pytest.mark.asyncio
    async def test_subscribe_missing_email(self, client: AsyncClient):
        """Missing email field returns validation error"""
        resp = await client.post(
            "/api/v1/newsletter/subscribe",
            json={},
        )
        assert resp.status_code == 422


class TestNewsletterUnsubscribe:
    @pytest.mark.asyncio
    async def test_unsubscribe_success(self, client: AsyncClient):
        """Can unsubscribe from newsletter"""
        # Subscribe first
        await client.post(
            "/api/v1/newsletter/subscribe",
            json={"email": "unsub@example.com"},
        )
        # Unsubscribe
        resp = await client.post(
            "/api/v1/newsletter/unsubscribe",
            json={"email": "unsub@example.com"},
        )
        assert resp.status_code == 200
        assert "unsubscri" in resp.json()["message"].lower()

    @pytest.mark.asyncio
    async def test_unsubscribe_nonexistent_email(self, client: AsyncClient):
        """Unsubscribing a non-existent email returns error"""
        resp = await client.post(
            "/api/v1/newsletter/unsubscribe",
            json={"email": "nonexistent@example.com"},
        )
        assert resp.status_code == 404

    @pytest.mark.asyncio
    async def test_unsubscribe_already_unsubscribed(self, client: AsyncClient):
        """Unsubscribing an already unsubscribed email returns error"""
        # Subscribe
        await client.post(
            "/api/v1/newsletter/subscribe",
            json={"email": "alreadyunsub@example.com"},
        )
        # Unsubscribe once
        await client.post(
            "/api/v1/newsletter/unsubscribe",
            json={"email": "alreadyunsub@example.com"},
        )
        # Unsubscribe again
        resp = await client.post(
            "/api/v1/newsletter/unsubscribe",
            json={"email": "alreadyunsub@example.com"},
        )
        assert resp.status_code == 422

    @pytest.mark.asyncio
    async def test_unsubscribe_invalid_email(self, client: AsyncClient):
        """Invalid email format returns validation error"""
        resp = await client.post(
            "/api/v1/newsletter/unsubscribe",
            json={"email": "notanemail"},
        )
        assert resp.status_code == 422
