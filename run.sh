#!/bin/bash

# Ensure .env exists
if [ ! -f .env ]; then
    echo "Creating .env from example..."
    cp .env.example .env
    echo "Please edit .env to add your GOOGLE_API_KEY!"
    exit 1
fi

# Create and activate virtual environment
if [ ! -d "venv" ]; then
    echo "Creating virtual environment..."
    python3 -m venv venv
fi

source venv/bin/activate

# Install python dependencies
echo "Installing python dependencies..."
pip install -r requirements.txt

# Install node dependencies
echo "Installing node dependencies..."
cd frontend
npm install
cd ..

# Start Backend
echo "Starting Backend..."
uvicorn backend.main:app --reload --port 8000 &
BACKEND_PID=$!

# Ensure cleanup on exit
cleanup() {
    echo "Shutting down backend process (PID: $BACKEND_PID)..."
    kill $BACKEND_PID 2>/dev/null
}
trap cleanup EXIT

sleep 5

# Start Frontend (Vite)
echo "Starting React/Vite Frontend on port 8501..."
cd frontend
npm run dev
