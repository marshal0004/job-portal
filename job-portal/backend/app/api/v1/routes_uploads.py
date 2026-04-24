"""File upload API routes."""
import os
import uuid
from fastapi import APIRouter, Depends, UploadFile, File, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.session import get_db
from app.api.v1.deps import get_current_user, get_current_verified_user
from app.models.user import User
from app.core.config import settings

router = APIRouter(prefix="/uploads", tags=["File Uploads"])

ALLOWED_IMAGE_TYPES = {"image/jpeg", "image/png", "image/gif", "image/webp"}
ALLOWED_DOC_TYPES = {"application/pdf", "application/msword",
                     "application/vnd.openxmlformats-officedocument.wordprocessingml.document"}
MAX_IMAGE_SIZE = 5 * 1024 * 1024   # 5 MB
MAX_DOC_SIZE = 10 * 1024 * 1024     # 10 MB


def _safe_filename(original: str) -> str:
    """Generate a unique safe filename preserving extension."""
    ext = os.path.splitext(original)[1].lower()
    if ext not in (".jpg", ".jpeg", ".png", ".gif", ".webp", ".pdf", ".doc", ".docx"):
        ext = ".bin"
    return f"{uuid.uuid4().hex}{ext}"


@router.post("/image", status_code=201)
async def upload_image(
    file: UploadFile = File(...),
    folder: str = Query(default="posts", description="Subfolder: posts, logos, avatars"),
    user: User = Depends(get_current_verified_user),
):
    """Upload an image file. Returns the URL path to the stored file."""
    if file.content_type not in ALLOWED_IMAGE_TYPES:
        raise HTTPException(
            status_code=400,
            detail=f"Invalid image type. Allowed: {', '.join(sorted(ALLOWED_IMAGE_TYPES))}",
        )

    contents = await file.read()
    if len(contents) > MAX_IMAGE_SIZE:
        raise HTTPException(status_code=400, detail="Image must be under 5 MB")

    # Ensure the target subfolder exists
    target_dir = os.path.join(settings.UPLOAD_DIR, folder)
    os.makedirs(target_dir, exist_ok=True)

    filename = _safe_filename(file.filename or "upload.jpg")
    filepath = os.path.join(target_dir, filename)

    with open(filepath, "wb") as f:
        f.write(contents)

    url = f"/uploads/{folder}/{filename}"
    return {"url": url, "filename": filename, "size": len(contents)}


@router.post("/resume", status_code=201)
async def upload_resume(
    file: UploadFile = File(...),
    user: User = Depends(get_current_verified_user),
    db: AsyncSession = Depends(get_db),
):
    """Upload a resume file (PDF or DOCX). Updates the user's profile resume_url."""
    if file.content_type not in ALLOWED_DOC_TYPES:
        raise HTTPException(
            status_code=400,
            detail="Invalid document type. Allowed: PDF, DOC, DOCX",
        )

    contents = await file.read()
    if len(contents) > MAX_DOC_SIZE:
        raise HTTPException(status_code=400, detail="Resume must be under 10 MB")

    target_dir = os.path.join(settings.UPLOAD_DIR, "resumes")
    os.makedirs(target_dir, exist_ok=True)

    filename = f"user_{user.id}_{_safe_filename(file.filename or 'resume.pdf')}"
    filepath = os.path.join(target_dir, filename)

    with open(filepath, "wb") as f:
        f.write(contents)

    url = f"/uploads/resumes/{filename}"

    # Update the user's profile resume_url
    from app.models.profile import JobSeekerProfile
    from sqlalchemy import select

    result = await db.execute(
        select(JobSeekerProfile).where(JobSeekerProfile.user_id == user.id)
    )
    profile = result.scalar_one_or_none()
    if profile:
        profile.resume_url = url
        await db.commit()

    return {"url": url, "filename": filename, "size": len(contents)}
