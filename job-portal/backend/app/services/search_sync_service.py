"""Search sync service that keeps Meilisearch in sync with the database."""

import json
import logging
from typing import Optional

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.job import Job, JobStatus
from app.models.profile import EmployerProfile
from app.services.search_service import SearchService
from app.services.cache_service import CacheService
from app.core.config import settings

logger = logging.getLogger(__name__)


class SearchSyncService:
    """Keeps the Meilisearch index in sync with the database.

    These methods should be called from the appropriate service methods
    after database operations are committed.
    """

    @staticmethod
    def _job_to_document(job: Job, company_name: Optional[str] = None, company_logo_url: Optional[str] = None) -> dict:
        """Convert a Job model instance to a Meilisearch document.

        Args:
            job: Job model instance
            company_name: Optional company name from employer profile
            company_logo_url: Optional company logo URL from employer profile

        Returns:
            Dictionary matching the Meilisearch document format
        """
        # Parse required_skills
        required_skills = []
        if job.required_skills:
            try:
                parsed = json.loads(job.required_skills) if isinstance(job.required_skills, str) else job.required_skills
                required_skills = parsed if isinstance(parsed, list) else [parsed]
            except (json.JSONDecodeError, TypeError):
                required_skills = [job.required_skills] if job.required_skills else []

        document = {
            "id": job.id,
            "title": job.title,
            "description": job.description or "",
            "location": job.location or "",
            "employment_type": job.employment_type.value if hasattr(job.employment_type, "value") else str(job.employment_type),
            "work_model": job.work_model.value if hasattr(job.work_model, "value") else str(job.work_model),
            "experience_level": job.experience_level.value if job.experience_level and hasattr(job.experience_level, "value") else (str(job.experience_level) if job.experience_level else None),
            "salary_min": job.salary_min,
            "salary_max": job.salary_max,
            "salary_currency": job.salary_currency or "USD",
            "required_skills": required_skills,
            "remote_flag": bool(job.remote_flag),
            "company_name": company_name or "",
            "company_logo_url": company_logo_url or "",
            "employer_id": job.employer_id,
            "status": job.status.value if hasattr(job.status, "value") else str(job.status),
            "published_at": job.published_at.isoformat() if job.published_at else None,
            "views_count": job.views_count or 0,
            "apply_count": job.apply_count or 0,
        }

        return document

    @staticmethod
    async def _get_employer_info(db: AsyncSession, employer_id: int) -> tuple:
        """Get employer company info for the document.

        Returns:
            Tuple of (company_name, company_logo_url)
        """
        try:
            emp_result = await db.execute(
                select(EmployerProfile).where(EmployerProfile.user_id == employer_id)
            )
            emp = emp_result.scalar_one_or_none()
            if emp:
                return emp.company_name, emp.logo_url
        except Exception as e:
            logger.warning(f"Error fetching employer info for {employer_id}: {e}")
        return None, None

    @staticmethod
    async def sync_all_jobs(db: AsyncSession) -> int:
        """Full reindex of all published jobs.

        Args:
            db: Database session

        Returns:
            Number of jobs indexed
        """
        try:
            # Get all published jobs
            result = await db.execute(
                select(Job).where(Job.status == JobStatus.PUBLISHED)
            )
            jobs = list(result.scalars().all())

            if not jobs:
                logger.info("No published jobs to index")
                return 0

            # Build documents with employer info
            documents = []
            for job in jobs:
                company_name, company_logo_url = await SearchSyncService._get_employer_info(db, job.employer_id)
                doc = SearchSyncService._job_to_document(job, company_name, company_logo_url)
                documents.append(doc)

            # Batch index
            success = await SearchService.index_jobs_batch(documents)

            # Invalidate job cache after full reindex
            await CacheService.invalidate_job_cache()

            if success:
                logger.info(f"Full reindex completed: {len(documents)} jobs indexed")
            else:
                logger.warning("Full reindex failed - Meilisearch may be unavailable")

            return len(documents)
        except Exception as e:
            logger.error(f"Error during full reindex: {e}")
            return 0

    @staticmethod
    async def sync_job_created(db: AsyncSession, job_id: int) -> bool:
        """Index a new or updated job.

        Should be called after a job is created or updated in the database.

        Args:
            db: Database session
            job_id: The job ID to index

        Returns:
            True if indexing was successful
        """
        try:
            result = await db.execute(select(Job).where(Job.id == job_id))
            job = result.scalar_one_or_none()
            if not job:
                logger.warning(f"Job {job_id} not found for sync")
                return False

            # Only index published jobs; remove non-published ones
            if job.status != JobStatus.PUBLISHED:
                return await SearchSyncService.sync_job_deleted(job_id)

            company_name, company_logo_url = await SearchSyncService._get_employer_info(db, job.employer_id)
            doc = SearchSyncService._job_to_document(job, company_name, company_logo_url)

            success = await SearchService.index_job(doc)

            # Invalidate related caches
            await CacheService.invalidate_job_cache()

            return success
        except Exception as e:
            logger.error(f"Error syncing job created {job_id}: {e}")
            return False

    @staticmethod
    async def sync_job_deleted(job_id: int) -> bool:
        """Remove a job from the search index.

        Should be called after a job is deleted or closed.

        Args:
            job_id: The job ID to remove from the index

        Returns:
            True if deletion was successful
        """
        try:
            success = await SearchService.delete_job(job_id)

            # Invalidate related caches
            await CacheService.invalidate_job_cache()

            return success
        except Exception as e:
            logger.error(f"Error syncing job deleted {job_id}: {e}")
            return False

    @staticmethod
    async def sync_job_status_changed(db: AsyncSession, job_id: int) -> bool:
        """Reindex when job status changes.

        If the job is now published, it gets indexed. If it's no longer published,
        it gets removed from the index.

        Args:
            db: Database session
            job_id: The job ID whose status changed

        Returns:
            True if sync was successful
        """
        try:
            result = await db.execute(select(Job).where(Job.id == job_id))
            job = result.scalar_one_or_none()
            if not job:
                logger.warning(f"Job {job_id} not found for status sync")
                return False

            if job.status == JobStatus.PUBLISHED:
                # Job is now published - index it
                company_name, company_logo_url = await SearchSyncService._get_employer_info(db, job.employer_id)
                doc = SearchSyncService._job_to_document(job, company_name, company_logo_url)
                success = await SearchService.index_job(doc)
            else:
                # Job is no longer published - remove from index
                success = await SearchService.delete_job(job_id)

            # Invalidate related caches
            await CacheService.invalidate_job_cache()

            return success
        except Exception as e:
            logger.error(f"Error syncing job status changed {job_id}: {e}")
            return False
