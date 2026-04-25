import structlog
from typing import Optional
from datetime import datetime, timezone

import httpx

from app.core.config import settings

logger = structlog.get_logger()


# ---------------------------------------------------------------------------
# HTML email templates
# ---------------------------------------------------------------------------

WELCOME_TEMPLATE = """
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"></head>
<body style="font-family:Arial,sans-serif;color:#333;max-width:600px;margin:0 auto;padding:20px;">
  <div style="background:#f9fafb;border-radius:8px;padding:32px;">
    <h1 style="color:#111827;font-size:24px;margin:0 0 16px;">Welcome to {app_name}, {name}!</h1>
    <p style="font-size:16px;line-height:1.6;margin:0 0 12px;">
      We're excited to have you on board. Please verify your email address to get started.
    </p>
    <a href="{verify_url}" style="display:inline-block;background:#059669;color:#fff;padding:12px 24px;border-radius:6px;text-decoration:none;font-size:16px;margin:16px 0;">
      Verify Email Address
    </a>
    <p style="font-size:14px;color:#6b7280;margin:12px 0 0;">
      If the button doesn't work, copy and paste this link into your browser:<br/>
      <a href="{verify_url}" style="color:#059669;">{verify_url}</a>
    </p>
  </div>
  <p style="font-size:12px;color:#9ca3af;margin-top:24px;text-align:center;">
    &copy; {year} {app_name}. All rights reserved.
  </p>
</body>
</html>
"""

VERIFICATION_TEMPLATE = """
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"></head>
<body style="font-family:Arial,sans-serif;color:#333;max-width:600px;margin:0 auto;padding:20px;">
  <div style="background:#f9fafb;border-radius:8px;padding:32px;">
    <h1 style="color:#111827;font-size:24px;margin:0 0 16px;">Verify Your Email, {name}</h1>
    <p style="font-size:16px;line-height:1.6;margin:0 0 12px;">
      Please confirm your email address to complete your registration.
    </p>
    <a href="{verify_url}" style="display:inline-block;background:#059669;color:#fff;padding:12px 24px;border-radius:6px;text-decoration:none;font-size:16px;margin:16px 0;">
      Verify Email
    </a>
    <p style="font-size:14px;color:#6b7280;margin:12px 0 0;">
      If the button doesn't work, copy and paste this link into your browser:<br/>
      <a href="{verify_url}" style="color:#059669;">{verify_url}</a>
    </p>
    <p style="font-size:14px;color:#6b7280;margin:12px 0 0;">
      This link expires in 24 hours.
    </p>
  </div>
  <p style="font-size:12px;color:#9ca3af;margin-top:24px;text-align:center;">
    &copy; {year} {app_name}. All rights reserved.
  </p>
</body>
</html>
"""

PASSWORD_RESET_TEMPLATE = """
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"></head>
<body style="font-family:Arial,sans-serif;color:#333;max-width:600px;margin:0 auto;padding:20px;">
  <div style="background:#f9fafb;border-radius:8px;padding:32px;">
    <h1 style="color:#111827;font-size:24px;margin:0 0 16px;">Reset Your Password, {name}</h1>
    <p style="font-size:16px;line-height:1.6;margin:0 0 12px;">
      We received a request to reset your password. Click the button below to choose a new one.
    </p>
    <a href="{reset_url}" style="display:inline-block;background:#dc2626;color:#fff;padding:12px 24px;border-radius:6px;text-decoration:none;font-size:16px;margin:16px 0;">
      Reset Password
    </a>
    <p style="font-size:14px;color:#6b7280;margin:12px 0 0;">
      If the button doesn't work, copy and paste this link into your browser:<br/>
      <a href="{reset_url}" style="color:#dc2626;">{reset_url}</a>
    </p>
    <p style="font-size:14px;color:#6b7280;margin:12px 0 0;">
      This link expires in 1 hour. If you didn't request a password reset, you can safely ignore this email.
    </p>
  </div>
  <p style="font-size:12px;color:#9ca3af;margin-top:24px;text-align:center;">
    &copy; {year} {app_name}. All rights reserved.
  </p>
</body>
</html>
"""

APPLICATION_CONFIRMATION_TEMPLATE = """
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"></head>
<body style="font-family:Arial,sans-serif;color:#333;max-width:600px;margin:0 auto;padding:20px;">
  <div style="background:#f9fafb;border-radius:8px;padding:32px;">
    <h1 style="color:#111827;font-size:24px;margin:0 0 16px;">Application Submitted</h1>
    <p style="font-size:16px;line-height:1.6;margin:0 0 12px;">
      Your application for <strong>{job_title}</strong> at <strong>{company_name}</strong> has been submitted successfully.
    </p>
    <p style="font-size:14px;color:#6b7280;margin:12px 0 0;">
      You'll receive a notification when the employer reviews your application. Good luck!
    </p>
  </div>
  <p style="font-size:12px;color:#9ca3af;margin-top:24px;text-align:center;">
    &copy; {year} {app_name}. All rights reserved.
  </p>
</body>
</html>
"""

STATUS_CHANGE_TEMPLATE = """
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"></head>
<body style="font-family:Arial,sans-serif;color:#333;max-width:600px;margin:0 auto;padding:20px;">
  <div style="background:#f9fafb;border-radius:8px;padding:32px;">
    <h1 style="color:#111827;font-size:24px;margin:0 0 16px;">Application Status Update</h1>
    <p style="font-size:16px;line-height:1.6;margin:0 0 12px;">
      Your application for <strong>{job_title}</strong> at <strong>{company_name}</strong> has been updated.
    </p>
    <div style="background:#e5e7eb;border-radius:6px;padding:16px;margin:16px 0;">
      <p style="margin:0;font-size:16px;">
        New Status: <strong style="color:{status_color};">{new_status}</strong>
      </p>
    </div>
    <p style="font-size:14px;color:#6b7280;margin:12px 0 0;">
      Log in to your account for more details.
    </p>
  </div>
  <p style="font-size:12px;color:#9ca3af;margin-top:24px;text-align:center;">
    &copy; {year} {app_name}. All rights reserved.
  </p>
</body>
</html>
"""

JOB_ALERT_DIGEST_TEMPLATE = """
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"></head>
<body style="font-family:Arial,sans-serif;color:#333;max-width:600px;margin:0 auto;padding:20px;">
  <div style="background:#f9fafb;border-radius:8px;padding:32px;">
    <h1 style="color:#111827;font-size:24px;margin:0 0 16px;">Job Alert: {alert_name}</h1>
    <p style="font-size:16px;line-height:1.6;margin:0 0 16px;">
      Here are the latest jobs matching your alert criteria:
    </p>
    {job_list}
    <p style="font-size:14px;color:#6b7280;margin:16px 0 0;">
      Log in to view all matching jobs and apply.
    </p>
  </div>
  <p style="font-size:12px;color:#9ca3af;margin-top:24px;text-align:center;">
    &copy; {year} {app_name}. All rights reserved.
  </p>
</body>
</html>
"""

JOB_ALERT_ITEM = """
<div style="border:1px solid #e5e7eb;border-radius:6px;padding:16px;margin:8px 0;">
  <h3 style="margin:0 0 4px;font-size:16px;color:#111827;">{title}</h3>
  <p style="margin:0 0 4px;font-size:14px;color:#6b7280;">{company} &middot; {location}</p>
  <p style="margin:0;font-size:14px;color:#059669;">{salary}</p>
</div>
"""


class EmailService:
    """Email service – sends via Resend API when key is configured, otherwise logs."""

    _http_client: Optional[httpx.AsyncClient] = None

    # ------------------------------------------------------------------
    # Internal helpers
    # ------------------------------------------------------------------

    @classmethod
    def _get_client(cls) -> httpx.AsyncClient:
        if cls._http_client is None or cls._http_client.is_closed:
            cls._http_client = httpx.AsyncClient(
                timeout=httpx.Timeout(connect=5.0, read=15.0, write=10.0, pool=5.0),
            )
        return cls._http_client

    @classmethod
    async def _send_via_resend(
        cls,
        to: str,
        subject: str,
        html: str,
        retry_count: int = 3,
    ) -> bool:
        """Send an email via the Resend REST API with simple retry logic."""
        api_key = settings.RESEND_API_KEY
        if not api_key:
            logger.warning("resend_api_key_missing", action="fallback_to_log")
            return False

        client = cls._get_client()
        payload = {
            "from": f"{settings.EMAIL_FROM_NAME} <{settings.EMAIL_FROM}>",
            "to": [to],
            "subject": subject,
            "html": html,
        }
        headers = {
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
        }

        last_exc: Optional[Exception] = None
        for attempt in range(1, retry_count + 1):
            try:
                resp = await client.post(
                    "https://api.resend.com/emails",
                    json=payload,
                    headers=headers,
                )
                if resp.status_code == 200 or resp.status_code == 202:
                    data = resp.json()
                    logger.info(
                        "email_sent_via_resend",
                        to=to,
                        subject=subject,
                        resend_id=data.get("id"),
                    )
                    return True

                # Non-retryable client errors (4xx except 429)
                if 400 <= resp.status_code < 500 and resp.status_code != 429:
                    logger.error(
                        "resend_api_client_error",
                        to=to,
                        subject=subject,
                        status=resp.status_code,
                        body=resp.text,
                    )
                    return False

                # Retryable – 429 or 5xx
                logger.warning(
                    "resend_api_retryable_error",
                    to=to,
                    subject=subject,
                    status=resp.status_code,
                    attempt=attempt,
                )
            except (httpx.ConnectError, httpx.ReadTimeout, httpx.WriteTimeout) as exc:
                last_exc = exc
                logger.warning(
                    "resend_api_network_error",
                    to=to,
                    subject=subject,
                    error=str(exc),
                    attempt=attempt,
                )

            # Exponential back-off before retry
            if attempt < retry_count:
                import asyncio

                await asyncio.sleep(0.5 * (2 ** (attempt - 1)))

        logger.error(
            "resend_api_exhausted_retries",
            to=to,
            subject=subject,
            last_error=str(last_exc) if last_exc else "unknown",
        )
        return False

    @staticmethod
    def _status_color(status: str) -> str:
        """Return a hex colour for an application status badge."""
        status_lower = status.lower().replace("_", " ")
        if status_lower in ("accepted", "hired", "shortlisted"):
            return "#059669"
        if status_lower in ("rejected", "withdrawn"):
            return "#dc2626"
        if status_lower in ("interview", "reviewed"):
            return "#2563eb"
        return "#6b7280"

    @staticmethod
    async def _log_fallback(email: str, email_type: str, **kwargs):
        """Log email details when Resend is not configured (dev mode)."""
        logger.info(
            "email_sent_log_fallback",
            to=email,
            type=email_type,
            **kwargs,
        )

    # ------------------------------------------------------------------
    # Public API
    # ------------------------------------------------------------------

    @staticmethod
    async def send_welcome_email(email: str, name: str, verify_url: str):
        year = datetime.now(timezone.utc).year
        html = WELCOME_TEMPLATE.format(
            app_name=settings.APP_NAME,
            name=name,
            verify_url=verify_url,
            year=year,
        )
        subject = f"Welcome to {settings.APP_NAME} – Verify Your Email"

        if settings.email_enabled:
            await EmailService._send_via_resend(email, subject, html)
        else:
            await EmailService._log_fallback(email, "welcome", verify_url=verify_url)

    @staticmethod
    async def send_verification_email(email: str, name: str, verify_url: str):
        year = datetime.now(timezone.utc).year
        html = VERIFICATION_TEMPLATE.format(
            app_name=settings.APP_NAME,
            name=name,
            verify_url=verify_url,
            year=year,
        )
        subject = f"{settings.APP_NAME} – Verify Your Email"

        if settings.email_enabled:
            await EmailService._send_via_resend(email, subject, html)
        else:
            await EmailService._log_fallback(email, "verification", verify_url=verify_url)

    @staticmethod
    async def send_password_reset_email(email: str, name: str, reset_url: str):
        year = datetime.now(timezone.utc).year
        html = PASSWORD_RESET_TEMPLATE.format(
            app_name=settings.APP_NAME,
            name=name,
            reset_url=reset_url,
            year=year,
        )
        subject = f"{settings.APP_NAME} – Reset Your Password"

        if settings.email_enabled:
            await EmailService._send_via_resend(email, subject, html)
        else:
            await EmailService._log_fallback(email, "password_reset", reset_url=reset_url)

    @staticmethod
    async def send_application_confirmation(email: str, job_title: str, company_name: str):
        year = datetime.now(timezone.utc).year
        html = APPLICATION_CONFIRMATION_TEMPLATE.format(
            app_name=settings.APP_NAME,
            job_title=job_title,
            company_name=company_name,
            year=year,
        )
        subject = f"Application Submitted – {job_title} at {company_name}"

        if settings.email_enabled:
            await EmailService._send_via_resend(email, subject, html)
        else:
            await EmailService._log_fallback(
                email, "application_confirmation", job_title=job_title, company_name=company_name
            )

    @staticmethod
    async def send_new_applicant_notification(email: str, job_title: str, seeker_name: str):
        """Notify employer of a new applicant (uses application confirmation template)."""
        year = datetime.now(timezone.utc).year
        html = APPLICATION_CONFIRMATION_TEMPLATE.format(
            app_name=settings.APP_NAME,
            job_title=f"New applicant for {job_title}",
            company_name=seeker_name,
            year=year,
        )
        subject = f"New Applicant for {job_title} – {seeker_name}"

        if settings.email_enabled:
            await EmailService._send_via_resend(email, subject, html)
        else:
            await EmailService._log_fallback(
                email, "new_applicant", job_title=job_title, seeker_name=seeker_name
            )

    @staticmethod
    async def send_status_change_email(
        email: str, job_title: str, company_name: str, new_status: str
    ):
        year = datetime.now(timezone.utc).year
        status_color = EmailService._status_color(new_status)
        html = STATUS_CHANGE_TEMPLATE.format(
            app_name=settings.APP_NAME,
            job_title=job_title,
            company_name=company_name,
            new_status=new_status.replace("_", " ").title(),
            status_color=status_color,
            year=year,
        )
        subject = f"Application Update – {job_title} at {company_name}: {new_status}"

        if settings.email_enabled:
            await EmailService._send_via_resend(email, subject, html)
        else:
            await EmailService._log_fallback(
                email,
                "status_change",
                job_title=job_title,
                company_name=company_name,
                new_status=new_status,
            )

    @staticmethod
    async def send_job_alert_digest(email: str, jobs: list, alert_name: str):
        year = datetime.now(timezone.utc).year
        job_items_html = ""
        for job in jobs[:10]:  # Cap at 10 items in digest
            salary = job.get("salary_range", "Salary not disclosed")
            if isinstance(salary, (list, tuple)):
                salary = " – ".join(str(s) for s in salary) if salary else "Salary not disclosed"
            job_items_html += JOB_ALERT_ITEM.format(
                title=job.get("title", "Untitled"),
                company=job.get("company_name", "Unknown"),
                location=job.get("location", "Remote"),
                salary=salary,
            )

        if not jobs:
            job_items_html = "<p style='color:#6b7280;'>No new jobs found for this alert.</p>"

        html = JOB_ALERT_DIGEST_TEMPLATE.format(
            app_name=settings.APP_NAME,
            alert_name=alert_name,
            job_list=job_items_html,
            year=year,
        )
        subject = f"Job Alert – {alert_name} ({len(jobs)} new jobs)"

        if settings.email_enabled:
            await EmailService._send_via_resend(email, subject, html)
        else:
            await EmailService._log_fallback(
                email, "job_alert", alert_name=alert_name, job_count=len(jobs)
            )
