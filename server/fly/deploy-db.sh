#!/usr/bin/env bash
# Update the Fly.io database app without touching the data in it.
#
# Applies the SQL files in server/db/migrations/ that the database has not
# seen yet, in name order, in ONE transaction: if any statement fails,
# nothing is changed. Applied files are recorded in the schema_migrations
# table, the same one the API uses at start, so nothing ever runs twice.
# It never creates, drops or restores the database, and it takes a dump
# before it changes anything.
#
#   server/fly/deploy-db.sh              apply the pending SQL files
#   server/fly/deploy-db.sh --status     list applied and pending files, change nothing
#   server/fly/deploy-db.sh --image      also redeploy the Postgres image first
#                                        (a few seconds of downtime; the volume is kept)
#   -y                   do not ask for confirmation
#   --no-backup          skip the dump (only for a database with nothing in it)
#   --allow-destructive  let a file DROP, TRUNCATE or DELETE
#   --docker NAME        rehearse against a local container of server/fly/db instead of Fly
#
# To change the schema: add server/db/migrations/NNN_what_it_does.sql (next
# number, lower case), run the server tests, then this script.
#
# The dump goes to server/backups/ (gitignored). It holds every account's
# data: set FINCH_AGE_RECIPIENT to an age public key to have it encrypted.
set -euo pipefail
export MSYS_NO_PATHCONV=1   # Git Bash must not rewrite the remote command line

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
MIGRATIONS="$ROOT/server/db/migrations"
DB_TOML="$ROOT/server/fly/db/fly.toml"

MODE=apply IMAGE=0 YES=0 BACKUP=1 DESTRUCTIVE=0 DOCKER=""
while [ $# -gt 0 ]; do
  case "$1" in
    --status) MODE=status ;;
    --image) IMAGE=1 ;;
    -y|--yes) YES=1 ;;
    --no-backup) BACKUP=0 ;;
    --allow-destructive) DESTRUCTIVE=1 ;;
    --docker) DOCKER="${2:?--docker needs a container name}"; shift ;;
    -h|--help) sed -n '2,25p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
    *) echo "unknown option: $1 (see --help)" >&2; exit 2 ;;
  esac
  shift
done
die() { echo "deploy-db: $*" >&2; exit 1; }

if [ -n "$DOCKER" ]; then
  TARGET="container $DOCKER"
  [ "$IMAGE" = 0 ] || die "--image deploys to Fly; it cannot be combined with --docker"
  # $1 is a shell command line with no single quotes in it.
  remote() { docker exec "$DOCKER" sh -c "$1"; }
else
  command -v fly >/dev/null || die "flyctl is not installed (https://fly.io/docs/flyctl/install/)"
  APP="$(sed -n 's/^app *= *"\([^"]*\)".*/\1/p' "$DB_TOML")"
  [ -n "$APP" ] && [ "$APP" != "CHANGE-ME-db" ] || die "set the app name in server/fly/db/fly.toml first"
  TARGET="Fly app $APP"
  remote() { fly ssh console -a "$APP" -C "sh -c '$1'"; }
fi
PSQL="su-exec postgres psql -X -q -v ON_ERROR_STOP=1 -d finch"

# ---- what is applied, what is pending ----
applied="$(remote "$PSQL -At -c \"SELECT name FROM schema_migrations ORDER BY 1\" 2>/dev/null || true" | tr -d '\r')"
pending=()
for f in "$MIGRATIONS"/*.sql; do
  name="$(basename "$f")"
  [[ "$name" =~ ^[0-9]{3}_[a-z0-9_]+\.sql$ ]] || die "bad migration file name: $name (want NNN_lower_case.sql)"
  grep -qxF "$name" <<<"$applied" || pending+=("$name")
done

echo "Target: $TARGET"
echo "Applied: $(echo $applied | tr '\n' ' ')"
echo "Pending: ${pending[*]:-none}"
[ "$MODE" = status ] && exit 0
if [ ${#pending[@]} -eq 0 ] && [ "$IMAGE" = 0 ]; then echo "Nothing to do."; exit 0; fi

# ---- refuse SQL that removes data unless asked ----
if [ "$DESTRUCTIVE" = 0 ]; then
  for name in "${pending[@]}"; do
    if sed 's/--.*//' "$MIGRATIONS/$name" | grep -qiE 'DROP[[:space:]]+(TABLE|DATABASE|SCHEMA|COLUMN)|TRUNCATE|DELETE[[:space:]]+FROM'; then
      die "$name drops, truncates or deletes. Read it again; if that is intended, rerun with --allow-destructive"
    fi
  done
fi

if [ "$YES" = 0 ]; then
  read -r -p "Apply to $TARGET? [y/N] " answer
  [ "$answer" = y ] || [ "$answer" = Y ] || die "cancelled, nothing changed"
fi

# ---- dump first ----
if [ "$BACKUP" = 1 ]; then
  umask 077
  mkdir -p "$ROOT/server/backups"
  out="$ROOT/server/backups/finch-$(date -u +%Y%m%dT%H%M%SZ).dump"
  # base64 over the wire: a binary dump does not survive every terminal layer.
  remote "su-exec postgres pg_dump -Fc finch | base64" | tr -d '\r' | base64 -d > "$out"
  [ "$(head -c 5 "$out")" = PGDMP ] || { rm -f "$out"; die "the dump did not come back intact; nothing was changed"; }
  if [ -n "${FINCH_AGE_RECIPIENT:-}" ]; then
    command -v age >/dev/null || die "FINCH_AGE_RECIPIENT is set but age is not installed"
    age -r "$FINCH_AGE_RECIPIENT" -o "$out.age" "$out" && rm -f "$out" && out="$out.age"
  else
    echo "Note: this dump is not encrypted (set FINCH_AGE_RECIPIENT to encrypt it)."
  fi
  echo "Dump: $out ($(wc -c < "$out") bytes)"
fi

# ---- optionally the Postgres image (the volume, and so the data, is kept) ----
if [ "$IMAGE" = 1 ]; then
  (cd "$ROOT" && node tests/scripts/fly-check.mjs && fly deploy server/fly/db --ha=false)
  for _ in $(seq 1 30); do remote "$PSQL -At -c \"SELECT 1\" >/dev/null 2>&1" && break; sleep 2; done
fi
[ ${#pending[@]} -gt 0 ] || { echo "Image deployed; no SQL pending."; exit 0; }

# ---- one script, one transaction, run as the app's own role ----
# As `finch`, so new objects belong to the role the API uses; the lock is the
# one the API takes, so the two cannot apply the same file at once.
script="$(
  echo "SET client_min_messages = warning;"
  echo "SET ROLE finch;"
  echo "CREATE TABLE IF NOT EXISTS schema_migrations (name TEXT PRIMARY KEY, applied_at TIMESTAMPTZ NOT NULL DEFAULT now());"
  echo "BEGIN;"
  echo 'DO $$ BEGIN PERFORM pg_advisory_xact_lock(727001); END $$;'
  for name in "${pending[@]}"; do
    echo "SELECT NOT EXISTS (SELECT 1 FROM schema_migrations WHERE name = '$name') AS todo \\gset"
    echo "\\if :todo"
    echo "\\echo applying $name"
    cat "$MIGRATIONS/$name"; echo
    echo "INSERT INTO schema_migrations (name) VALUES ('$name');"
    echo "\\endif"
  done
  echo "COMMIT;"
)"
remote "echo $(printf '%s' "$script" | base64 | tr -d '\r\n') | base64 -d | $PSQL -f -" \
  || die "the SQL failed and was rolled back: the database is as it was"

echo "Now applied: $(remote "$PSQL -At -c \"SELECT name FROM schema_migrations ORDER BY 1\"" | tr -d '\r' | tr '\n' ' ')"
