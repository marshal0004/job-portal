"""ML-based job matching service using TF-IDF skill similarity for semantic matching.

This replaces the rule-based MatchingService with significantly better skill matching
that handles synonyms (e.g., "JS" matches "JavaScript", "React.js" matches "React")
using TF-IDF vectorization and cosine similarity.
"""

import json
import logging
import math
from collections import Counter
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Set, Tuple

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.job import Job, JobStatus, EmploymentType, ExperienceLevel, WorkModel
from app.models.profile import JobSeekerProfile, EmployerProfile
from app.models.application import Application
from app.core.exceptions import NotFoundError
from app.services.cache_service import CacheService
from app.core.config import settings

logger = logging.getLogger(__name__)


# ─── Skill Synonym Dictionary ────────────────────────────────────────────────
# Maps common tech abbreviations/variations to their canonical forms.
# All keys and values are lowercased for consistent lookup.

SKILL_SYNONYMS: Dict[str, str] = {
    # JavaScript ecosystem
    "js": "javascript",
    "es6": "javascript",
    "es2015": "javascript",
    "ecmascript": "javascript",
    "ts": "typescript",
    "react": "react",
    "react.js": "react",
    "reactjs": "react",
    "react.js": "react",
    "vue": "vue",
    "vue.js": "vue",
    "vuejs": "vue",
    "angular": "angular",
    "angular.js": "angular",
    "angularjs": "angular",
    "node": "nodejs",
    "node.js": "nodejs",
    "nodejs": "nodejs",

    # Python
    "python3": "python",
    "py": "python",

    # DevOps / Infrastructure
    "k8s": "kubernetes",
    "kubernetes": "kubernetes",
    "aws": "amazon web services",
    "amazon web services": "amazon web services",
    "gcp": "google cloud platform",
    "google cloud platform": "google cloud platform",
    "azure": "microsoft azure",

    # Databases
    "db": "database",
    "database": "database",
    "postgres": "postgresql",
    "postgresql": "postgresql",
    "mongo": "mongodb",
    "mongodb": "mongodb",
    "redis cache": "redis",
    "redis": "redis",
    "mysql": "mysql",

    # AI/ML
    "ml": "machine learning",
    "machine learning": "machine learning",
    "ai": "artificial intelligence",
    "artificial intelligence": "artificial intelligence",
    "dl": "deep learning",
    "deep learning": "deep learning",
    "nlp": "natural language processing",
    "llm": "large language models",

    # DevOps practices
    "devops": "devops",
    "dev ops": "devops",
    "ci/cd": "continuous integration",
    "cicd": "continuous integration",
    "continuous integration": "continuous integration",
    "continuous deployment": "continuous integration",
    "iac": "infrastructure as code",

    # Other common abbreviations
    "api": "api",
    "rest": "rest api",
    "restful": "rest api",
    "graphql": "graphql",
    "gql": "graphql",
    "sql": "sql",
    "nosql": "nosql",
    "css3": "css",
    "html5": "html",
    "sass": "sass",
    "scss": "sass",
    "terraform": "terraform",
    "tf": "terraform",
    "docker": "docker",
    "containerization": "docker",
    "jenkins": "jenkins",
    "github actions": "github actions",
    "gitlab ci": "gitlab ci",
    "figma": "figma",
    "ui/ux": "ui ux design",
    "ux": "ui ux design",
    "ui": "ui ux design",
}

# Build reverse mapping: for each canonical form, list all aliases
SYNONYM_GROUPS: Dict[str, Set[str]] = {}
for alias, canonical in SKILL_SYNONYMS.items():
    if canonical not in SYNONYM_GROUPS:
        SYNONYM_GROUPS[canonical] = set()
    SYNONYM_GROUPS[canonical].add(alias)
    SYNONYM_GROUPS[canonical].add(canonical)


def normalize_skill(skill: str) -> str:
    """Normalize a skill string to its canonical form.

    Args:
        skill: Raw skill string

    Returns:
        Canonical lowercase skill name
    """
    cleaned = skill.lower().strip()
    # Remove common suffixes like ".js" -> handled by synonym dict
    return SKILL_SYNONYMS.get(cleaned, cleaned)


def get_skill_group(skill: str) -> Set[str]:
    """Get all synonyms for a skill.

    Args:
        skill: A skill string

    Returns:
        Set of all synonymous skill strings
    """
    canonical = normalize_skill(skill)
    return SYNONYM_GROUPS.get(canonical, {canonical})


class TFIDFSkillMatcher:
    """TF-IDF based skill matching with synonym support.

    Instead of exact string matching, this uses TF-IDF vectorization
    where skills are terms, and cosine similarity measures how well
    a seeker's skills match a job's required skills.

    The key advantage: synonyms are expanded before matching, so
    "JS" on a resume matches "JavaScript" in a job posting.
    """

    def __init__(self):
        self._vocabulary: Dict[str, int] = {}
        self._idf: Dict[str, float] = {}
        self._document_count = 0

    def fit(self, documents: List[List[str]]) -> None:
        """Build vocabulary and compute IDF from a corpus of skill lists.

        Args:
            documents: List of skill lists (each document is a list of skill strings)
        """
        self._document_count = len(documents)
        doc_freq: Dict[str, int] = Counter()
        vocab_set: Set[str] = set()

        for doc_skills in documents:
            # Expand skills with synonyms
            expanded = set()
            for skill in doc_skills:
                expanded.update(get_skill_group(skill))

            for term in expanded:
                doc_freq[term] += 1
                vocab_set.add(term)

        # Build vocabulary index
        self._vocabulary = {term: idx for idx, term in enumerate(sorted(vocab_set))}

        # Compute IDF: log((N + 1) / (df + 1)) + 1 (smoothed)
        for term, freq in doc_freq.items():
            self._idf[term] = math.log((self._document_count + 1) / (freq + 1)) + 1

    def _vectorize(self, skills: List[str]) -> Dict[str, float]:
        """Convert a skill list to a TF-IDF vector (sparse dict representation).

        Args:
            skills: List of skill strings

        Returns:
            Dictionary mapping terms to their TF-IDF weights
        """
        # Expand with synonyms
        expanded: Dict[str, int] = Counter()
        for skill in skills:
            for synonym in get_skill_group(skill):
                expanded[synonym] += 1

        # Compute TF (term frequency) with normalization
        total = sum(expanded.values())
        if total == 0:
            return {}

        vector: Dict[str, float] = {}
        for term, count in expanded.items():
            tf = count / total
            idf = self._idf.get(term, math.log((self._document_count + 1) / 1) + 1)
            vector[term] = tf * idf

        # L2 normalize
        norm = math.sqrt(sum(v * v for v in vector.values()))
        if norm > 0:
            vector = {k: v / norm for k, v in vector.items()}

        return vector

    @staticmethod
    def cosine_similarity(vec_a: Dict[str, float], vec_b: Dict[str, float]) -> float:
        """Compute cosine similarity between two sparse vectors.

        Args:
            vec_a: First sparse vector
            vec_b: Second sparse vector

        Returns:
            Cosine similarity score between 0.0 and 1.0
        """
        # Both vectors are already L2-normalized
        common_keys = set(vec_a.keys()) & set(vec_b.keys())
        if not common_keys:
            return 0.0

        dot_product = sum(vec_a[k] * vec_b[k] for k in common_keys)
        return max(0.0, min(1.0, dot_product))

    def compute_similarity(self, seeker_skills: List[str], job_skills: List[str]) -> float:
        """Compute TF-IDF based skill similarity between seeker and job.

        Args:
            seeker_skills: List of seeker's skills
            job_skills: List of job's required skills

        Returns:
            Similarity score between 0.0 and 1.0
        """
        if not job_skills:
            return 0.5  # Neutral if no required skills
        if not seeker_skills:
            return 0.0

        seeker_vec = self._vectorize(seeker_skills)
        job_vec = self._vectorize(job_skills)

        if not seeker_vec or not job_vec:
            return 0.0

        return self.cosine_similarity(seeker_vec, job_vec)


class MLMatchingService:
    """ML-based job matching service using TF-IDF skill similarity.

    Replaces the rule-based MatchingService with significantly better
    semantic matching for skills, while retaining improved versions
    of the location, salary, experience, and recency scoring.
    """

    # Weight configuration for multi-signal matching
    WEIGHTS = {
        "skill_match": 0.40,
        "location_match": 0.20,
        "salary_match": 0.15,
        "experience_match": 0.15,
        "recency_bonus": 0.10,
    }

    @staticmethod
    def _parse_json_field(value: Optional[str]) -> list:
        """Parse a JSON string field into a list."""
        if not value:
            return []
        try:
            result = json.loads(value) if isinstance(value, str) else value
            return result if isinstance(result, list) else []
        except (json.JSONDecodeError, TypeError):
            return []

    # ─── Skill Similarity (TF-IDF) ───────────────────────────────────────

    @staticmethod
    def compute_skill_similarity(seeker_skills: List[str], job_skills: List[str]) -> float:
        """Compute TF-IDF based skill similarity.

        This handles synonyms (e.g., "JS" matches "JavaScript") through
        the synonym expansion in the TF-IDF vectorizer.

        Args:
            seeker_skills: List of seeker's skills
            job_skills: List of job's required skills

        Returns:
            Similarity score between 0.0 and 1.0
        """
        matcher = TFIDFSkillMatcher()
        # Fit on the two documents (seeker + job)
        matcher.fit([seeker_skills, job_skills])
        return matcher.compute_similarity(seeker_skills, job_skills)

    @staticmethod
    def compute_skill_similarity_with_details(
        seeker_skills: List[str], job_skills: List[str]
    ) -> Tuple[float, List[str], List[str], List[str]]:
        """Compute skill similarity with detailed matching info.

        Returns:
            Tuple of (score, matched_skills, missing_skills, extra_skills)
        """
        # Normalize both skill sets
        seeker_normalized = {}
        for skill in seeker_skills:
            canonical = normalize_skill(skill)
            seeker_normalized[canonical] = skill  # Keep original for display

        job_normalized = {}
        for skill in job_skills:
            canonical = normalize_skill(skill)
            job_normalized[canonical] = skill

        seeker_canonicals = set(seeker_normalized.keys())
        job_canonicals = set(job_normalized.keys())

        # Compute match through synonym groups
        matched_canonicals = seeker_canonicals & job_canonicals
        missing_canonicals = job_canonicals - seeker_canonicals
        extra_canonicals = seeker_canonicals - job_canonicals

        # Also check synonym group overlap
        seeker_all_groups = set()
        for canonical in seeker_canonicals:
            group = SYNONYM_GROUPS.get(canonical, {canonical})
            seeker_all_groups.update(group)

        for canonical in list(missing_canonicals):
            group = SYNONYM_GROUPS.get(canonical, {canonical})
            if seeker_all_groups & group:
                # Synonym match found
                matched_canonicals.add(canonical)
                missing_canonicals.discard(canonical)

        # Convert back to display names
        matched_skills = [job_normalized.get(c, seeker_normalized.get(c, c)) for c in matched_canonicals]
        missing_skills = [job_normalized.get(c, c) for c in missing_canonicals]
        extra_skills = [seeker_normalized.get(c, c) for c in extra_canonicals]

        # Compute TF-IDF similarity score
        score = MLMatchingService.compute_skill_similarity(seeker_skills, job_skills)

        return score, matched_skills, missing_skills, extra_skills

    # ─── Location Similarity ──────────────────────────────────────────────

    @staticmethod
    def compute_location_similarity(
        seeker_location: Optional[str],
        job_location: Optional[str],
        work_model: Optional[str] = None,
    ) -> float:
        """Compute location match score (0.0 to 1.0).

        Args:
            seeker_location: Seeker's preferred location
            job_location: Job's location
            work_model: Job's work model ("onsite", "hybrid", "remote")

        Returns:
            Score between 0.0 and 1.0
        """
        # Remote jobs always match
        if work_model == "remote":
            return 1.0
        if work_model == "hybrid":
            return 0.8  # Hybrid still requires some proximity

        if not seeker_location or not job_location:
            return 0.5

        seeker_lower = seeker_location.lower().strip()
        job_lower = job_location.lower().strip()

        # Exact match
        if seeker_lower == job_lower:
            return 1.0

        # Partial match (same city/region)
        if seeker_lower in job_lower or job_lower in seeker_lower:
            return 0.7

        # Check for common city/state patterns
        seeker_parts = [p.strip() for p in seeker_lower.split(",")]
        job_parts = [p.strip() for p in job_lower.split(",")]

        if len(seeker_parts) > 1 and len(job_parts) > 1:
            # Same state/region
            if seeker_parts[-1] == job_parts[-1]:
                return 0.6
            # Same country (if state-like parts match)
            if len(seeker_parts) > 2 and len(job_parts) > 2:
                if seeker_parts[-1] == job_parts[-1]:
                    return 0.5

        # Check for any word overlap (e.g., "San Francisco" vs "San Jose")
        seeker_words = set(seeker_lower.split())
        job_words = set(job_lower.split())
        word_overlap = seeker_words & job_words
        if word_overlap:
            overlap_ratio = len(word_overlap) / max(len(seeker_words), len(job_words))
            if overlap_ratio >= 0.5:
                return 0.55

        return 0.3

    # ─── Salary Compatibility ─────────────────────────────────────────────

    @staticmethod
    def compute_salary_compatibility(
        seeker_salary: Optional[dict],
        job_salary: Optional[dict],
    ) -> float:
        """Compute salary match score (0.0 to 1.0).

        Args:
            seeker_salary: Dict with "min" and "max" keys for seeker's preferred salary
            job_salary: Dict with "min" and "max" keys for job's salary range

        Returns:
            Score between 0.0 and 1.0
        """
        seeker_min = seeker_salary.get("min") if seeker_salary else None
        seeker_max = seeker_salary.get("max") if seeker_salary else None
        job_min = job_salary.get("min") if job_salary else None
        job_max = job_salary.get("max") if job_salary else None

        # If either side has no salary data, neutral
        if not job_min and not job_max:
            return 0.5
        if not seeker_min and not seeker_max:
            return 0.5

        # Calculate midpoints
        job_mid = None
        if job_min and job_max:
            job_mid = (job_min + job_max) / 2
        elif job_min:
            job_mid = float(job_min)
        elif job_max:
            job_mid = float(job_max)

        seeker_mid = None
        if seeker_min and seeker_max:
            seeker_mid = (seeker_min + seeker_max) / 2
        elif seeker_min:
            seeker_mid = float(seeker_min)
        elif seeker_max:
            seeker_mid = float(seeker_max)

        if job_mid is None or seeker_mid is None:
            return 0.5

        # Check for range overlap
        if seeker_min and job_max and seeker_min <= job_max:
            return 1.0
        if seeker_max and job_min and seeker_max >= job_min:
            return 1.0

        # Calculate deviation from seeker's expectations
        deviation = abs(seeker_mid - job_mid) / seeker_mid

        if deviation <= 0.1:
            return 0.9
        elif deviation <= 0.2:
            return 0.7
        elif deviation <= 0.3:
            return 0.5
        elif deviation <= 0.5:
            return 0.3
        else:
            return 0.1

    # ─── Experience Match ─────────────────────────────────────────────────

    @staticmethod
    def compute_experience_match(
        seeker_experience: Optional[str],
        job_level: Optional[str],
    ) -> float:
        """Compute experience level match score (0.0 to 1.0).

        Args:
            seeker_experience: JSON string of seeker's experience entries
            job_level: Job's experience level string or enum

        Returns:
            Score between 0.0 and 1.0
        """
        if not job_level:
            return 0.5

        level_order = {
            "ENTRY": 1, "MID": 2, "SENIOR": 3, "LEAD": 4, "EXECUTIVE": 5,
        }

        # Get job level value
        job_level_str = job_level.value if hasattr(job_level, "value") else str(job_level)
        job_val = level_order.get(job_level_str, 0)

        # Try to infer seeker level from experience entries
        seeker_level = 0
        if seeker_experience:
            try:
                exp_list = json.loads(seeker_experience) if isinstance(seeker_experience, str) else seeker_experience
                if isinstance(exp_list, list):
                    # More experience entries suggest higher seniority
                    seeker_level = min(len(exp_list), 5)
                    # Bonus for longer tenure descriptions
                    for exp in exp_list:
                        if isinstance(exp, dict):
                            title = exp.get("title", "").lower()
                            if any(word in title for word in ["senior", "lead", "principal", "staff"]):
                                seeker_level = max(seeker_level, 3)
                            elif any(word in title for word in ["manager", "director", "vp", "head"]):
                                seeker_level = max(seeker_level, 4)
            except (json.JSONDecodeError, TypeError):
                seeker_level = 0

        if seeker_level == 0 or job_val == 0:
            return 0.5

        # Exact match is best
        if seeker_level == job_val:
            return 1.0
        # Seeker slightly overqualified - still good
        if seeker_level == job_val + 1:
            return 0.85
        # Seeker slightly underqualified - may grow into role
        if seeker_level == job_val - 1:
            return 0.6
        # Big gap
        gap = abs(seeker_level - job_val)
        if gap == 2:
            return 0.35
        return 0.2

    # ─── Recency Score ────────────────────────────────────────────────────

    @staticmethod
    def compute_recency_score(published_at: Optional[datetime]) -> float:
        """Compute recency decay score (0.0 to 1.0).

        Uses exponential decay: newer jobs get higher scores.
        Half-life is approximately 7 days.

        Args:
            published_at: When the job was published

        Returns:
            Score between 0.0 and 1.0
        """
        if not published_at:
            return 0.3

        now = datetime.now(timezone.utc)
        # Handle naive datetimes
        if published_at.tzinfo is None:
            published_at = published_at.replace(tzinfo=timezone.utc)

        days_since_publish = (now - published_at).total_seconds() / 86400

        if days_since_publish <= 0:
            return 1.0

        # Exponential decay with 7-day half-life
        half_life = 7.0
        score = math.exp(-0.693 * days_since_publish / half_life)

        # Floor at 0.1 for very old jobs
        return max(0.1, min(1.0, score))

    # ─── Overall Score Calculation ────────────────────────────────────────

    @staticmethod
    def _calculate_overall_score(
        skill_score: float,
        location_score: float,
        salary_score: float,
        experience_score: float,
        recency_score: float,
    ) -> float:
        """Calculate weighted overall match score."""
        w = MLMatchingService.WEIGHTS
        return (
            skill_score * w["skill_match"]
            + location_score * w["location_match"]
            + salary_score * w["salary_match"]
            + experience_score * w["experience_match"]
            + recency_score * w["recency_bonus"]
        )

    # ─── Main Matching Pipeline ───────────────────────────────────────────

    @staticmethod
    async def get_matched_jobs(
        db: AsyncSession,
        seeker_id: int,
        page: int = 1,
        page_size: int = 20,
    ) -> Tuple[List[dict], int]:
        """Full ML matching pipeline for a job seeker.

        Uses TF-IDF skill matching with synonym expansion for significantly
        better semantic matching than the rule-based approach.

        Args:
            db: Database session
            seeker_id: The job seeker's user ID
            page: Page number (1-based)
            page_size: Results per page

        Returns:
            Tuple of (matched_jobs_list, total_count)
        """
        # Check cache first
        cache_key = f"ml_matches:{seeker_id}:{page}:{page_size}"
        cached = await CacheService.get(cache_key)
        if cached is not None:
            return cached["items"], cached["total"]

        # Get seeker profile
        profile_result = await db.execute(
            select(JobSeekerProfile).where(JobSeekerProfile.user_id == seeker_id)
        )
        profile = profile_result.scalar_one_or_none()
        if not profile:
            raise NotFoundError(message="Job seeker profile not found")

        # Parse seeker data
        seeker_skills = MLMatchingService._parse_json_field(profile.skills)
        seeker_location = profile.location
        seeker_salary = {
            "min": profile.preferred_salary_min,
            "max": profile.preferred_salary_max,
        }
        seeker_experience = profile.experience

        # Get jobs seeker already applied to
        applied_result = await db.execute(
            select(Application.job_id).where(Application.seeker_id == seeker_id)
        )
        applied_job_ids = {row[0] for row in applied_result.all()}

        # Get all published jobs
        jobs_result = await db.execute(
            select(Job).where(Job.status == JobStatus.PUBLISHED)
        )
        jobs = list(jobs_result.scalars().all())

        # Build TF-IDF matcher with all job skill sets as corpus
        all_job_skills = []
        for job in jobs:
            job_skills = MLMatchingService._parse_json_field(job.required_skills)
            all_job_skills.append(job_skills)

        matcher = TFIDFSkillMatcher()
        matcher.fit(all_job_skills + [seeker_skills])

        # Score each job
        scored_jobs = []
        for job in jobs:
            job_skills = MLMatchingService._parse_json_field(job.required_skills)

            # TF-IDF skill similarity
            skill_score = matcher.compute_similarity(seeker_skills, job_skills)

            location_score = MLMatchingService.compute_location_similarity(
                seeker_location,
                job.location,
                job.work_model.value if job.work_model and hasattr(job.work_model, "value") else None,
            )

            salary_score = MLMatchingService.compute_salary_compatibility(
                seeker_salary,
                {"min": job.salary_min, "max": job.salary_max},
            )

            experience_score = MLMatchingService.compute_experience_match(
                seeker_experience, job.experience_level,
            )

            recency_score = MLMatchingService.compute_recency_score(job.published_at)

            overall_score = MLMatchingService._calculate_overall_score(
                skill_score, location_score, salary_score,
                experience_score, recency_score,
            )

            scored_jobs.append((job, overall_score, {
                "skill_score": round(skill_score, 3),
                "location_score": round(location_score, 3),
                "salary_score": round(salary_score, 3),
                "experience_score": round(experience_score, 3),
                "recency_score": round(recency_score, 3),
            }))

        # Sort by score descending
        scored_jobs.sort(key=lambda x: x[1], reverse=True)

        total = len(scored_jobs)
        offset = (page - 1) * page_size
        paginated = scored_jobs[offset:offset + page_size]

        # Build response with employer info
        items = []
        for job, score, breakdown in paginated:
            emp_result = await db.execute(
                select(EmployerProfile).where(EmployerProfile.user_id == job.employer_id)
            )
            emp = emp_result.scalar_one_or_none()

            items.append({
                "id": job.id,
                "employer_id": job.employer_id,
                "title": job.title,
                "description": job.description[:200] + "..." if len(job.description) > 200 else job.description,
                "location": job.location,
                "employment_type": job.employment_type.value if hasattr(job.employment_type, "value") else job.employment_type,
                "experience_level": job.experience_level.value if job.experience_level and hasattr(job.experience_level, "value") else job.experience_level,
                "salary_min": job.salary_min,
                "salary_max": job.salary_max,
                "salary_currency": job.salary_currency,
                "remote_flag": job.remote_flag,
                "work_model": job.work_model.value if hasattr(job.work_model, "value") else job.work_model,
                "required_skills": MLMatchingService._parse_json_field(job.required_skills),
                "company_name": emp.company_name if emp else None,
                "company_logo_url": emp.logo_url if emp else None,
                "match_score": round(score, 3),
                "match_breakdown": breakdown,
                "already_applied": job.id in applied_job_ids,
                "published_at": job.published_at.isoformat() if job.published_at else None,
            })

        # Cache the result
        cache_data = {"items": items, "total": total}
        await CacheService.set(cache_key, cache_data, ttl=settings.CACHE_TTL_JOBS)

        return items, total

    @staticmethod
    async def get_job_fit(
        db: AsyncSession,
        seeker_id: int,
        job_id: int,
    ) -> dict:
        """Per-job fit with detailed breakdown using ML scoring.

        Args:
            db: Database session
            seeker_id: The job seeker's user ID
            job_id: The job ID to evaluate

        Returns:
            Detailed fit analysis dictionary
        """
        # Check cache
        cache_key = f"ml_matches:{seeker_id}:fit:{job_id}"
        cached = await CacheService.get(cache_key)
        if cached is not None:
            return cached

        profile_result = await db.execute(
            select(JobSeekerProfile).where(JobSeekerProfile.user_id == seeker_id)
        )
        profile = profile_result.scalar_one_or_none()
        if not profile:
            raise NotFoundError(message="Job seeker profile not found")

        job_result = await db.execute(
            select(Job).where(Job.id == job_id)
        )
        job = job_result.scalar_one_or_none()
        if not job:
            raise NotFoundError(message="Job not found")

        seeker_skills = MLMatchingService._parse_json_field(profile.skills)
        job_skills = MLMatchingService._parse_json_field(job.required_skills)

        # Compute detailed skill match with synonym awareness
        skill_score, matched_skills, missing_skills, extra_skills = (
            MLMatchingService.compute_skill_similarity_with_details(seeker_skills, job_skills)
        )

        location_score = MLMatchingService.compute_location_similarity(
            profile.location,
            job.location,
            job.work_model.value if job.work_model and hasattr(job.work_model, "value") else None,
        )

        salary_score = MLMatchingService.compute_salary_compatibility(
            {"min": profile.preferred_salary_min, "max": profile.preferred_salary_max},
            {"min": job.salary_min, "max": job.salary_max},
        )

        experience_score = MLMatchingService.compute_experience_match(
            profile.experience, job.experience_level,
        )

        recency_score = MLMatchingService.compute_recency_score(job.published_at)

        overall_score = MLMatchingService._calculate_overall_score(
            skill_score, location_score, salary_score,
            experience_score, recency_score,
        )

        # Determine fit level
        if overall_score >= 0.8:
            fit_level = "excellent"
        elif overall_score >= 0.6:
            fit_level = "good"
        elif overall_score >= 0.4:
            fit_level = "fair"
        else:
            fit_level = "poor"

        # Generate recommendations
        recommendations = MLMatchingService._generate_fit_recommendations(
            skill_score=skill_score,
            location_score=location_score,
            salary_score=salary_score,
            missing_skills=missing_skills,
            seeker_skills=seeker_skills,
        )

        result = {
            "job_id": job.id,
            "job_title": job.title,
            "seeker_id": seeker_id,
            "overall_score": round(overall_score, 3),
            "fit_level": fit_level,
            "matching_method": "ml_tfidf",
            "breakdown": {
                "skill_match": {
                    "score": round(skill_score, 3),
                    "weight": MLMatchingService.WEIGHTS["skill_match"],
                    "weighted_score": round(skill_score * MLMatchingService.WEIGHTS["skill_match"], 3),
                    "matched_skills": matched_skills,
                    "missing_skills": missing_skills,
                    "extra_skills": extra_skills[:10],
                    "total_required": len(job_skills),
                    "total_matched": len(matched_skills),
                    "synonym_matches": [
                        s for s in matched_skills
                        if normalize_skill(s) != s.lower().strip()
                    ],
                },
                "location_match": {
                    "score": round(location_score, 3),
                    "weight": MLMatchingService.WEIGHTS["location_match"],
                    "weighted_score": round(location_score * MLMatchingService.WEIGHTS["location_match"], 3),
                    "seeker_location": profile.location,
                    "job_location": job.location,
                    "work_model": job.work_model.value if job.work_model and hasattr(job.work_model, "value") else None,
                },
                "salary_match": {
                    "score": round(salary_score, 3),
                    "weight": MLMatchingService.WEIGHTS["salary_match"],
                    "weighted_score": round(salary_score * MLMatchingService.WEIGHTS["salary_match"], 3),
                    "seeker_range": {
                        "min": profile.preferred_salary_min,
                        "max": profile.preferred_salary_max,
                    },
                    "job_range": {
                        "min": job.salary_min,
                        "max": job.salary_max,
                        "currency": job.salary_currency,
                    },
                },
                "experience_match": {
                    "score": round(experience_score, 3),
                    "weight": MLMatchingService.WEIGHTS["experience_match"],
                    "weighted_score": round(experience_score * MLMatchingService.WEIGHTS["experience_match"], 3),
                    "job_level": job.experience_level.value if job.experience_level and hasattr(job.experience_level, "value") else None,
                },
                "recency_bonus": {
                    "score": round(recency_score, 3),
                    "weight": MLMatchingService.WEIGHTS["recency_bonus"],
                    "weighted_score": round(recency_score * MLMatchingService.WEIGHTS["recency_bonus"], 3),
                    "published_at": job.published_at.isoformat() if job.published_at else None,
                },
            },
            "recommendations": recommendations,
        }

        # Cache result
        await CacheService.set(cache_key, result, ttl=settings.CACHE_TTL_JOBS)

        return result

    @staticmethod
    async def get_match_insights(db: AsyncSession, seeker_id: int) -> dict:
        """Get profile insights and recommendations using ML analysis.

        Args:
            db: Database session
            seeker_id: The job seeker's user ID

        Returns:
            Insights dictionary with skill analysis, salary benchmarks, etc.
        """
        # Check cache
        cache_key = f"ml_matches:{seeker_id}:insights"
        cached = await CacheService.get(cache_key)
        if cached is not None:
            return cached

        profile_result = await db.execute(
            select(JobSeekerProfile).where(JobSeekerProfile.user_id == seeker_id)
        )
        profile = profile_result.scalar_one_or_none()
        if not profile:
            raise NotFoundError(message="Job seeker profile not found")

        seeker_skills = MLMatchingService._parse_json_field(profile.skills)
        seeker_salary_min = profile.preferred_salary_min
        seeker_salary_max = profile.preferred_salary_max

        # Get all published jobs
        jobs_result = await db.execute(
            select(Job).where(Job.status == JobStatus.PUBLISHED)
        )
        jobs = list(jobs_result.scalars().all())

        # ─── Skill Demand Analysis (with synonym normalization) ───────────
        skill_demand: Dict[str, int] = {}
        skill_original_names: Dict[str, str] = {}  # canonical -> most common original form
        for job in jobs:
            job_skills = MLMatchingService._parse_json_field(job.required_skills)
            for skill in job_skills:
                canonical = normalize_skill(skill)
                skill_demand[canonical] = skill_demand.get(canonical, 0) + 1
                # Track the most common original form for display
                if canonical not in skill_original_names:
                    skill_original_names[canonical] = skill
                # Prefer the longer/more formal name
                if len(skill) > len(skill_original_names[canonical]):
                    skill_original_names[canonical] = skill

        top_skills = sorted(skill_demand.items(), key=lambda x: x[1], reverse=True)[:20]

        # Seeker's skills normalized
        seeker_canonical = {normalize_skill(s) for s in seeker_skills} if seeker_skills else set()

        # Skills the seeker has that are in demand (with synonym awareness)
        matching_skills = []
        for canonical, count in top_skills:
            if canonical in seeker_canonical:
                matching_skills.append({
                    "skill": skill_original_names.get(canonical, canonical),
                    "canonical": canonical,
                    "demand_count": count,
                })

        # Skills in demand that the seeker lacks (with synonym awareness)
        missing_skills = []
        for canonical, count in top_skills:
            if canonical not in seeker_canonical:
                missing_skills.append({
                    "skill": skill_original_names.get(canonical, canonical),
                    "canonical": canonical,
                    "demand_count": count,
                })

        # ─── Salary Benchmarking ──────────────────────────────────────────
        salary_ranges = {
            "entry": {"min": 0, "max": 0, "count": 0},
            "mid": {"min": 0, "max": 0, "count": 0},
            "senior": {"min": 0, "max": 0, "count": 0},
            "lead": {"min": 0, "max": 0, "count": 0},
        }
        for job in jobs:
            if job.salary_min and job.salary_max:
                level = job.experience_level.value if job.experience_level and hasattr(job.experience_level, "value") else None
                level_key = level.lower() if level and level.lower() in salary_ranges else "mid"
                if level_key not in salary_ranges:
                    level_key = "mid"
                r = salary_ranges[level_key]
                if r["count"] == 0:
                    r["min"] = job.salary_min
                    r["max"] = job.salary_max
                else:
                    r["min"] = min(r["min"], job.salary_min)
                    r["max"] = max(r["max"], job.salary_max)
                r["count"] += 1

        # ─── Profile Match Percentage ─────────────────────────────────────
        good_fit_count = 0
        for job in jobs:
            job_skills = MLMatchingService._parse_json_field(job.required_skills)
            skill_score = MLMatchingService.compute_skill_similarity(seeker_skills, job_skills)
            if skill_score >= 0.3:  # TF-IDF threshold is lower due to synonym matching
                good_fit_count += 1

        total_jobs = len(jobs)
        profile_match_pct = round((good_fit_count / total_jobs) * 100) if total_jobs > 0 else 0

        # ─── Synonym-Aware Skill Clusters ─────────────────────────────────
        skill_clusters = {}
        for canonical, count in skill_demand.items():
            group = SYNONYM_GROUPS.get(canonical, {canonical})
            representative = skill_original_names.get(canonical, canonical)
            aliases = sorted(group - {canonical})
            if aliases:
                skill_clusters[representative] = {
                    "canonical": canonical,
                    "aliases": aliases,
                    "demand_count": count,
                }

        result = {
            "top_skills_in_demand": [
                {
                    "skill": skill_original_names.get(skill, skill),
                    "canonical": skill,
                    "demand_count": count,
                }
                for skill, count in top_skills
            ],
            "matching_skills": matching_skills,
            "missing_skills": missing_skills[:10],
            "salary_ranges": salary_ranges,
            "your_salary_range": {
                "min": seeker_salary_min,
                "max": seeker_salary_max,
            },
            "profile_match_percentage": profile_match_pct,
            "total_jobs_analyzed": total_jobs,
            "good_fit_jobs": good_fit_count,
            "matching_method": "ml_tfidf",
            "skill_clusters": dict(list(skill_clusters.items())[:15]),
            "synonym_examples": {
                "seeker_skill_examples": [
                    {"original": s, "normalized": normalize_skill(s)}
                    for s in (seeker_skills or [])[:5]
                ],
            },
        }

        # Cache insights
        await CacheService.set(cache_key, result, ttl=settings.CACHE_TTL_PROFILES)

        return result

    @staticmethod
    def _generate_fit_recommendations(
        skill_score: float,
        location_score: float,
        salary_score: float,
        missing_skills: List[str],
        seeker_skills: List[str],
    ) -> List[str]:
        """Generate actionable recommendations based on fit analysis."""
        recommendations = []

        if skill_score < 0.3 and missing_skills:
            top_missing = missing_skills[:3]
            recommendations.append(
                f"Consider developing these in-demand skills: {', '.join(top_missing)}"
            )
        elif skill_score < 0.6 and missing_skills:
            recommendations.append(
                f"Adding these skills would improve your match: {', '.join(missing_skills[:3])}"
            )
        else:
            recommendations.append("Your skills are a strong match for this position")

        if location_score < 0.5:
            recommendations.append(
                "This position requires relocation or is not remote-friendly for your location"
            )
        elif location_score < 0.8:
            recommendations.append(
                "The location is a partial match — consider if the commute or relocation works for you"
            )

        if salary_score < 0.5:
            recommendations.append(
                "The salary range may be below your expectations — consider negotiating"
            )

        if len(seeker_skills) < 5:
            recommendations.append(
                "Add more skills to your profile (aim for 5+) for better matching accuracy"
            )

        # Skill synonym hints
        seeker_canonical = {normalize_skill(s) for s in seeker_skills}
        synonym_hints = []
        for skill in seeker_skills:
            canonical = normalize_skill(skill)
            group = SYNONYM_GROUPS.get(canonical, set())
            aliases = group - {skill.lower().strip(), canonical}
            if aliases:
                synonym_hints.append(f"{skill} (also matches: {', '.join(sorted(aliases)[:3])})")

        if synonym_hints:
            recommendations.append(
                f"Skill synonym matching active: {synonym_hints[0]}"
                + (f" and {len(synonym_hints) - 1} more" if len(synonym_hints) > 1 else "")
            )

        return recommendations
