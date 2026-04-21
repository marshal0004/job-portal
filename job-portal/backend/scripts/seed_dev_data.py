"""Seed development data for local testing.

Usage: python scripts/seed_dev_data.py
"""

import asyncio
import sys
import os

# Add project root to path
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from sqlmodel import SQLModel
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.core.config import settings
from app.core.security import hash_password
from app.models.user import User, UserRole
from app.models.profile import JobSeekerProfile, EmployerProfile
from app.models.job import Job, EmploymentType, ExperienceLevel, WorkModel, JobStatus
from app.models.notification import Notification

# settings imported directly

# Use explicit DB path to avoid env override issues
DB_PATH = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "dev.db")
DATABASE_URL = f"sqlite+aiosqlite:///{DB_PATH}"
engine = create_async_engine(DATABASE_URL, echo=False)
session_factory = async_sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)


async def seed():
    async with engine.begin() as conn:
        await conn.run_sync(SQLModel.metadata.drop_all)
        await conn.run_sync(SQLModel.metadata.create_all)

    async with session_factory() as session:
        # ── Admin ──────────────────────────────────────────────────
        admin = User(
            email="admin@jobportal.dev",
            password_hash=hash_password("Admin123!"),
            role=UserRole.ADMIN,
            email_verified=True,
        )
        session.add(admin)

        # ── Job Seekers ────────────────────────────────────────────
        seekers = []
        for i, name in enumerate(["Alice Johnson", "Bob Smith", "Carol Williams"]):
            user = User(
                email=f"{name.split()[0].lower()}@test.com",
                password_hash=hash_password("Seeker123!"),
                role=UserRole.JOB_SEEKER,
                email_verified=True,
            )
            session.add(user)
            await session.flush()
            seekers.append(user)

            profile = JobSeekerProfile(
                user_id=user.id,
                full_name=name,
                location="New York, NY",
                headline=f"Software Developer {i + 1}",
                skills='["Python", "JavaScript", "SQL"]',
                open_to_work=True,
            )
            session.add(profile)

        # ── Employers ──────────────────────────────────────────────
        employers = []
        for name, company in [("Dave Tech", "TechCorp"), ("Eve Biz", "BizInc")]:
            user = User(
                email=f"{name.split()[0].lower()}@company.com",
                password_hash=hash_password("Employer123!"),
                role=UserRole.EMPLOYER,
                email_verified=True,
            )
            session.add(user)
            await session.flush()
            employers.append(user)

            profile = EmployerProfile(
                user_id=user.id,
                company_name=company,
                location="San Francisco, CA",
                description=f"A leading {company.lower()} in innovation.",
                company_size="51-200",
                industry="Technology",
            )
            session.add(profile)

        # ── Jobs ───────────────────────────────────────────────────
        await session.flush()
        for emp in employers:
            for title, emp_type in [
                ("Senior Python Developer", EmploymentType.FULL_TIME),
                ("Frontend Engineer", EmploymentType.FULL_TIME),
                ("DevOps Intern", EmploymentType.INTERNSHIP),
            ]:
                job = Job(
                    employer_id=emp.id,
                    title=title,
                    description=f"We are looking for a talented {title.lower()} to join our team.",
                    location="Remote",
                    employment_type=emp_type,
                    experience_level=ExperienceLevel.MID,
                    salary_min=80000,
                    salary_max=150000,
                    salary_currency="USD",
                    remote_flag=True,
                    work_model=WorkModel.REMOTE,
                    required_skills='["Python", "FastAPI", "PostgreSQL"]',
                    status=JobStatus.PUBLISHED,
                )
                session.add(job)

        # ── Notifications ──────────────────────────────────────────
        await session.flush()
        for seeker in seekers:
            notif = Notification(
                user_id=seeker.id,
                type="WELCOME",
                title="Welcome to JobPortal!",
                body="Start by completing your profile.",
            )
            session.add(notif)

        await session.commit()

    print("✅ Seed data created successfully!")
    print("  Admin:    admin@jobportal.dev / Admin123!")
    print("  Seekers:  alice@test.com, bob@test.com, carol@test.com / Seeker123!")
    print("  Employers: dave@company.com, eve@company.com / Employer123!")


if __name__ == "__main__":
    asyncio.run(seed())
