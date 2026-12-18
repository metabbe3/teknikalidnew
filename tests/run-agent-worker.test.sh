#!/usr/bin/env bash
# run-agent-worker.sh — fail-closed test.   Run: bash tests/run-agent-worker.test.sh   (exit 0 = pass, 1 = fail)
# No database, no worker: only the guard is exercised. With DATABASE_URL absent the script must exit 2 and name
# the variable, before it changes directory or starts anything. (The positive case needs the owner's machine
# paths and the worker itself, so it is not run here.)
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
SCRIPT="$HERE/../scripts/run-agent-worker.sh"
rc=0; stderr="$(env -u DATABASE_URL bash "$SCRIPT" 2>&1 >/dev/null)"; rc=$?
if [ "$rc" -eq 2 ] && printf '%s' "$stderr" | grep -q 'DATABASE_URL is not set'; then
  echo "ok - no DATABASE_URL: exits 2 and names it before anything is started"; exit 0
fi
echo "not ok - no DATABASE_URL: exit $rc, stderr: $stderr"; exit 1
