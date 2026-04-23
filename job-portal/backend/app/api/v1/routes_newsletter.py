from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field, EmailStr
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.session import get_db
from app.services.newsletter_service import NewsletterService

router = APIRouter(prefix="/newsletter", tags=["Newsletter"])


class SubscribeRequest(BaseModel):
    email: EmailStr


class UnsubscribeRequest(BaseModel):
    email: EmailStr


@router.post("/subscribe", status_code=201)
async def subscribe(
    data: SubscribeRequest,
    db: AsyncSession = Depends(get_db),
):
    """Subscribe to the newsletter."""
    subscriber = await NewsletterService.subscribe(db=db, email=data.email)
    return {
        "id": subscriber.id,
        "email": subscriber.email,
        "message": "Successfully subscribed to the newsletter",
    }


@router.post("/unsubscribe")
async def unsubscribe(
    data: UnsubscribeRequest,
    db: AsyncSession = Depends(get_db),
):
    """Unsubscribe from the newsletter."""
    await NewsletterService.unsubscribe(db=db, email=data.email)
    return {"message": "Successfully unsubscribed from the newsletter"}
