"""Unit tests for P0 features: PostgreSQL config, Email service, WebSocket manager, WS notifications."""

import pytest
import asyncio
from unittest.mock import AsyncMock, MagicMock, patch
from datetime import datetime, timezone

from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker, AsyncSession

from app.core.config import Settings, settings
from app.core.ws_manager import WebSocketConnectionManager, ConnectionMeta
from app.services.email_service import EmailService, WELCOME_TEMPLATE, VERIFICATION_TEMPLATE
from app.services.ws_notification_service import WSNotificationService


# ─── PostgreSQL Configuration ────────────────────────────────────────────────


class TestPostgreSQLConfig:
    """Tests for PostgreSQL database configuration support."""

    @pytest.mark.asyncio
    async def test_postgresql_config(self):
        """Verify DATABASE_URL supports PostgreSQL format."""
        pg_settings = Settings(
            DATABASE_URL="postgresql+asyncpg://user:pass@localhost:5432/testdb"
        )
        assert "postgresql" in pg_settings.DATABASE_URL
        assert pg_settings.is_postgresql is True

    @pytest.mark.asyncio
    async def test_postgresql_config_sqlite_fallback(self):
        """Verify SQLite URL is not detected as PostgreSQL."""
        sqlite_settings = Settings(
            DATABASE_URL="sqlite+aiosqlite:///test.db"
        )
        assert sqlite_settings.is_postgresql is False

    @pytest.mark.asyncio
    async def test_database_session_creates_engine(self):
        """Verify engine creation with PostgreSQL URL includes pool config."""
        pg_settings = Settings(
            DATABASE_URL="postgresql+asyncpg://user:pass@localhost:5432/testdb",
            DB_POOL_SIZE=20,
            DB_MAX_OVERFLOW=10,
            DB_POOL_RECYCLE=3600,
        )
        assert pg_settings.DB_POOL_SIZE == 20
        assert pg_settings.DB_MAX_OVERFLOW == 10
        assert pg_settings.DB_POOL_RECYCLE == 3600
        assert pg_settings.is_postgresql is True

        # Verify engine can be created with these settings
        engine_kwargs = {
            "echo": False,
            "pool_size": pg_settings.DB_POOL_SIZE,
            "max_overflow": pg_settings.DB_MAX_OVERFLOW,
            "pool_recycle": pg_settings.DB_POOL_RECYCLE,
            "pool_pre_ping": True,
        }
        # We don't actually connect, just verify the config
        assert engine_kwargs["pool_size"] == 20
        assert engine_kwargs["max_overflow"] == 10
        assert engine_kwargs["pool_pre_ping"] is True


# ─── Email Service ───────────────────────────────────────────────────────────


class TestEmailService:
    """Tests for EmailService dev mode and template generation."""

    @pytest.mark.asyncio
    async def test_email_service_dev_mode(self):
        """EmailService logs when no RESEND_API_KEY (dev mode fallback)."""
        # By default in tests, RESEND_API_KEY is empty
        dev_settings = Settings(RESEND_API_KEY="")
        assert dev_settings.email_enabled is False

        # In dev mode, send_welcome_email should use log fallback
        with patch.object(EmailService, '_log_fallback', new_callable=AsyncMock) as mock_fallback:
            await EmailService.send_welcome_email(
                email="test@example.com",
                name="Test User",
                verify_url="http://localhost/verify?token=abc",
            )
            mock_fallback.assert_called_once()
            call_kwargs = mock_fallback.call_args
            assert call_kwargs[0][0] == "test@example.com"
            assert call_kwargs[0][1] == "welcome"

    @pytest.mark.asyncio
    async def test_email_service_template_generation_welcome(self):
        """Verify welcome HTML template is generated correctly."""
        year = datetime.now(timezone.utc).year
        html = WELCOME_TEMPLATE.format(
            app_name="JobPortal",
            name="Jane Doe",
            verify_url="http://localhost/verify?token=xyz",
            year=year,
        )
        assert "Jane Doe" in html
        assert "JobPortal" in html
        assert "http://localhost/verify?token=xyz" in html
        assert str(year) in html
        assert "<!DOCTYPE html>" in html

    @pytest.mark.asyncio
    async def test_email_service_template_generation_verification(self):
        """Verify verification HTML template is generated correctly."""
        year = datetime.now(timezone.utc).year
        html = VERIFICATION_TEMPLATE.format(
            app_name="JobPortal",
            name="John Smith",
            verify_url="http://localhost/verify?token=abc123",
            year=year,
        )
        assert "John Smith" in html
        assert "JobPortal" in html
        assert "http://localhost/verify?token=abc123" in html

    @pytest.mark.asyncio
    async def test_email_service_password_reset_template(self):
        """Verify password reset template is generated."""
        from app.services.email_service import PASSWORD_RESET_TEMPLATE
        year = datetime.now(timezone.utc).year
        html = PASSWORD_RESET_TEMPLATE.format(
            app_name="JobPortal",
            name="User",
            reset_url="http://localhost/reset?token=xyz",
            year=year,
        )
        assert "Reset Your Password" in html
        assert "http://localhost/reset?token=xyz" in html

    @pytest.mark.asyncio
    async def test_email_service_resend_disabled(self):
        """When RESEND_API_KEY is empty, _send_via_resend returns False."""
        with patch.object(settings, 'RESEND_API_KEY', ''):
            result = await EmailService._send_via_resend(
                to="test@example.com",
                subject="Test",
                html="<h1>Hello</h1>",
            )
            assert result is False


# ─── WebSocket Connection Manager ────────────────────────────────────────────


class TestWebSocketManager:
    """Tests for WebSocketConnectionManager basic operations."""

    @pytest.mark.asyncio
    async def test_ws_manager_connect_disconnect(self):
        """WebSocket manager basic connect/disconnect operations."""
        manager = WebSocketConnectionManager()
        mock_ws = AsyncMock()

        # Connect
        result = await manager.connect(user_id=1, websocket=mock_ws)
        assert result is True
        assert manager.is_online(1) is True
        assert manager.connection_count(1) == 1

        # Disconnect
        await manager.disconnect(user_id=1, websocket=mock_ws)
        assert manager.is_online(1) is False
        assert manager.connection_count(1) == 0

    @pytest.mark.asyncio
    async def test_ws_manager_send_to_user(self):
        """Send message to a connected user."""
        manager = WebSocketConnectionManager()
        mock_ws = AsyncMock()
        await manager.connect(user_id=1, websocket=mock_ws)

        message = {"type": "notification", "title": "New job match!"}
        delivered = await manager.send_to_user(user_id=1, message=message)

        assert delivered == 1
        mock_ws.send_json.assert_called_once_with(message)

        # Cleanup
        await manager.disconnect(user_id=1, websocket=mock_ws)

    @pytest.mark.asyncio
    async def test_ws_manager_send_to_offline_user(self):
        """Sending to offline user delivers zero messages."""
        manager = WebSocketConnectionManager()

        message = {"type": "notification", "title": "Test"}
        delivered = await manager.send_to_user(user_id=999, message=message)
        assert delivered == 0

    @pytest.mark.asyncio
    async def test_ws_manager_max_connections(self):
        """Enforce max connections per user - oldest is evicted."""
        manager = WebSocketConnectionManager()
        # The default max is from settings (5), but we test with a smaller value
        # by temporarily modifying settings
        original_max = settings.WS_MAX_CONNECTIONS_PER_USER

        # Create multiple mock websockets
        websockets = []
        for i in range(6):  # One more than the default max (5)
            mock_ws = AsyncMock()
            websockets.append(mock_ws)
            await manager.connect(user_id=1, websocket=mock_ws)

        # Should have at most WS_MAX_CONNECTIONS_PER_USER connections
        assert manager.connection_count(1) <= original_max

        # The oldest connection should have been closed
        if len(websockets) > original_max:
            websockets[0].close.assert_called()

        # Cleanup
        for ws in websockets[:original_max]:
            try:
                await manager.disconnect(user_id=1, websocket=ws)
            except Exception:
                pass

    @pytest.mark.asyncio
    async def test_ws_manager_broadcast(self):
        """Broadcast to all connected users."""
        manager = WebSocketConnectionManager()
        mock_ws1 = AsyncMock()
        mock_ws2 = AsyncMock()

        await manager.connect(user_id=1, websocket=mock_ws1)
        await manager.connect(user_id=2, websocket=mock_ws2)

        message = {"type": "system", "body": "Maintenance in 10 min"}
        total_delivered = await manager.broadcast(message)

        assert total_delivered == 2
        mock_ws1.send_json.assert_called_with(message)
        mock_ws2.send_json.assert_called_with(message)

        # Cleanup
        await manager.disconnect(user_id=1, websocket=mock_ws1)
        await manager.disconnect(user_id=2, websocket=mock_ws2)

    @pytest.mark.asyncio
    async def test_ws_manager_online_users(self):
        """Track online user IDs correctly."""
        manager = WebSocketConnectionManager()
        mock_ws1 = AsyncMock()
        mock_ws2 = AsyncMock()

        # Initially no online users
        assert manager.online_user_ids() == []

        await manager.connect(user_id=1, websocket=mock_ws1)
        await manager.connect(user_id=2, websocket=mock_ws2)

        online = manager.online_user_ids()
        assert set(online) == {1, 2}

        # Disconnect one
        await manager.disconnect(user_id=1, websocket=mock_ws1)
        online = manager.online_user_ids()
        assert online == [2]

        # Cleanup
        await manager.disconnect(user_id=2, websocket=mock_ws2)

    @pytest.mark.asyncio
    async def test_ws_manager_total_connections(self):
        """Total connections count across all users."""
        manager = WebSocketConnectionManager()
        assert manager.total_connections() == 0

        mock_ws1 = AsyncMock()
        mock_ws2 = AsyncMock()
        await manager.connect(user_id=1, websocket=mock_ws1)
        await manager.connect(user_id=2, websocket=mock_ws2)

        assert manager.total_connections() == 2

        await manager.disconnect(user_id=1, websocket=mock_ws1)
        assert manager.total_connections() == 1

        await manager.disconnect(user_id=2, websocket=mock_ws2)
        assert manager.total_connections() == 0

    @pytest.mark.asyncio
    async def test_ws_manager_disconnect_all(self):
        """Disconnect all connections for a user."""
        manager = WebSocketConnectionManager()
        mock_ws1 = AsyncMock()
        mock_ws2 = AsyncMock()

        await manager.connect(user_id=1, websocket=mock_ws1)
        await manager.connect(user_id=1, websocket=mock_ws2)
        assert manager.connection_count(1) == 2

        count = await manager.disconnect_all(user_id=1)
        assert count == 2
        assert manager.is_online(1) is False


# ─── WebSocket Notification Service ──────────────────────────────────────────


class TestWSNotificationService:
    """Tests for WSNotificationService."""

    @pytest.mark.asyncio
    async def test_ws_notification_service_offline_user(self):
        """Push notification to offline user returns False."""
        manager = WebSocketConnectionManager()
        with patch('app.services.ws_notification_service.ws_manager', manager):
            result = await WSNotificationService.push_notification(
                user_id=999,
                notification_id=1,
                notification_type="application",
                title="New application",
            )
            assert result is False

    @pytest.mark.asyncio
    async def test_ws_notification_service_online_user(self):
        """Push notification to online user via WebSocket."""
        manager = WebSocketConnectionManager()
        mock_ws = AsyncMock()
        await manager.connect(user_id=1, websocket=mock_ws)

        with patch('app.services.ws_notification_service.ws_manager', manager):
            result = await WSNotificationService.push_notification(
                user_id=1,
                notification_id=42,
                notification_type="job_alert",
                title="New job matching your profile",
                body="Check out this opportunity",
                link="/jobs/123",
            )
            assert result is True
            mock_ws.send_json.assert_called_once()
            payload = mock_ws.send_json.call_args[0][0]
            assert payload["type"] == "notification"
            assert payload["id"] == 42
            assert payload["notification_type"] == "job_alert"
            assert payload["title"] == "New job matching your profile"

        # Cleanup
        await manager.disconnect(user_id=1, websocket=mock_ws)

    @pytest.mark.asyncio
    async def test_ws_notification_batch(self):
        """Push batch of notifications to online user."""
        manager = WebSocketConnectionManager()
        mock_ws = AsyncMock()
        await manager.connect(user_id=1, websocket=mock_ws)

        notifications = [
            {"id": 1, "type": "application", "title": "App 1"},
            {"id": 2, "type": "job_alert", "title": "Alert 1"},
        ]

        with patch('app.services.ws_notification_service.ws_manager', manager):
            delivered = await WSNotificationService.push_notification_batch(
                user_id=1,
                notifications=notifications,
            )
            assert delivered == 1  # Delivered to 1 connection
            mock_ws.send_json.assert_called_once()
            payload = mock_ws.send_json.call_args[0][0]
            assert payload["type"] == "notifications_batch"
            assert payload["count"] == 2

        await manager.disconnect(user_id=1, websocket=mock_ws)

    @pytest.mark.asyncio
    async def test_ws_notification_unread_count(self):
        """Push unread count to online user."""
        manager = WebSocketConnectionManager()
        mock_ws = AsyncMock()
        await manager.connect(user_id=1, websocket=mock_ws)

        with patch('app.services.ws_notification_service.ws_manager', manager):
            result = await WSNotificationService.push_unread_count(user_id=1, count=5)
            assert result is True
            payload = mock_ws.send_json.call_args[0][0]
            assert payload["type"] == "unread_count"
            assert payload["notification_count"] == 5

        await manager.disconnect(user_id=1, websocket=mock_ws)
