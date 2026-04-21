#!/bin/bash
# Job Portal Server Manager - keeps both servers running
# Usage: bash /home/z/my-project/start-servers.sh

echo "Starting Job Portal servers..."

# Kill any existing processes
pkill -f "uvicorn app.main:app" 2>/dev/null
pkill -f "next dev" 2>/dev/null
sleep 1

# Start FastAPI backend
cd /home/z/my-project/job-portal/backend
export DATABASE_URL="sqlite+aiosqlite:///./dev.db"
/home/z/my-project/job-portal/backend/.venv/bin/python -m uvicorn app.main:app --host 127.0.0.1 --port 8000 &
BACKEND_PID=$!
echo "Backend started with PID $BACKEND_PID"

# Wait for backend to be ready
for i in $(seq 1 10); do
  if curl -s -o /dev/null http://127.0.0.1:8000/docs 2>/dev/null; then
    echo "Backend is ready!"
    break
  fi
  sleep 1
done

# Start Next.js frontend
cd /home/z/my-project
export DATABASE_URL="sqlite+aiosqlite:///./dev.db"
npx next dev -p 3000 &
NEXT_PID=$!
echo "Next.js started with PID $NEXT_PID"

# Wait for Next.js to be ready
for i in $(seq 1 10); do
  if curl -s -o /dev/null http://localhost:3000/portal/ 2>/dev/null; then
    echo "Next.js is ready!"
    break
  fi
  sleep 1
done

echo "========================================="
echo "Job Portal is running!"
echo "Frontend: http://localhost:3000/portal/"
echo "Backend:  http://localhost:8000/docs"
echo "========================================="

# Keep script alive - monitor processes
while true; do
  if ! kill -0 $BACKEND_PID 2>/dev/null; then
    echo "Backend died! Restarting..."
    cd /home/z/my-project/job-portal/backend
    export DATABASE_URL="sqlite+aiosqlite:///./dev.db"
    /home/z/my-project/job-portal/backend/.venv/bin/python -m uvicorn app.main:app --host 127.0.0.1 --port 8000 &
    BACKEND_PID=$!
  fi
  if ! kill -0 $NEXT_PID 2>/dev/null; then
    echo "Next.js died! Restarting..."
    cd /home/z/my-project
    export DATABASE_URL="sqlite+aiosqlite:///./dev.db"
    npx next dev -p 3000 &
    NEXT_PID=$!
  fi
  sleep 5
done
