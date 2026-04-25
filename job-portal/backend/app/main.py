import os
import time
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from app.core.config import settings
from app.core.middleware import RequestLoggingMiddleware
from app.core.exceptions import setup_exception_handlers
from app.core.ws_manager import ws_manager
from app.api.v1.router import api_router
from app.db.session import engine
from sqlmodel import SQLModel
from sqlalchemy import select, func, text


# Track startup time
_start_time = None


def create_app() -> FastAPI:
    global _start_time

    app = FastAPI(
        title=settings.APP_NAME,
        version="1.0.0",
        docs_url="/docs" if settings.APP_ENV != "production" else None,
        redoc_url="/redoc" if settings.APP_ENV != "production" else None,
    )

    # CORS
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.allowed_origins_list,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type", "X-CSRF-Token"],
    )

    # Request logging + correlation ID
    app.add_middleware(RequestLoggingMiddleware)

    # Custom exception handlers
    setup_exception_handlers(app)

    # Routes
    app.include_router(api_router, prefix="/api/v1")

    # Static files for uploads
    upload_dir = settings.UPLOAD_DIR
    if os.path.isdir(upload_dir):
        app.mount("/uploads", StaticFiles(directory=upload_dir), name="uploads")

    # Health check
    @app.get("/health")
    async def health():
        return {"status": "ok"}

    @app.get("/health/detailed")
    async def health_detailed():
        """Detailed platform health check."""
        from app.db.session import get_db, AsyncSessionLocal
        from app.models.user import User
        from app.models.job import Job
        from app.models.application import Application

        db_status = "healthy"
        db_info = {}
        try:
            async with AsyncSessionLocal() as session:
                total_users = await session.scalar(select(func.count()).select_from(User)) or 0
                total_jobs = await session.scalar(select(func.count()).select_from(Job)) or 0
                total_applications = await session.scalar(select(func.count()).select_from(Application)) or 0
                db_info = {
                    "total_users": total_users,
                    "total_jobs": total_jobs,
                    "total_applications": total_applications,
                }
        except Exception as e:
            db_status = "unhealthy"
            db_info = {"error": str(e)}

        uptime = None
        if _start_time:
            uptime = round(time.time() - _start_time, 1)

        # WebSocket stats
        ws_info = {
            "total_connections": ws_manager.total_connections(),
            "online_users": len(ws_manager.online_user_ids()),
        }

        return {
            "status": db_status,
            "database": db_status,
            "db_info": db_info,
            "websocket": ws_info,
            "uptime_seconds": uptime,
            "version": "1.0.0",
        }

    # Startup: create tables + upload directories + start WS heartbeat
    @app.on_event("startup")
    async def startup():
        global _start_time
        _start_time = time.time()

        async with engine.begin() as conn:
            await conn.run_sync(SQLModel.metadata.create_all)
        # Ensure upload directories exist
        os.makedirs(os.path.join(upload_dir, "resumes"), exist_ok=True)
        os.makedirs(os.path.join(upload_dir, "logos"), exist_ok=True)
        os.makedirs(os.path.join(upload_dir, "posts"), exist_ok=True)
        os.makedirs(os.path.join(upload_dir, "avatars"), exist_ok=True)

        # Start WebSocket heartbeat
        await ws_manager.start_heartbeat()

    # Shutdown: stop WS heartbeat and clean up connections
    @app.on_event("shutdown")
    async def shutdown():
        await ws_manager.stop_heartbeat()

    return app


app = create_app()
