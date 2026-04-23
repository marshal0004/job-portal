from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession
from typing import Optional

from app.db.session import get_db
from app.api.v1.deps import get_admin
from app.services.audit_service import AuditService
from app.models.user import User

router = APIRouter(prefix="/audit", tags=["Audit Logs"])


@router.get("/logs")
async def get_audit_logs(
    user_id: Optional[int] = Query(default=None),
    action: Optional[str] = Query(default=None),
    resource_type: Optional[str] = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=50, ge=1, le=200),
    user: User = Depends(get_admin),
    db: AsyncSession = Depends(get_db),
):
    """Get audit logs with optional filters (admin only)."""
    logs, total = await AuditService.get_audit_logs(
        db=db, user_id=user_id, action=action,
        resource_type=resource_type, page=page, page_size=page_size,
    )
    pages = (total + page_size - 1) // page_size if total > 0 else 0
    return {"items": logs, "total": total, "page": page, "page_size": page_size, "pages": pages}
