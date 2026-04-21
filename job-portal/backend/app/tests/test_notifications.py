"""Tests for notifications."""

import pytest
from httpx import AsyncClient

from app.models.notification import Notification
from app.models.user import User


class TestNotifications:
    @pytest.mark.asyncio
    async def test_list_notifications_empty(self, client: AsyncClient, seeker_token: str):
        resp = await client.get(
            "/api/v1/me/notifications",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert resp.status_code == 200
        data = resp.json()
        assert data["items"] == []

    @pytest.mark.asyncio
    async def test_unread_count_zero(self, client: AsyncClient, seeker_token: str):
        resp = await client.get(
            "/api/v1/me/notifications/count",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert resp.status_code == 200
        assert resp.json()["count"] == 0

    @pytest.mark.asyncio
    async def test_list_notifications_with_data(
        self, client: AsyncClient, seeker_user: User, seeker_token: str, db_session
    ):
        # Insert notification directly
        notif = Notification(
            user_id=seeker_user.id,
            type="SYSTEM",
            title="Welcome!",
            body="Welcome to JobPortal",
        )
        db_session.add(notif)
        await db_session.commit()

        resp = await client.get(
            "/api/v1/me/notifications",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert resp.status_code == 200
        data = resp.json()
        assert data["total"] >= 1

    @pytest.mark.asyncio
    async def test_mark_read(self, client: AsyncClient, seeker_user: User, seeker_token: str, db_session):
        notif = Notification(
            user_id=seeker_user.id,
            type="SYSTEM",
            title="Test",
        )
        db_session.add(notif)
        await db_session.commit()
        await db_session.refresh(notif)

        resp = await client.post(
            "/api/v1/me/notifications/mark-read",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={"notification_ids": [notif.id]},
        )
        assert resp.status_code == 200

    @pytest.mark.asyncio
    async def test_mark_all_read(self, client: AsyncClient, seeker_user: User, seeker_token: str, db_session):
        # Create two notifications
        for i in range(2):
            notif = Notification(
                user_id=seeker_user.id,
                type="SYSTEM",
                title=f"Test {i}",
            )
            db_session.add(notif)
        await db_session.commit()

        resp = await client.post(
            "/api/v1/me/notifications/mark-read",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={},
        )
        assert resp.status_code == 200

    @pytest.mark.asyncio
    async def test_unauthenticated(self, client: AsyncClient):
        resp = await client.get("/api/v1/me/notifications")
        assert resp.status_code == 401
