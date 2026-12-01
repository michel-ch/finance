# Finch online server

The backend of the **online version** of Finch: email + password accounts and
server-stored data, serving the online web bundle and the API from one origin.
The offline version (`../web/`, `../android/`) does not use any of this. Design
and the reasoning behind it: `../docs/plans/server-plan.md`.

- `src/app.js` — Express app: `/api/auth/*` (signup, login, logout — revokes
  every session of the account —, me, profile patch, password change, account
  deletion), `/api/data*` (bulk get/put with per-key optimistic versions,
  delete), static serving of the online bundle.
- `src/db.js` — one small query surface over `pg` (production) or PGlite
  (in-process Postgres for dev and tests); `db/migrations/*.sql` are applied at
  start-up and recorded in `schema_migrations`.
- `src/password.js` — scrypt hashing (Node built-in; no native module).
- `src/validate.js` — key namespace, plain-JSON value and credential rules.
- `test/api.test.mjs` — 35 tests against a fresh PGlite database, plus
  `test/config.test.mjs` (3, env parsing): `npm test`.
- `../docs/postman/finch-online.postman_collection.json` — the same API as a
  Postman run (27 requests, every endpoint and guard, fresh account created and
  deleted); `npm run test:api` in `../tests` runs it headless with newman.

Security properties. Covered by a test: Strict, HttpOnly session cookie
(`__Host-` prefixed over HTTPS; 30-day sliding, 90-day absolute; invalidated by
a password change and by sign-out, which revokes every session of the
account); CSRF guard (custom header + same-origin `Origin`/`Sec-Fetch-Site` on
every non-GET); rate limits persisted in Postgres — a hard per-IP cap plus a
per-email cap that throttles wrong guesses but **never locks out a correct
password** (so knowing an address cannot lock its owner out), applied to login
and to the password / account re-auth; identical responses whether or not the
email exists; keys confined to `fc.data.<ownUserId>.<table>`; values must be
plain JSON (no `__proto__`, depth ≤ 24, ≤ 8 MB each, 50 MB per account with
rollback, 64 keys per batch, profile ≤ 64 kB); deleted-key conflicts;
`Cache-Control: no-store` on `/api`; hostile input (NUL / lone surrogates, bad
percent-encoding, unknown Content-Encoding) is a 4xx, never a 500; CSP present;
signup can be closed (`SIGNUP_ENABLED=0`) or limited to listed addresses
(`ALLOWED_EMAILS`) — a 403 that creates nothing, while existing accounts still
log in.
By construction, not by test: constant-time login (scrypt runs against a dummy
hash for unknown emails), the per-IP cap (lifted in tests; `trust proxy`
defaults to 0 so a spoofed `X-Forwarded-For` cannot mint fresh budgets — the
compose deployment sets `TRUST_PROXY=1` for the Caddy hop), no request bodies in
logs, non-root container, secrets read from files, authentication before body
parsing on `/api/data`.

Known and accepted (see `docs/plans/server-plan.md` "Open decisions"): signup returns
409 for a taken email (an existence oracle, rate-limited per IP; closing it
needs an email-verification flow), and session revocation is all-or-nothing (no
per-token `jti`), so signing out a single lost device logs the account out
everywhere.

Known gaps (product decisions, see the plan): no password reset (needs an
email provider), data is plaintext in Postgres for the host admin.

## Run locally, no Docker

```bash
cd tests && npm run build:online        # online/dist
cd ../server && npm install
cp .env.example .env                    # set JWT_SECRET to 32+ random chars
npm run dev                             # http://localhost:3000 — PGlite database in ./data
```

`npm run test:online` in `tests/` does all of that on :8767 with a throwaway
in-memory database and drives the whole stack through Playwright.

## Deploy with Docker

Host needs Docker with Compose v2 and DNS for your domain pointing at it
(Caddy issues the certificate; with `FN_DOMAIN=localhost` it uses its own CA —
smoke-test that with `curl -k` only, not a browser). Open 22, 80 and 443
(tcp, plus 443/udp for HTTP/3) and nothing else. Ports Docker publishes
bypass `ufw`, which is why only Caddy publishes any.

```bash
cd server
cp .env.example .env            # FN_DOMAIN=your.domain.example
mkdir -p secrets
( umask 077                     # subshell: later git pulls keep normal file modes
  openssl rand -base64 48 | tr -d '\n=+/' > secrets/jwt_secret
  openssl rand -base64 32 | tr -d '\n=+/' > secrets/postgres_password
  printf 'postgres://finch:%s@postgres:5432/finch' "$(cat secrets/postgres_password)" > secrets/database_url )
# Compose file secrets are bind mounts that keep host owner and mode. The app
# runs as uid 1000 and reads two of them; Postgres reads its own as root
# before dropping privileges. Nobody else on the host should read any.
sudo chown 1000:1000 secrets/jwt_secret secrets/database_url
sudo chmod 600 secrets/*
node ../tests/scripts/compose-check.mjs                # hardening still in place (needs node + docker CLI only)
docker compose up -d --build
curl https://your.domain.example/api/health    # -> {"status":"ok"} (checks the database too)
```

(On Windows, `py -3 -c "import secrets; print(secrets.token_urlsafe(48))"`
replaces the `openssl` lines.)

**First account.** Signup is closed unless `.env` opens it. Set
`FN_SIGNUP_ENABLED=1` and `FN_ALLOWED_EMAILS=you@example.com`, run
`docker compose up -d app`, sign up, then set `FN_SIGNUP_ENABLED=0` and run
`up -d app` again. Login never depends on these settings.

The image is built from the repo root (`context: ..`). Stage one installs Babel
only (`build-deps/`), compiles the JSX and vendors React/pdf.js (sha384-pinned).
Stage two is the production runtime with the bundle baked in under
`/app/public`. Every container drops all capabilities except the few it needs,
cannot gain privileges, and has memory/CPU/process limits. The app and Caddy
run with a read-only root filesystem, and Postgres is on an internal network
that Caddy cannot reach. `npm run check:compose` in `tests/` fails if any of
this is removed. Caddy has no admin API, caps request bodies at 17 MB,
enforces slow-client timeouts, and writes a JSON access log to stdout.

## Deploy on Fly.io

The alternative to the Docker host above: two Fly apps in one organization,
so each can be updated, restarted and rolled back on its own.

| App | Built from | What it is | Reachable from |
|---|---|---|---|
| API (`fly.toml`, repo root) | `server/fly/Dockerfile` | the web bundle and the API on one origin | the internet, through Fly Proxy (TLS) |
| Database (`server/fly/db/fly.toml`) | `server/fly/db/Dockerfile` | Postgres 16 on a volume mounted at `/data` | your Fly private network only, at `<db-app>.internal:5432` |

What differs from the compose stack:

- **The database app has no public service**, so Fly gives it no public
  address. `pg_hba.conf` accepts one thing: the `finch` role, to the `finch`
  database, from the Fly private network (`fdaa::/8`), with a
  scram-sha-256 password. The `postgres` superuser has no network login at
  all. `finch` is not a superuser. The private network is shared by every app
  in your Fly organization, so the password is the gate: keep other people's
  apps out of that organization.
- **One password, two secrets.** `POSTGRES_PASSWORD` on the database app and
  the same value inside `DATABASE_URL` on the API app. It is in no file.
  `server/fly/db/start.sh` applies the current value on every start, so
  setting both secrets again is the rotation.
- **Only the API sleeps when idle** and wakes on the next request. The
  database app has no proxy in front of it to wake it, so it runs all the
  time (the smallest Machine plus a 1 GB volume).
- **The app does Caddy's jobs**, switched on in `fly.toml`: HSTS (`HSTS=1`),
  the JSON access log (`ACCESS_LOG=1`), and the client address for rate limits
  from `Fly-Client-IP` (`CLIENT_IP_HEADER`), because the last
  `X-Forwarded-For` entry on Fly is the app's own address.
- **One volume on one host.** A lost volume is lost data: keep your own
  off-site backup (below).

`npm run check:fly` in `tests/` fails if the hardening of either app is
removed. Audit: `docs/audits/fly-audit-plan.md`, results in
`docs/audits/fly-audit-2026-11-11.md`.

```bash
# once, from the repo root, with flyctl installed and `fly auth login` done
fly apps create <api>                   # then set app = "<api>" in fly.toml
fly apps create <db>                    # then set app = "<db>" in server/fly/db/fly.toml
fly volumes create finch_pgdata --region cdg --size 1 -a <db>

# one password, held in a shell variable, never printed or written to a file
PW="$(openssl rand -base64 32 | tr -d '\r\n=+/')"
fly secrets set --stage -a <db>  POSTGRES_PASSWORD="$PW"
fly secrets set --stage -a <api> DATABASE_URL="postgres://finch:$PW@<db>.internal:5432/finch" \
                                 JWT_SECRET="$(openssl rand -base64 48 | tr -d '\r\n=+/')"
unset PW

cd tests && npm run check:fly && cd ..
fly deploy server/fly/db --ha=false     # the database first: the API exits at start when it cannot reach it
fly ips list -a <db>                    # must list nothing
fly deploy --ha=false                   # the API
curl https://<api>.fly.dev/api/health   # {"status":"ok"}
```

First account: signup is closed in `fly.toml` (and closed by default in
production when the setting is missing). Open it for one deploy, for your
address only, then close it again:

```bash
fly secrets set --stage ALLOWED_EMAILS=<your address>
fly deploy --ha=false --env SIGNUP_ENABLED=1     # sign up now
fly deploy --ha=false                            # closed again (fly.toml says 0)
```

Backup, encrypted on your own machine before it touches disk (needs `age`):

```bash
fly ssh console -a <db> -C "su-exec postgres pg_dump -Fc finch" | age -r <your age public key> > finch-$(date +%F).dump.age
# restore drill, into a scratch database app with its own volume:
#   age -d finch-<date>.dump.age | fly ssh console -a <scratch-db> -C "su-exec postgres pg_restore -d finch --clean --if-exists"
```

Operations:

- Logs: `fly logs` (API), `fly logs -a <db>` (a short live buffer; ship them
  elsewhere to keep them).
- Update the API: `git pull`, then `server/fly/deploy-api.sh` (runs
  `check:fly` and the server tests, deploys, waits for `/api/health`; extra
  arguments go to `fly deploy`). The database is not touched. Roll back: `fly releases`, then `fly deploy --image <previous image>`.
- Change the database schema: add `server/db/migrations/NNN_what.sql`, then
  `server/fly/deploy-db.sh`. It dumps the database to `server/backups/`
  (gitignored; encrypted when `FINCH_AGE_RECIPIENT` holds an age public
  key), then applies the files the database has not seen, in one
  transaction, as the `finch` role, and records them in `schema_migrations`
  (the table the API uses, so nothing runs twice). It never creates, drops
  or restores a database; a file that drops, truncates or deletes is refused
  unless you pass `--allow-destructive`; a failing file changes nothing.
  `--status` lists applied and pending files. `--docker <container>`
  rehearses against a local container of `server/fly/db`. If you skip the
  script, the API applies pending files itself at its next start.
- Update the database image (a Postgres minor release):
  `server/fly/deploy-db.sh --image` (dump first, then `fly deploy
  server/fly/db --ha=false`). The API stays up, answers 503 on `/api/health`
  and on data calls for the few seconds Postgres is down, and reconnects by
  itself. Take a backup first.
- Restart one without the other: `fly apps restart <api>` or
  `fly apps restart <db>`.
- Rotate the database password: set `POSTGRES_PASSWORD` on `<db>` and
  `DATABASE_URL` on `<api>` to a new value (the block above, without
  `--stage`). Between the two commands the API cannot log in; it recovers
  when the second one lands.
- Revoke every session: set a new `JWT_SECRET` with `fly secrets set`.
- Take the site offline without touching data: `fly scale count 0` (API).
- Shell: `fly ssh console -a <db>`, then `su-exec postgres psql finch` for SQL.
- Volume snapshots: `fly volumes snapshots list <volume id>`. They are a
  convenience, not the backup.
- Custom domain: `fly certs add <domain>`, then the DNS records it prints.

## Update and rollback

The compose project is named `finch`, so the data volume is `finch_pgdata`
whatever the folder is called. Run the test suites on your workstation before
you tag a release (`test:server`, `test:api`, `test:online` in `tests/`), not on
the host: they would put Playwright and newman there. Then on the host:

```bash
git pull                                            # the release commit
node ../tests/scripts/compose-check.mjs
/usr/local/bin/finch-backup                         # migrations are forward-only: dump first
docker tag finch-app:current finch-app:$(date +%F-%H%M)   # keep the running build; never overwritten
docker compose pull                                 # postgres + caddy patches
docker compose build --pull app                     # refreshes the Node base image too
docker compose up -d
curl https://your.domain.example/api/health         # then log in and save once
```

Do this monthly even without code changes, and after any Node or Debian
advisory: `up -d --build` alone reuses the cached base image.

Roll back: `docker images finch-app` lists the kept builds. Set
`FN_RELEASE=<that tag>` in `.env` and run `docker compose up -d --no-build app`.
The value stays in `.env`, so a later `up -d` keeps the rolled-back build. Set
it back to `current` once the fix is out. If the release ran a migration,
restore the pre-deploy dump first.

## Backups

Postgres lives in the `finch_pgdata` volume (survives `down`, not `down -v`).
The dump is every account's ledger in plaintext, so it is encrypted with
[`age`](https://age-encryption.org) before it is written. Only the public key
is on the host; keep the private key offline.

```bash
#!/usr/bin/env bash
# /usr/local/bin/finch-backup  (sudo chmod 700). Silent on success, so cron
# mails you only when it fails; in the crontab:
#   MAILTO=you@example.com
#   15 3 * * * /usr/local/bin/finch-backup
set -euo pipefail
cd /srv/finch/server
dir=/var/backups/finch; mkdir -p "$dir"
f=$dir/finch-$(date +%F).dump.age
# Written as .part until complete: a failed dump never leaves a valid-looking file.
docker compose exec -T postgres pg_dump -U finch -Fc finch | age -r age1<your-public-key> > "$f.part"
mv "$f.part" "$f"
find "$dir" -name 'finch-*.dump.age' -mtime +14 ! -name 'finch-*-01.dump.age' -delete
find "$dir" -name 'finch-*-01.dump.age' -mtime +183 -delete
rsync -a "$dir/" backup-host:finch/     # off-site copy
```

`-T` stops the pseudo-TTY mangling the binary stream. Retention is 14 daily
dumps plus the first of each month for 6 months. `rsync` never deletes on the
backup host, so a compromised server cannot erase the off-site copies. Run
the same two `find` lines there from its own cron. Only then is a deleted
account gone from every backup within 6 months. Restore into a fresh stack (rehearse this
once before you rely on it):
`age -d -i key.txt finch-YYYY-MM-DD.dump.age | docker compose exec -T postgres pg_restore -U finch -d finch --clean --if-exists --single-transaction`.

## Secret rotation

The files are owned by uid 1000 with mode 600, so write them through
`sudo tee`; a plain `>` fails unless your admin user happens to be uid 1000.

```bash
# JWT secret: every session is logged out (expected).
openssl rand -base64 48 | tr -d '\n=+/' | sudo tee secrets/jwt_secret > /dev/null
docker compose restart app

# Database password (POSTGRES_PASSWORD_FILE is only read when the volume is
# first created). Write the new files first, then change the role, then
# restart, so the app never restarts with a stale password.
NEW=$(openssl rand -base64 32 | tr -d '\n=+/')
printf '%s' "$NEW" | sudo tee secrets/postgres_password > /dev/null
printf 'postgres://finch:%s@postgres:5432/finch' "$NEW" | sudo tee secrets/database_url > /dev/null
echo "$NEW"; unset NEW                                  # paste it at the prompt below
docker compose exec postgres psql -U finch -d finch     # then: \password finch
docker compose restart app
```

## Monitoring and incidents

- Point an external uptime monitor at `https://<domain>/api/health` every
  5 minutes. It returns 503 when the database is unreachable. Compose does not
  restart an unhealthy container, so this monitor is the alert.
- Weekly on the host: `npm audit --omit=dev --audit-level=high` in `server/`,
  and an image scan (`trivy image finch-app:current`). Mail yourself the
  output when either fails.
- Logs: `docker compose logs --since 24h caddy app`. Copy them off before they
  rotate (30 MB per service).
- Revoke every session: rotate the JWT secret (above).
- Stop new accounts: `FN_SIGNUP_ENABLED=0` in `.env`, then `docker compose up -d app`.
- Take the site offline without touching data: `docker compose stop caddy`.
- If other people's data may have leaked, tell them. Under the GDPR the
  supervisory authority must be told within 72 hours (art. 33).
