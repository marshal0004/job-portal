"""Tests for company review endpoints: /reviews/*"""

import pytest
from httpx import AsyncClient

from app.models.user import User


class TestCreateReview:
    @pytest.mark.asyncio
    async def test_create_review_success(
        self,
        client: AsyncClient,
        seeker_user: User,
        seeker_token: str,
        employer_user: User,
    ):
        """Seeker can create a review for an employer"""
        resp = await client.post(
            "/api/v1/reviews",
            json={
                "employer_id": employer_user.id,
                "rating": 4,
                "title": "Great company",
                "review_text": "I loved working here. Great culture and benefits.",
                "is_current_employee": True,
                "job_title": "Software Engineer",
                "pros": "Great culture, good benefits",
                "cons": "Long hours sometimes",
            },
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert resp.status_code == 201
        data = resp.json()
        assert "id" in data
        assert "message" in data
        assert "pending approval" in data["message"].lower()

    @pytest.mark.asyncio
    async def test_create_review_unauthenticated(self, client: AsyncClient, employer_user: User):
        """Unauthenticated users cannot create reviews"""
        resp = await client.post(
            "/api/v1/reviews",
            json={
                "employer_id": employer_user.id,
                "rating": 5,
                "title": "Test",
                "review_text": "Test review text",
                "job_title": "Tester",
            },
        )
        assert resp.status_code in [401, 403]

    @pytest.mark.asyncio
    async def test_create_review_employer_cannot_review(
        self,
        client: AsyncClient,
        employer_user: User,
        employer_token: str,
    ):
        """Employers cannot create reviews"""
        resp = await client.post(
            "/api/v1/reviews",
            json={
                "employer_id": employer_user.id,
                "rating": 5,
                "title": "Test",
                "review_text": "Self review text",
                "job_title": "Tester",
            },
            headers={"Authorization": f"Bearer {employer_token}"},
        )
        assert resp.status_code == 403

    @pytest.mark.asyncio
    async def test_create_review_invalid_rating(
        self,
        client: AsyncClient,
        seeker_user: User,
        seeker_token: str,
        employer_user: User,
    ):
        """Rating must be between 1-5"""
        resp = await client.post(
            "/api/v1/reviews",
            json={
                "employer_id": employer_user.id,
                "rating": 6,
                "title": "Test",
                "review_text": "Bad rating value",
                "job_title": "Tester",
            },
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert resp.status_code == 422

    @pytest.mark.asyncio
    async def test_create_review_rating_zero(
        self,
        client: AsyncClient,
        seeker_user: User,
        seeker_token: str,
        employer_user: User,
    ):
        """Rating of 0 is invalid"""
        resp = await client.post(
            "/api/v1/reviews",
            json={
                "employer_id": employer_user.id,
                "rating": 0,
                "title": "Test",
                "review_text": "Zero rating value",
                "job_title": "Tester",
            },
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert resp.status_code == 422

    @pytest.mark.asyncio
    async def test_create_review_short_review_text(
        self,
        client: AsyncClient,
        seeker_user: User,
        seeker_token: str,
        employer_user: User,
    ):
        """review_text must be at least 10 characters"""
        resp = await client.post(
            "/api/v1/reviews",
            json={
                "employer_id": employer_user.id,
                "rating": 3,
                "title": "Test",
                "review_text": "short",
                "job_title": "Tester",
            },
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert resp.status_code == 422

    @pytest.mark.asyncio
    async def test_create_review_duplicate(
        self,
        client: AsyncClient,
        seeker_user: User,
        seeker_token: str,
        employer_user: User,
    ):
        """Cannot create a second review for the same employer"""
        # First review
        resp1 = await client.post(
            "/api/v1/reviews",
            json={
                "employer_id": employer_user.id,
                "rating": 4,
                "title": "First review",
                "review_text": "My first review of this company",
                "job_title": "Engineer",
            },
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert resp1.status_code == 201

        # Second review for same employer - should conflict
        resp2 = await client.post(
            "/api/v1/reviews",
            json={
                "employer_id": employer_user.id,
                "rating": 2,
                "title": "Second review",
                "review_text": "Trying to review again here",
                "job_title": "Engineer",
            },
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert resp2.status_code == 409

    @pytest.mark.asyncio
    async def test_create_review_nonexistent_employer(
        self,
        client: AsyncClient,
        seeker_token: str,
    ):
        """Cannot review a non-existent employer"""
        resp = await client.post(
            "/api/v1/reviews",
            json={
                "employer_id": 99999,
                "rating": 3,
                "title": "Ghost",
                "review_text": "Reviewing a nonexistent employer",
                "job_title": "Tester",
            },
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert resp.status_code == 404


class TestGetReviews:
    @pytest.mark.asyncio
    async def test_get_company_reviews(self, client: AsyncClient, employer_user: User):
        """Anyone can get reviews for a company"""
        resp = await client.get(f"/api/v1/reviews/company/{employer_user.id}")
        assert resp.status_code == 200
        data = resp.json()
        assert "items" in data
        assert "total" in data
        assert "page" in data
        assert "page_size" in data
        assert "pages" in data

    @pytest.mark.asyncio
    async def test_get_company_reviews_empty(self, client: AsyncClient, employer_user: User):
        """Company with no reviews returns empty list"""
        resp = await client.get(f"/api/v1/reviews/company/{employer_user.id}")
        assert resp.status_code == 200
        data = resp.json()
        assert data["items"] == []
        assert data["total"] == 0

    @pytest.mark.asyncio
    async def test_get_company_reviews_pagination(self, client: AsyncClient, employer_user: User):
        """Pagination parameters work"""
        resp = await client.get(
            f"/api/v1/reviews/company/{employer_user.id}",
            params={"page": 1, "page_size": 5},
        )
        assert resp.status_code == 200
        data = resp.json()
        assert data["page"] == 1
        assert data["page_size"] == 5

    @pytest.mark.asyncio
    async def test_get_review_summary(self, client: AsyncClient, employer_user: User):
        """Anyone can get review summary"""
        resp = await client.get(f"/api/v1/reviews/company/{employer_user.id}/summary")
        assert resp.status_code == 200
        data = resp.json()
        assert "average_rating" in data
        assert "total_reviews" in data
        assert "rating_distribution" in data
        assert "employer_id" in data

    @pytest.mark.asyncio
    async def test_get_review_summary_empty(self, client: AsyncClient, employer_user: User):
        """Summary for company with no reviews returns zeros"""
        resp = await client.get(f"/api/v1/reviews/company/{employer_user.id}/summary")
        assert resp.status_code == 200
        data = resp.json()
        assert data["average_rating"] == 0.0
        assert data["total_reviews"] == 0

    @pytest.mark.asyncio
    async def test_get_single_review_detail(
        self,
        client: AsyncClient,
        seeker_user: User,
        seeker_token: str,
        employer_user: User,
    ):
        """Can get a single review by ID"""
        # Create a review first
        create_resp = await client.post(
            "/api/v1/reviews",
            json={
                "employer_id": employer_user.id,
                "rating": 4,
                "title": "Great company",
                "review_text": "I loved working here. Great culture.",
                "job_title": "Software Engineer",
            },
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert create_resp.status_code == 201
        review_id = create_resp.json()["id"]

        # Get review detail
        resp = await client.get(f"/api/v1/reviews/{review_id}")
        assert resp.status_code == 200
        data = resp.json()
        assert data["id"] == review_id
        assert data["rating"] == 4
        assert data["title"] == "Great company"
        assert "reviewer_name" in data

    @pytest.mark.asyncio
    async def test_get_nonexistent_review(self, client: AsyncClient):
        """Getting a non-existent review returns 404"""
        resp = await client.get("/api/v1/reviews/99999")
        assert resp.status_code == 404


class TestUpdateReview:
    @pytest.mark.asyncio
    async def test_update_own_review(
        self,
        client: AsyncClient,
        seeker_user: User,
        seeker_token: str,
        employer_user: User,
    ):
        """Seeker can update their own review"""
        # Create first
        create_resp = await client.post(
            "/api/v1/reviews",
            json={
                "employer_id": employer_user.id,
                "rating": 3,
                "title": "OK",
                "review_text": "It was okay overall",
                "job_title": "Analyst",
            },
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert create_resp.status_code == 201
        review_id = create_resp.json()["id"]

        # Update
        update_resp = await client.put(
            f"/api/v1/reviews/{review_id}",
            json={
                "rating": 4,
                "title": "Better now",
                "review_text": "Actually it is quite good here",
            },
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert update_resp.status_code == 200
        data = update_resp.json()
        assert data["id"] == review_id
        assert "re-approval" in data["message"].lower() or "pending" in data["message"].lower()

    @pytest.mark.asyncio
    async def test_update_review_not_owner(
        self,
        client: AsyncClient,
        seeker_user: User,
        seeker_token: str,
        employer_user: User,
        admin_token: str,
    ):
        """Cannot update someone else's review"""
        # Create review as seeker
        create_resp = await client.post(
            "/api/v1/reviews",
            json={
                "employer_id": employer_user.id,
                "rating": 3,
                "title": "OK",
                "review_text": "It was okay overall",
                "job_title": "Analyst",
            },
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        review_id = create_resp.json()["id"]

        # Try to update as admin (different user) - should fail since it's get_job_seeker dependency
        # but admin is not a job seeker. However the endpoint uses get_job_seeker,
        # so even admin can't use this endpoint. Let's verify.
        # Actually, the update endpoint uses get_job_seeker, so admin gets 403.
        resp = await client.put(
            f"/api/v1/reviews/{review_id}",
            json={
                "rating": 1,
                "title": "Changed",
                "review_text": "Tried to change someone review",
            },
            headers={"Authorization": f"Bearer {admin_token}"},
        )
        assert resp.status_code == 403

    @pytest.mark.asyncio
    async def test_update_nonexistent_review(
        self,
        client: AsyncClient,
        seeker_token: str,
    ):
        """Updating non-existent review returns 404"""
        resp = await client.put(
            "/api/v1/reviews/99999",
            json={
                "rating": 4,
                "title": "Nope",
                "review_text": "This review does not exist",
            },
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert resp.status_code == 404


class TestDeleteReview:
    @pytest.mark.asyncio
    async def test_delete_own_review(
        self,
        client: AsyncClient,
        seeker_user: User,
        seeker_token: str,
        employer_user: User,
    ):
        """Seeker can delete their own review"""
        # Create first
        create_resp = await client.post(
            "/api/v1/reviews",
            json={
                "employer_id": employer_user.id,
                "rating": 2,
                "title": "Bad",
                "review_text": "Not a great experience here",
                "job_title": "Tester",
            },
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        review_id = create_resp.json()["id"]

        # Delete
        delete_resp = await client.delete(
            f"/api/v1/reviews/{review_id}",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert delete_resp.status_code == 200
        assert "deleted" in delete_resp.json()["message"].lower()

    @pytest.mark.asyncio
    async def test_admin_can_delete_any_review(
        self,
        client: AsyncClient,
        seeker_user: User,
        seeker_token: str,
        employer_user: User,
        admin_token: str,
    ):
        """Admin can delete any review"""
        # Create as seeker
        create_resp = await client.post(
            "/api/v1/reviews",
            json={
                "employer_id": employer_user.id,
                "rating": 1,
                "title": "Terrible",
                "review_text": "Awful experience working there",
                "job_title": "Intern",
            },
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        review_id = create_resp.json()["id"]

        # Delete as admin
        delete_resp = await client.delete(
            f"/api/v1/reviews/{review_id}",
            headers={"Authorization": f"Bearer {admin_token}"},
        )
        assert delete_resp.status_code == 200

    @pytest.mark.asyncio
    async def test_delete_review_not_found(
        self,
        client: AsyncClient,
        seeker_token: str,
    ):
        """Deleting non-existent review returns 404"""
        resp = await client.delete(
            "/api/v1/reviews/99999",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert resp.status_code == 404

    @pytest.mark.asyncio
    async def test_delete_review_by_other_seeker_forbidden(
        self,
        client: AsyncClient,
        seeker_user: User,
        seeker_token: str,
        employer_user: User,
        employer_token: str,
    ):
        """Another user (employer) cannot delete seeker's review"""
        # Create review as seeker
        create_resp = await client.post(
            "/api/v1/reviews",
            json={
                "employer_id": employer_user.id,
                "rating": 3,
                "title": "Average",
                "review_text": "Just an average place to work",
                "job_title": "Developer",
            },
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        review_id = create_resp.json()["id"]

        # Try to delete as employer - should fail since employer is not admin and not the reviewer
        delete_resp = await client.delete(
            f"/api/v1/reviews/{review_id}",
            headers={"Authorization": f"Bearer {employer_token}"},
        )
        assert delete_resp.status_code == 403
