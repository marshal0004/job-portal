from typing import List, Tuple, Optional
from datetime import datetime, timezone

from sqlalchemy import select, func, and_, or_
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.connection import Connection, ConnectionStatus
from app.models.user import User
from app.models.profile import JobSeekerProfile, EmployerProfile
from app.models.notification import Notification
from app.core.exceptions import NotFoundError, ForbiddenError, ConflictError, ValidationError


class ConnectionService:

    @staticmethod
    async def _get_user_profile_info(db: AsyncSession, user_id: int) -> dict:
        """Helper to get user profile info for connection lists."""
        seeker_result = await db.execute(
            select(JobSeekerProfile).where(JobSeekerProfile.user_id == user_id)
        )
        seeker = seeker_result.scalar_one_or_none()
        if seeker:
            return {
                "user_id": user_id,
                "name": seeker.full_name,
                "headline": seeker.headline,
                "location": seeker.location,
                "logo_url": None,
            }

        emp_result = await db.execute(
            select(EmployerProfile).where(EmployerProfile.user_id == user_id)
        )
        emp = emp_result.scalar_one_or_none()
        if emp:
            return {
                "user_id": user_id,
                "name": emp.company_name,
                "headline": emp.industry,
                "location": emp.location,
                "logo_url": emp.logo_url,
            }

        return {
            "user_id": user_id,
            "name": "Unknown",
            "headline": None,
            "location": None,
            "logo_url": None,
        }

    @staticmethod
    async def send_request(
        db: AsyncSession,
        requester_id: int,
        recipient_id: int,
        message: Optional[str] = None,
    ) -> Connection:
        """Send a connection request."""
        if requester_id == recipient_id:
            raise ValidationError(message="Cannot connect with yourself")

        # Check recipient exists
        recipient_result = await db.execute(
            select(User).where(User.id == recipient_id, User.is_active == True)
        )
        if not recipient_result.scalar_one_or_none():
            raise NotFoundError(message="User not found")

        # Check for existing connection (in either direction)
        existing = await db.execute(
            select(Connection).where(
                or_(
                    and_(
                        Connection.requester_id == requester_id,
                        Connection.recipient_id == recipient_id,
                    ),
                    and_(
                        Connection.requester_id == recipient_id,
                        Connection.recipient_id == requester_id,
                    ),
                )
            )
        )
        existing_conn = existing.scalar_one_or_none()
        if existing_conn:
            if existing_conn.status == ConnectionStatus.ACCEPTED:
                raise ConflictError(message="Already connected")
            elif existing_conn.status == ConnectionStatus.PENDING:
                raise ConflictError(message="Connection request already pending")
            # If rejected, allow re-sending by updating the existing record
            existing_conn.status = ConnectionStatus.PENDING
            existing_conn.message = message
            existing_conn.updated_at = datetime.now(timezone.utc)
            await db.commit()
            await db.refresh(existing_conn)
            return existing_conn

        connection = Connection(
            requester_id=requester_id,
            recipient_id=recipient_id,
            status=ConnectionStatus.PENDING,
            message=message,
        )
        db.add(connection)

        # Create notification for recipient
        requester_info = await ConnectionService._get_user_profile_info(db, requester_id)
        notification = Notification(
            user_id=recipient_id,
            type="connection_request",
            title="New Connection Request",
            body=f"{requester_info['name']} wants to connect with you",
            link="/connections/pending",
        )
        db.add(notification)

        await db.commit()
        await db.refresh(connection)
        return connection

    @staticmethod
    async def accept_request(
        db: AsyncSession,
        connection_id: int,
        recipient_id: int,
    ) -> Connection:
        """Accept a connection request."""
        result = await db.execute(
            select(Connection).where(Connection.id == connection_id)
        )
        connection = result.scalar_one_or_none()
        if not connection:
            raise NotFoundError(message="Connection request not found")
        if connection.recipient_id != recipient_id:
            raise ForbiddenError(message="Only the recipient can accept the request")
        if connection.status != ConnectionStatus.PENDING:
            raise ConflictError(message="Connection request is not pending")

        connection.status = ConnectionStatus.ACCEPTED
        connection.updated_at = datetime.now(timezone.utc)

        # Create notification for requester
        recipient_info = await ConnectionService._get_user_profile_info(db, recipient_id)
        notification = Notification(
            user_id=connection.requester_id,
            type="connection_accepted",
            title="Connection Accepted",
            body=f"{recipient_info['name']} accepted your connection request",
            link="/connections",
        )
        db.add(notification)

        await db.commit()
        await db.refresh(connection)
        return connection

    @staticmethod
    async def reject_request(
        db: AsyncSession,
        connection_id: int,
        recipient_id: int,
    ) -> None:
        """Reject a connection request."""
        result = await db.execute(
            select(Connection).where(Connection.id == connection_id)
        )
        connection = result.scalar_one_or_none()
        if not connection:
            raise NotFoundError(message="Connection request not found")
        if connection.recipient_id != recipient_id:
            raise ForbiddenError(message="Only the recipient can reject the request")
        if connection.status != ConnectionStatus.PENDING:
            raise ConflictError(message="Connection request is not pending")

        connection.status = ConnectionStatus.REJECTED
        connection.updated_at = datetime.now(timezone.utc)
        await db.commit()

    @staticmethod
    async def get_pending_requests(
        db: AsyncSession,
        user_id: int,
        page: int = 1,
        page_size: int = 20,
    ) -> Tuple[List[dict], int]:
        """Get pending connection requests for a user."""
        query = select(Connection).where(
            Connection.recipient_id == user_id,
            Connection.status == ConnectionStatus.PENDING,
        )

        count_query = select(func.count()).select_from(query.subquery())
        total = await db.scalar(count_query)

        offset = (page - 1) * page_size
        query = query.order_by(Connection.created_at.desc()).offset(offset).limit(page_size)
        result = await db.execute(query)
        connections = list(result.scalars().all())

        items = []
        for conn in connections:
            requester_info = await ConnectionService._get_user_profile_info(db, conn.requester_id)
            items.append({
                "id": conn.id,
                "requester_id": conn.requester_id,
                "recipient_id": conn.recipient_id,
                "message": conn.message,
                "created_at": conn.created_at.isoformat() if conn.created_at else None,
                **requester_info,
            })

        return items, total or 0

    @staticmethod
    async def get_connections(
        db: AsyncSession,
        user_id: int,
        page: int = 1,
        page_size: int = 20,
        search: Optional[str] = None,
    ) -> Tuple[List[dict], int]:
        """Get accepted connections for a user."""
        query = select(Connection).where(
            or_(
                Connection.requester_id == user_id,
                Connection.recipient_id == user_id,
            ),
            Connection.status == ConnectionStatus.ACCEPTED,
        )

        count_query = select(func.count()).select_from(query.subquery())
        total = await db.scalar(count_query)

        offset = (page - 1) * page_size
        query = query.order_by(Connection.updated_at.desc()).offset(offset).limit(page_size)
        result = await db.execute(query)
        connections = list(result.scalars().all())

        items = []
        for conn in connections:
            other_id = conn.recipient_id if conn.requester_id == user_id else conn.requester_id
            other_info = await ConnectionService._get_user_profile_info(db, other_id)

            # Apply search filter
            if search:
                search_lower = search.lower()
                name = (other_info.get("name") or "").lower()
                headline = (other_info.get("headline") or "").lower()
                if search_lower not in name and search_lower not in headline:
                    continue

            items.append({
                "id": conn.id,
                "connected_user_id": other_id,
                "connected_at": conn.updated_at.isoformat() if conn.updated_at else None,
                **other_info,
            })

        return items, total or 0

    @staticmethod
    async def get_suggestions(
        db: AsyncSession,
        user_id: int,
        page: int = 1,
        page_size: int = 20,
    ) -> Tuple[List[dict], int]:
        """Suggest users not yet connected."""
        # Get existing connection user IDs (any status)
        conn_result = await db.execute(
            select(Connection).where(
                or_(
                    Connection.requester_id == user_id,
                    Connection.recipient_id == user_id,
                )
            )
        )
        connections = list(conn_result.scalars().all())

        exclude_ids = {user_id}
        for conn in connections:
            exclude_ids.add(conn.requester_id)
            exclude_ids.add(conn.recipient_id)

        query = select(User).where(
            User.id.notin_(exclude_ids),
            User.is_active == True,
        )

        count_query = select(func.count()).select_from(query.subquery())
        total = await db.scalar(count_query)

        offset = (page - 1) * page_size
        query = query.order_by(User.created_at.desc()).offset(offset).limit(page_size)
        result = await db.execute(query)
        users = list(result.scalars().all())

        items = []
        for user in users:
            profile_info = await ConnectionService._get_user_profile_info(db, user.id)
            items.append(profile_info)

        return items, total or 0

    @staticmethod
    async def remove_connection(
        db: AsyncSession,
        connection_id: int,
        user_id: int,
    ) -> None:
        """Remove a connection."""
        result = await db.execute(
            select(Connection).where(Connection.id == connection_id)
        )
        connection = result.scalar_one_or_none()
        if not connection:
            raise NotFoundError(message="Connection not found")
        if connection.requester_id != user_id and connection.recipient_id != user_id:
            raise ForbiddenError(message="Not your connection")

        await db.delete(connection)
        await db.commit()

    @staticmethod
    async def get_connection_status(
        db: AsyncSession,
        user1_id: int,
        user2_id: int,
    ) -> str:
        """Get connection status between two users."""
        if user1_id == user2_id:
            return "self"

        result = await db.execute(
            select(Connection).where(
                or_(
                    and_(
                        Connection.requester_id == user1_id,
                        Connection.recipient_id == user2_id,
                    ),
                    and_(
                        Connection.requester_id == user2_id,
                        Connection.recipient_id == user1_id,
                    ),
                )
            )
        )
        connection = result.scalar_one_or_none()

        if not connection:
            return "none"

        if connection.status == ConnectionStatus.ACCEPTED:
            return "connected"
        elif connection.status == ConnectionStatus.PENDING:
            if connection.requester_id == user1_id:
                return "pending_sent"
            else:
                return "pending_received"
        else:
            return "none"

    @staticmethod
    async def get_mutual_connections(
        db: AsyncSession,
        user1_id: int,
        user2_id: int,
    ) -> List[dict]:
        """Get mutual connections between two users."""
        # Get connections of user1
        u1_result = await db.execute(
            select(Connection).where(
                or_(
                    Connection.requester_id == user1_id,
                    Connection.recipient_id == user1_id,
                ),
                Connection.status == ConnectionStatus.ACCEPTED,
            )
        )
        u1_connections = list(u1_result.scalars().all())
        u1_ids = set()
        for conn in u1_connections:
            if conn.requester_id == user1_id:
                u1_ids.add(conn.recipient_id)
            else:
                u1_ids.add(conn.requester_id)

        # Get connections of user2
        u2_result = await db.execute(
            select(Connection).where(
                or_(
                    Connection.requester_id == user2_id,
                    Connection.recipient_id == user2_id,
                ),
                Connection.status == ConnectionStatus.ACCEPTED,
            )
        )
        u2_connections = list(u2_result.scalars().all())
        u2_ids = set()
        for conn in u2_connections:
            if conn.requester_id == user2_id:
                u2_ids.add(conn.recipient_id)
            else:
                u2_ids.add(conn.requester_id)

        # Find mutual
        mutual_ids = u1_ids & u2_ids

        items = []
        for uid in mutual_ids:
            profile_info = await ConnectionService._get_user_profile_info(db, uid)
            items.append(profile_info)

        return items
