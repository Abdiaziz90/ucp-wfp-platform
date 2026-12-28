#!/usr/bin/env bash
# UCP WFP - Unified Campaign Platform launcher
set -euo pipefail

cd "$(dirname "$0")/backend"

if [ ! -d "venv" ]; then
  echo "Creating virtual environment..."
  python3 -m venv venv
  ./venv/bin/pip install --upgrade pip
  ./venv/bin/pip install -r requirements.txt
fi

HOST="${HOST:-0.0.0.0}"
PORT="${PORT:-8000}"

echo "Starting UCP WFP on http://${HOST}:${PORT}"
if [ "$#" -gt 0 ]; then
  exec ./venv/bin/python -m uvicorn app.main:app --host "$HOST" --port "$PORT" "$@"
else
  exec ./venv/bin/python -m uvicorn app.main:app --host "$HOST" --port "$PORT"
fi
