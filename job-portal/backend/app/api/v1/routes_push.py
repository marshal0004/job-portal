"""Web Push Notification routes."""

from fastapi import APIRouter, Depends, Request
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.session import get_db
from app.api.v1.deps import get_current_user
from app.models.user import User
from app.services.push_notification_service import PushNotificationService
from app.core.config import settings
from app.core.exceptions import AuthError


# ---------------------------------------------------------------------------
#  Request / Response Schemas
# ---------------------------------------------------------------------------

class PushSubscribeRequest(BaseModel):
    endpoint: str = Field(..., max_length=500)
    keys: dict = Field(..., description="Must contain 'p256dh' and 'auth'")


class PushUnsubscribeRequest(BaseModel):
    endpoint: str = Field(..., max_length=500)


class PushTestRequest(BaseModel):
    title: str = Field(default="Test Notification", max_length=255)
    body: str = Field(default="This is a test push notification.", max_length=500)


# ---------------------------------------------------------------------------
#  Router
# ---------------------------------------------------------------------------

router = APIRouter(prefix="/push", tags=["Push Notifications"])


@router.post("/subscribe")
async def subscribe(
    data: PushSubscribeRequest,
    request: Request,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Register a push subscription for the current user."""
    subscription_data = {
        "endpoint": data.endpoint,
        "keys": data.keys,
    }
    user_agent = request.headers.get("user-agent")

    subscription = await PushNotificationService.subscribe(
        db=db,
        user_id=user.id,
        subscription_data=subscription_data,
        user_agent=user_agent,
    )

    return {
        "message": "Push subscription registered successfully",
        "id": subscription.id,
    }


@router.post("/unsubscribe")
async def unsubscribe(
    data: PushUnsubscribeRequest,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Remove a push subscription for the current user."""
    removed = await PushNotificationService.unsubscribe(
        db=db,
        user_id=user.id,
        endpoint=data.endpoint,
    )

    if not removed:
        return {"message": "No matching subscription found"}

    return {"message": "Push subscription removed successfully"}


@router.post("/test")
async def send_test_push(
    data: PushTestRequest,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Send a test push notification to all of the current user's devices."""
    if not settings.web_push_enabled:
        raise AuthError(
            message="Web push notifications are not configured",
            code="PUSH_NOT_CONFIGURED",
        )

    payload = {
        "title": data.title,
        "body": data.body,
        "icon": "/icon-192x192.png",
        "badge": "/badge-72x72.png",
        "data": {
            "type": "test",
            "url": "/",
        },
    }

    result = await PushNotificationService.send_to_user(
        db=db,
        user_id=user.id,
        payload=payload,
    )

    return {
        "message": f"Test notification sent to {result['sent']} device(s)",
        "sent": result["sent"],
        "failed": result["failed"],
    }


@router.get("/vapid-key")
async def get_vapid_public_key():
    """Get the public VAPID key for frontend push subscription registration."""
    if not settings.web_push_enabled:
        return {"public_key": None, "enabled": False}

    return {
        "public_key": settings.VAPID_PUBLIC_KEY,
        "enabled": True,
    }
