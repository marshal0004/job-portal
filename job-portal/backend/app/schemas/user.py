from pydantic import BaseModel, EmailStr
from typing import Optional
from datetime import datetime
from app.models.user import UserRole


class UserOut(BaseModel):
    id: int
    email: str
    email_verified: bool
    role: UserRole
    is_active: bool
    created_at: datetime

    model_config = {"from_attributes": True}


class SeekerProfileOut(BaseModel):
    user_id: int
    full_name: str
    location: Optional[str] = None
    headline: Optional[str] = None
    bio: Optional[str] = None
    skills: Optional[str] = None
    experience: Optional[str] = None
    education: Optional[str] = None
    resume_url: Optional[str] = None
    portfolio_url: Optional[str] = None
    github_url: Optional[str] = None
    linkedin_url: Optional[str] = None
    open_to_work: bool = False
    open_to_work_visibility: str = "public"
    profile_complete_pct: int = 0

    model_config = {"from_attributes": True}


class EmployerProfileOut(BaseModel):
    user_id: int
    company_name: str
    website: Optional[str] = None
    location: Optional[str] = None
    logo_url: Optional[str] = None
    cover_url: Optional[str] = None
    description: Optional[str] = None
    company_size: Optional[str] = None
    industry: Optional[str] = None
    founded_year: Optional[int] = None

    model_config = {"from_attributes": True}


class SeekerProfileUpdate(BaseModel):
    full_name: Optional[str] = None
    location: Optional[str] = None
    headline: Optional[str] = None
    bio: Optional[str] = None
    skills: Optional[str] = None
    experience: Optional[str] = None
    education: Optional[str] = None
    portfolio_url: Optional[str] = None
    github_url: Optional[str] = None
    linkedin_url: Optional[str] = None
    open_to_work: Optional[bool] = None
    open_to_work_visibility: Optional[str] = None


class EmployerProfileUpdate(BaseModel):
    company_name: Optional[str] = None
    website: Optional[str] = None
    location: Optional[str] = None
    description: Optional[str] = None
    company_size: Optional[str] = None
    industry: Optional[str] = None
    founded_year: Optional[int] = None


class MeResponse(BaseModel):
    user: UserOut
    profile: Optional[SeekerProfileOut | EmployerProfileOut] = None

    model_config = {"from_attributes": True}
