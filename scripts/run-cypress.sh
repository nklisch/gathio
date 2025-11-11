#!/bin/bash

# Exit on error
set -e

# Get the port from config
PORT=$(node scripts/get-port.js)

# Build the app
pnpm run build || true

# Function to cleanup on exit
cleanup() {
  echo "Cleaning up..."
  if [ ! -z "$SERVER_PID" ]; then
    kill $SERVER_PID 2>/dev/null || true
    wait $SERVER_PID 2>/dev/null || true
  fi
  # Also kill any process still on the port
  lsof -ti:$PORT | xargs kill -9 2>/dev/null || true
}

# Set trap to cleanup on script exit
trap cleanup EXIT INT TERM

# Start the server in background
CYPRESS=true pnpm run start &
SERVER_PID=$!

# Wait for server to be ready
wait-on http://localhost:$PORT

# Run Cypress tests
cypress run --e2e --browser chrome

# Exit with Cypress exit code
exit $?
