#!/usr/bin/env bash
# Starts the server and the website together: ./start.sh
# Ctrl+C stops both.
set -e
cd "$(dirname "$0")"

for app in server client; do
  if [ ! -d "$app/node_modules" ]; then
    echo "Installing packages in $app"
    (cd "$app" && npm ci)
  fi
done

# When the website stops for any reason, stop the server too.
trap 'trap "" TERM; kill 0; wait' EXIT

(cd server && npm run dev) &
cd client
npm run dev
