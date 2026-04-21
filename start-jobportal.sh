#!/bin/bash
cd /home/z/my-project
export PYTHONPATH=/home/z/my-project/job-portal/backend

# Start backend
/home/z/my-project/job-portal/backend/venv/bin/python -m uvicorn app.main:app --host 0.0.0.0 --port 8000 &
BACKEND_PID=$!
echo "Backend PID: $BACKEND_PID" > /tmp/jobportal-backend.pid

sleep 3

# Start Next.js (NOT vite - we use pre-built dist/)
npx next dev -p 3000 &
NEXT_PID=$!
echo "Next.js PID: $NEXT_PID" > /tmp/jobportal-next.pid

# Keep alive and monitor
while true; do
  sleep 60
  if ! kill -0 $BACKEND_PID 2>/dev/null; then
    echo "$(date): Backend died, restarting..." >> /tmp/jobportal.log
    /home/z/my-project/job-portal/backend/venv/bin/python -m uvicorn app.main:app --host 0.0.0.0 --port 8000 &
    BACKEND_PID=$!
    echo "Backend PID: $BACKEND_PID" > /tmp/jobportal-backend.pid
  fi
  if ! kill -0 $NEXT_PID 2>/dev/null; then
    echo "$(date): Next.js died, restarting..." >> /tmp/jobportal.log
    npx next dev -p 3000 &
    NEXT_PID=$!
    echo "Next.js PID: $NEXT_PID" > /tmp/jobportal-next.pid
  fi
done
