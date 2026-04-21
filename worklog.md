---
Task ID: 1
Agent: Main Agent
Task: Fix frontend integration issues and complete Job Portal application

Work Log:
- Fixed admin pages (DashboardPage, UsersPage, JobsPage) that had double `/api/v1` prefix in API URLs
- Fixed APPLICATION_STATUSES `.find()` bug - it's an object not array, causing runtime crash in StatusBadge and ApplicantCard components
- Added missing `getCompanies` and `getCompany` API functions to jobs.js
- Created admin API module (`/frontend/src/api/admin.js`) for clean admin API calls
- Installed missing `date-fns` dependency for frontend date formatting
- Installed missing backend Python dependencies (sqlmodel, python-multipart, bleach, pydantic-settings, slowapi, aiofiles, fastapi-mail, pytest, httpx, etc.)
- Fixed HTML title from "temp-app" to "JobPortal - Find Your Dream Job"
- Updated package.json name from "temp-app" to "job-portal-frontend"
- Verified frontend builds successfully with Vite
- Verified backend server starts correctly with uvicorn
- Verified all 86 backend tests pass

Stage Summary:
- Frontend builds successfully (560KB JS + 39KB CSS)
- Backend starts and all 86 tests pass
- All Sprint 0-5 features implemented:
  - Sprint 0: Auth (register, login, refresh, logout, email verification, password reset)
  - Sprint 1: Profiles + Jobs (seeker profile, employer profile, job search, job detail)
  - Sprint 2: Employer Job Posting (create/edit/delete jobs, publish/pause/close)
  - Sprint 3: Applications (apply, withdraw, status updates, applicant management)
  - Sprint 4: Saved Jobs, Notifications, Job Alerts
  - Sprint 5: Admin Dashboard, User Management, Job Moderation
