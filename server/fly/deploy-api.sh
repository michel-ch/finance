#!/usr/bin/env bash
# Deploy the API app (web bundle + API) to Fly.io. The database app is not
# touched: for schema changes run server/fly/deploy-db.sh first (if you do
# not, the API applies pending SQL files itself when it starts).
#
#   server/fly/deploy-api.sh                         check, test, deploy, wait for health
#   server/fly/deploy-api.sh --skip-tests            deploy without the server tests
#   server/fly/deploy-api.sh --env SIGNUP_ENABLED=1  anything else goes to `fly deploy`
#
# FINCH_URL overrides the address checked afterwards (default https://<app>.fly.dev).
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$ROOT"
die() { echo "deploy-api: $*" >&2; exit 1; }

TESTS=1
if [ "${1:-}" = "--skip-tests" ]; then TESTS=0; shift; fi
case "${1:-}" in -h|--help) sed -n '2,10p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;; esac

command -v fly >/dev/null || die "flyctl is not installed (https://fly.io/docs/flyctl/install/)"
APP="$(sed -n 's/^app *= *"\([^"]*\)".*/\1/p' fly.toml)"
[ -n "$APP" ] && [ "$APP" != "CHANGE-ME" ] || die "set the app name in fly.toml first"

node tests/scripts/fly-check.mjs
if [ "$TESTS" = 1 ]; then (cd server && npm test); fi

fly deploy --ha=false "$@"

URL="${FINCH_URL:-https://$APP.fly.dev}"
for _ in $(seq 1 30); do
  if [ "$(curl -s -o /dev/null -w '%{http_code}' "$URL/api/health")" = 200 ]; then
    echo "Deployed: $URL/api/health is ok"
    exit 0
  fi
  sleep 2
done
die "$URL/api/health did not answer 200 within a minute. Read \`fly logs -a $APP\`; roll back with \`fly releases -a $APP\` and \`fly deploy --image <previous image>\`"
