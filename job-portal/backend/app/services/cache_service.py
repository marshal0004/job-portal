"""Redis cache service with graceful fallback when Redis is unavailable."""

import json
import logging
from typing import Any, Callable, Coroutine, Optional

from app.core.config import settings

logger = logging.getLogger(__name__)


class CacheService:
    """Async Redis cache service with lazy initialization and graceful degradation."""

    _redis_pool = None
    _redis = None
    _initialized = False
    _available = False

    @staticmethod
    async def get_redis():
        """Get Redis connection (lazy init). Returns None if Redis is unavailable."""
        if not settings.redis_enabled:
            return None

        if CacheService._redis is not None and CacheService._available:
            return CacheService._redis

        # Try lazy init if not yet done
        if not CacheService._initialized:
            await CacheService.initialize()

        if CacheService._available and CacheService._redis is not None:
            return CacheService._redis

        return None

    @staticmethod
    async def initialize() -> None:
        """Initialize Redis connection pool."""
        if CacheService._initialized:
            return

        if not settings.redis_enabled:
            logger.info("Redis cache is disabled by configuration")
            CacheService._initialized = True
            CacheService._available = False
            return

        try:
            import redis.asyncio as aioredis

            CacheService._redis_pool = aioredis.ConnectionPool.from_url(
                settings.REDIS_URL,
                decode_responses=True,
                max_connections=20,
                socket_connect_timeout=5,
                socket_timeout=5,
                retry_on_timeout=True,
            )
            CacheService._redis = aioredis.Redis(connection_pool=CacheService._redis_pool)

            # Verify connection
            await CacheService._redis.ping()
            CacheService._available = True
            CacheService._initialized = True
            logger.info("Redis cache service initialized successfully")
        except Exception as e:
            CacheService._available = False
            CacheService._initialized = True
            CacheService._redis = None
            logger.warning(f"Redis unavailable, caching disabled: {e}")

    @staticmethod
    async def close() -> None:
        """Close Redis connection pool."""
        if CacheService._redis is not None:
            try:
                await CacheService._redis.close()
                if CacheService._redis_pool is not None:
                    await CacheService._redis_pool.disconnect()
            except Exception as e:
                logger.warning(f"Error closing Redis connection: {e}")
            finally:
                CacheService._redis = None
                CacheService._redis_pool = None
                CacheService._available = False
                CacheService._initialized = False

    @staticmethod
    async def get(key: str) -> Optional[Any]:
        """Get cached value (JSON deserialized). Returns None if key doesn't exist or Redis unavailable."""
        redis = await CacheService.get_redis()
        if redis is None:
            return None

        try:
            value = await redis.get(key)
            if value is None:
                return None
            return json.loads(value)
        except json.JSONDecodeError:
            # Return raw string if not valid JSON
            return value
        except Exception as e:
            logger.warning(f"Cache GET error for key '{key}': {e}")
            CacheService._available = False
            return None

    @staticmethod
    async def set(key: str, value: Any, ttl: Optional[int] = None) -> bool:
        """Set cache with optional TTL (seconds). Returns True if successful."""
        redis = await CacheService.get_redis()
        if redis is None:
            return False

        try:
            serialized = json.dumps(value, default=str)
            effective_ttl = ttl or settings.CACHE_TTL
            await redis.setex(key, effective_ttl, serialized)
            return True
        except Exception as e:
            logger.warning(f"Cache SET error for key '{key}': {e}")
            CacheService._available = False
            return False

    @staticmethod
    async def delete(key: str) -> bool:
        """Delete cache key. Returns True if key was deleted."""
        redis = await CacheService.get_redis()
        if redis is None:
            return False

        try:
            result = await redis.delete(key)
            return result > 0
        except Exception as e:
            logger.warning(f"Cache DELETE error for key '{key}': {e}")
            CacheService._available = False
            return False

    @staticmethod
    async def delete_pattern(pattern: str) -> int:
        """Delete keys matching pattern. Returns count of deleted keys."""
        redis = await CacheService.get_redis()
        if redis is None:
            return 0

        try:
            # Use SCAN to find matching keys (non-blocking alternative to KEYS)
            keys = []
            async for key in redis.scan_iter(match=pattern, count=100):
                keys.append(key)

            if not keys:
                return 0

            deleted = await redis.delete(*keys)
            return deleted
        except Exception as e:
            logger.warning(f"Cache DELETE_PATTERN error for pattern '{pattern}': {e}")
            CacheService._available = False
            return 0

    @staticmethod
    async def get_or_set(
        key: str,
        factory: Callable[[], Coroutine[Any, Any, Any]],
        ttl: Optional[int] = None,
    ) -> Any:
        """Cache-aside pattern: get from cache or compute and store.

        Args:
            key: Cache key
            factory: Async callable that produces the value if not cached
            ttl: Optional TTL in seconds

        Returns:
            The cached or computed value
        """
        # Try cache first
        cached = await CacheService.get(key)
        if cached is not None:
            return cached

        # Compute value
        value = await factory()

        # Store in cache (fire-and-forget, don't block on failure)
        await CacheService.set(key, value, ttl=ttl)

        return value

    @staticmethod
    async def invalidate_user_cache(user_id: int) -> int:
        """Invalidate all cache for a user."""
        patterns = [
            f"user:{user_id}:*",
            f"seeker:{user_id}:*",
            f"employer:{user_id}:*",
            f"profile:{user_id}:*",
            f"matches:{user_id}:*",
            f"ml_matches:{user_id}:*",
            f"insights:{user_id}:*",
        ]
        total_deleted = 0
        for pattern in patterns:
            total_deleted += await CacheService.delete_pattern(pattern)
        return total_deleted

    @staticmethod
    async def invalidate_job_cache() -> int:
        """Invalidate all job-related cache."""
        patterns = [
            "jobs:*",
            "search:*",
            "suggestions:*",
        ]
        total_deleted = 0
        for pattern in patterns:
            total_deleted += await CacheService.delete_pattern(pattern)
        return total_deleted

    @staticmethod
    async def health_check() -> dict:
        """Check Redis health status."""
        if not settings.redis_enabled:
            return {"status": "disabled", "message": "Redis cache is disabled by configuration"}

        redis = await CacheService.get_redis()
        if redis is None:
            return {"status": "unavailable", "message": "Redis connection failed"}

        try:
            await redis.ping()
            info = await redis.info("server")
            return {
                "status": "healthy",
                "redis_version": info.get("redis_version", "unknown"),
                "connected_clients": info.get("connected_clients", "unknown"),
            }
        except Exception as e:
            return {"status": "unhealthy", "message": str(e)}
