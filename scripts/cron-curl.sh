#!/bin/bash
# TeknikalID — Retry wrapper for cron curl jobs
# Usage: cron-curl.sh <url> [method]
# Retries up to 3 times with 10s delay to handle Docker startup race condition
# CRON_SECRET comes from the environment (export it before calling); it is never stored in this repo.
# Without it the script exits 2 before any request is made.
URL="$1"
METHOD="${2:-GET}"
if [ -z "${CRON_SECRET:-}" ]; then
  echo "[$(date '+%Y-%m-%d %H:%M:%S')] FAILED: CRON_SECRET is not set; nothing was sent" >&2
  exit 2
fi
MAX_RETRIES=3
RETRY_DELAY=10

for i in $(seq 1 $MAX_RETRIES); do
  if curl -sf -X "$METHOD" -H "Authorization: Bearer $CRON_SECRET" "$URL" 2>/dev/null; then
    echo "[$(date '+%Y-%m-%d %H:%M:%S')] OK: $URL"
    exit 0
  fi
  echo "[$(date '+%Y-%m-%d %H:%M:%S')] Attempt $i/$MAX_RETRIES failed for $METHOD $URL"
  [ "$i" -lt "$MAX_RETRIES" ] && sleep "$RETRY_DELAY"
done

echo "[$(date '+%Y-%m-%d %H:%M:%S')] FAILED: All $MAX_RETRIES attempts failed for $METHOD $URL"
exit 1
