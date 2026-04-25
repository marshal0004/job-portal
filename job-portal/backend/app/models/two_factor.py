from sqlmodel import SQLModel, Field
from typing import Optional
from datetime import datetime, timezone


class TwoFactorSecret(SQLModel, table=True):
    __tablename__ = "two_factor_secrets"

    id: Optional[int] = Field(default=None, primary_key=True)
    user_id: int = Field(foreign_key="users.id", unique=True, index=True)
    secret: str = Field(max_length=64)  # base32 encoded TOTP secret
    is_enabled: bool = Field(default=False)
    backup_codes: Optional[str] = Field(default=None, max_length=1000)  # JSON array of hashed codes
    verified_at: Optional[datetime] = Field(default=None)
    created_at: Optional[datetime] = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: Optional[datetime] = Field(default_factory=lambda: datetime.now(timezone.utc))
