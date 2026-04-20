from pydantic import BaseModel
from typing import Optional
from datetime import datetime


class NotificationOut(BaseModel):
    id: int
    type: str
    title: str
    body: Optional[str] = None
    link: Optional[str] = None
    is_read: bool = False
    created_at: datetime
    read_at: Optional[datetime] = None

    model_config = {"from_attributes": True}


class MarkReadRequest(BaseModel):
    notification_ids: Optional[list[int]] = None


class UnreadCountResponse(BaseModel):
    count: int
