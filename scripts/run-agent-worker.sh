#!/bin/bash
export PATH="/opt/homebrew/bin:/usr/bin:/bin"
# DATABASE_URL comes from the environment (launchd gets it from ~/.config/teknikalid/cron.env); it is never
# stored in this repo. Without it the script exits 2 before anything is started.
if [ -z "${DATABASE_URL:-}" ]; then
  echo "[$(date '+%Y-%m-%d %H:%M:%S')] FAILED: DATABASE_URL is not set; nothing was started" >&2
  exit 2
fi
cd /Users/nicholasandriansurjadi/Documents/teknikalidnew
exec /Users/nicholasandriansurjadi/Documents/teknikalidnew/node_modules/.bin/tsx src/worker/agent-worker.ts
