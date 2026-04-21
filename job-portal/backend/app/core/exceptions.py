from fastapi import HTTPException, status


class AppException(Exception):
    """Base application exception."""
    status_code: int = 500
    code: str = "INTERNAL_ERROR"
    message: str = "An unexpected error occurred"

    def __init__(self, message: str = None, code: str = None, field: str = None):
        if message:
            self.message = message
        if code:
            self.code = code
        self.field = field
        super().__init__(self.message)


class NotFoundError(AppException):
    status_code = 404
    code = "NOT_FOUND"
    message = "Resource not found"


class ForbiddenError(AppException):
    status_code = 403
    code = "FORBIDDEN"
    message = "You do not have permission to perform this action"


class ConflictError(AppException):
    status_code = 409
    code = "CONFLICT"
    message = "A conflict occurred"


class ValidationError(AppException):
    status_code = 422
    code = "VALIDATION_ERROR"
    message = "Validation error"


class AuthError(AppException):
    status_code = 401
    code = "UNAUTHORIZED"
    message = "Authentication required"


class AccountLockedError(AppException):
    status_code = 423
    code = "ACCOUNT_LOCKED"
    message = "Account is temporarily locked due to too many failed login attempts"


class EmailNotVerifiedError(AppException):
    status_code = 403
    code = "EMAIL_NOT_VERIFIED"
    message = "Email address not verified"


def setup_exception_handlers(app):
    from fastapi.responses import JSONResponse

    @app.exception_handler(AppException)
    async def app_exception_handler(request, exc: AppException):
        response = {
            "detail": exc.message,
            "code": exc.code,
        }
        if exc.field:
            response["field"] = exc.field
        return JSONResponse(
            status_code=exc.status_code,
            content=response,
        )

    @app.exception_handler(Exception)
    async def generic_exception_handler(request, exc: Exception):
        import structlog
        logger = structlog.get_logger()
        logger.error("unhandled_exception", error=str(exc), exc_info=exc)
        return JSONResponse(
            status_code=500,
            content={"detail": "An unexpected error occurred", "code": "INTERNAL_ERROR"},
        )
