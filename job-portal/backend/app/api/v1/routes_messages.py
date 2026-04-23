from fastapi import APIRouter, Depends, Query
from sqlalchemy import select, func, desc, and_, or_
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.session import get_db
from app.api.v1.deps import get_current_user
from app.models.user import User
from app.models.message import Conversation, Message
from app.core.exceptions import NotFoundError, ForbiddenError, ValidationError

router = APIRouter(prefix="/messages", tags=["Messaging"])


@router.post("/conversations", status_code=201)
async def create_conversation(
    data: dict,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Create or get a conversation with another user."""
    other_user_id = data.get("user_id")
    if not other_user_id:
        raise ValidationError(message="user_id is required")
    if other_user_id == user.id:
        raise ValidationError(message="Cannot create conversation with yourself")

    # Check target user exists
    target = await db.execute(select(User).where(User.id == other_user_id))
    if not target.scalar_one_or_none():
        raise NotFoundError(message="User not found")

    # Check if conversation already exists
    existing = await db.execute(
        select(Conversation).where(
            or_conv_filter(Conversation, user.id, other_user_id)
        )
    )
    conversation = existing.scalar_one_or_none()

    if conversation:
        return {
            "id": conversation.id,
            "user1_id": conversation.user1_id,
            "user2_id": conversation.user2_id,
            "last_message_at": conversation.last_message_at.isoformat() if conversation.last_message_at else None,
            "is_existing": True,
        }

    # Create new conversation
    conversation = Conversation(
        user1_id=user.id,
        user2_id=other_user_id,
    )
    db.add(conversation)
    await db.commit()
    await db.refresh(conversation)

    return {
        "id": conversation.id,
        "user1_id": conversation.user1_id,
        "user2_id": conversation.user2_id,
        "last_message_at": None,
        "is_existing": False,
    }


@router.get("/conversations")
async def list_conversations(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """List my conversations."""
    offset = (page - 1) * page_size

    from sqlalchemy import or_
    count_result = await db.execute(
        select(func.count(Conversation.id)).where(
            or_(
                Conversation.user1_id == user.id,
                Conversation.user2_id == user.id,
            )
        )
    )
    total = count_result.scalar() or 0

    result = await db.execute(
        select(Conversation)
        .where(
            or_(
                Conversation.user1_id == user.id,
                Conversation.user2_id == user.id,
            )
        )
        .order_by(desc(Conversation.last_message_at))
        .offset(offset)
        .limit(page_size)
    )
    conversations = result.scalars().all()

    items = []
    for conv in conversations:
        other_id = conv.user2_id if conv.user1_id == user.id else conv.user1_id
        other_user = await db.execute(select(User).where(User.id == other_id))
        other_obj = other_user.scalar_one_or_none()

        # Get last message
        last_msg = await db.execute(
            select(Message)
            .where(Message.conversation_id == conv.id)
            .order_by(desc(Message.created_at))
            .limit(1)
        )
        last_message = last_msg.scalar_one_or_none()

        # Get unread count
        unread = await db.execute(
            select(func.count(Message.id)).where(
                Message.conversation_id == conv.id,
                Message.sender_id != user.id,
                Message.is_read == False,
            )
        )
        unread_count = unread.scalar() or 0

        items.append({
            "id": conv.id,
            "other_user": {
                "id": other_obj.id,
                "email": other_obj.email,
            } if other_obj else None,
            "last_message": {
                "id": last_message.id,
                "content": last_message.content,
                "sender_id": last_message.sender_id,
                "created_at": last_message.created_at.isoformat() if last_message.created_at else None,
            } if last_message else None,
            "unread_count": unread_count,
            "last_message_at": conv.last_message_at.isoformat() if conv.last_message_at else None,
            "created_at": conv.created_at.isoformat() if conv.created_at else None,
        })

    pages = (total + page_size - 1) // page_size if total > 0 else 0
    return {"items": items, "total": total, "page": page, "page_size": page_size, "pages": pages}


@router.get("/conversations/{conversation_id}")
async def get_messages(
    conversation_id: int,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=50, ge=1, le=100),
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Get messages in a conversation."""
    conv_result = await db.execute(
        select(Conversation).where(Conversation.id == conversation_id)
    )
    conversation = conv_result.scalar_one_or_none()
    if not conversation:
        raise NotFoundError(message="Conversation not found")
    if conversation.user1_id != user.id and conversation.user2_id != user.id:
        raise ForbiddenError(message="Not a participant in this conversation")

    offset = (page - 1) * page_size

    count_result = await db.execute(
        select(func.count(Message.id)).where(Message.conversation_id == conversation_id)
    )
    total = count_result.scalar() or 0

    result = await db.execute(
        select(Message)
        .where(Message.conversation_id == conversation_id)
        .order_by(Message.created_at)
        .offset(offset)
        .limit(page_size)
    )
    messages = result.scalars().all()

    items = []
    for msg in messages:
        items.append({
            "id": msg.id,
            "conversation_id": msg.conversation_id,
            "sender_id": msg.sender_id,
            "content": msg.content,
            "is_read": msg.is_read,
            "created_at": msg.created_at.isoformat() if msg.created_at else None,
        })

    pages = (total + page_size - 1) // page_size if total > 0 else 0
    return {"items": items, "total": total, "page": page, "page_size": page_size, "pages": pages}


@router.post("/conversations/{conversation_id}", status_code=201)
async def send_message(
    conversation_id: int,
    data: dict,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Send a message in a conversation."""
    conv_result = await db.execute(
        select(Conversation).where(Conversation.id == conversation_id)
    )
    conversation = conv_result.scalar_one_or_none()
    if not conversation:
        raise NotFoundError(message="Conversation not found")
    if conversation.user1_id != user.id and conversation.user2_id != user.id:
        raise ForbiddenError(message="Not a participant in this conversation")

    content = data.get("content", "").strip()
    if not content:
        raise ValidationError(message="Message content is required")

    message = Message(
        conversation_id=conversation_id,
        sender_id=user.id,
        content=content,
    )
    db.add(message)
    conversation.last_message_at = message.created_at
    await db.commit()
    await db.refresh(message)

    return {
        "id": message.id,
        "conversation_id": message.conversation_id,
        "sender_id": message.sender_id,
        "content": message.content,
        "is_read": message.is_read,
        "created_at": message.created_at.isoformat() if message.created_at else None,
        "message": "Message sent successfully",
    }


@router.put("/conversations/{conversation_id}/read")
async def mark_as_read(
    conversation_id: int,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Mark all messages in a conversation as read."""
    conv_result = await db.execute(
        select(Conversation).where(Conversation.id == conversation_id)
    )
    conversation = conv_result.scalar_one_or_none()
    if not conversation:
        raise NotFoundError(message="Conversation not found")
    if conversation.user1_id != user.id and conversation.user2_id != user.id:
        raise ForbiddenError(message="Not a participant in this conversation")

    # Mark unread messages from other user as read
    from sqlalchemy import update
    await db.execute(
        update(Message)
        .where(
            Message.conversation_id == conversation_id,
            Message.sender_id != user.id,
            Message.is_read == False,
        )
        .values(is_read=True)
    )
    await db.commit()

    return {"message": "Messages marked as read"}


@router.get("/unread-count")
async def get_unread_count(
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Get total unread message count for current user."""
    from sqlalchemy import or_
    # Get all conversation IDs for this user
    conv_result = await db.execute(
        select(Conversation.id).where(
            or_(
                Conversation.user1_id == user.id,
                Conversation.user2_id == user.id,
            )
        )
    )
    conv_ids = [row[0] for row in conv_result.all()]

    if not conv_ids:
        return {"unread_count": 0}

    count_result = await db.execute(
        select(func.count(Message.id)).where(
            Message.conversation_id.in_(conv_ids),
            Message.sender_id != user.id,
            Message.is_read == False,
        )
    )
    unread_count = count_result.scalar() or 0

    return {"unread_count": unread_count}


def or_conv_filter(model, user_id, other_user_id):
    """Helper to build OR filter for conversation participants."""
    from sqlalchemy import or_, and_
    return or_(
        and_(model.user1_id == user_id, model.user2_id == other_user_id),
        and_(model.user1_id == other_user_id, model.user2_id == user_id),
    )
