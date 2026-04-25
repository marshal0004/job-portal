"""Enhanced search endpoints using Meilisearch with SQL fallback and Redis caching."""

import json
import logging
from typing import Optional

from fastapi import APIRouter, Depends, Query
from sqlalchemy import select, func, or_
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.session import get_db
from app.services.search_service import SearchService
from app.services.cache_service import CacheService
from app.services.job_service import JobService
from app.core.config import settings

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/search", tags=["Search"])


def _build_meilisearch_filter(
    location: Optional[str] = None,
    employment_type: Optional[str] = None,
    work_model: Optional[str] = None,
    experience_level: Optional[str] = None,
    salary_min: Optional[int] = None,
    salary_max: Optional[int] = None,
    remote_only: Optional[bool] = None,
) -> Optional[str]:
    """Build a Meilisearch filter expression from search parameters."""
    filters = []

    if location:
        filters.append(f'location = "{location}"')

    if employment_type:
        types = [t.strip() for t in employment_type.split(",")]
        type_filters = [f'employment_type = "{t}"' for t in types]
        if len(type_filters) > 1:
            filters.append(f'({" OR ".join(type_filters)})')
        elif type_filters:
            filters.append(type_filters[0])

    if work_model:
        filters.append(f'work_model = "{work_model}"')

    if experience_level:
        levels = [l.strip() for l in experience_level.split(",")]
        level_filters = [f'experience_level = "{l}"' for l in levels]
        if len(level_filters) > 1:
            filters.append(f'({" OR ".join(level_filters)})')
        elif level_filters:
            filters.append(level_filters[0])

    if salary_min:
        filters.append(f"salary_max >= {salary_min}")

    if salary_max:
        filters.append(f"salary_min <= {salary_max}")

    if remote_only:
        filters.append("remote_flag = true")

    return " AND ".join(filters) if filters else None


def _build_meilisearch_sort(sort: str) -> list:
    """Convert sort parameter to Meilisearch sort expressions."""
    if sort == "newest":
        return ["published_at:desc"]
    elif sort == "oldest":
        return ["published_at:asc"]
    elif sort == "salary_desc":
        return ["salary_max:desc"]
    elif sort == "salary_asc":
        return ["salary_min:asc"]
    else:
        return ["published_at:desc"]


@router.get("/jobs")
async def search_jobs(
    q: Optional[str] = Query(default=None, description="Search query"),
    location: Optional[str] = Query(default=None, description="Location filter"),
    employment_type: Optional[str] = Query(default=None, description="Employment type (comma-separated for multiple)"),
    work_model: Optional[str] = Query(default=None, description="Work model: onsite, hybrid, remote"),
    experience_level: Optional[str] = Query(default=None, description="Experience level (comma-separated for multiple)"),
    salary_min: Optional[int] = Query(default=None, description="Minimum salary filter"),
    salary_max: Optional[int] = Query(default=None, description="Maximum salary filter"),
    remote_only: Optional[bool] = Query(default=None, description="Filter remote jobs only"),
    date_posted: Optional[int] = Query(default=None, description="Posted within N days"),
    sort: Optional[str] = Query(default="newest", description="Sort: newest, oldest, salary_desc, salary_asc"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
):
    """Full search with facets, highlights, and suggestions.

    Uses Meilisearch when available, falls back to SQL search.
    Results are cached in Redis when available.
    """
    # Build cache key
    cache_key = (
        f"search:jobs:{q or ''}:{location or ''}:{employment_type or ''}:"
        f"{work_model or ''}:{experience_level or ''}:{salary_min or ''}:"
        f"{salary_max or ''}:{remote_only or ''}:{date_posted or ''}:"
        f"{sort}:{page}:{page_size}"
    )

    # Try Redis cache first
    cached = await CacheService.get(cache_key)
    if cached is not None:
        return cached

    # Try Meilisearch
    if await SearchService._ensure_available():
        try:
            filters = _build_meilisearch_filter(
                location=location,
                employment_type=employment_type,
                work_model=work_model,
                experience_level=experience_level,
                salary_min=salary_min,
                salary_max=salary_max,
                remote_only=remote_only,
            )

            # Add date_posted filter
            if date_posted:
                from datetime import datetime, timezone, timedelta
                cutoff = (datetime.now(timezone.utc) - timedelta(days=date_posted)).isoformat()
                date_filter = f'published_at >= "{cutoff}"'
                if filters:
                    filters = f"{filters} AND {date_filter}"
                else:
                    filters = date_filter

            # Add status filter (only show published)
            status_filter = 'status = "PUBLISHED"'
            if filters:
                filters = f"{filters} AND {status_filter}"
            else:
                filters = status_filter

            sort_expr = _build_meilisearch_sort(sort or "newest")

            results = await SearchService.search_jobs(
                query=q or "",
                filters=filters,
                page=page,
                page_size=page_size,
                sort=sort_expr,
                facets=[
                    "employment_type",
                    "work_model",
                    "experience_level",
                    "location",
                ],
            )

            # Enhance hits with applied status info if user is authenticated
            # (This is a public endpoint, so we skip personalization here)

            # Cache results
            await CacheService.set(cache_key, results, ttl=settings.CACHE_TTL_JOBS)

            return results
        except Exception as e:
            logger.warning(f"Meilisearch search failed, falling back to SQL: {e}")

    # Fallback to SQL search
    return await _sql_search_fallback(
        db=db,
        q=q,
        location=location,
        employment_type=employment_type,
        work_model=work_model,
        experience_level=experience_level,
        salary_min=salary_min,
        salary_max=salary_max,
        date_posted=date_posted,
        sort=sort or "newest",
        page=page,
        page_size=page_size,
        cache_key=cache_key,
    )


async def _sql_search_fallback(
    db: AsyncSession,
    q: Optional[str] = None,
    location: Optional[str] = None,
    employment_type: Optional[str] = None,
    work_model: Optional[str] = None,
    experience_level: Optional[str] = None,
    salary_min: Optional[int] = None,
    salary_max: Optional[int] = None,
    date_posted: Optional[int] = None,
    sort: str = "newest",
    page: int = 1,
    page_size: int = 20,
    cache_key: Optional[str] = None,
) -> dict:
    """SQL-based search fallback when Meilisearch is unavailable."""
    from app.models.job import Job, JobStatus
    from app.models.profile import EmployerProfile

    jobs, total = await JobService.search_jobs(
        db=db,
        q=q,
        location=location,
        employment_type=employment_type,
        work_model=work_model,
        experience_level=experience_level,
        salary_min=salary_min,
        salary_max=salary_max,
        date_posted=date_posted,
        sort=sort,
        page=page,
        page_size=page_size,
    )

    # Build facet distribution from SQL (simplified)
    facet_distribution = {}
    try:
        # Employment type facets
        if jobs:
            emp_types = {}
            work_models = {}
            exp_levels = {}
            locations = {}
            for job in jobs:
                # This is a simplified facet - for full facets we'd need a separate query
                # on ALL matching jobs, not just the current page
                et = job.get("employment_type") if isinstance(job, dict) else None
                if et:
                    emp_types[et] = emp_types.get(et, 0) + 1

                wm = job.get("work_model") if isinstance(job, dict) else None
                if wm:
                    work_models[wm] = work_models.get(wm, 0) + 1

                el = job.get("experience_level") if isinstance(job, dict) else None
                if el:
                    exp_levels[el] = exp_levels.get(el, 0) + 1

                loc = job.get("location") if isinstance(job, dict) else None
                if loc:
                    locations[loc] = locations.get(loc, 0) + 1

            facet_distribution = {
                "employment_type": emp_types,
                "work_model": work_models,
                "experience_level": exp_levels,
                "location": locations,
            }
    except Exception:
        pass

    # Compute full facet distribution from all matching published jobs
    try:
        base_query = select(Job).where(Job.status == JobStatus.PUBLISHED)
        if q:
            kw = f"%{q}%"
            base_query = base_query.where(or_(Job.title.ilike(kw), Job.description.ilike(kw)))
        if location:
            base_query = base_query.where(Job.location.ilike(f"%{location}%"))
        if employment_type:
            types = [t.strip() for t in employment_type.split(",")]
            base_query = base_query.where(Job.employment_type.in_(types))
        if work_model:
            base_query = base_query.where(Job.work_model == work_model)
        if salary_min:
            base_query = base_query.where(Job.salary_max >= salary_min)
        if salary_max:
            base_query = base_query.where(Job.salary_min <= salary_max)
        if experience_level:
            base_query = base_query.where(Job.experience_level == experience_level)

        # Get facet counts
        all_matching = await db.execute(base_query)
        all_jobs = list(all_matching.scalars().all())

        emp_type_facets = {}
        work_model_facets = {}
        exp_level_facets = {}
        location_facets = {}

        for job in all_jobs:
            et = job.employment_type.value if hasattr(job.employment_type, "value") else str(job.employment_type)
            emp_type_facets[et] = emp_type_facets.get(et, 0) + 1

            wm = job.work_model.value if hasattr(job.work_model, "value") else str(job.work_model)
            work_model_facets[wm] = work_model_facets.get(wm, 0) + 1

            if job.experience_level:
                el = job.experience_level.value if hasattr(job.experience_level, "value") else str(job.experience_level)
                exp_level_facets[el] = exp_level_facets.get(el, 0) + 1

            if job.location:
                location_facets[job.location] = location_facets.get(job.location, 0) + 1

        facet_distribution = {
            "employment_type": emp_type_facets,
            "work_model": work_model_facets,
            "experience_level": exp_level_facets,
            "location": location_facets,
        }
    except Exception as e:
        logger.warning(f"Error computing facet distribution: {e}")

    result = {
        "hits": jobs,
        "total": total,
        "page": page,
        "page_size": page_size,
        "pages": (total + page_size - 1) // page_size if total > 0 else 0,
        "facet_distribution": facet_distribution,
        "query": q or "",
        "processing_time_ms": 0,
        "search_engine": "sql_fallback",
    }

    # Cache the result
    if cache_key:
        await CacheService.set(cache_key, result, ttl=settings.CACHE_TTL_JOBS)

    return result


@router.get("/suggestions")
async def get_search_suggestions(
    q: str = Query(default="", min_length=1, max_length=100, description="Partial search query"),
    limit: int = Query(default=5, ge=1, le=20, description="Max suggestions per type"),
    db: AsyncSession = Depends(get_db),
):
    """Autocomplete suggestions for job search.

    Uses Meilisearch when available, falls back to SQL.
    """
    if not q or len(q.strip()) < 2:
        return {"suggestions": [], "titles": [], "locations": []}

    query = q.strip()

    # Try Redis cache first
    cache_key = f"search:suggestions:{query}:{limit}"
    cached = await CacheService.get(cache_key)
    if cached is not None:
        return cached

    # Try Meilisearch suggestions
    if await SearchService._ensure_available():
        try:
            suggestions = await SearchService.get_suggestions(query, limit=limit)

            result = {
                "suggestions": suggestions,
                "titles": [s for s in suggestions if s["type"] == "title"],
                "locations": [s for s in suggestions if s["type"] == "location"],
            }

            await CacheService.set(cache_key, result, ttl=settings.CACHE_TTL_JOBS)
            return result
        except Exception as e:
            logger.warning(f"Meilisearch suggestions failed, falling back to SQL: {e}")

    # Fallback to SQL suggestions
    from app.models.job import Job, JobStatus

    search_term = f"%{query}%"

    # Get unique job titles
    titles_result = await db.execute(
        select(Job.title)
        .where(
            Job.status == JobStatus.PUBLISHED,
            Job.title.ilike(search_term),
        )
        .distinct()
        .limit(limit)
    )
    titles = [
        {"type": "title", "value": row[0]}
        for row in titles_result.all()
    ]

    # Get unique locations
    locations_result = await db.execute(
        select(Job.location)
        .where(
            Job.status == JobStatus.PUBLISHED,
            Job.location != None,
            Job.location.ilike(search_term),
        )
        .distinct()
        .limit(limit)
    )
    locations = [
        {"type": "location", "value": row[0]}
        for row in locations_result.all()
        if row[0]
    ]

    result = {
        "suggestions": titles + locations,
        "titles": titles,
        "locations": locations,
    }

    await CacheService.set(cache_key, result, ttl=settings.CACHE_TTL_JOBS)
    return result
