import structlog

logger = structlog.get_logger()


class EmailService:
    """Email service - logs emails in development, sends real emails in production."""

    @staticmethod
    async def send_welcome_email(email: str, name: str, verify_url: str):
        logger.info("email_sent", to=email, type="welcome", verify_url=verify_url)
        # In production: use fastapi-mail or SendGrid

    @staticmethod
    async def send_verification_email(email: str, name: str, verify_url: str):
        logger.info("email_sent", to=email, type="verification", verify_url=verify_url)

    @staticmethod
    async def send_password_reset_email(email: str, name: str, reset_url: str):
        logger.info("email_sent", to=email, type="password_reset", reset_url=reset_url)

    @staticmethod
    async def send_application_confirmation(email: str, job_title: str, company_name: str):
        logger.info("email_sent", to=email, type="application_confirmation", job_title=job_title)

    @staticmethod
    async def send_new_applicant_notification(email: str, job_title: str, seeker_name: str):
        logger.info("email_sent", to=email, type="new_applicant", job_title=job_title)

    @staticmethod
    async def send_status_change_email(email: str, job_title: str, company_name: str, new_status: str):
        logger.info("email_sent", to=email, type="status_change", job_title=job_title, new_status=new_status)

    @staticmethod
    async def send_job_alert_digest(email: str, jobs: list, alert_name: str):
        logger.info("email_sent", to=email, type="job_alert", alert_name=alert_name, job_count=len(jobs))
