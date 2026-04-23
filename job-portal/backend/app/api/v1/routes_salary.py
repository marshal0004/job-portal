from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession
from typing import Optional

from app.db.session import get_db
from app.services.salary_service import SalaryService

router = APIRouter(prefix="/salary", tags=["Salary Insights"])


@router.get("/insights")
async def get_salary_insights(
    title: Optional[str] = Query(default=None),
    location: Optional[str] = Query(default=None),
    experience_level: Optional[str] = Query(default=None),
    employment_type: Optional[str] = Query(default=None),
    db: AsyncSession = Depends(get_db),
):
    """Get salary statistics with optional filters."""
    return await SalaryService.get_salary_insights(
        db=db,
        title=title,
        location=location,
        experience_level=experience_level,
        employment_type=employment_type,
    )


@router.get("/compare")
async def compare_salaries(
    title1: str = Query(..., description="First job title to compare"),
    title2: str = Query(..., description="Second job title to compare"),
    location: Optional[str] = Query(default=None),
    db: AsyncSession = Depends(get_db),
):
    """Compare salary statistics between two job titles."""
    return await SalaryService.compare_salaries(
        db=db,
        title1=title1,
        title2=title2,
        location=location,
    )
