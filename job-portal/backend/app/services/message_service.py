from typing import List, Tuple, Optional
from datetime import datetime, timezone

from sqlalchemy import select, func, and_, or_
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.message import Conversation, Message, ConversationRead
from app.models.user import User
from app.models.profile import JobSeekerProfile, EmployerProfile
from app.core.exceptions import NotFoundError, ForbiddenError, ConflictError


class MessageService:

    @staticmethod
    async def _get_user_name(db: AsyncSession, user_id: int) -> str:
        """Helper to get user display name."""
        seeker_result = await db.execute(
            select(JobSeekerProfile).where(JobSeekerProfile.user_id == user_id)
        )
        seeker = seeker_result.scalar_one_or_none()
        if seeker:
            return seeker.full_name

        emp_result = await db.execute(
            select(EmployerProfile).where(EmployerProfile.user_id == user_id)
        )
        emp = emp_result.scalar_one_or_none()
        if emp:
            return emp.company_name

        return "Unknown"

    @staticmethod
    async def create_conversation(
        db: AsyncSession,
        user1_id: int,
        user2_id: int,
    ) -> Conversation:
        """Create a new conversation between two users."""
        if user1_id == user2_id:
            raise ConflictError(message="Cannot create conversation with yourself")

        # Check if conversation already exists
        existing = await db.execute(
            select(Conversation).where(
                or_(
                    and_(
                        Conversation.user1_id == user1_id,
                        Conversation.user2_id == user2_id,
                    ),
                    and_(
                        Conversation.user1_id == user2_id,
                        Conversation.user2_id == user1_id,
                    ),
                )
            )
        )
        existing_conv = existing.scalar_one_or_none()
        if existing_conv:
            return existing_conv

        # Verify both users exist
        for uid in [user1_id, user2_id]:
            result = await db.execute(select(User).where(User.id == uid, User.is_active == True))
            if not result.scalar_one_or_none():
                raise NotFoundError(message=f"User {uid} not found")

        conversation = Conversation(
            user1_id=user1_id,
            user2_id=user2_id,
        )
        db.add(conversation)
        await db.commit()
        await db.refresh(conversation)
        return conversation

    @staticmethod
    async def get_conversations(
        db: AsyncSession,
        user_id: int,
        page: int = 1,
        page_size: int = 20,
    ) -> Tuple[List[dict], int]:
        """Get conversations for a user with last message and unread count."""
        query = select(Conversation).where(
            or_(
                Conversation.user1_id == user_id,
                Conversation.user2_id == user_id,
            )
        ).order_by(Conversation.last_message_at.desc())

        count_query = select(func.count()).select_from(query.subquery())
        total = await db.scalar(count_query)

        offset = (page - 1) * page_size
        query = query.offset(offset).limit(page_size)
        result = await db.execute(query)
        conversations = list(result.scalars().all())

        items = []
        for conv in conversations:
            other_id = conv.user2_id if conv.user1_id == user_id else conv.user1_id
            other_name = await MessageService._get_user_name(db, other_id)

            # Get last message
            last_msg_result = await db.execute(
                select(Message).where(
                    Message.conversation_id == conv.id,
                    Message.is_deleted == False,
                ).order_by(Message.created_at.desc()).limit(1)
            )
            last_msg = last_msg_result.scalar_one_or_none()

            # Get unread count
            unread_count = await db.scalar(
                select(func.count()).select_from(
                    select(Message).where(
                        and_(
                            Message.conversation_id == conv.id,
                            Message.sender_id != user_id,
                            Message.is_read == False,
                            Message.is_deleted == False,
                        )
                    ).subquery()
                )
            )

            # Get other user's profile info for logo
            seeker_result = await db.execute(
                select(JobSeekerProfile).where(JobSeekerProfile.user_id == other_id)
            )
            seeker = seeker_result.scalar_one_or_none()
            logo_url = None
            headline = None
            if seeker:
                headline = seeker.headline
            else:
                emp_result = await db.execute(
                    select(EmployerProfile).where(EmployerProfile.user_id == other_id)
                )
                emp = emp_result.scalar_one_or_none()
                if emp:
                    logo_url = emp.logo_url
                    headline = emp.industry

            items.append({
                "id": conv.id,
                "other_user_id": other_id,
                "other_user_name": other_name,
                "other_user_logo": logo_url,
                "other_user_headline": headline,
                "last_message": {
                    "id": last_msg.id,
                    "content": last_msg.content[:100] if last_msg and last_msg.content else None,
                    "sender_id": last_msg.sender_id if last_msg else None,
                    "created_at": last_msg.created_at.isoformat() if last_msg and last_msg.created_at else None,
                } if last_msg else None,
                "unread_count": unread_count or 0,
                "last_message_at": conv.last_message_at.isoformat() if conv.last_message_at else None,
                "created_at": conv.created_at.isoformat() if conv.created_at else None,
            })

        return items, total or 0

    @staticmethod
    async def get_messages(
        db: AsyncSession,
        conversation_id: int,
        user_id: int,
        page: int = 1,
        page_size: int = 20,
    ) -> Tuple[List[dict], int]:
        """Get messages in a conversation."""
        # Verify user is part of conversation
        conv_result = await db.execute(
            select(Conversation).where(Conversation.id == conversation_id)
        )
        conversation = conv_result.scalar_one_or_none()
        if not conversation:
            raise NotFoundError(message="Conversation not found")
        if conversation.user1_id != user_id and conversation.user2_id != user_id:
            raise ForbiddenError(message="Not your conversation")

        query = select(Message).where(
            Message.conversation_id == conversation_id,
            Message.is_deleted == False,
        )

        count_query = select(func.count()).select_from(query.subquery())
        total = await db.scalar(count_query)

        offset = (page - 1) * page_size
        # Most recent messages last (chat style)
        query = query.order_by(Message.created_at.asc()).offset(offset).limit(page_size)
        result = await db.execute(query)
        messages = list(result.scalars().all())

        items = []
        for msg in messages:
            sender_name = await MessageService._get_user_name(db, msg.sender_id)
            items.append({
                "id": msg.id,
                "conversation_id": msg.conversation_id,
                "sender_id": msg.sender_id,
                "sender_name": sender_name,
                "content": msg.content,
                "is_read": msg.is_read,
                "created_at": msg.created_at.isoformat() if msg.created_at else None,
            })

        return items, total or 0

    @staticmethod
    async def send_message(
        db: AsyncSession,
        conversation_id: int,
        sender_id: int,
        content: str,
    ) -> Message:
        """Send a message in a conversation."""
        conv_result = await db.execute(
            select(Conversation).where(Conversation.id == conversation_id)
        )
        conversation = conv_result.scalar_one_or_none()
        if not conversation:
            raise NotFoundError(message="Conversation not found")
        if conversation.user1_id != sender_id and conversation.user2_id != sender_id:
            raise ForbiddenError(message="Not your conversation")

        message = Message(
            conversation_id=conversation_id,
            sender_id=sender_id,
            content=content,
        )
        db.add(message)

        # Update conversation's last_message_at
        conversation.last_message_at = datetime.now(timezone.utc)

        await db.commit()
        await db.refresh(message)
        return message

    @staticmethod
    async def mark_as_read(
        db: AsyncSession,
        conversation_id: int,
        user_id: int,
    ) -> None:
        """Mark all unread messages in a conversation as read for a user."""
        # Verify user is part of conversation
        conv_result = await db.execute(
            select(Conversation).where(Conversation.id == conversation_id)
        )
        conversation = conv_result.scalar_one_or_none()
        if not conversation:
            raise NotFoundError(message="Conversation not found")
        if conversation.user1_id != user_id and conversation.user2_id != user_id:
            raise ForbiddenError(message="Not your conversation")

        # Mark all unread messages not sent by user as read
        result = await db.execute(
            select(Message).where(
                and_(
                    Message.conversation_id == conversation_id,
                    Message.sender_id != user_id,
                    Message.is_read == False,
                    Message.is_deleted == False,
                )
            )
        )
        messages = list(result.scalars().all())
        now = datetime.now(timezone.utc)
        for msg in messages:
            msg.is_read = True

        # Update or create conversation read record
        read_result = await db.execute(
            select(ConversationRead).where(
                and_(
                    ConversationRead.conversation_id == conversation_id,
                    ConversationRead.user_id == user_id,
                )
            )
        )
        read_record = read_result.scalar_one_or_none()
        if read_record:
            read_record.last_read_at = now
        else:
            read_record = ConversationRead(
                conversation_id=conversation_id,
                user_id=user_id,
                last_read_at=now,
            )
            db.add(read_record)

        await db.commit()

    @staticmethod
    async def get_unread_count(db: AsyncSession, user_id: int) -> int:
        """Get total unread message count across all conversations."""
        # Get all conversations for user
        conv_result = await db.execute(
            select(Conversation).where(
                or_(
                    Conversation.user1_id == user_id,
                    Conversation.user2_id == user_id,
                )
            )
        )
        conversations = list(conv_result.scalars().all())
        conv_ids = [c.id for c in conversations]

        if not conv_ids:
            return 0

        count = await db.scalar(
            select(func.count()).select_from(
                select(Message).where(
                    and_(
                        Message.conversation_id.in_(conv_ids),
                        Message.sender_id != user_id,
                        Message.is_read == False,
                        Message.is_deleted == False,
                    )
                ).subquery()
            )
        )
        return count or 0
