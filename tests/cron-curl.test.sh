#!/usr/bin/env bash
# cron-curl.sh — behaviour test.   Run: bash tests/cron-curl.test.sh   (exit 0 = all pass, 1 = a case failed)
# No network, no sleep: a fake curl on PATH records what the script asked it to send.
# The secret is never written down: the fake curl records only whether an Authorization header is present
# and whether it equals EXPECT_TOKEN, a name the script never touches (a child sees the script's own
# CRON_SECRET, so that name cannot be used to check the header).
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
SCRIPT="$HERE/../scripts/cron-curl.sh"
TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT
mkdir "$TMP/bin"

cat > "$TMP/bin/curl" <<'EOF'
#!/usr/bin/env bash
# fake curl: log method, url and header presence — never the header value
method=none; url=none; auth=none; match=no   # EXPECT_TOKEN is set by the test, never by the script
while [ $# -gt 0 ]; do
  case "$1" in
    -X) method="$2"; shift 2 ;;
    -H) if [ "${2#Authorization: Bearer }" != "$2" ]; then auth=yes; [ "$2" = "Authorization: Bearer ${EXPECT_TOKEN:-}" ] && match=yes; fi; shift 2 ;;
    -*) shift ;;
    *) url="$1"; shift ;;
  esac
done
printf 'method=%s url=%s auth=%s auth-matches-env=%s\n' "$method" "$url" "$auth" "$match" >> "$FAKE_CURL_LOG"
exit "${FAKE_CURL_EXIT:-0}"
EOF
chmod +x "$TMP/bin/curl"

URL="http://127.0.0.1:9/x"
fail=0

# run <name> <expected: non0|0> <expected curl log: none|text> <env assignments...>
run() {
  local name="$1" want="$2" wantlog="$3"; shift 3
  local log="$TMP/log"; rm -f "$log"
  local rc=0 stderr
  stderr="$(env -u CRON_SECRET PATH="$TMP/bin:$PATH" FAKE_CURL_LOG="$log" "$@" bash "$SCRIPT" "$URL" POST 2>&1 >/dev/null)"; rc=$?
  local gotlog="none"; [ -e "$log" ] && gotlog="$(cat "$log")"
  local ok=1 why=""
  if [ "$want" = 0 ] && [ "$rc" -ne 0 ]; then ok=0; why="exit $rc, expected 0"; fi
  if [ "$want" = non0 ] && [ "$rc" -eq 0 ]; then ok=0; why="exit 0, expected non-zero"; fi
  if [ "$want" = non0 ] && [ "$gotlog" != none ]; then ok=0; why="$why; a request was made: $gotlog"; fi
  if [ "$wantlog" != none ] && [ "$gotlog" != "$wantlog" ]; then ok=0; why="$why; curl log '$gotlog', expected '$wantlog'"; fi
  if [ "$want" = non0 ] && ! printf '%s' "$stderr" | grep -q CRON_SECRET; then ok=0; why="$why; stderr does not name CRON_SECRET"; fi
  if [ "$ok" = 1 ]; then echo "ok - $name"; else echo "not ok - $name ($why)"; fail=1; fi
}

run "no CRON_SECRET in the environment: exits non-zero before any request" non0 none CRON_SECRET_UNSET_CASE=1
run "empty CRON_SECRET: exits non-zero before any request"                 non0 none CRON_SECRET=
run "CRON_SECRET set: one request, header equals the environment value"      0 "method=POST url=$URL auth=yes auth-matches-env=yes" CRON_SECRET=unit-test-token EXPECT_TOKEN=unit-test-token

exit "$fail"
