"""Meilisearch service for full-text job search with typo tolerance, faceting, and highlighting."""

import json
import logging
from typing import Any, Dict, List, Optional

from app.core.config import settings

logger = logging.getLogger(__name__)

# Index name for jobs
JOBS_INDEX = f"{settings.MEILISEARCH_INDEX_PREFIX}jobs"


class SearchService:
    """Async Meilisearch service with graceful fallback when Meilisearch is unavailable."""

    _client = None
    _initialized = False
    _available = False

    @staticmethod
    async def initialize() -> None:
        """Initialize Meilisearch client and create indices with proper settings."""
        if SearchService._initialized:
            return

        if not settings.meilisearch_enabled:
            logger.info("Meilisearch is disabled by configuration")
            SearchService._initialized = True
            SearchService._available = False
            return

        try:
            from meilisearch_python_sdk import AsyncClient

            SearchService._client = AsyncClient(
                url=settings.MEILISEARCH_URL,
                api_key=settings.MEILISEARCH_API_KEY,
            )

            # Verify connection by getting health
            health = await SearchService._client.health()
            if health.get("status") != "available":
                raise Exception(f"Meilisearch health check failed: {health}")

            # Create or update the jobs index
            task = await SearchService._client.create_index(JOBS_INDEX, primary_key="id")
            await SearchService._client.wait_for_task(task.task_uid)

            # Configure index settings
            await SearchService._configure_index()

            SearchService._available = True
            SearchService._initialized = True
            logger.info(f"Meilisearch service initialized successfully (index: {JOBS_INDEX})")
        except Exception as e:
            SearchService._available = False
            SearchService._initialized = True
            SearchService._client = None
            logger.warning(f"Meilisearch unavailable, search will fall back to SQL: {e}")

    @staticmethod
    async def _configure_index() -> None:
        """Configure Meilisearch index settings for optimal job search."""
        client = SearchService._client
        if client is None:
            return

        try:
            # Searchable attributes - fields that are searched
            searchable_task = await client.update_searchable_attributes(
                JOBS_INDEX,
                [
                    "title",
                    "description",
                    "location",
                    "required_skills",
                    "company_name",
                ],
            )
            await client.wait_for_task(searchable_task.task_uid)

            # Filterable attributes - fields that can be filtered on
            filterable_task = await client.update_filterable_attributes(
                JOBS_INDEX,
                [
                    "location",
                    "employment_type",
                    "work_model",
                    "experience_level",
                    "salary_min",
                    "salary_max",
                    "status",
                    "remote_flag",
                    "employer_id",
                    "required_skills",
                ],
            )
            await client.wait_for_task(filterable_task.task_uid)

            # Sortable attributes - fields that can be sorted on
            sortable_task = await client.update_sortable_attributes(
                JOBS_INDEX,
                [
                    "published_at",
                    "salary_min",
                    "salary_max",
                ],
            )
            await client.wait_for_task(sortable_task.task_uid)

            # Typo tolerance settings
            typo_task = await client.update_typo_tolerance(
                JOBS_INDEX,
                {
                    "enabled": True,
                    "minWordSizeForTypos": {
                        "oneTypo": 4,
                        "twoTypos": 8,
                    },
                    "disableOnAttributes": ["required_skills"],
                },
            )
            await client.wait_for_task(typo_task.task_uid)

            # Ranking rules
            ranking_task = await client.update_ranking_rules(
                JOBS_INDEX,
                [
                    "words",
                    "typo",
                    "proximity",
                    "attribute",
                    "sort",
                    "exactness",
                ],
            )
            await client.wait_for_task(ranking_task.task_uid)

            # Pagination settings
            pagination_task = await client.update_pagination(
                JOBS_INDEX,
                {"maxTotalHits": 10000},
            )
            await client.wait_for_task(pagination_task.task_uid)

            logger.info(f"Meilisearch index '{JOBS_INDEX}' configured successfully")
        except Exception as e:
            logger.warning(f"Error configuring Meilisearch index: {e}")

    @staticmethod
    async def _ensure_available() -> bool:
        """Ensure Meilisearch is available, trying to init if needed."""
        if SearchService._available and SearchService._client is not None:
            return True
        if not SearchService._initialized:
            await SearchService.initialize()
        return SearchService._available and SearchService._client is not None

    @staticmethod
    async def index_job(job_data: Dict[str, Any]) -> bool:
        """Index a single job document.

        Args:
            job_data: Dictionary matching the job document format

        Returns:
            True if indexing was successful
        """
        if not await SearchService._ensure_available():
            return False

        try:
            # Ensure required_skills is a list for proper indexing
            doc = SearchService._prepare_document(job_data)

            task = await SearchService._client.add_documents(
                JOBS_INDEX,
                [doc],
            )
            await SearchService._client.wait_for_task(task.task_uid)
            return True
        except Exception as e:
            logger.warning(f"Meilisearch index_job error for job {job_data.get('id')}: {e}")
            SearchService._available = False
            return False

    @staticmethod
    async def index_jobs_batch(jobs_data: List[Dict[str, Any]]) -> bool:
        """Batch index jobs.

        Args:
            jobs_data: List of job document dictionaries

        Returns:
            True if batch indexing was initiated successfully
        """
        if not await SearchService._ensure_available():
            return False

        if not jobs_data:
            return True

        try:
            docs = [SearchService._prepare_document(job) for job in jobs_data]

            task = await SearchService._client.add_documents(
                JOBS_INDEX,
                docs,
            )
            await SearchService._client.wait_for_task(task.task_uid)
            logger.info(f"Batch indexed {len(docs)} jobs in Meilisearch")
            return True
        except Exception as e:
            logger.warning(f"Meilisearch index_jobs_batch error: {e}")
            SearchService._available = False
            return False

    @staticmethod
    async def delete_job(job_id: int) -> bool:
        """Remove a job from the index.

        Args:
            job_id: The job ID to remove

        Returns:
            True if deletion was successful
        """
        if not await SearchService._ensure_available():
            return False

        try:
            task = await SearchService._client.delete_document(JOBS_INDEX, str(job_id))
            await SearchService._client.wait_for_task(task.task_uid)
            return True
        except Exception as e:
            logger.warning(f"Meilisearch delete_job error for job {job_id}: {e}")
            SearchService._available = False
            return False

    @staticmethod
    async def search_jobs(
        query: str = "",
        filters: Optional[str] = None,
        page: int = 1,
        page_size: int = 20,
        sort: Optional[List[str]] = None,
        facets: Optional[List[str]] = None,
    ) -> Dict[str, Any]:
        """Search jobs with full-text search, filtering, faceting, and highlighting.

        Args:
            query: Search query string
            filters: Meilisearch filter expression (e.g., "employment_type = FULL_TIME AND salary_min >= 50000")
            page: Page number (1-based)
            page_size: Results per page
            sort: Sort expressions (e.g., ["published_at:desc"])
            facets: Facet fields to compute distribution for

        Returns:
            Dictionary with hits, pagination info, facet distribution, and highlights
        """
        if not await SearchService._ensure_available():
            return SearchService._empty_search_result(page, page_size)

        try:
            # Default facets for UI filter counts
            if facets is None:
                facets = [
                    "employment_type",
                    "work_model",
                    "experience_level",
                    "location",
                ]

            # Default sort
            if sort is None:
                sort = ["published_at:desc"]

            search_params = {
                "q": query or "",
                "filter": filters,
                "sort": sort,
                "facets": facets,
                "attributes_to_highlight": [
                    "title",
                    "description",
                    "location",
                    "required_skills",
                ],
                "attributes_to_crop": ["description"],
                "crop_length": 200,
                "highlight_pre_tag": "<mark>",
                "highlight_post_tag": "</mark>",
                "offset": (page - 1) * page_size,
                "limit": page_size,
            }

            results = await SearchService._client.index(JOBS_INDEX).search(
                **{k: v for k, v in search_params.items() if v is not None}
            )

            # Format response
            hits = []
            for hit in results.hits:
                formatted_hit = hit
                # Extract formatted (highlighted) fields
                if hasattr(hit, "formatted") and hit.formatted:
                    formatted_hit = dict(hit)
                    formatted_hit["_formatted"] = dict(hit.formatted)
                hits.append(formatted_hit)

            total = results.estimated_total_hits if hasattr(results, "estimated_total_hits") else len(hits)

            return {
                "hits": hits,
                "total": total,
                "page": page,
                "page_size": page_size,
                "pages": (total + page_size - 1) // page_size if total > 0 else 0,
                "facet_distribution": dict(results.facet_distribution) if results.facet_distribution else {},
                "query": query,
                "processing_time_ms": results.processing_time_ms if hasattr(results, "processing_time_ms") else 0,
            }
        except Exception as e:
            logger.warning(f"Meilisearch search_jobs error: {e}")
            SearchService._available = False
            return SearchService._empty_search_result(page, page_size)

    @staticmethod
    async def get_suggestions(query: str, limit: int = 5) -> List[Dict[str, str]]:
        """Get search suggestions/autocomplete.

        Uses Meilisearch search with a small limit to provide quick suggestions.

        Args:
            query: Partial search query
            limit: Maximum number of suggestions

        Returns:
            List of suggestion dicts with type and value
        """
        if not await SearchService._ensure_available():
            return []

        if not query or len(query.strip()) < 2:
            return []

        try:
            suggestions = []

            # Search for job title suggestions
            title_results = await SearchService._client.index(JOBS_INDEX).search(
                q=query.strip(),
                attributes_to_retrieve=["title"],
                limit=limit,
                attributes_to_highlight=["title"],
                highlight_pre_tag="",
                highlight_post_tag="",
            )

            seen_titles = set()
            for hit in title_results.hits:
                title = hit.get("title", "")
                if title and title.lower() not in seen_titles:
                    seen_titles.add(title.lower())
                    suggestions.append({
                        "type": "title",
                        "value": title,
                    })

            # Search for location suggestions
            location_results = await SearchService._client.index(JOBS_INDEX).search(
                q=query.strip(),
                attributes_to_retrieve=["location"],
                limit=limit,
                attributes_to_highlight=["location"],
                highlight_pre_tag="",
                highlight_post_tag="",
            )

            seen_locations = set()
            for hit in location_results.hits:
                location = hit.get("location", "")
                if location and location.lower() not in seen_locations:
                    seen_locations.add(location.lower())
                    suggestions.append({
                        "type": "location",
                        "value": location,
                    })

            return suggestions[:limit * 2]  # Return combined, limited
        except Exception as e:
            logger.warning(f"Meilisearch get_suggestions error: {e}")
            SearchService._available = False
            return []

    @staticmethod
    async def update_job_document(job_id: int, job_data: Dict[str, Any]) -> bool:
        """Partial update of an indexed job document.

        Args:
            job_id: The job ID to update
            job_data: Dictionary with fields to update

        Returns:
            True if update was successful
        """
        if not await SearchService._ensure_available():
            return False

        try:
            doc = SearchService._prepare_document(job_data)
            doc["id"] = job_id  # Ensure ID matches

            task = await SearchService._client.update_documents(
                JOBS_INDEX,
                [doc],
            )
            await SearchService._client.wait_for_task(task.task_uid)
            return True
        except Exception as e:
            logger.warning(f"Meilisearch update_job_document error for job {job_id}: {e}")
            SearchService._available = False
            return False

    @staticmethod
    def _prepare_document(job_data: Dict[str, Any]) -> Dict[str, Any]:
        """Prepare a job document for indexing.

        Ensures required_skills is a list and all fields are properly typed.
        """
        doc = dict(job_data)

        # Ensure required_skills is a list for proper Meilisearch indexing
        skills = doc.get("required_skills")
        if skills is None:
            doc["required_skills"] = []
        elif isinstance(skills, str):
            try:
                parsed = json.loads(skills)
                doc["required_skills"] = parsed if isinstance(parsed, list) else [parsed]
            except (json.JSONDecodeError, TypeError):
                doc["required_skills"] = [skills] if skills else []

        # Ensure numeric fields are properly typed
        for field in ["salary_min", "salary_max", "views_count", "apply_count"]:
            if field in doc and doc[field] is not None:
                try:
                    doc[field] = int(doc[field])
                except (ValueError, TypeError):
                    doc[field] = None

        # Ensure ID is properly typed
        if "id" in doc:
            doc["id"] = int(doc["id"])

        # Ensure boolean field
        if "remote_flag" in doc:
            doc["remote_flag"] = bool(doc["remote_flag"])

        return doc

    @staticmethod
    def _empty_search_result(page: int, page_size: int) -> Dict[str, Any]:
        """Return an empty search result structure."""
        return {
            "hits": [],
            "total": 0,
            "page": page,
            "page_size": page_size,
            "pages": 0,
            "facet_distribution": {},
            "query": "",
            "processing_time_ms": 0,
        }

    @staticmethod
    async def close() -> None:
        """Close Meilisearch client connection."""
        if SearchService._client is not None:
            try:
                await SearchService._client.close()
            except Exception as e:
                logger.warning(f"Error closing Meilisearch client: {e}")
            finally:
                SearchService._client = None
                SearchService._available = False
                SearchService._initialized = False

    @staticmethod
    async def health_check() -> dict:
        """Check Meilisearch health status."""
        if not settings.meilisearch_enabled:
            return {"status": "disabled", "message": "Meilisearch is disabled by configuration"}

        if not await SearchService._ensure_available():
            return {"status": "unavailable", "message": "Meilisearch connection failed"}

        try:
            health = await SearchService._client.health()
            stats = await SearchService._client.get_stats()
            index_stats = stats.indexes.get(JOBS_INDEX, {}) if stats and stats.indexes else {}
            return {
                "status": "healthy",
                "index": JOBS_INDEX,
                "document_count": index_stats.get("number_of_documents", 0) if isinstance(index_stats, dict) else 0,
            }
        except Exception as e:
            return {"status": "unhealthy", "message": str(e)}
