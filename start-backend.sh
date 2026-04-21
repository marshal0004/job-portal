#!/bin/bash
cd /home/z/my-project/job-portal/backend
exec /home/z/my-project/job-portal/backend/.venv/bin/python -m uvicorn app.main:app --host 127.0.0.1 --port 8000 >> /tmp/backend.log 2>&1
