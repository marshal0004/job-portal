"""Schemas package."""

from app.schemas.common import PaginatedResponse, ErrorResponse, MessageResponse
from app.schemas.auth import (
    RegisterRequest, LoginRequest, TokenResponse,
    RefreshTokenResponse, VerifyEmailRequest, ResendVerificationRequest,
    ForgotPasswordRequest, ResetPasswordRequest,
)
from app.schemas.user import (
    UserOut, SeekerProfileOut, SeekerProfileUpdate,
    EmployerProfileOut, EmployerProfileUpdate, MeResponse,
)
from app.schemas.job import (
    JobCreate, JobUpdate, JobStatusUpdate, JobOut, JobSearchParams,
)
from app.schemas.application import (
    ApplicationCreate, ApplicationOut,
    ApplicationStatusUpdate, BulkStatusUpdate, RecruiterNotesUpdate,
)
from app.schemas.notification import (
    NotificationOut, MarkReadRequest, UnreadCountResponse,
)
from app.schemas.interview_review import (
    InterviewReviewCreate, InterviewReviewUpdate, InterviewReviewOut, InterviewSummaryOut,
)
from app.schemas.review_vote import VoteCreate, VoteOut
from app.schemas.career import (
    CareerPathOut, CareerPathListOut, SkillGapOut, JobFitOut, ResumeScoreOut,
)
from app.schemas.audit_log import AuditLogOut, AuditLogFilter

__all__ = [
    "PaginatedResponse", "ErrorResponse", "MessageResponse",
    "RegisterRequest", "LoginRequest", "TokenResponse",
    "RefreshTokenResponse", "VerifyEmailRequest", "ResendVerificationRequest",
    "ForgotPasswordRequest", "ResetPasswordRequest",
    "UserOut", "SeekerProfileOut", "SeekerProfileUpdate",
    "EmployerProfileOut", "EmployerProfileUpdate", "MeResponse",
    "JobCreate", "JobUpdate", "JobStatusUpdate", "JobOut", "JobSearchParams",
    "ApplicationCreate", "ApplicationOut",
    "ApplicationStatusUpdate", "BulkStatusUpdate", "RecruiterNotesUpdate",
    "NotificationOut", "MarkReadRequest", "UnreadCountResponse",
    "InterviewReviewCreate", "InterviewReviewUpdate", "InterviewReviewOut", "InterviewSummaryOut",
    "VoteCreate", "VoteOut",
    "CareerPathOut", "CareerPathListOut", "SkillGapOut", "JobFitOut", "ResumeScoreOut",
    "AuditLogOut", "AuditLogFilter",
]
