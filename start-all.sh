#!/bin/bash

# Start FastAPI backend
cd /home/z/my-project/job-portal/backend
DATABASE_URL="sqlite+aiosqlite:///./dev.db" /home/z/my-project/job-portal/backend/.venv/bin/python -m uvicorn app.main:app --host 127.0.0.1 --port 8000 &
BACKEND_PID=$!
echo "Backend PID: $BACKEND_PID"

# Wait for backend to start
sleep 3

# Start Next.js frontend
cd /home/z/my-project
npx next dev -p 3000 &
NEXT_PID=$!
echo "Next.js PID: $NEXT_PID"

# Wait for Next.js to start
sleep 5

echo "Both servers started. PIDs: Backend=$BACKEND_PID, Next=$NEXT_PID"

# Keep the script running
while kill -0 $BACKEND_PID 2>/dev/null || kill -0 $NEXT_PID 2>/dev/null; do
  sleep 5
done

echo "One of the servers died. Exiting."
