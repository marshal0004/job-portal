from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine, async_sessionmaker
from app.core.config import settings
import os


def _build_database_url() -> str:
    """Build the database URL with proper driver."""
    db_url = settings.DATABASE_URL

    # Handle file: URLs that aren't valid SQLAlchemy format
    if db_url and db_url.startswith("file:"):
        db_url = "sqlite+aiosqlite:///./dev.db"

    # Ensure SQLite URLs use the correct driver
    if db_url and db_url.startswith("sqlite:") and "+aiosqlite" not in db_url:
        db_url = db_url.replace("sqlite:", "sqlite+aiosqlite:")

    return db_url


def _build_engine_kwargs(db_url: str) -> dict:
    """Build engine kwargs based on database type."""
    kwargs = {
        "echo": settings.APP_ENV == "development" or settings.DB_ECHO,
    }

    # SQLite-specific connect args
    if "sqlite" in db_url:
        kwargs["connect_args"] = {"check_same_thread": False}
    elif settings.is_postgresql:
        kwargs.update({
            "pool_size": settings.DB_POOL_SIZE,
            "max_overflow": settings.DB_MAX_OVERFLOW,
            "pool_recycle": settings.DB_POOL_RECYCLE,
            "pool_pre_ping": True,
        })

    return kwargs


# Build at module level but with safe URL handling
db_url = _build_database_url()
engine_kwargs = _build_engine_kwargs(db_url)

engine = create_async_engine(db_url, **engine_kwargs)

AsyncSessionLocal = async_sessionmaker(
    engine,
    class_=AsyncSession,
    expire_on_commit=False,
)


async def get_db():
    async with AsyncSessionLocal() as session:
        try:
            yield session
        except Exception:
            await session.rollback()
            raise
        finally:
            await session.close()


# Alias for test dependency override compatibility
get_async_session = get_db
