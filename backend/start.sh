#!/bin/bash
# Start script for MediaTools backend

# Change to backend directory
cd /home/deploy/audiosplit/backend

# Load environment variables from .env if it exists
if [ -f .env ]; then
    set -a
    source .env
    set +a
fi

# Activate virtual environment
source /home/deploy/audiosplit/backend/venv/bin/activate

# Set audio backend to soundfile
export TORCHAUDIO_BACKEND=soundfile

# Start uvicorn server with modular app
exec uvicorn app.main:app --host 0.0.0.0 --port $PORT --workers 1
