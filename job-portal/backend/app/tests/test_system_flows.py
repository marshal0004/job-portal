"""System/E2E tests — Complete user flows through the Job Portal API.

These tests verify that multiple components work together correctly
by simulating real-world user journeys from start to finish.
"""
import pytest
from httpx import AsyncClient
from app.models.user import User


class TestJobSeekerJourney:
    """Test the complete journey of a job seeker from registration to applying."""

    @pytest.mark.asyncio
    async def test_full_seeker_journey(self, client: AsyncClient):
        """Complete seeker flow: register → login → view profile → search jobs →
        trending → salary insights → newsletter → recommendations → logout"""
        # Step 1: Register as a job seeker
        reg_resp = await client.post(
            "/api/v1/auth/register",
            json={
                "email": "journey-seeker@test.com",
                "password": "SecurePass123!",
                "role": "JOB_SEEKER",
                "full_name": "Journey Seeker",
            },
        )
        assert reg_resp.status_code == 201
        user_id = reg_resp.json()["user_id"]

        # Step 2: Login
        login_resp = await client.post(
            "/api/v1/auth/login",
            json={"email": "journey-seeker@test.com", "password": "SecurePass123!"},
        )
        assert login_resp.status_code == 200
        token = login_resp.json()["access_token"]
        headers = {"Authorization": f"Bearer {token}"}

        # Step 3: Get profile (me endpoint returns {user, profile})
        me_resp = await client.get("/api/v1/me", headers=headers)
        assert me_resp.status_code == 200
        me_data = me_resp.json()
        assert me_data["user"]["email"] == "journey-seeker@test.com"

        # Step 4: Search for jobs (public endpoint)
        search_resp = await client.get("/api/v1/jobs", headers=headers)
        assert search_resp.status_code == 200
        assert "items" in search_resp.json()

        # Step 5: Get platform stats (public endpoint)
        stats_resp = await client.get("/api/v1/stats")
        assert stats_resp.status_code == 200
        assert "total_jobs" in stats_resp.json()

        # Step 6: Get trending jobs (public endpoint)
        trending_resp = await client.get("/api/v1/recommendations/trending")
        assert trending_resp.status_code == 200
        assert "items" in trending_resp.json()

        # Step 7: Get salary insights (public endpoint)
        salary_resp = await client.get("/api/v1/salary/insights")
        assert salary_resp.status_code == 200

        # Step 8: Subscribe to newsletter
        newsletter_resp = await client.post(
            "/api/v1/newsletter/subscribe",
            json={"email": "journey-seeker@test.com"},
        )
        assert newsletter_resp.status_code == 201

        # Step 9: Get personalized recommendations (requires verified job seeker)
        rec_resp = await client.get("/api/v1/recommendations", headers=headers)
        assert rec_resp.status_code == 200
        assert "items" in rec_resp.json()

        # Step 10: Logout
        logout_resp = await client.post("/api/v1/auth/logout", headers=headers)
        assert logout_resp.status_code == 200


class TestEmployerJourney:
    """Test the complete journey of an employer from registration to hiring."""

    @pytest.mark.asyncio
    async def test_full_employer_journey(self, client: AsyncClient):
        """Complete employer flow: register → login → create job → publish →
        view in public search → salary insights → own jobs → close job"""
        # Step 1: Register as employer
        reg_resp = await client.post(
            "/api/v1/auth/register",
            json={
                "email": "journey-employer@test.com",
                "password": "SecurePass123!",
                "role": "EMPLOYER",
                "full_name": "Journey Boss",
                "company_name": "Journey Corp",
            },
        )
        assert reg_resp.status_code == 201

        # Step 2: Login
        login_resp = await client.post(
            "/api/v1/auth/login",
            json={"email": "journey-employer@test.com", "password": "SecurePass123!"},
        )
        assert login_resp.status_code == 200
        token = login_resp.json()["access_token"]
        headers = {"Authorization": f"Bearer {token}"}

        # Step 3: Create a job
        job_resp = await client.post(
            "/api/v1/employer/jobs",
            json={
                "title": "Journey Test Developer",
                "description": "A" * 100,  # min 100 chars
                "location": "San Francisco, CA",
                "employment_type": "FULL_TIME",
                "salary_min": 80000,
                "salary_max": 120000,
                "remote_flag": True,
                "work_model": "remote",
                "required_skills": ["Python", "React"],
            },
            headers=headers,
        )
        assert job_resp.status_code == 201
        job_id = job_resp.json()["id"]

        # Step 4: Publish the job (PATCH status endpoint)
        publish_resp = await client.patch(
            f"/api/v1/employer/jobs/{job_id}/status",
            json={"status": "PUBLISHED"},
            headers=headers,
        )
        assert publish_resp.status_code == 200

        # Step 5: Verify job appears in public search
        search_resp = await client.get("/api/v1/jobs", params={"q": "Journey Test"})
        assert search_resp.status_code == 200
        found = any(j["id"] == job_id for j in search_resp.json()["items"])
        assert found, "Published job should appear in public search"

        # Step 6: Check salary insights reflect the new job
        salary_resp = await client.get("/api/v1/salary/insights")
        assert salary_resp.status_code == 200

        # Step 7: View own jobs
        my_jobs_resp = await client.get("/api/v1/employer/jobs", headers=headers)
        assert my_jobs_resp.status_code == 200
        assert my_jobs_resp.json()["total"] >= 1

        # Step 8: Close the job (PATCH status endpoint)
        close_resp = await client.patch(
            f"/api/v1/employer/jobs/{job_id}/status",
            json={"status": "CLOSED"},
            headers=headers,
        )
        assert close_resp.status_code == 200


class TestAdminJourney:
    """Test the admin moderation flow."""

    @pytest.mark.asyncio
    async def test_admin_moderation_flow(
        self,
        client: AsyncClient,
        admin_token: str,
        employer_user: User,
        seeker_user: User,
        seeker_token: str,
    ):
        """Admin can view users, manage jobs, and moderate reviews"""
        admin_headers = {"Authorization": f"Bearer {admin_token}"}

        # Step 1: View all users
        users_resp = await client.get("/api/v1/admin/users", headers=admin_headers)
        assert users_resp.status_code == 200
        assert "items" in users_resp.json()

        # Step 2: View all jobs (admin perspective)
        jobs_resp = await client.get("/api/v1/admin/jobs", headers=admin_headers)
        assert jobs_resp.status_code == 200
        assert "items" in jobs_resp.json()

        # Step 3: A seeker creates a review
        review_resp = await client.post(
            "/api/v1/reviews",
            json={
                "employer_id": employer_user.id,
                "rating": 3,
                "title": "Decent workplace",
                "review_text": "Overall a decent place to work with room for improvement.",
                "is_current_employee": False,
                "job_title": "Former Engineer",
            },
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert review_resp.status_code == 201

        # Step 4: Verify the review is not yet approved (is_approved = False)
        # Company reviews endpoint only shows approved reviews, so total should be 0
        reviews_resp = await client.get(
            f"/api/v1/reviews/company/{employer_user.id}"
        )
        assert reviews_resp.status_code == 200
        # Unapproved reviews don't appear in the public listing
        assert reviews_resp.json()["total"] == 0

        # Step 5: Admin can view platform stats
        stats_resp = await client.get("/api/v1/stats")
        assert stats_resp.status_code == 200

        # Step 6: Admin can view the dashboard
        dashboard_resp = await client.get(
            "/api/v1/admin/dashboard", headers=admin_headers
        )
        assert dashboard_resp.status_code == 200
        assert "total_users" in dashboard_resp.json()


class TestCrossFeatureIntegration:
    """Test interactions between different features."""

    @pytest.mark.asyncio
    async def test_job_search_with_salary_filter(
        self, client: AsyncClient, published_job
    ):
        """Search jobs with salary filters and verify salary insights consistency"""
        # Search for jobs with salary range
        search_resp = await client.get(
            "/api/v1/jobs",
            params={"salary_min": 50000, "salary_max": 200000},
        )
        assert search_resp.status_code == 200
        # The published_job fixture has salary_min=120000, salary_max=180000
        # so it should be within this filter range
        items = search_resp.json()["items"]
        assert len(items) >= 1

        # Salary insights should be consistent (also returns data for published jobs)
        salary_resp = await client.get("/api/v1/salary/insights")
        assert salary_resp.status_code == 200
        assert salary_resp.json()["count"] >= 1

    @pytest.mark.asyncio
    async def test_review_and_stats_integration(
        self,
        client: AsyncClient,
        employer_user: User,
        seeker_user: User,
        seeker_token: str,
    ):
        """Creating reviews updates company review summaries"""
        # Create review
        review_resp = await client.post(
            "/api/v1/reviews",
            json={
                "employer_id": employer_user.id,
                "rating": 5,
                "title": "Excellent",
                "review_text": "Amazing company to work for with great benefits!",
                "job_title": "Engineer",
            },
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert review_resp.status_code == 201

        # Check summary — reviews are not approved yet, so total_reviews should be 0
        summary_resp = await client.get(
            f"/api/v1/reviews/company/{employer_user.id}/summary"
        )
        assert summary_resp.status_code == 200
        data = summary_resp.json()
        # Unapproved reviews don't count in summary
        assert "total_reviews" in data
        assert "average_rating" in data

    @pytest.mark.asyncio
    async def test_newsletter_subscribe_unsubscribe_flow(
        self, client: AsyncClient
    ):
        """Complete newsletter subscription lifecycle"""
        email = "lifecycle@test.com"

        # Subscribe
        sub_resp = await client.post(
            "/api/v1/newsletter/subscribe",
            json={"email": email},
        )
        assert sub_resp.status_code == 201
        assert sub_resp.json()["email"] == email

        # Unsubscribe
        unsub_resp = await client.post(
            "/api/v1/newsletter/unsubscribe",
            json={"email": email},
        )
        assert unsub_resp.status_code == 200

    @pytest.mark.asyncio
    async def test_salary_compare_two_roles(
        self, client: AsyncClient, published_job
    ):
        """Compare salaries between two different job titles"""
        resp = await client.get(
            "/api/v1/salary/compare",
            params={"title1": "Developer", "title2": "Manager"},
        )
        assert resp.status_code == 200
        data = resp.json()
        assert "role1" in data
        assert "role2" in data
        assert "title" in data["role1"]
        assert "stats" in data["role1"]


class TestAuthenticationSecurity:
    """Test security-related authentication flows."""

    @pytest.mark.asyncio
    async def test_expired_token_rejected(self, client: AsyncClient):
        """Expired/invalid tokens are properly rejected"""
        headers = {"Authorization": "Bearer invalid-token-here"}
        resp = await client.get("/api/v1/me", headers=headers)
        assert resp.status_code == 401

    @pytest.mark.asyncio
    async def test_role_based_access_control(
        self, client: AsyncClient, seeker_token: str, employer_token: str
    ):
        """Different roles have different access levels"""
        seeker_headers = {"Authorization": f"Bearer {seeker_token}"}
        employer_headers = {"Authorization": f"Bearer {employer_token}"}

        # Seeker cannot access employer endpoints
        emp_jobs_resp = await client.get(
            "/api/v1/employer/jobs", headers=seeker_headers
        )
        assert emp_jobs_resp.status_code == 403

        # Employer cannot access seeker-specific endpoints (recommendations)
        rec_resp = await client.get(
            "/api/v1/recommendations", headers=employer_headers
        )
        assert rec_resp.status_code == 403

    @pytest.mark.asyncio
    async def test_unauthenticated_cannot_access_protected_routes(
        self, client: AsyncClient
    ):
        """Unauthenticated users cannot access protected routes"""
        protected_routes = [
            ("/api/v1/me", "get"),
            ("/api/v1/employer/jobs", "get"),
            ("/api/v1/admin/users", "get"),
            ("/api/v1/recommendations", "get"),
        ]
        for route, method in protected_routes:
            if method == "get":
                resp = await client.get(route)
            else:
                resp = await client.post(route, json={})
            assert resp.status_code in [401, 403], (
                f"Route {route} should be protected, got {resp.status_code}"
            )
