"""
WebSocket routes for real-time messaging and notifications.

Endpoint: /ws  (accepts ``token`` query parameter for JWT authentication)

Message types handled:
- chat:          send a chat message to a conversation
- typing:        typing indicator (start/stop)
- read_receipt:  mark messages as read
- ping/pong:     heartbeat
"""

from __future__ import annotations

import json
from datetime import datetime, timezone
from typing import Any, Dict, Optional

from fastapi import APIRouter, WebSocket, WebSocketDisconnect, Query
from sqlalchemy import select, and_
from sqlalchemy.ext.asyncio import AsyncSession
import structlog

from app.core.config import settings
from app.core.security import decode_access_token
from app.core.ws_manager import ws_manager
from app.db.session import AsyncSessionLocal
from app.models.message import Conversation, Message
from app.models.notification import Notification
from app.services.message_service import MessageService
from app.services.notification_service import NotificationService

logger = structlog.get_logger()

router = APIRouter()


# ---------------------------------------------------------------------------
# Auth helper
# ---------------------------------------------------------------------------

async def _authenticate_ws(token: str) -> Optional[Dict[str, Any]]:
    """Decode a JWT token for WebSocket auth. Returns payload or None."""
    try:
        payload = decode_access_token(token)
        if payload and payload.get("sub"):
            return payload
    except Exception:
        pass
    return None


# ---------------------------------------------------------------------------
# Pending data helpers
# ---------------------------------------------------------------------------

async def _get_pending_notifications(user_id: int) -> list:
    """Fetch unread notifications for a user (for delivery on connect)."""
    try:
        async with AsyncSessionLocal() as db:
            result = await db.execute(
                select(Notification)
                .where(
                    and_(
                        Notification.user_id == user_id,
                        Notification.is_read == False,
                    )
                )
                .order_by(Notification.created_at.desc())
                .limit(50)
            )
            notifications = list(result.scalars().all())
            return [
                {
                    "id": n.id,
                    "type": "notification",
                    "notification_type": n.type,
                    "title": n.title,
                    "body": n.body,
                    "link": n.link,
                    "created_at": n.created_at.isoformat() if n.created_at else None,
                }
                for n in notifications
            ]
    except Exception as exc:
        logger.error("ws_pending_notifications_error", user_id=user_id, error=str(exc))
        return []


async def _get_unread_message_count(user_id: int) -> int:
    """Fetch total unread message count for a user."""
    try:
        async with AsyncSessionLocal() as db:
            return await MessageService.get_unread_count(db, user_id)
    except Exception as exc:
        logger.error("ws_unread_count_error", user_id=user_id, error=str(exc))
        return 0


# ---------------------------------------------------------------------------
# Message handlers
# ---------------------------------------------------------------------------

async def _handle_chat(
    user_id: int,
    data: Dict[str, Any],
) -> None:
    """Handle an incoming chat message and relay it to the conversation partner."""
    conversation_id = data.get("conversation_id")
    content = data.get("content", "").strip()

    if not conversation_id or not content:
        await ws_manager.send_to_user(user_id, {
            "type": "error",
            "message": "conversation_id and content are required",
            "ref": data.get("ref"),
        })
        return

    try:
        async with AsyncSessionLocal() as db:
            message = await MessageService.send_message(
                db, conversation_id, user_id, content
            )

            # Determine the other participant
            conv_result = await db.execute(
                select(Conversation).where(Conversation.id == conversation_id)
            )
            conversation = conv_result.scalar_one_or_none()
            if not conversation:
                return

            other_user_id = (
                conversation.user2_id if conversation.user1_id == user_id else conversation.user1_id
            )

            # Build message payload
            msg_payload = {
                "type": "chat",
                "id": message.id,
                "conversation_id": conversation_id,
                "sender_id": user_id,
                "content": message.content,
                "created_at": message.created_at.isoformat() if message.created_at else None,
            }

            # Send to the other user (if online)
            await ws_manager.send_to_user(other_user_id, msg_payload)

            # Echo back confirmation to sender
            await ws_manager.send_to_user(user_id, {
                **msg_payload,
                "type": "chat_sent",
                "ref": data.get("ref"),
            })

    except Exception as exc:
        logger.error("ws_chat_error", user_id=user_id, error=str(exc))
        await ws_manager.send_to_user(user_id, {
            "type": "error",
            "message": "Failed to send message",
            "ref": data.get("ref"),
        })


async def _handle_typing(
    user_id: int,
    data: Dict[str, Any],
) -> None:
    """Relay typing indicator to the conversation partner."""
    conversation_id = data.get("conversation_id")
    is_typing = data.get("is_typing", False)

    if not conversation_id:
        return

    try:
        async with AsyncSessionLocal() as db:
            conv_result = await db.execute(
                select(Conversation).where(Conversation.id == conversation_id)
            )
            conversation = conv_result.scalar_one_or_none()
            if not conversation:
                return

            other_user_id = (
                conversation.user2_id if conversation.user1_id == user_id else conversation.user1_id
            )

            await ws_manager.send_to_user(other_user_id, {
                "type": "typing",
                "conversation_id": conversation_id,
                "user_id": user_id,
                "is_typing": is_typing,
            })
    except Exception as exc:
        logger.error("ws_typing_error", user_id=user_id, error=str(exc))


async def _handle_read_receipt(
    user_id: int,
    data: Dict[str, Any],
) -> None:
    """Mark messages as read and notify the conversation partner."""
    conversation_id = data.get("conversation_id")
    if not conversation_id:
        return

    try:
        async with AsyncSessionLocal() as db:
            await MessageService.mark_as_read(db, conversation_id, user_id)

            # Notify the other user that messages have been read
            conv_result = await db.execute(
                select(Conversation).where(Conversation.id == conversation_id)
            )
            conversation = conv_result.scalar_one_or_none()
            if not conversation:
                return

            other_user_id = (
                conversation.user2_id if conversation.user1_id == user_id else conversation.user1_id
            )

            await ws_manager.send_to_user(other_user_id, {
                "type": "read_receipt",
                "conversation_id": conversation_id,
                "read_by": user_id,
            })
    except Exception as exc:
        logger.error("ws_read_receipt_error", user_id=user_id, error=str(exc))


# ---------------------------------------------------------------------------
# Main WebSocket endpoint
# ---------------------------------------------------------------------------

@router.websocket("/ws")
async def websocket_endpoint(
    websocket: WebSocket,
    token: str = Query(..., description="JWT access token"),
):
    """
    Primary WebSocket endpoint.

    Accepts a JWT token via the ``token`` query parameter, authenticates
    the user, registers the connection with the WS manager, and then
    processes incoming messages.
    """
    # Authenticate before accepting
    payload = await _authenticate_ws(token)
    if not payload:
        await websocket.close(code=4003, reason="Invalid or expired token")
        return

    user_id = int(payload["sub"])

    # Accept the connection
    await websocket.accept()
    user_agent = websocket.headers.get("user-agent")
    registered = await ws_manager.connect(user_id, websocket, user_agent=user_agent)

    if not registered:
        await websocket.close(code=4001, reason="Connection limit reached")
        return

    try:
        # Send connection confirmation
        await websocket.send_json({
            "type": "connected",
            "user_id": user_id,
            "timestamp": datetime.now(timezone.utc).isoformat(),
        })

        # Send pending notifications
        pending = await _get_pending_notifications(user_id)
        if pending:
            await websocket.send_json({
                "type": "notifications_batch",
                "notifications": pending,
                "count": len(pending),
            })

        # Send unread message count
        unread_count = await _get_unread_message_count(user_id)
        await websocket.send_json({
            "type": "unread_count",
            "count": unread_count,
        })

        # Broadcast online status to relevant users
        await _broadcast_online_status(user_id, online=True)

        # Message loop
        while True:
            raw = await websocket.receive_text()

            try:
                data = json.loads(raw)
            except json.JSONDecodeError:
                await websocket.send_json({
                    "type": "error",
                    "message": "Invalid JSON",
                })
                continue

            msg_type = data.get("type", "")

            # Heartbeat pong
            if msg_type == "pong":
                await ws_manager.record_pong(user_id, websocket)
                continue

            if msg_type == "ping":
                await websocket.send_json({"type": "pong"})
                continue

            # Chat message
            if msg_type == "chat":
                await _handle_chat(user_id, data)
                continue

            # Typing indicator
            if msg_type == "typing":
                await _handle_typing(user_id, data)
                continue

            # Read receipt
            if msg_type == "read_receipt":
                await _handle_read_receipt(user_id, data)
                continue

            # Unknown type
            await websocket.send_json({
                "type": "error",
                "message": f"Unknown message type: {msg_type}",
            })

    except WebSocketDisconnect:
        logger.info("ws_client_disconnected", user_id=user_id)
    except Exception as exc:
        logger.error("ws_unexpected_error", user_id=user_id, error=str(exc))
    finally:
        await ws_manager.disconnect(user_id, websocket)
        await _broadcast_online_status(user_id, online=False)


# ---------------------------------------------------------------------------
# Online status broadcast
# ---------------------------------------------------------------------------

async def _broadcast_online_status(user_id: int, online: bool) -> None:
    """
    Notify relevant users about online/offline status changes.

    We notify participants in all of the user's active conversations.
    """
    try:
        async with AsyncSessionLocal() as db:
            result = await db.execute(
                select(Conversation).where(
                    (Conversation.user1_id == user_id) | (Conversation.user2_id == user_id)
                )
            )
            conversations = list(result.scalars().all())

            partner_ids: set[int] = set()
            for conv in conversations:
                partner_id = conv.user2_id if conv.user1_id == user_id else conv.user1_id
                partner_ids.add(partner_id)

            status_msg = {
                "type": "presence",
                "user_id": user_id,
                "online": online,
                "timestamp": datetime.now(timezone.utc).isoformat(),
            }

            for partner_id in partner_ids:
                if ws_manager.is_online(partner_id):
                    await ws_manager.send_to_user(partner_id, status_msg)
    except Exception as exc:
        logger.error("ws_broadcast_online_error", user_id=user_id, error=str(exc))
