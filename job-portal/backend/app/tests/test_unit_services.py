"""Unit tests for Phase 1 services"""

import pytest

from app.services.company_review_service import CompanyReviewService
from app.services.salary_service import SalaryService
from app.services.recommendation_service import RecommendationService
from app.services.newsletter_service import NewsletterService
from app.services.stats_service import StatsService


class TestCompanyReviewServiceUnit:
    def test_service_class_exists(self):
        """CompanyReviewService class exists"""
        assert CompanyReviewService is not None

    def test_has_create_review_method(self):
        """CompanyReviewService has create_review method"""
        assert hasattr(CompanyReviewService, "create_review")
        assert callable(getattr(CompanyReviewService, "create_review"))

    def test_has_get_reviews_by_company_method(self):
        """CompanyReviewService has get_reviews_by_company method"""
        assert hasattr(CompanyReviewService, "get_reviews_by_company")
        assert callable(getattr(CompanyReviewService, "get_reviews_by_company"))

    def test_has_get_review_summary_method(self):
        """CompanyReviewService has get_company_review_summary method"""
        assert hasattr(CompanyReviewService, "get_company_review_summary")
        assert callable(getattr(CompanyReviewService, "get_company_review_summary"))

    def test_has_update_review_method(self):
        """CompanyReviewService has update_review method"""
        assert hasattr(CompanyReviewService, "update_review")
        assert callable(getattr(CompanyReviewService, "update_review"))

    def test_has_delete_review_method(self):
        """CompanyReviewService has delete_review method"""
        assert hasattr(CompanyReviewService, "delete_review")
        assert callable(getattr(CompanyReviewService, "delete_review"))

    def test_has_get_review_detail_method(self):
        """CompanyReviewService has get_review_detail method"""
        assert hasattr(CompanyReviewService, "get_review_detail")
        assert callable(getattr(CompanyReviewService, "get_review_detail"))

    def test_has_get_review_by_id_method(self):
        """CompanyReviewService has get_review_by_id method"""
        assert hasattr(CompanyReviewService, "get_review_by_id")
        assert callable(getattr(CompanyReviewService, "get_review_by_id"))

    def test_has_get_average_rating_method(self):
        """CompanyReviewService has get_average_rating method"""
        assert hasattr(CompanyReviewService, "get_average_rating")
        assert callable(getattr(CompanyReviewService, "get_average_rating"))


class TestSalaryServiceUnit:
    def test_service_class_exists(self):
        """SalaryService class exists"""
        assert SalaryService is not None

    def test_has_get_insights_method(self):
        """SalaryService has get_salary_insights method"""
        assert hasattr(SalaryService, "get_salary_insights")
        assert callable(getattr(SalaryService, "get_salary_insights"))

    def test_has_compare_salaries_method(self):
        """SalaryService has compare_salaries method"""
        assert hasattr(SalaryService, "compare_salaries")
        assert callable(getattr(SalaryService, "compare_salaries"))

    def test_has_compute_stats_method(self):
        """SalaryService has _compute_stats static method"""
        assert hasattr(SalaryService, "_compute_stats")
        assert callable(getattr(SalaryService, "_compute_stats"))

    def test_compute_stats_empty_list(self):
        """_compute_stats returns correct structure for empty list"""
        result = SalaryService._compute_stats([])
        assert result["count"] == 0
        assert result["min"] is None
        assert result["max"] is None
        assert result["median"] is None
        assert result["average"] is None
        assert result["p25"] is None
        assert result["p75"] is None

    def test_compute_stats_single_value(self):
        """_compute_stats works with a single salary value"""
        result = SalaryService._compute_stats([100000])
        assert result["count"] == 1
        assert result["min"] == 100000
        assert result["max"] == 100000
        assert result["median"] == 100000
        assert result["average"] == 100000
        assert result["p25"] == 100000
        assert result["p75"] == 100000

    def test_compute_stats_multiple_values(self):
        """_compute_stats computes correct statistics for multiple values"""
        values = [80000, 100000, 120000, 140000, 160000]
        result = SalaryService._compute_stats(values)
        assert result["count"] == 5
        assert result["min"] == 80000
        assert result["max"] == 160000
        assert result["average"] == 120000
        assert result["median"] == 120000

    def test_compute_stats_even_count(self):
        """_compute_stats handles even number of values"""
        values = [80000, 100000, 120000, 140000]
        result = SalaryService._compute_stats(values)
        assert result["count"] == 4
        assert result["min"] == 80000
        assert result["max"] == 140000


class TestRecommendationServiceUnit:
    def test_service_class_exists(self):
        """RecommendationService class exists"""
        assert RecommendationService is not None

    def test_has_get_recommendations_method(self):
        """RecommendationService has get_recommendations method"""
        assert hasattr(RecommendationService, "get_recommendations")
        assert callable(getattr(RecommendationService, "get_recommendations"))

    def test_has_get_trending_jobs_method(self):
        """RecommendationService has get_trending_jobs method"""
        assert hasattr(RecommendationService, "get_trending_jobs")
        assert callable(getattr(RecommendationService, "get_trending_jobs"))

    def test_has_skill_match_score_method(self):
        """RecommendationService has _skill_match_score method"""
        assert hasattr(RecommendationService, "_skill_match_score")
        assert callable(getattr(RecommendationService, "_skill_match_score"))

    def test_skill_match_score_perfect_match(self):
        """_skill_match_score returns 1.0 for perfect skill match"""
        score = RecommendationService._skill_match_score(
            ["python", "fastapi"], ["python", "fastapi"]
        )
        assert score == 1.0

    def test_skill_match_score_no_match(self):
        """_skill_match_score returns 0.0 for no skill overlap"""
        score = RecommendationService._skill_match_score(
            ["java", "spring"], ["python", "fastapi"]
        )
        assert score == 0.0

    def test_skill_match_score_partial_match(self):
        """_skill_match_score returns partial score for partial overlap"""
        score = RecommendationService._skill_match_score(
            ["python", "fastapi", "docker"], ["python", "fastapi"]
        )
        assert score == 1.0  # All required skills matched

    def test_skill_match_score_empty_seeker_skills(self):
        """_skill_match_score returns 0.0 when seeker has no skills"""
        score = RecommendationService._skill_match_score(
            [], ["python", "fastapi"]
        )
        assert score == 0.0

    def test_skill_match_score_empty_job_skills(self):
        """_skill_match_score returns neutral score when job has no required skills"""
        score = RecommendationService._skill_match_score(
            ["python"], []
        )
        assert score == 0.5

    def test_has_location_match_score_method(self):
        """RecommendationService has _location_match_score method"""
        assert hasattr(RecommendationService, "_location_match_score")
        assert callable(getattr(RecommendationService, "_location_match_score"))

    def test_location_match_score_remote(self):
        """_location_match_score returns 1.0 for remote jobs"""
        score = RecommendationService._location_match_score(
            "New York", "San Francisco", remote_flag=True
        )
        assert score == 1.0

    def test_location_match_score_exact_match(self):
        """_location_match_score returns 1.0 for exact location match"""
        score = RecommendationService._location_match_score(
            "San Francisco", "San Francisco", remote_flag=False
        )
        assert score == 1.0

    def test_location_match_score_no_location(self):
        """_location_match_score returns 0.5 when location is missing"""
        score = RecommendationService._location_match_score(
            None, "San Francisco", remote_flag=False
        )
        assert score == 0.5

    def test_has_experience_match_score_method(self):
        """RecommendationService has _experience_match_score method"""
        assert hasattr(RecommendationService, "_experience_match_score")
        assert callable(getattr(RecommendationService, "_experience_match_score"))

    def test_experience_match_score_exact(self):
        """_experience_match_score returns 1.0 for exact level match"""
        score = RecommendationService._experience_match_score("SENIOR", "SENIOR")
        assert score == 1.0

    def test_experience_match_score_none(self):
        """_experience_match_score returns 0.5 for missing level"""
        score = RecommendationService._experience_match_score(None, "SENIOR")
        assert score == 0.5


class TestNewsletterServiceUnit:
    def test_service_class_exists(self):
        """NewsletterService class exists"""
        assert NewsletterService is not None

    def test_has_subscribe_method(self):
        """NewsletterService has subscribe method"""
        assert hasattr(NewsletterService, "subscribe")
        assert callable(getattr(NewsletterService, "subscribe"))

    def test_has_unsubscribe_method(self):
        """NewsletterService has unsubscribe method"""
        assert hasattr(NewsletterService, "unsubscribe")
        assert callable(getattr(NewsletterService, "unsubscribe"))

    def test_has_get_all_subscribers_method(self):
        """NewsletterService has get_all_subscribers method"""
        assert hasattr(NewsletterService, "get_all_subscribers")
        assert callable(getattr(NewsletterService, "get_all_subscribers"))


class TestStatsServiceUnit:
    def test_service_class_exists(self):
        """StatsService class exists"""
        assert StatsService is not None

    def test_has_get_platform_stats_method(self):
        """StatsService has get_platform_stats method"""
        assert hasattr(StatsService, "get_platform_stats")
        assert callable(getattr(StatsService, "get_platform_stats"))
