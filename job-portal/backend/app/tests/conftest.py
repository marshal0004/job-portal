"""Test configuration and fixtures."""

import asyncio
from typing import AsyncGenerator

import pytest
import pytest_asyncio
from httpx import ASGITransport, AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlmodel import SQLModel

from app.core.security import create_access_token, hash_password
from app.db.session import get_async_session
from app.main import app
from app.models import *  # noqa: F401,F403
from app.models.user import User, UserRole
from app.models.profile import JobSeekerProfile, EmployerProfile

# Use in-memory SQLite for tests
TEST_DATABASE_URL = "sqlite+aiosqlite://"

test_engine = create_async_engine(TEST_DATABASE_URL, echo=False)
test_session_factory = async_sessionmaker(
    test_engine, class_=AsyncSession, expire_on_commit=False
)


@pytest.fixture(scope="session")
def event_loop():
    """Create an instance of the default event loop for the test session."""
    loop = asyncio.new_event_loop()
    yield loop
    loop.close()


@pytest_asyncio.fixture(autouse=True)
async def setup_database():
    """Create all tables before each test and drop after."""
    async with test_engine.begin() as conn:
        await conn.run_sync(SQLModel.metadata.create_all)
    yield
    async with test_engine.begin() as conn:
        await conn.run_sync(SQLModel.metadata.drop_all)


async def override_get_async_session() -> AsyncGenerator[AsyncSession, None]:
    async with test_session_factory() as session:
        try:
            yield session
            await session.commit()
        except Exception:
            await session.rollback()
            raise
        finally:
            await session.close()


# Override the dependency
app.dependency_overrides[get_async_session] = override_get_async_session


@pytest_asyncio.fixture
async def client() -> AsyncGenerator[AsyncClient, None]:
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as ac:
        yield ac


@pytest_asyncio.fixture
async def db_session() -> AsyncGenerator[AsyncSession, None]:
    async with test_session_factory() as session:
        yield session


# ── Helper fixtures ───────────────────────────────────────────────────


@pytest_asyncio.fixture
async def seeker_user(db_session: AsyncSession) -> User:
    """Create a job seeker user."""
    user = User(
        email="seeker@test.com",
        password_hash=hash_password("TestPass123!"),
        role=UserRole.JOB_SEEKER,
        email_verified=True,
        is_active=True,
    )
    db_session.add(user)
    await db_session.commit()
    await db_session.refresh(user)

    profile = JobSeekerProfile(user_id=user.id, full_name="Test Seeker")
    db_session.add(profile)
    await db_session.commit()

    return user


@pytest_asyncio.fixture
async def employer_user(db_session: AsyncSession) -> User:
    """Create an employer user."""
    user = User(
        email="employer@test.com",
        password_hash=hash_password("TestPass123!"),
        role=UserRole.EMPLOYER,
        email_verified=True,
        is_active=True,
    )
    db_session.add(user)
    await db_session.commit()
    await db_session.refresh(user)

    profile = EmployerProfile(user_id=user.id, company_name="TestCorp")
    db_session.add(profile)
    await db_session.commit()

    return user


@pytest_asyncio.fixture
async def admin_user(db_session: AsyncSession) -> User:
    """Create an admin user."""
    user = User(
        email="admin@test.com",
        password_hash=hash_password("AdminPass123!"),
        role=UserRole.ADMIN,
        email_verified=True,
        is_active=True,
    )
    db_session.add(user)
    await db_session.commit()
    await db_session.refresh(user)
    return user


@pytest_asyncio.fixture
def seeker_token(seeker_user) -> str:
    """Generate access token for seeker."""
    return create_access_token(str(seeker_user.id), seeker_user.role.value)


@pytest_asyncio.fixture
def employer_token(employer_user) -> str:
    """Generate access token for employer."""
    return create_access_token(str(employer_user.id), employer_user.role.value)


@pytest_asyncio.fixture
def admin_token(admin_user) -> str:
    """Generate access token for admin."""
    return create_access_token(str(admin_user.id), admin_user.role.value)


def auth_headers(token: str) -> dict:
    """Create authorization headers."""
    return {"Authorization": f"Bearer {token}"}
