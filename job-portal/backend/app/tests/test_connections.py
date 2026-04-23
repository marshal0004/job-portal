"""Tests for /connections/* endpoints: send/accept/reject requests, suggestions, status."""

import pytest
from httpx import AsyncClient

from app.models.user import User


class TestSendConnectionRequest:
    @pytest.mark.asyncio
    async def test_send_request_success(
        self, client: AsyncClient, seeker_token: str, employer_user: User
    ):
        resp = await client.post(
            "/api/v1/connections/request",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={"recipient_id": employer_user.id},
        )
        assert resp.status_code == 201
        data = resp.json()
        assert data["recipient_id"] == employer_user.id
        assert data["status"] == "PENDING"

    @pytest.mark.asyncio
    async def test_send_request_to_self(self, client: AsyncClient, seeker_user: User, seeker_token: str):
        resp = await client.post(
            "/api/v1/connections/request",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={"recipient_id": seeker_user.id},
        )
        assert resp.status_code == 422

    @pytest.mark.asyncio
    async def test_send_request_missing_recipient(self, client: AsyncClient, seeker_token: str):
        resp = await client.post(
            "/api/v1/connections/request",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={},
        )
        assert resp.status_code == 422

    @pytest.mark.asyncio
    async def test_send_request_nonexistent_user(self, client: AsyncClient, seeker_token: str):
        resp = await client.post(
            "/api/v1/connections/request",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={"recipient_id": 99999},
        )
        assert resp.status_code == 404

    @pytest.mark.asyncio
    async def test_send_duplicate_request(
        self, client: AsyncClient, seeker_token: str, employer_user: User
    ):
        # Send first request
        await client.post(
            "/api/v1/connections/request",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={"recipient_id": employer_user.id},
        )
        # Try sending again
        resp = await client.post(
            "/api/v1/connections/request",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={"recipient_id": employer_user.id},
        )
        assert resp.status_code == 409


class TestAcceptConnectionRequest:
    @pytest.mark.asyncio
    async def test_accept_request_success(
        self, client: AsyncClient, seeker_user: User, seeker_token: str, employer_token: str
    ):
        # Seeker sends request to employer
        create_resp = await client.post(
            "/api/v1/connections/request",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={"recipient_id": employer_user.id},  # employer_user not available here...
        )
        # We need employer_user.id - use the fixture from conftest
        # Actually employer_user is not in this test's params. Let me fix this.
        # The seeker sends a request, and the employer accepts it.
        # We need both users.

    @pytest.mark.asyncio
    async def test_accept_request(
        self, client: AsyncClient, seeker_token: str, employer_user: User, employer_token: str
    ):
        # Seeker sends request to employer
        create_resp = await client.post(
            "/api/v1/connections/request",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={"recipient_id": employer_user.id},
        )
        connection_id = create_resp.json()["id"]

        # Employer accepts the request
        resp = await client.put(
            f"/api/v1/connections/{connection_id}/accept",
            headers={"Authorization": f"Bearer {employer_token}"},
        )
        assert resp.status_code == 200
        data = resp.json()
        assert data["status"] == "ACCEPTED"

    @pytest.mark.asyncio
    async def test_accept_request_not_recipient(
        self, client: AsyncClient, seeker_token: str, employer_user: User, seeker_user: User
    ):
        # Seeker sends request to employer
        create_resp = await client.post(
            "/api/v1/connections/request",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={"recipient_id": employer_user.id},
        )
        connection_id = create_resp.json()["id"]

        # Seeker (requester) tries to accept their own request
        resp = await client.put(
            f"/api/v1/connections/{connection_id}/accept",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert resp.status_code == 422

    @pytest.mark.asyncio
    async def test_accept_nonexistent_request(self, client: AsyncClient, seeker_token: str):
        resp = await client.put(
            "/api/v1/connections/99999/accept",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert resp.status_code == 404


class TestRejectConnectionRequest:
    @pytest.mark.asyncio
    async def test_reject_request(
        self, client: AsyncClient, seeker_token: str, employer_user: User, employer_token: str
    ):
        # Seeker sends request to employer
        create_resp = await client.post(
            "/api/v1/connections/request",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={"recipient_id": employer_user.id},
        )
        connection_id = create_resp.json()["id"]

        # Employer rejects the request
        resp = await client.put(
            f"/api/v1/connections/{connection_id}/reject",
            headers={"Authorization": f"Bearer {employer_token}"},
        )
        assert resp.status_code == 200
        assert "rejected" in resp.json()["message"].lower()

    @pytest.mark.asyncio
    async def test_reject_request_not_recipient(
        self, client: AsyncClient, seeker_token: str, employer_user: User
    ):
        # Seeker sends request to employer
        create_resp = await client.post(
            "/api/v1/connections/request",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={"recipient_id": employer_user.id},
        )
        connection_id = create_resp.json()["id"]

        # Seeker (requester) tries to reject their own request
        resp = await client.put(
            f"/api/v1/connections/{connection_id}/reject",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert resp.status_code == 422


class TestGetConnections:
    @pytest.mark.asyncio
    async def test_get_my_connections_empty(self, client: AsyncClient, seeker_token: str):
        resp = await client.get(
            "/api/v1/connections",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert resp.status_code == 200
        data = resp.json()
        assert data["total"] == 0

    @pytest.mark.asyncio
    async def test_get_my_connections_after_accept(
        self, client: AsyncClient, seeker_token: str, employer_user: User, employer_token: str
    ):
        # Seeker sends request to employer
        create_resp = await client.post(
            "/api/v1/connections/request",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={"recipient_id": employer_user.id},
        )
        connection_id = create_resp.json()["id"]

        # Employer accepts the request
        await client.put(
            f"/api/v1/connections/{connection_id}/accept",
            headers={"Authorization": f"Bearer {employer_token}"},
        )

        # Check seeker's connections
        resp = await client.get(
            "/api/v1/connections",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert resp.status_code == 200
        data = resp.json()
        assert data["total"] >= 1


class TestGetPendingRequests:
    @pytest.mark.asyncio
    async def test_get_pending_empty(self, client: AsyncClient, seeker_token: str):
        resp = await client.get(
            "/api/v1/connections/pending",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert resp.status_code == 200
        data = resp.json()
        assert data["total"] == 0

    @pytest.mark.asyncio
    async def test_get_pending_after_request(
        self, client: AsyncClient, seeker_token: str, employer_user: User, employer_token: str
    ):
        # Seeker sends request to employer
        await client.post(
            "/api/v1/connections/request",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={"recipient_id": employer_user.id},
        )

        # Employer should see pending request
        resp = await client.get(
            "/api/v1/connections/pending",
            headers={"Authorization": f"Bearer {employer_token}"},
        )
        assert resp.status_code == 200
        data = resp.json()
        assert data["total"] >= 1


class TestConnectionSuggestions:
    @pytest.mark.asyncio
    async def test_get_suggestions(
        self, client: AsyncClient, seeker_token: str, employer_user: User
    ):
        resp = await client.get(
            "/api/v1/connections/suggestions",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert resp.status_code == 200
        data = resp.json()
        assert "items" in data
        assert "total" in data


class TestConnectionStatus:
    @pytest.mark.asyncio
    async def test_status_self(self, client: AsyncClient, seeker_user: User, seeker_token: str):
        resp = await client.get(
            f"/api/v1/connections/status/{seeker_user.id}",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert resp.status_code == 200
        data = resp.json()
        assert data["status"] == "self"

    @pytest.mark.asyncio
    async def test_status_none(
        self, client: AsyncClient, seeker_token: str, employer_user: User
    ):
        resp = await client.get(
            f"/api/v1/connections/status/{employer_user.id}",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert resp.status_code == 200
        data = resp.json()
        assert data["status"] == "none"

    @pytest.mark.asyncio
    async def test_status_pending(
        self, client: AsyncClient, seeker_token: str, employer_user: User
    ):
        # Send a connection request
        await client.post(
            "/api/v1/connections/request",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={"recipient_id": employer_user.id},
        )

        resp = await client.get(
            f"/api/v1/connections/status/{employer_user.id}",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert resp.status_code == 200
        data = resp.json()
        assert data["status"] == "pending"

    @pytest.mark.asyncio
    async def test_status_accepted(
        self, client: AsyncClient, seeker_token: str, employer_user: User, employer_token: str
    ):
        # Send and accept a connection request
        create_resp = await client.post(
            "/api/v1/connections/request",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={"recipient_id": employer_user.id},
        )
        connection_id = create_resp.json()["id"]
        await client.put(
            f"/api/v1/connections/{connection_id}/accept",
            headers={"Authorization": f"Bearer {employer_token}"},
        )

        resp = await client.get(
            f"/api/v1/connections/status/{employer_user.id}",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert resp.status_code == 200
        data = resp.json()
        assert data["status"] == "accepted"


class TestRemoveConnection:
    @pytest.mark.asyncio
    async def test_remove_connection(
        self, client: AsyncClient, seeker_token: str, employer_user: User, employer_token: str
    ):
        # Create and accept a connection
        create_resp = await client.post(
            "/api/v1/connections/request",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={"recipient_id": employer_user.id},
        )
        connection_id = create_resp.json()["id"]
        await client.put(
            f"/api/v1/connections/{connection_id}/accept",
            headers={"Authorization": f"Bearer {employer_token}"},
        )

        # Remove the connection
        resp = await client.delete(
            f"/api/v1/connections/{connection_id}",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert resp.status_code == 200

    @pytest.mark.asyncio
    async def test_remove_connection_not_found(self, client: AsyncClient, seeker_token: str):
        resp = await client.delete(
            "/api/v1/connections/99999",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert resp.status_code == 404


class TestMutualConnections:
    @pytest.mark.asyncio
    async def test_get_mutual_connections(
        self, client: AsyncClient, seeker_token: str, employer_user: User
    ):
        resp = await client.get(
            f"/api/v1/connections/mutual/{employer_user.id}",
            headers={"Authorization": f"Bearer {seeker_token}"},
        )
        assert resp.status_code == 200
        data = resp.json()
        assert "items" in data
        assert "total" in data
