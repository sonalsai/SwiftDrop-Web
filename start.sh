#!/usr/bin/env bash
# Starts the website: ./start.sh
set -e
cd "$(dirname "$0")"

if [ ! -d node_modules ]; then
  echo "Installing packages"
  npm ci
fi
if [ ! -f .env ]; then
  echo ".env is missing: copy .env.example to .env and fill in the Firebase settings"
  exit 1
fi

exec npm run dev
