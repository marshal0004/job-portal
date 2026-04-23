from sqlmodel import SQLModel, Field
from typing import Optional
from datetime import datetime, timezone


class AuditLog(SQLModel, table=True):
    __tablename__ = "audit_logs"

    id: Optional[int] = Field(default=None, primary_key=True)
    user_id: Optional[int] = Field(default=None, index=True)
    action: str = Field(max_length=100)
    resource_type: Optional[str] = Field(default=None, max_length=50)
    resource_id: Optional[int] = Field(default=None)
    details: Optional[str] = Field(default=None)  # JSON details
    ip_address: Optional[str] = Field(default=None, max_length=45)
    created_at: Optional[datetime] = Field(
        default_factory=lambda: datetime.now(timezone.utc),
        sa_column_kwargs={"index": True},
    )
