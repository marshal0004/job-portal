from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.session import get_db
from app.services.stats_service import StatsService

router = APIRouter(prefix="/stats", tags=["Platform Stats"])


@router.get("")
async def get_platform_stats(
    db: AsyncSession = Depends(get_db),
):
    """Get platform-wide statistics. Public endpoint."""
    return await StatsService.get_platform_stats(db=db)
