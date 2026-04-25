"""
WebSocket Notification Push Service.

Listens for notification creation events and pushes new notifications
to connected users in real-time via the WebSocket manager.

Integration point: call ``WSNotificationService.push_notification()``
after creating a notification (e.g. from NotificationService.create_notification).
"""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any, Dict, Optional

import structlog

from app.core.ws_manager import ws_manager

logger = structlog.get_logger()


class WSNotificationService:
    """
    Service responsible for pushing real-time notifications to
    connected WebSocket clients.
    """

    @staticmethod
    async def push_notification(
        user_id: int,
        notification_id: int,
        notification_type: str,
        title: str,
        body: Optional[str] = None,
        link: Optional[str] = None,
        category: Optional[str] = None,
        created_at: Optional[str] = None,
    ) -> bool:
        """
        Push a notification to a user if they are online.

        Parameters
        ----------
        user_id : int
            The target user's ID.
        notification_id : int
            The database ID of the notification.
        notification_type : str
            Type of notification (e.g. ``application``, ``job_alert``, ``system``).
        title : str
            Short title / headline of the notification.
        body : str, optional
            Longer body text.
        link : str, optional
            Deep-link URL for the notification.
        category : str, optional
            Category label (``application``, ``job_alert``, ``system``, ``marketing``).
        created_at : str, optional
            ISO-8601 timestamp; defaults to *now*.

        Returns
        -------
        bool
            ``True`` if the user was online and the notification was delivered
            to at least one connection, ``False`` otherwise.
        """
        if not ws_manager.is_online(user_id):
            logger.debug(
                "ws_notification_skip_user_offline",
                user_id=user_id,
                notification_id=notification_id,
            )
            return False

        payload: Dict[str, Any] = {
            "type": "notification",
            "id": notification_id,
            "notification_type": notification_type,
            "title": title,
            "body": body,
            "link": link,
            "category": category,
            "created_at": created_at or datetime.now(timezone.utc).isoformat(),
        }

        delivered = await ws_manager.send_to_user(user_id, payload)

        if delivered > 0:
            logger.info(
                "ws_notification_pushed",
                user_id=user_id,
                notification_id=notification_id,
                notification_type=notification_type,
                delivered_to=delivered,
            )
            return True
        else:
            logger.warning(
                "ws_notification_push_failed",
                user_id=user_id,
                notification_id=notification_id,
            )
            return False

    @staticmethod
    async def push_notification_batch(
        user_id: int,
        notifications: list[Dict[str, Any]],
    ) -> int:
        """
        Push a batch of notifications to a user in a single message.

        Useful for e.g. sending a digest of pending notifications on
        first connect.

        Parameters
        ----------
        user_id : int
            The target user's ID.
        notifications : list[dict]
            List of notification payloads.

        Returns
        -------
        int
            Number of connections the batch was delivered to.
        """
        if not ws_manager.is_online(user_id):
            return 0

        payload = {
            "type": "notifications_batch",
            "notifications": notifications,
            "count": len(notifications),
        }

        delivered = await ws_manager.send_to_user(user_id, payload)
        if delivered:
            logger.info(
                "ws_notification_batch_pushed",
                user_id=user_id,
                count=len(notifications),
                delivered_to=delivered,
            )
        return delivered

    @staticmethod
    async def push_unread_count(user_id: int, count: int) -> bool:
        """
        Push the current unread notification/message count to a user.

        Typically called after a notification is created or marked as read.
        """
        if not ws_manager.is_online(user_id):
            return False

        delivered = await ws_manager.send_to_user(user_id, {
            "type": "unread_count",
            "notification_count": count,
        })
        return delivered > 0

    @staticmethod
    async def push_to_many(
        user_ids: list[int],
        notification_type: str,
        title: str,
        body: Optional[str] = None,
        link: Optional[str] = None,
        category: Optional[str] = None,
    ) -> int:
        """
        Push the same notification to multiple users (e.g. broadcast alert).

        Returns the number of users that received the notification.
        """
        now = datetime.now(timezone.utc).isoformat()
        delivered_count = 0

        for uid in user_ids:
            # Note: notification_id is not available here since we haven't
            # created DB records. This is for ephemeral broadcast-style pushes.
            ok = await WSNotificationService.push_notification(
                user_id=uid,
                notification_id=0,  # ephemeral
                notification_type=notification_type,
                title=title,
                body=body,
                link=link,
                category=category,
                created_at=now,
            )
            if ok:
                delivered_count += 1

        logger.info(
            "ws_broadcast_notification",
            notification_type=notification_type,
            total_targets=len(user_ids),
            delivered=delivered_count,
        )
        return delivered_count
