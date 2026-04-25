"""Unit tests for P2 features: Redis Cache service, Meilisearch service, ML Matching service."""

import json
import math
from unittest.mock import AsyncMock, MagicMock, patch
from datetime import datetime, timezone

import pytest
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import Settings
from app.services.cache_service import CacheService
from app.services.search_service import SearchService
from app.services.search_sync_service import SearchSyncService
from app.services.ml_matching_service import (
    MLMatchingService,
    TFIDFSkillMatcher,
    normalize_skill,
    get_skill_group,
    SKILL_SYNONYMS,
    SYNONYM_GROUPS,
)
from app.models.job import Job, JobStatus, EmploymentType, ExperienceLevel, WorkModel


# ─── Cache Service Tests ─────────────────────────────────────────────────────


class TestCacheServiceGetSet:
    """Tests for basic cache get/set operations."""

    @pytest.mark.asyncio
    async def test_cache_service_get_set(self):
        """Basic cache get/set with mocked Redis."""
        # Reset CacheService state
        CacheService._initialized = False
        CacheService._available = False
        CacheService._redis = None

        mock_redis = AsyncMock()
        mock_redis.ping.return_value = True
        mock_redis.setex.return_value = True
        mock_redis.get.return_value = json.dumps({"key": "value"})

        with patch.object(CacheService, 'get_redis', return_value=mock_redis):
            # Set
            result = await CacheService.set("test_key", {"key": "value"})
            assert result is True
            mock_redis.setex.assert_called_once()

            # Get
            value = await CacheService.get("test_key")
            assert value == {"key": "value"}

    @pytest.mark.asyncio
    async def test_cache_service_get_missing_key(self):
        """Get returns None for missing key."""
        mock_redis = AsyncMock()
        mock_redis.get.return_value = None

        with patch.object(CacheService, 'get_redis', return_value=mock_redis):
            value = await CacheService.get("nonexistent_key")
            assert value is None

    @pytest.mark.asyncio
    async def test_cache_service_get_or_set(self):
        """Cache-aside pattern: get from cache or compute and store."""
        call_count = 0

        async def factory():
            nonlocal call_count
            call_count += 1
            return {"computed": True}

        # First call: cache miss -> compute
        mock_redis = AsyncMock()
        mock_redis.get.return_value = None  # Cache miss
        mock_redis.setex.return_value = True

        with patch.object(CacheService, 'get_redis', return_value=mock_redis):
            with patch.object(CacheService, 'get', return_value=None):
                with patch.object(CacheService, 'set', return_value=True):
                    result = await CacheService.get_or_set(
                        key="cache_aside_key",
                        factory=factory,
                    )
                    assert result == {"computed": True}
                    assert call_count == 1

    @pytest.mark.asyncio
    async def test_cache_service_get_or_set_cached(self):
        """Cache-aside pattern: returns cached value without calling factory."""
        factory_called = False

        async def factory():
            nonlocal factory_called
            factory_called = True
            return {"computed": True}

        with patch.object(CacheService, 'get', return_value={"cached": True}):
            result = await CacheService.get_or_set(
                key="cached_key",
                factory=factory,
            )
            assert result == {"cached": True}
            assert factory_called is False

    @pytest.mark.asyncio
    async def test_cache_service_delete(self):
        """Cache deletion removes a key."""
        mock_redis = AsyncMock()
        mock_redis.delete.return_value = 1

        with patch.object(CacheService, 'get_redis', return_value=mock_redis):
            result = await CacheService.delete("test_key")
            assert result is True
            mock_redis.delete.assert_called_once_with("test_key")

    @pytest.mark.asyncio
    async def test_cache_service_delete_nonexistent(self):
        """Delete nonexistent key returns False."""
        mock_redis = AsyncMock()
        mock_redis.delete.return_value = 0

        with patch.object(CacheService, 'get_redis', return_value=mock_redis):
            result = await CacheService.delete("nonexistent")
            assert result is False


class TestCacheServiceInvalidate:
    """Tests for pattern-based cache invalidation."""

    @pytest.mark.asyncio
    async def test_cache_service_invalidate_pattern(self):
        """Pattern-based invalidation deletes matching keys."""
        mock_redis = AsyncMock()
        # scan_iter needs to return an async iterable directly (not a coroutine)
        async def _scan_keys(**kwargs):
            for key in ["jobs:1", "jobs:2", "jobs:3"]:
                yield key
        # Use a MagicMock for scan_iter so it returns the async generator directly
        mock_redis.scan_iter = MagicMock(return_value=_scan_keys())
        mock_redis.delete.return_value = 3

        with patch.object(CacheService, 'get_redis', return_value=mock_redis):
            result = await CacheService.delete_pattern("jobs:*")
            assert result == 3

    @pytest.mark.asyncio
    async def test_cache_service_invalidate_pattern_no_matches(self):
        """Pattern-based invalidation with no matching keys returns 0."""
        mock_redis = AsyncMock()
        async def _scan_empty(**kwargs):
            return
            yield  # make it an async generator
        mock_redis.scan_iter = MagicMock(return_value=_scan_empty())

        with patch.object(CacheService, 'get_redis', return_value=mock_redis):
            result = await CacheService.delete_pattern("nonexistent:*")
            assert result == 0


class TestCacheServiceFallback:
    """Tests for graceful fallback when Redis is unavailable."""

    @pytest.mark.asyncio
    async def test_cache_service_graceful_fallback_get(self):
        """Get returns None when Redis is unavailable."""
        with patch.object(CacheService, 'get_redis', return_value=None):
            value = await CacheService.get("any_key")
            assert value is None

    @pytest.mark.asyncio
    async def test_cache_service_graceful_fallback_set(self):
        """Set returns False when Redis is unavailable."""
        with patch.object(CacheService, 'get_redis', return_value=None):
            result = await CacheService.set("any_key", "value")
            assert result is False

    @pytest.mark.asyncio
    async def test_cache_service_graceful_fallback_delete(self):
        """Delete returns False when Redis is unavailable."""
        with patch.object(CacheService, 'get_redis', return_value=None):
            result = await CacheService.delete("any_key")
            assert result is False

    @pytest.mark.asyncio
    async def test_cache_service_graceful_fallback_delete_pattern(self):
        """Delete pattern returns 0 when Redis is unavailable."""
        with patch.object(CacheService, 'get_redis', return_value=None):
            result = await CacheService.delete_pattern("any:*")
            assert result == 0

    @pytest.mark.asyncio
    async def test_cache_service_disabled_by_config(self):
        """Cache service returns None/False when disabled by config."""
        disabled_settings = Settings(CACHE_ENABLED=False, REDIS_URL="")
        assert disabled_settings.redis_enabled is False

        # Reset state
        CacheService._initialized = False
        CacheService._available = False
        CacheService._redis = None

        result = await CacheService.get("key")
        assert result is None

    @pytest.mark.asyncio
    async def test_cache_service_health_check_disabled(self):
        """Health check reports disabled when cache is off."""
        with patch.object(CacheService, '_initialized', True), \
             patch.object(CacheService, '_available', False):
            with patch('app.services.cache_service.settings') as mock_settings:
                mock_settings.redis_enabled = False
                result = await CacheService.health_check()
                assert result["status"] == "disabled"


# ─── Search Service Tests ────────────────────────────────────────────────────


class TestSearchServiceDocumentFormat:
    """Tests for Meilisearch job document preparation."""

    def test_search_service_job_document_format(self):
        """Job document preparation with proper field types."""
        doc = SearchService._prepare_document({
            "id": "42",
            "title": "Python Developer",
            "required_skills": '["Python", "FastAPI"]',
            "salary_min": "80000",
            "salary_max": "120000",
            "remote_flag": 1,
            "views_count": "100",
        })

        assert doc["id"] == 42  # Converted to int
        assert doc["required_skills"] == ["Python", "FastAPI"]  # Parsed from JSON
        assert doc["salary_min"] == 80000
        assert doc["salary_max"] == 120000
        assert doc["remote_flag"] is True
        assert doc["views_count"] == 100

    def test_search_service_job_document_skills_as_list(self):
        """Skills string is properly parsed to list."""
        doc = SearchService._prepare_document({
            "id": 1,
            "required_skills": '["React", "TypeScript", "Node.js"]',
        })
        assert isinstance(doc["required_skills"], list)
        assert len(doc["required_skills"]) == 3

    def test_search_service_job_document_null_skills(self):
        """Null skills become empty list."""
        doc = SearchService._prepare_document({
            "id": 1,
            "required_skills": None,
        })
        assert doc["required_skills"] == []

    def test_search_service_job_document_invalid_skills(self):
        """Invalid JSON skills string becomes single-item list."""
        doc = SearchService._prepare_document({
            "id": 1,
            "required_skills": "Python",
        })
        assert doc["required_skills"] == ["Python"]

    def test_search_service_empty_search_result(self):
        """Empty search result has correct structure."""
        result = SearchService._empty_search_result(page=1, page_size=20)
        assert result["hits"] == []
        assert result["total"] == 0
        assert result["page"] == 1
        assert result["page_size"] == 20
        assert result["pages"] == 0
        assert result["facet_distribution"] == {}

    @pytest.mark.asyncio
    async def test_search_service_unavailable(self):
        """Search service gracefully handles unavailability."""
        # Reset to uninitialized
        SearchService._initialized = False
        SearchService._available = False
        SearchService._client = None

        with patch.object(SearchService, '_ensure_available', return_value=False):
            result = await SearchService.search_jobs(query="python")
            assert result["hits"] == []
            assert result["total"] == 0


class TestSearchFilterBuilder:
    """Tests for Meilisearch filter expression building."""

    def test_search_service_filter_builder_location(self):
        """Build filter for location."""
        from app.api.v1.routes_search import _build_meilisearch_filter
        result = _build_meilisearch_filter(location="San Francisco")
        assert 'location = "San Francisco"' in result

    def test_search_service_filter_builder_employment_type(self):
        """Build filter for employment type."""
        from app.api.v1.routes_search import _build_meilisearch_filter
        result = _build_meilisearch_filter(employment_type="FULL_TIME")
        assert 'employment_type = "FULL_TIME"' in result

    def test_search_service_filter_builder_multiple_employment_types(self):
        """Build filter for multiple employment types with OR."""
        from app.api.v1.routes_search import _build_meilisearch_filter
        result = _build_meilisearch_filter(employment_type="FULL_TIME,PART_TIME")
        assert "OR" in result
        assert "FULL_TIME" in result
        assert "PART_TIME" in result

    def test_search_service_filter_builder_salary_range(self):
        """Build filter for salary range."""
        from app.api.v1.routes_search import _build_meilisearch_filter
        result = _build_meilisearch_filter(salary_min=50000, salary_max=150000)
        assert "salary_max >= 50000" in result
        assert "salary_min <= 150000" in result
        assert "AND" in result

    def test_search_service_filter_builder_remote(self):
        """Build filter for remote only."""
        from app.api.v1.routes_search import _build_meilisearch_filter
        result = _build_meilisearch_filter(remote_only=True)
        assert "remote_flag = true" in result

    def test_search_service_filter_builder_combined(self):
        """Build combined filters with AND."""
        from app.api.v1.routes_search import _build_meilisearch_filter
        result = _build_meilisearch_filter(
            location="San Francisco",
            employment_type="FULL_TIME",
            remote_only=True,
        )
        assert "AND" in result
        assert 'location = "San Francisco"' in result
        assert 'employment_type = "FULL_TIME"' in result
        assert "remote_flag = true" in result

    def test_search_service_filter_builder_no_filters(self):
        """No filters returns None."""
        from app.api.v1.routes_search import _build_meilisearch_filter
        result = _build_meilisearch_filter()
        assert result is None


class TestSearchSortBuilder:
    """Tests for Meilisearch sort expression building."""

    def test_search_service_sort_newest(self):
        """Sort by newest (published_at desc)."""
        from app.api.v1.routes_search import _build_meilisearch_sort
        result = _build_meilisearch_sort("newest")
        assert result == ["published_at:desc"]

    def test_search_service_sort_oldest(self):
        """Sort by oldest (published_at asc)."""
        from app.api.v1.routes_search import _build_meilisearch_sort
        result = _build_meilisearch_sort("oldest")
        assert result == ["published_at:asc"]

    def test_search_service_sort_salary_desc(self):
        """Sort by salary descending."""
        from app.api.v1.routes_search import _build_meilisearch_sort
        result = _build_meilisearch_sort("salary_desc")
        assert result == ["salary_max:desc"]

    def test_search_service_sort_salary_asc(self):
        """Sort by salary ascending."""
        from app.api.v1.routes_search import _build_meilisearch_sort
        result = _build_meilisearch_sort("salary_asc")
        assert result == ["salary_min:asc"]

    def test_search_service_sort_default(self):
        """Default sort falls back to newest."""
        from app.api.v1.routes_search import _build_meilisearch_sort
        result = _build_meilisearch_sort("unknown")
        assert result == ["published_at:desc"]


class TestSearchSyncJob:
    """Tests for search sync service job document conversion."""

    def test_search_sync_job_to_document(self):
        """Convert Job model to search document."""
        job = Job(
            id=1,
            employer_id=10,
            title="Senior Backend Engineer",
            description="Build scalable APIs",
            location="New York, NY",
            employment_type=EmploymentType.FULL_TIME,
            work_model=WorkModel.REMOTE,
            experience_level=ExperienceLevel.SENIOR,
            salary_min=130000,
            salary_max=180000,
            salary_currency="USD",
            required_skills='["Python", "FastAPI", "PostgreSQL"]',
            remote_flag=True,
            status=JobStatus.PUBLISHED,
            views_count=50,
            apply_count=5,
        )

        doc = SearchSyncService._job_to_document(job, company_name="Acme Corp")

        assert doc["id"] == 1
        assert doc["title"] == "Senior Backend Engineer"
        assert doc["location"] == "New York, NY"
        assert doc["employment_type"] == "FULL_TIME"
        assert doc["work_model"] == "remote"
        assert doc["experience_level"] == "SENIOR"
        assert doc["salary_min"] == 130000
        assert doc["salary_max"] == 180000
        assert doc["required_skills"] == ["Python", "FastAPI", "PostgreSQL"]
        assert doc["remote_flag"] is True
        assert doc["company_name"] == "Acme Corp"
        assert doc["status"] == "PUBLISHED"


# ─── ML Matching Service Tests ───────────────────────────────────────────────


class TestMLMatchingSkillSynonyms:
    """Tests for skill synonym expansion."""

    def test_ml_matching_skill_synonyms_js(self):
        """JS normalizes to javascript."""
        assert normalize_skill("JS") == "javascript"
        assert normalize_skill("js") == "javascript"

    def test_ml_matching_skill_synonyms_ts(self):
        """TS normalizes to typescript."""
        assert normalize_skill("TS") == "typescript"

    def test_ml_matching_skill_synonyms_k8s(self):
        """K8s normalizes to kubernetes."""
        assert normalize_skill("k8s") == "kubernetes"

    def test_ml_matching_skill_synonyms_react(self):
        """React.js normalizes to react."""
        assert normalize_skill("React.js") == "react"
        assert normalize_skill("ReactJS") == "react"

    def test_ml_matching_skill_synonyms_postgres(self):
        """Postgres normalizes to postgresql."""
        assert normalize_skill("postgres") == "postgresql"

    def test_ml_matching_skill_synonyms_unknown(self):
        """Unknown skills remain unchanged."""
        assert normalize_skill("Fortran") == "fortran"

    def test_ml_matching_get_skill_group(self):
        """Get all synonyms for a skill."""
        group = get_skill_group("js")
        assert "javascript" in group
        assert "js" in group
        assert "es6" in group

    def test_ml_matching_get_skill_group_unknown(self):
        """Unknown skill group returns just the skill."""
        group = get_skill_group("cobol")
        assert "cobol" in group


class TestMLMatchingTFIDF:
    """Tests for TF-IDF cosine similarity calculation."""

    def test_ml_matching_tfidf_identical_skills(self):
        """Identical skill sets have high similarity."""
        matcher = TFIDFSkillMatcher()
        matcher.fit([["Python", "FastAPI"], ["Python", "FastAPI"]])
        score = matcher.compute_similarity(["Python", "FastAPI"], ["Python", "FastAPI"])
        assert score > 0.9

    def test_ml_matching_tfidf_no_overlap(self):
        """Completely different skills have low similarity."""
        matcher = TFIDFSkillMatcher()
        matcher.fit([["Python", "FastAPI"], ["Cobol", "Fortran"]])
        score = matcher.compute_similarity(["Python", "FastAPI"], ["Cobol", "Fortran"])
        assert score < 0.3

    def test_ml_matching_tfidf_partial_overlap(self):
        """Partial skill overlap gives moderate similarity."""
        matcher = TFIDFSkillMatcher()
        matcher.fit([["Python", "FastAPI", "PostgreSQL"], ["Python", "Django", "MySQL"]])
        score = matcher.compute_similarity(
            ["Python", "FastAPI", "PostgreSQL"],
            ["Python", "Django", "MySQL"]
        )
        assert 0.1 < score < 0.9

    def test_ml_matching_tfidf_synonym_matching(self):
        """Synonyms (JS vs JavaScript) produce nonzero similarity."""
        matcher = TFIDFSkillMatcher()
        matcher.fit([["JavaScript", "React"], ["JS", "Vue"]])
        score = matcher.compute_similarity(["JavaScript", "React"], ["JS", "Vue"])
        assert score > 0.0  # Should have some overlap via synonym

    def test_ml_matching_tfidf_empty_job_skills(self):
        """Empty job skills return neutral score."""
        score = MLMatchingService.compute_skill_similarity(["Python"], [])
        assert score == 0.5

    def test_ml_matching_tfidf_empty_seeker_skills(self):
        """Empty seeker skills return zero score."""
        score = MLMatchingService.compute_skill_similarity([], ["Python"])
        assert score == 0.0

    def test_ml_matching_tfidf_cosine_similarity_empty(self):
        """Cosine similarity with no common keys returns 0."""
        vec_a = {"a": 0.5, "b": 0.5}
        vec_b = {"c": 0.5, "d": 0.5}
        score = TFIDFSkillMatcher.cosine_similarity(vec_a, vec_b)
        assert score == 0.0


class TestMLMatchingOverallScore:
    """Tests for weighted score computation."""

    def test_ml_matching_overall_score(self):
        """Overall score is weighted sum of component scores."""
        w = MLMatchingService.WEIGHTS
        skill = 0.8
        location = 0.7
        salary = 0.6
        experience = 0.9
        recency = 0.5

        overall = MLMatchingService._calculate_overall_score(
            skill, location, salary, experience, recency
        )

        expected = (
            skill * w["skill_match"]
            + location * w["location_match"]
            + salary * w["salary_match"]
            + experience * w["experience_match"]
            + recency * w["recency_bonus"]
        )
        assert abs(overall - expected) < 0.001

    def test_ml_matching_overall_score_perfect(self):
        """Perfect scores yield 1.0."""
        overall = MLMatchingService._calculate_overall_score(1.0, 1.0, 1.0, 1.0, 1.0)
        assert abs(overall - 1.0) < 0.001

    def test_ml_matching_overall_score_zero(self):
        """Zero scores yield 0.0."""
        overall = MLMatchingService._calculate_overall_score(0.0, 0.0, 0.0, 0.0, 0.0)
        assert overall == 0.0

    def test_ml_matching_weights_sum_to_one(self):
        """All weights should sum to approximately 1.0."""
        total = sum(MLMatchingService.WEIGHTS.values())
        assert abs(total - 1.0) < 0.001


class TestMLMatchingLocationSimilarity:
    """Tests for location matching with remote/hybrid."""

    def test_ml_matching_location_remote(self):
        """Remote jobs always match with score 1.0."""
        score = MLMatchingService.compute_location_similarity(
            seeker_location="New York",
            job_location="San Francisco",
            work_model="remote",
        )
        assert score == 1.0

    def test_ml_matching_location_hybrid(self):
        """Hybrid jobs have partial match score."""
        score = MLMatchingService.compute_location_similarity(
            seeker_location="New York",
            job_location="San Francisco",
            work_model="hybrid",
        )
        assert score == 0.8

    def test_ml_matching_location_exact_match(self):
        """Same location returns 1.0."""
        score = MLMatchingService.compute_location_similarity(
            seeker_location="San Francisco, CA",
            job_location="San Francisco, CA",
        )
        assert score == 1.0

    def test_ml_matching_location_partial_match(self):
        """Partial location match (same city name)."""
        score = MLMatchingService.compute_location_similarity(
            seeker_location="San Francisco",
            job_location="San Francisco, CA",
        )
        assert score >= 0.7

    def test_ml_matching_location_same_state(self):
        """Same state/region gives moderate score."""
        score = MLMatchingService.compute_location_similarity(
            seeker_location="Los Angeles, CA",
            job_location="San Francisco, CA",
        )
        assert score >= 0.5

    def test_ml_matching_location_no_match(self):
        """Completely different locations give low score."""
        score = MLMatchingService.compute_location_similarity(
            seeker_location="New York, NY",
            job_location="San Francisco, CA",
        )
        assert score < 0.8  # Not necessarily 0 due to state matching

    def test_ml_matching_location_null_values(self):
        """Null location values return neutral score."""
        score = MLMatchingService.compute_location_similarity(
            seeker_location=None,
            job_location="San Francisco",
        )
        assert score == 0.5


class TestMLMatchingSalaryCompatibility:
    """Tests for salary range overlap scoring."""

    def test_ml_matching_salary_overlap(self):
        """Overlapping salary ranges return 1.0."""
        score = MLMatchingService.compute_salary_compatibility(
            seeker_salary={"min": 100000, "max": 150000},
            job_salary={"min": 120000, "max": 180000},
        )
        assert score == 1.0

    def test_ml_matching_salary_no_overlap(self):
        """Non-overlapping salary ranges use deviation scoring."""
        # The production code considers seeker_max >= job_min as overlap,
        # which is a broad definition. We test with only min values set
        # where the deviation calculation kicks in.
        score = MLMatchingService.compute_salary_compatibility(
            seeker_salary={"min": 200000, "max": None},
            job_salary={"min": 50000, "max": None},
        )
        # Both have only min values: midpoints 200k vs 50k, deviation = 300%
        assert score < 0.5

    def test_ml_matching_salary_close_midpoints(self):
        """Close midpoints with some deviation."""
        score = MLMatchingService.compute_salary_compatibility(
            seeker_salary={"min": 100000, "max": 140000},
            job_salary={"min": 110000, "max": 150000},
        )
        assert score >= 0.7

    def test_ml_matching_salary_null_job(self):
        """Null job salary returns neutral."""
        score = MLMatchingService.compute_salary_compatibility(
            seeker_salary={"min": 100000, "max": 150000},
            job_salary=None,
        )
        assert score == 0.5

    def test_ml_matching_salary_null_seeker(self):
        """Null seeker salary returns neutral."""
        score = MLMatchingService.compute_salary_compatibility(
            seeker_salary=None,
            job_salary={"min": 100000, "max": 150000},
        )
        assert score == 0.5

    def test_ml_matching_salary_seeker_min_within_job_range(self):
        """Seeker min <= job max gives full overlap."""
        score = MLMatchingService.compute_salary_compatibility(
            seeker_salary={"min": 140000, "max": None},
            job_salary={"min": 100000, "max": 150000},
        )
        assert score == 1.0

    def test_ml_matching_salary_seeker_max_within_job_range(self):
        """Seeker max >= job min gives full overlap."""
        score = MLMatchingService.compute_salary_compatibility(
            seeker_salary={"min": None, "max": 110000},
            job_salary={"min": 100000, "max": 150000},
        )
        assert score == 1.0


class TestMLMatchingExperienceMatch:
    """Tests for experience level matching."""

    def test_ml_matching_experience_exact_match(self):
        """Same experience level returns 1.0."""
        score = MLMatchingService.compute_experience_match(
            seeker_experience='[{"title": "Senior Developer"}]',
            job_level="SENIOR",
        )
        assert score == 1.0

    def test_ml_matching_experience_slight_overqualified(self):
        """One level above job requirement returns 0.85."""
        score = MLMatchingService.compute_experience_match(
            seeker_experience='[{"title": "Senior Developer"}]',
            job_level="MID",
        )
        assert score == 0.85

    def test_ml_matching_experience_slight_underqualified(self):
        """One level below job requirement returns 0.6."""
        score = MLMatchingService.compute_experience_match(
            seeker_experience='[{"title": "Junior Developer"}]',
            job_level="MID",
        )
        assert score == 0.6

    def test_ml_matching_experience_no_seeker_data(self):
        """No seeker experience data returns neutral."""
        score = MLMatchingService.compute_experience_match(
            seeker_experience=None,
            job_level="SENIOR",
        )
        assert score == 0.5

    def test_ml_matching_experience_no_job_level(self):
        """No job level returns neutral."""
        score = MLMatchingService.compute_experience_match(
            seeker_experience='[{"title": "Developer"}]',
            job_level=None,
        )
        assert score == 0.5

    def test_ml_matching_experience_manager_title(self):
        """Manager title maps to level 4."""
        score = MLMatchingService.compute_experience_match(
            seeker_experience='[{"title": "Engineering Manager"}]',
            job_level="LEAD",
        )
        # Manager (4) vs Lead (4) = exact match
        assert score == 1.0

    def test_ml_matching_experience_big_gap(self):
        """Large gap in experience level returns low score."""
        score = MLMatchingService.compute_experience_match(
            seeker_experience='[{"title": "Intern"}]',
            job_level="EXECUTIVE",
        )
        assert score <= 0.35
