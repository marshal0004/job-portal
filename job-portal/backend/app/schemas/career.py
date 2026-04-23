from pydantic import BaseModel, Field
from typing import Optional, List
from datetime import datetime


class CareerPathOut(BaseModel):
    id: int
    title: str
    description: str
    skills_required: Optional[str] = None
    avg_salary_min: Optional[int] = None
    avg_salary_max: Optional[int] = None
    growth_outlook: Optional[str] = None
    education_required: Optional[str] = None
    milestones: Optional[str] = None
    related_roles: Optional[str] = None
    category: Optional[str] = None
    created_at: Optional[datetime] = None

    model_config = {"from_attributes": True}


class CareerPathListOut(BaseModel):
    id: int
    title: str
    description: str
    avg_salary_min: Optional[int] = None
    avg_salary_max: Optional[int] = None
    growth_outlook: Optional[str] = None
    category: Optional[str] = None

    model_config = {"from_attributes": True}


class SkillGapOut(BaseModel):
    target_role: str
    current_skills: List[str] = []
    required_skills: List[str] = []
    matching_skills: List[str] = []
    missing_skills: List[str] = []
    match_percentage: float = 0.0
    suggestions: List[str] = []

    model_config = {"from_attributes": True}


class JobFitOut(BaseModel):
    job_id: int
    job_title: str
    overall_score: float = 0.0
    skill_match: float = 0.0
    location_match: float = 0.0
    experience_match: float = 0.0
    salary_match: float = 0.0
    strengths: List[str] = []
    improvements: List[str] = []

    model_config = {"from_attributes": True}


class ResumeScoreOut(BaseModel):
    overall_score: int = 0
    breakdown: dict = {}
    suggestions: List[str] = []

    model_config = {"from_attributes": True}
