import os
import uuid
import aiofiles
from fastapi import UploadFile
from app.core.config import settings
from app.core.exceptions import ValidationError


class FileService:

    ALLOWED_RESUME_TYPES = {"application/pdf", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"}
    ALLOWED_LOGO_TYPES = {"image/jpeg", "image/png", "image/webp"}

    @staticmethod
    async def upload_resume(file: UploadFile, user_id: int) -> str:
        # Validate type
        if file.content_type not in FileService.ALLOWED_RESUME_TYPES:
            raise ValidationError(
                message="Only PDF and DOCX files are accepted",
                field="resume",
            )

        # Validate size
        content = await file.read()
        max_size = settings.MAX_RESUME_SIZE_MB * 1024 * 1024
        if len(content) > max_size:
            raise ValidationError(
                message=f"File size exceeds {settings.MAX_RESUME_SIZE_MB}MB limit",
                field="resume",
            )

        # Save with UUID path
        ext = os.path.splitext(file.filename)[1] if file.filename else ".pdf"
        filename = f"{uuid.uuid4()}{ext}"
        upload_dir = os.path.join(settings.UPLOAD_DIR, "resumes", str(user_id))
        os.makedirs(upload_dir, exist_ok=True)
        filepath = os.path.join(upload_dir, filename)

        async with aiofiles.open(filepath, "wb") as f:
            await f.write(content)

        return f"/uploads/resumes/{user_id}/{filename}"

    @staticmethod
    async def upload_logo(file: UploadFile, user_id: int) -> str:
        if file.content_type not in FileService.ALLOWED_LOGO_TYPES:
            raise ValidationError(
                message="Only JPEG, PNG, and WebP images are accepted",
                field="logo",
            )

        content = await file.read()
        max_size = settings.MAX_LOGO_SIZE_MB * 1024 * 1024
        if len(content) > max_size:
            raise ValidationError(
                message=f"File size exceeds {settings.MAX_LOGO_SIZE_MB}MB limit",
                field="logo",
            )

        ext = os.path.splitext(file.filename)[1] if file.filename else ".png"
        filename = f"{uuid.uuid4()}{ext}"
        upload_dir = os.path.join(settings.UPLOAD_DIR, "logos", str(user_id))
        os.makedirs(upload_dir, exist_ok=True)
        filepath = os.path.join(upload_dir, filename)

        async with aiofiles.open(filepath, "wb") as f:
            await f.write(content)

        return f"/uploads/logos/{user_id}/{filename}"

    @staticmethod
    async def delete_file(file_url: str) -> None:
        if file_url and file_url.startswith("/uploads/"):
            filepath = os.path.join(".", file_url.lstrip("/"))
            if os.path.exists(filepath):
                os.remove(filepath)
