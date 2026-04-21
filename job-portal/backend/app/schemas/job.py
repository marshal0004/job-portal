from pydantic import BaseModel, Field, field_validator
from typing import Optional, List, Union
from datetime import datetime
import json
from app.models.job import EmploymentType, ExperienceLevel, WorkModel, JobStatus


class JobCreate(BaseModel):
    title: str = Field(max_length=255)
    description: str = Field(min_length=100)
    location: Optional[str] = Field(default=None, max_length=255)
    employment_type: EmploymentType
    experience_level: Optional[ExperienceLevel] = None
    salary_min: Optional[int] = None
    salary_max: Optional[int] = None
    salary_currency: str = "USD"
    remote_flag: bool = False
    work_model: WorkModel = WorkModel.ONSITE
    required_skills: Optional[Union[str, List[str]]] = None  # JSON array string or list
    application_deadline: Optional[datetime] = None

    @field_validator('required_skills', mode='before')
    @classmethod
    def normalize_required_skills(cls, v):
        if v is None:
            return None
        if isinstance(v, list):
            return json.dumps(v)
        return v

    model_config = {"from_attributes": True}


class JobUpdate(BaseModel):
    title: Optional[str] = Field(default=None, max_length=255)
    description: Optional[str] = Field(default=None, min_length=100)
    location: Optional[str] = Field(default=None, max_length=255)
    employment_type: Optional[EmploymentType] = None
    experience_level: Optional[ExperienceLevel] = None
    salary_min: Optional[int] = None
    salary_max: Optional[int] = None
    salary_currency: Optional[str] = None
    remote_flag: Optional[bool] = None
    work_model: Optional[WorkModel] = None
    required_skills: Optional[Union[str, List[str]]] = None
    application_deadline: Optional[datetime] = None

    @field_validator('required_skills', mode='before')
    @classmethod
    def normalize_required_skills(cls, v):
        if v is None:
            return None
        if isinstance(v, list):
            return json.dumps(v)
        return v


class JobOut(BaseModel):
    id: int
    employer_id: int
    title: str
    description: str
    location: Optional[str] = None
    employment_type: EmploymentType
    experience_level: Optional[ExperienceLevel] = None
    salary_min: Optional[int] = None
    salary_max: Optional[int] = None
    salary_currency: str = "USD"
    remote_flag: bool = False
    work_model: WorkModel = WorkModel.ONSITE
    required_skills: Optional[str] = None
    status: JobStatus = JobStatus.DRAFT
    views_count: int = 0
    apply_count: int = 0
    published_at: Optional[datetime] = None
    created_at: datetime
    # Joined fields
    company_name: Optional[str] = None
    company_logo_url: Optional[str] = None
    is_saved: Optional[bool] = None
    has_applied: Optional[bool] = None

    model_config = {"from_attributes": True}


class JobSearchParams(BaseModel):
    q: Optional[str] = None
    location: Optional[str] = None
    employment_type: Optional[str] = None
    work_model: Optional[str] = None
    experience_level: Optional[str] = None
    salary_min: Optional[int] = None
    salary_max: Optional[int] = None
    salary_currency: Optional[str] = None
    date_posted: Optional[int] = None  # days
    sort: Optional[str] = "newest"
    page: int = 1
    page_size: int = Field(default=20, le=100, ge=1)


class JobStatusUpdate(BaseModel):
    status: JobStatus
