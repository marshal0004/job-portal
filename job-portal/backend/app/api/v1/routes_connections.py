from fastapi import APIRouter, Depends, Query
from sqlalchemy import select, func, and_, or_
from sqlalchemy.ext.asyncio import AsyncSession
from typing import Optional

from app.db.session import get_db
from app.api.v1.deps import get_current_user
from app.models.user import User
from app.models.connection import Connection, ConnectionStatus
from app.models.profile import JobSeekerProfile, EmployerProfile
from app.core.exceptions import NotFoundError, ConflictError, ValidationError

router = APIRouter(prefix="/connections", tags=["Network & Connections"])


@router.post("/request", status_code=201)
async def send_connection_request(
    data: dict,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Send a connection request to another user."""
    recipient_id = data.get("recipient_id")
    if not recipient_id:
        raise ValidationError(message="recipient_id is required")
    if recipient_id == user.id:
        raise ValidationError(message="Cannot connect with yourself")

    # Check target user exists
    target = await db.execute(select(User).where(User.id == recipient_id))
    if not target.scalar_one_or_none():
        raise NotFoundError(message="User not found")

    # Check for existing connection (either direction)
    existing = await db.execute(
        select(Connection).where(
            or_(
                and_(
                    Connection.requester_id == user.id,
                    Connection.recipient_id == recipient_id,
                ),
                and_(
                    Connection.requester_id == recipient_id,
                    Connection.recipient_id == user.id,
                ),
            )
        )
    )
    existing_conn = existing.scalar_one_or_none()
    if existing_conn:
        if existing_conn.status == ConnectionStatus.ACCEPTED:
            raise ConflictError(message="Already connected with this user")
        elif existing_conn.status == ConnectionStatus.PENDING:
            raise ConflictError(message="Connection request already pending")
        # If rejected, allow re-request by deleting the old one
        await db.delete(existing_conn)

    connection = Connection(
        requester_id=user.id,
        recipient_id=recipient_id,
        status=ConnectionStatus.PENDING,
    )
    db.add(connection)
    await db.commit()
    await db.refresh(connection)

    return {
        "id": connection.id,
        "recipient_id": recipient_id,
        "status": connection.status.value if hasattr(connection.status, "value") else connection.status,
        "message": "Connection request sent",
    }


@router.put("/{connection_id}/accept")
async def accept_connection_request(
    connection_id: int,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Accept a connection request."""
    result = await db.execute(select(Connection).where(Connection.id == connection_id))
    connection = result.scalar_one_or_none()
    if not connection:
        raise NotFoundError(message="Connection request not found")
    if connection.recipient_id != user.id:
        raise ValidationError(message="Only the recipient can accept the request")
    if connection.status != ConnectionStatus.PENDING:
        raise ValidationError(message="Connection request is not pending")

    connection.status = ConnectionStatus.ACCEPTED
    await db.commit()
    await db.refresh(connection)

    return {
        "id": connection.id,
        "status": connection.status.value if hasattr(connection.status, "value") else connection.status,
        "message": "Connection request accepted",
    }


@router.put("/{connection_id}/reject")
async def reject_connection_request(
    connection_id: int,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Reject a connection request."""
    result = await db.execute(select(Connection).where(Connection.id == connection_id))
    connection = result.scalar_one_or_none()
    if not connection:
        raise NotFoundError(message="Connection request not found")
    if connection.recipient_id != user.id:
        raise ValidationError(message="Only the recipient can reject the request")
    if connection.status != ConnectionStatus.PENDING:
        raise ValidationError(message="Connection request is not pending")

    connection.status = ConnectionStatus.REJECTED
    await db.commit()

    return {"message": "Connection request rejected"}


@router.get("/pending")
async def get_pending_requests(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Get pending connection requests for the current user."""
    offset = (page - 1) * page_size

    count_result = await db.execute(
        select(func.count(Connection.id)).where(
            Connection.recipient_id == user.id,
            Connection.status == ConnectionStatus.PENDING,
        )
    )
    total = count_result.scalar() or 0

    result = await db.execute(
        select(Connection)
        .where(
            Connection.recipient_id == user.id,
            Connection.status == ConnectionStatus.PENDING,
        )
        .order_by(Connection.created_at.desc())
        .offset(offset)
        .limit(page_size)
    )
    connections = result.scalars().all()

    items = []
    for conn in connections:
        conn_dict = _connection_to_dict(conn)
        requester = await db.execute(select(User).where(User.id == conn.requester_id))
        requester_obj = requester.scalar_one_or_none()
        conn_dict["user"] = await _user_with_profile(requester_obj, db) if requester_obj else None
        items.append(conn_dict)

    pages = (total + page_size - 1) // page_size if total > 0 else 0
    return {"items": items, "total": total, "page": page, "page_size": page_size, "pages": pages}


@router.get("")
async def get_my_connections(
    search: Optional[str] = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Get my connections with optional search."""
    offset = (page - 1) * page_size

    base_query = select(Connection).where(
        or_(
            Connection.requester_id == user.id,
            Connection.recipient_id == user.id,
        ),
        Connection.status == ConnectionStatus.ACCEPTED,
    )

    count_result = await db.execute(
        select(func.count(Connection.id)).where(
            or_(
                Connection.requester_id == user.id,
                Connection.recipient_id == user.id,
            ),
            Connection.status == ConnectionStatus.ACCEPTED,
        )
    )
    total = count_result.scalar() or 0

    result = await db.execute(
        base_query.order_by(Connection.updated_at.desc()).offset(offset).limit(page_size)
    )
    connections = result.scalars().all()

    items = []
    for conn in connections:
        other_id = conn.recipient_id if conn.requester_id == user.id else conn.requester_id
        other_user = await db.execute(select(User).where(User.id == other_id))
        other_obj = other_user.scalar_one_or_none()

        # Apply search filter
        if search and other_obj:
            profile = await _get_profile(other_obj, db)
            search_lower = search.lower()
            name = (profile.get("full_name") or "").lower() if profile else ""
            company = (profile.get("company_name") or "").lower() if profile else ""
            headline = (profile.get("headline") or "").lower() if profile else ""
            if search_lower not in name and search_lower not in company and search_lower not in headline:
                continue

        conn_dict = _connection_to_dict(conn)
        conn_dict["user"] = await _user_with_profile(other_obj, db) if other_obj else None
        items.append(conn_dict)

    pages = (total + page_size - 1) // page_size if total > 0 else 0
    return {"items": items, "total": total, "page": page, "page_size": page_size, "pages": pages}


@router.get("/suggestions")
async def get_connection_suggestions(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=10, ge=1, le=50),
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Get connection suggestions (users not yet connected)."""
    # Get existing connection user IDs
    conn_result = await db.execute(
        select(Connection).where(
            or_(
                Connection.requester_id == user.id,
                Connection.recipient_id == user.id,
            )
        )
    )
    connections = conn_result.scalars().all()
    connected_ids = {user.id}
    for conn in connections:
        connected_ids.add(conn.requester_id)
        connected_ids.add(conn.recipient_id)

    # Get users not in connected_ids
    result = await db.execute(
        select(User)
        .where(User.id.notin_(connected_ids), User.is_active == True)
        .order_by(User.created_at.desc())
        .limit(page_size)
    )
    suggested_users = result.scalars().all()

    items = []
    for u in suggested_users:
        items.append(await _user_with_profile(u, db))

    return {"items": items, "total": len(items), "page": 1, "page_size": page_size, "pages": 1}


@router.delete("/{connection_id}")
async def remove_connection(
    connection_id: int,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Remove a connection."""
    result = await db.execute(select(Connection).where(Connection.id == connection_id))
    connection = result.scalar_one_or_none()
    if not connection:
        raise NotFoundError(message="Connection not found")
    if connection.requester_id != user.id and connection.recipient_id != user.id:
        raise ValidationError(message="Not your connection")

    await db.delete(connection)
    await db.commit()
    return {"message": "Connection removed successfully"}


@router.get("/status/{user_id}")
async def get_connection_status(
    user_id: int,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Get connection status with a specific user."""
    if user_id == user.id:
        return {"status": "self"}

    result = await db.execute(
        select(Connection).where(
            or_(
                and_(
                    Connection.requester_id == user.id,
                    Connection.recipient_id == user_id,
                ),
                and_(
                    Connection.requester_id == user_id,
                    Connection.recipient_id == user.id,
                ),
            )
        )
    )
    connection = result.scalar_one_or_none()

    if not connection:
        return {"status": "none", "connection_id": None}

    status_val = connection.status.value if hasattr(connection.status, "value") else connection.status
    is_requester = connection.requester_id == user.id

    return {
        "status": status_val.lower() if status_val else "none",
        "connection_id": connection.id,
        "is_requester": is_requester,
    }


@router.get("/mutual/{user_id}")
async def get_mutual_connections(
    user_id: int,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Get mutual connections with a user."""
    # Get my connections
    my_conns = await db.execute(
        select(Connection).where(
            or_(
                Connection.requester_id == user.id,
                Connection.recipient_id == user.id,
            ),
            Connection.status == ConnectionStatus.ACCEPTED,
        )
    )
    my_ids = set()
    for conn in my_conns.scalars().all():
        if conn.requester_id == user.id:
            my_ids.add(conn.recipient_id)
        else:
            my_ids.add(conn.requester_id)

    # Get other user's connections
    other_conns = await db.execute(
        select(Connection).where(
            or_(
                Connection.requester_id == user_id,
                Connection.recipient_id == user_id,
            ),
            Connection.status == ConnectionStatus.ACCEPTED,
        )
    )
    other_ids = set()
    for conn in other_conns.scalars().all():
        if conn.requester_id == user_id:
            other_ids.add(conn.recipient_id)
        else:
            other_ids.add(conn.requester_id)

    mutual_ids = list(my_ids & other_ids)
    total = len(mutual_ids)
    offset = (page - 1) * page_size
    paged_ids = mutual_ids[offset : offset + page_size]

    items = []
    for uid in paged_ids:
        u = await db.execute(select(User).where(User.id == uid))
        u_obj = u.scalar_one_or_none()
        if u_obj:
            items.append(await _user_with_profile(u_obj, db))

    pages = (total + page_size - 1) // page_size if total > 0 else 0
    return {"items": items, "total": total, "page": page, "page_size": page_size, "pages": pages}


def _connection_to_dict(conn: Connection) -> dict:
    return {
        "id": conn.id,
        "requester_id": conn.requester_id,
        "recipient_id": conn.recipient_id,
        "status": conn.status.value if hasattr(conn.status, "value") else conn.status,
        "created_at": conn.created_at.isoformat() if conn.created_at else None,
        "updated_at": conn.updated_at.isoformat() if conn.updated_at else None,
    }


async def _user_with_profile(user: User, db: AsyncSession) -> dict:
    base = {"id": user.id, "email": user.email}
    profile = await _get_profile(user, db)
    if profile:
        base.update(profile)
    return base


async def _get_profile(user: User, db: AsyncSession) -> dict:
    from app.models.user import UserRole
    role_val = user.role.value if hasattr(user.role, "value") else user.role

    if role_val == UserRole.JOB_SEEKER.value:
        result = await db.execute(
            select(JobSeekerProfile).where(JobSeekerProfile.user_id == user.id)
        )
        profile = result.scalar_one_or_none()
        if profile:
            return {"full_name": profile.full_name, "headline": profile.headline, "location": profile.location}
    elif role_val == UserRole.EMPLOYER.value:
        result = await db.execute(
            select(EmployerProfile).where(EmployerProfile.user_id == user.id)
        )
        profile = result.scalar_one_or_none()
        if profile:
            return {"company_name": profile.company_name, "location": profile.location}
    return {}
