from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime
from app.models.application import ApplicationStatus


class ApplicationCreate(BaseModel):
    cover_letter: Optional[str] = None


class ApplicationOut(BaseModel):
    id: int
    job_id: int
    seeker_id: int
    status: ApplicationStatus
    resume_url: Optional[str] = None
    cover_letter: Optional[str] = None
    job_title_snapshot: Optional[str] = None
    company_name_snapshot: Optional[str] = None
    created_at: datetime
    updated_at: datetime
    viewed_at: Optional[datetime] = None
    # Joined fields
    company_logo_url: Optional[str] = None
    status_history: Optional[List["StatusHistoryOut"]] = None

    model_config = {"from_attributes": True}


class StatusHistoryOut(BaseModel):
    id: int
    old_status: Optional[str] = None
    new_status: str
    changed_at: datetime
    note: Optional[str] = None

    model_config = {"from_attributes": True}


class ApplicationStatusUpdate(BaseModel):
    status: ApplicationStatus
    note: Optional[str] = None


class RecruiterNotesUpdate(BaseModel):
    recruiter_notes: Optional[str] = None
    recruiter_tags: Optional[str] = None


class BulkStatusUpdate(BaseModel):
    application_ids: List[int]
    status: ApplicationStatus
