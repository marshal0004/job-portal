from pydantic_settings import BaseSettings
from typing import List, Optional


class Settings(BaseSettings):
    APP_NAME: str = "JobPortal"
    APP_ENV: str = "development"
    APP_DEBUG: bool = True
    FRONTEND_URL: str = "http://localhost:5173"
    ALLOWED_ORIGINS: str = "http://localhost:5173,http://localhost:3000"

    # Database - SQLite for dev, set DATABASE_URL in .env for PostgreSQL production
    DATABASE_URL: str = "sqlite+aiosqlite:///./dev.db"
    DATABASE_URL_SYNC: str = "sqlite:///./dev.db"
    DB_ECHO: bool = False
    DB_POOL_SIZE: int = 20
    DB_MAX_OVERFLOW: int = 10
    DB_POOL_RECYCLE: int = 3600

    # JWT Auth
    SECRET_KEY: str = "dev-secret-key-change-in-production"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 15
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7
    BCRYPT_ROUNDS: int = 12

    # Email - Resend
    RESEND_API_KEY: str = ""
    EMAIL_FROM: str = "noreply@jobportal.com"
    EMAIL_FROM_NAME: str = "JobPortal"
    SMTP_HOST: str = "localhost"
    SMTP_PORT: int = 587
    SMTP_USER: str = ""
    SMTP_PASSWORD: str = ""

    # Upload
    UPLOAD_DIR: str = "./uploads"
    MAX_RESUME_SIZE_MB: int = 5
    MAX_LOGO_SIZE_MB: int = 2

    # Dev flags
    AUTO_VERIFY_EMAIL: bool = True

    # Rate limiting
    RATE_LIMIT_AUTH: str = "10/minute"
    RATE_LIMIT_SEARCH: str = "100/minute"

    # Meilisearch
    MEILISEARCH_URL: str = "http://localhost:7700"
    MEILISEARCH_API_KEY: str = ""
    MEILISEARCH_INDEX_PREFIX: str = "jobportal_"

    # Redis
    REDIS_URL: str = "redis://localhost:6379/0"
    CACHE_TTL: int = 300  # 5 minutes default
    CACHE_TTL_JOBS: int = 120  # 2 minutes for job search
    CACHE_TTL_PROFILES: int = 600  # 10 minutes for profiles
    CACHE_TTL_SALARY: int = 3600  # 1 hour for salary data
    CACHE_ENABLED: bool = True

    # OAuth - Google
    GOOGLE_CLIENT_ID: str = ""
    GOOGLE_CLIENT_SECRET: str = ""
    GOOGLE_REDIRECT_URI: str = "http://localhost:5173/portal/auth/google/callback"

    # OAuth - LinkedIn
    LINKEDIN_CLIENT_ID: str = ""
    LINKEDIN_CLIENT_SECRET: str = ""
    LINKEDIN_REDIRECT_URI: str = "http://localhost:5173/portal/auth/linkedin/callback"

    # 2FA/TOTP
    TOTP_ISSUER: str = "JobPortal"
    TOTP_SECRET_LENGTH: int = 32

    # Web Push
    VAPID_PRIVATE_KEY: str = ""
    VAPID_PUBLIC_KEY: str = ""
    VAPID_CLAIMS_EMAIL: str = "mailto:admin@jobportal.com"

    # WebSocket
    WS_HEARTBEAT_INTERVAL: int = 30  # seconds
    WS_MAX_CONNECTIONS_PER_USER: int = 5

    @property
    def allowed_origins_list(self) -> List[str]:
        return [origin.strip() for origin in self.ALLOWED_ORIGINS.split(",")]

    @property
    def is_postgresql(self) -> bool:
        return "postgresql" in self.DATABASE_URL or "postgres" in self.DATABASE_URL

    @property
    def meilisearch_enabled(self) -> bool:
        return bool(self.MEILISEARCH_URL and self.MEILISEARCH_API_KEY)

    @property
    def redis_enabled(self) -> bool:
        return self.CACHE_ENABLED and bool(self.REDIS_URL)

    @property
    def email_enabled(self) -> bool:
        return bool(self.RESEND_API_KEY)

    @property
    def google_oauth_enabled(self) -> bool:
        return bool(self.GOOGLE_CLIENT_ID and self.GOOGLE_CLIENT_SECRET)

    @property
    def linkedin_oauth_enabled(self) -> bool:
        return bool(self.LINKEDIN_CLIENT_ID and self.LINKEDIN_CLIENT_SECRET)

    @property
    def web_push_enabled(self) -> bool:
        return bool(self.VAPID_PRIVATE_KEY and self.VAPID_PUBLIC_KEY)

    class Config:
        env_file = ".env"
        env_file_encoding = "utf-8"
        case_sensitive = True
        extra = "ignore"


settings = Settings()
