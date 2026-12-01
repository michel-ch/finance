#!/bin/sh
# Prepare the volume, make sure the `finch` role and database exist with the
# current password, then become Postgres (as PID 1 it takes SIGINT from Fly as
# a fast, clean shutdown).
#
# Reachable only on the Fly private network (this app has no public service
# and no public address), only for the `finch` role, only with the password
# from the POSTGRES_PASSWORD secret. `finch` is not a superuser.
set -eu

: "${POSTGRES_PASSWORD:?set it with: fly secrets set POSTGRES_PASSWORD=...}"
[ "${#POSTGRES_PASSWORD}" -ge 24 ] || { echo "POSTGRES_PASSWORD must be at least 24 characters" >&2; exit 1; }
# fdaa::/8 is the Fly private network (6PN). Override only for local tests.
ALLOW_CIDR="${PG_ALLOW_CIDR:-fdaa::/8}"

SOCKET_DIR=/run/postgresql
mkdir -p "$PGDATA" "$SOCKET_DIR"
chown postgres:postgres "$PGDATA" "$SOCKET_DIR"
chmod 700 "$PGDATA"

if [ ! -s "$PGDATA/PG_VERSION" ]; then
  su-exec postgres initdb --auth-local=peer --auth-host=scram-sha-256 --encoding=UTF8 --locale=C.UTF-8 >/dev/null
  FIRST_RUN=1
fi

# Rewritten on every start; edits made by hand are lost.
printf '%s\n' \
  "local all   postgres              peer" \
  "host  finch finch   $ALLOW_CIDR   scram-sha-256" > "$PGDATA/pg_hba.conf"
chown postgres:postgres "$PGDATA/pg_hba.conf"

# Socket only while the role is set up: nothing can connect before the password is in place.
su-exec postgres pg_ctl -w -t 60 start -o "-c listen_addresses=" >/dev/null
if [ "${FIRST_RUN:-}" = 1 ]; then
  # CREATEROLE: migration 002 creates the one restricted role (row-level security).
  su-exec postgres psql -v ON_ERROR_STOP=1 -q -c "CREATE ROLE finch LOGIN CREATEROLE" -c "CREATE DATABASE finch OWNER finch"
fi
# Every start: a new secret value is the rotation. psql quotes the variable.
printf '%s\n' "ALTER ROLE finch PASSWORD :'pw'" | su-exec postgres psql -v ON_ERROR_STOP=1 -q -v pw="$POSTGRES_PASSWORD"
su-exec postgres pg_ctl -w -t 30 -m fast stop >/dev/null

exec su-exec postgres postgres -c "listen_addresses=*" -c password_encryption=scram-sha-256
