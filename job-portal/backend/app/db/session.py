from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine, async_sessionmaker
from app.core.config import settings
import os

# Get database URL, ensuring it uses aiosqlite driver for SQLite
db_url = settings.DATABASE_URL
if db_url and db_url.startswith("file:"):
    # Convert file: URL to proper SQLAlchemy format
    db_url = "sqlite+aiosqlite:///dev.db"

# Ensure SQLite URLs use the correct driver
if db_url and db_url.startswith("sqlite:") and "+aiosqlite" not in db_url:
    db_url = db_url.replace("sqlite:", "sqlite+aiosqlite:")

engine = create_async_engine(
    db_url,
    echo=settings.APP_ENV == "development",
    connect_args={"check_same_thread": False} if "sqlite" in db_url else {},
)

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
