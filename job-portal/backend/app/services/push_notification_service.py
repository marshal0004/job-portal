"""Web Push Notification service using VAPID and pywebpush."""

import json
import logging
from typing import Optional

from pywebpush import webpush, WebPushException
from sqlalchemy import select, delete
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.models.push_subscription import PushSubscription

logger = logging.getLogger(__name__)


class PushNotificationService:
    """Handles web push subscription management and notification delivery."""

    # ------------------------------------------------------------------ #
    #  VAPID Key Generation
    # ------------------------------------------------------------------ #

    @staticmethod
    def generate_vapid_keys() -> dict:
        """Generate a new VAPID key pair.

        Returns:
            Dict with ``public_key`` and ``private_key`` as base64-encoded strings.
        """
        from py_vapid import Vapid

        vapid = Vapid()
        vapid.generate_keys()
        private_key = vapid.private_pem()
        public_key = vapid.public_pem()

        # Extract raw keys for web push usage
        # py_vapid returns PEM-formatted keys; for pywebpush we need
        # the base64url-encoded raw public key.
        try:
            from cryptography.hazmat.primitives.serialization import (
                Encoding, PublicFormat,
            )
            raw_public = vapid.public_key.public_bytes(
                Encoding.X962, PublicFormat.UncompressedPoint
            )
            import base64
            public_key_b64 = base64.urlsafe_b64encode(raw_public).rstrip(b"=").decode()
        except Exception:
            # Fallback: return PEM keys
            public_key_b64 = public_key.decode() if isinstance(public_key, bytes) else public_key

        return {
            "public_key": public_key_b64,
            "private_key": private_key.decode() if isinstance(private_key, bytes) else private_key,
        }

    # ------------------------------------------------------------------ #
    #  Subscription Management
    # ------------------------------------------------------------------ #

    @staticmethod
    async def subscribe(
        db: AsyncSession,
        user_id: int,
        subscription_data: dict,
        user_agent: Optional[str] = None,
    ) -> PushSubscription:
        """Save a push subscription for a user.

        If a subscription with the same endpoint already exists for the user,
        it is updated instead of creating a duplicate.

        Args:
            db: Async database session.
            user_id: ID of the subscribing user.
            subscription_data: PushSubscriptionJSON from the browser
                (must contain ``endpoint`` and ``keys.p256dh`` / ``keys.auth``).
            user_agent: Optional User-Agent header for device identification.

        Returns:
            The created or updated PushSubscription record.
        """
        endpoint = subscription_data.get("endpoint", "")
        keys = subscription_data.get("keys", {})
        p256dh = keys.get("p256dh", "")
        auth = keys.get("auth", "")

        if not endpoint or not p256dh or not auth:
            from app.core.exceptions import ValidationError
            raise ValidationError(
                message="Subscription must include endpoint, p256dh, and auth keys",
                field="subscription_data",
            )

        # Check for existing subscription with same endpoint
        result = await db.execute(
            select(PushSubscription).where(
                PushSubscription.user_id == user_id,
                PushSubscription.endpoint == endpoint,
            )
        )
        existing = result.scalar_one_or_none()

        if existing:
            # Update keys in case they changed
            existing.p256dh = p256dh
            existing.auth = auth
            existing.user_agent = user_agent
            await db.commit()
            await db.refresh(existing)
            return existing

        subscription = PushSubscription(
            user_id=user_id,
            endpoint=endpoint,
            p256dh=p256dh,
            auth=auth,
            user_agent=user_agent,
        )
        db.add(subscription)
        await db.commit()
        await db.refresh(subscription)

        return subscription

    @staticmethod
    async def unsubscribe(
        db: AsyncSession,
        user_id: int,
        endpoint: str,
    ) -> bool:
        """Remove a push subscription for a user.

        Args:
            db: Async database session.
            user_id: ID of the user.
            endpoint: The push subscription endpoint to remove.

        Returns:
            True if a subscription was removed, False if none found.
        """
        result = await db.execute(
            select(PushSubscription).where(
                PushSubscription.user_id == user_id,
                PushSubscription.endpoint == endpoint,
            )
        )
        subscription = result.scalar_one_or_none()

        if not subscription:
            return False

        await db.delete(subscription)
        await db.commit()
        return True

    # ------------------------------------------------------------------ #
    #  Push Delivery
    # ------------------------------------------------------------------ #

    @staticmethod
    def send_push_notification(
        subscription: PushSubscription,
        payload: dict,
    ) -> bool:
        """Send a web push notification to a single subscription.

        Args:
            subscription: PushSubscription database record.
            payload: Dict to be JSON-encoded and sent as the notification body.

        Returns:
            True if the notification was sent successfully, False otherwise.
        """
        if not settings.web_push_enabled:
            logger.warning("Web push is not configured (missing VAPID keys)")
            return False

        subscription_info = {
            "endpoint": subscription.endpoint,
            "keys": {
                "p256dh": subscription.p256dh,
                "auth": subscription.auth,
            },
        }

        try:
            webpush(
                subscription_info=subscription_info,
                data=json.dumps(payload),
                vapid_private_key=settings.VAPID_PRIVATE_KEY,
                vapid_claims={
                    "sub": f"mailto:{settings.VAPID_CLAIMS_EMAIL}",
                },
            )
            return True
        except WebPushException as exc:
            logger.error(
                "Failed to send push notification to %s: %s",
                subscription.endpoint[:50],
                str(exc),
            )
            return False
        except Exception as exc:
            logger.error(
                "Unexpected error sending push notification: %s",
                str(exc),
            )
            return False

    @staticmethod
    async def send_to_user(
        db: AsyncSession,
        user_id: int,
        payload: dict,
    ) -> dict:
        """Send a push notification to all subscriptions of a user.

        Args:
            db: Async database session.
            user_id: ID of the target user.
            payload: Dict to be JSON-encoded and sent as the notification body.

        Returns:
            Dict with ``sent`` and ``failed`` counts.
        """
        result = await db.execute(
            select(PushSubscription).where(
                PushSubscription.user_id == user_id,
            )
        )
        subscriptions = result.scalars().all()

        sent = 0
        failed = 0
        stale_endpoints = []

        for sub in subscriptions:
            success = PushNotificationService.send_push_notification(sub, payload)
            if success:
                sent += 1
            else:
                failed += 1
                # If the push service reports the subscription is gone (410),
                # mark it for cleanup.  WebPushException may carry the response.
                # We conservatively remove subscriptions that fail repeatedly.
                # For now, just log; actual stale cleanup can be done separately.

        return {"sent": sent, "failed": failed}
