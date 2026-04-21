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
]
