---
Task ID: 1
Agent: Main Agent
Task: Resume Job Portal preview - fix servers and make portal visible in browser

Work Log:
- Checked current state: Next.js server running, FastAPI backend not running, frontend build exists
- Started FastAPI backend - discovered it kept dying between bash calls
- Fixed DATABASE_URL environment variable conflict (root .env was overriding backend config)
- Fixed seed script import errors (get_settings → settings, database_url → DATABASE_URL)
- Seeded database with test users (admin, seekers, employers) and 6 jobs
- Fixed SPA routing: [..slug]/route.ts now rewrites asset paths for /portal/ prefix
- Fixed API proxy: removed rewrites from next.config.ts, using route handler at /api/v1/[...path]
- Fixed backend auto-start: route handler spawns backend with correct DATABASE_URL env
- Updated .zscripts/dev.sh to also start FastAPI backend alongside Next.js
- Added uploads route handler for /uploads/* paths
- Tested all pages in browser: Home, Login, Seeker Dashboard, Employer Dashboard, Admin Dashboard, Register, Companies, Job Detail, Company Detail
- All pages render correctly with no console errors
- Login works for all 3 user types (Job Seeker, Employer, Admin)
- API integration works end-to-end through Next.js proxy

Stage Summary:
- Job Portal is fully functional in browser preview
- Both servers (Next.js + FastAPI) running via .zscripts/dev.sh
- Test accounts: alice@test.com/Seeker123!, dave@company.com/Employer123!, admin@jobportal.dev/Admin123!
- Screenshots saved to /home/z/my-project/download/
