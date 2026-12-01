# Online version: design and status

Status: **implemented** (server, online client build, tests, Docker stack).
Not yet done: a real deployment (needs a host and a domain), password reset,
encryption at rest — see "Open decisions" at the end.

## The two versions

Finch is two products from one `webapp/` source, the same way `web/` and
`android/` are two packaging targets (`docs/platforms.md`):

| | Offline | Online |
|---|---|---|
| Storage | `localStorage` only | Postgres via `server/`, `localStorage` as the device cache |
| Account | Local profile + optional PIN (`webapp/auth.js`) | Email + password account (`online/src/auth.js` + `server/`) |
| Network | None, ever | Same-origin `/api/*` calls |
| Backup | Manual export in Settings | Data lives on the server; `pg_dump` for the server itself |
| Ships as | `web/dist/`, the Android APK | `online/dist/`, served by the `server/` container |
| Build | `npm run build:web` | `npm run build:online` (both in `tests/`) |

The offline version keeps every existing guarantee; `CLAUDE.md`'s "no backend,
no network" constraint still describes it exactly. Every file under `webapp/`
is shared; the online bundle differs from the offline one by exactly one file
(`auth.js`, replaced at build time) and three strings of copy.

## Why two builds rather than one app with a sync toggle

Each version has exactly one source of truth. The online version is not
"local-first with sync": the server holds the data, the device holds a cache,
and when they disagree the server wins. That removes merge logic entirely; the
price is that the online version needs the server to boot (it shows a clear
"Finch is offline — try again" page otherwise) and that two devices editing the
same table at the same moment resolve by the rule below, not by merging rows.

## How the online build works

### The one seam

`webapp/store.js` persists through two functions, `save(key, value)` and
`removeKey(key)`. Both write `localStorage` synchronously (every screen reads
synchronously, nothing else changed) and, when `window.FCCloud` exists, report
the write. The offline build never defines `FCCloud`, so these are plain
`localStorage` there. Two places used to bypass the seam and were routed
through it: Settings' delete-profile (now `FCAuth.deleteProfile` →
`FCStore.wipeProfileData`) and the simulator's saved scenarios (now the
`simScenarios` table).

### `online/src/auth.js`

Replaces `webapp/auth.js` in the online bundle. Exposes the same `FCAuth`
surface (`currentProfile`, `login`, `signup`, `updateProfile`, `setPin`,
`requireSession`, ...) backed by `/api/auth/*`, with `fc.profiles.v1` kept as
a one-entry cache of the server profile so synchronous readers work. Also
defines `FCCloud`:

- `onSave` / `onRemove`: mark the key dirty in `fc.cloud.pending` — a queue of
  **keys**, not values (the table in `localStorage` is the value, read at send
  time), stored in `localStorage` so every tab and every reload shares it — and
  flush after 300 ms: one `PUT /api/data/bulk` per burst for the writes
  (`recompute` chains included), one `DELETE` per removed key, one `PATCH` for
  queued profile changes. Each entry remembers the server version it builds on
  and a sequence id, so a write made while a push is in flight is never settled
  away by the push's result. One tab pushes at a time (`navigator.locks`,
  lock `fc.cloud.flush`; without that API each tab pushes on its own), and
  the queue is read again once the lock is held.
- `ready()`: called by `page.js` **before** `seedIfEmpty`. Flushes the queue,
  `GET /api/auth/me` (validates the session, refreshes the profile), and if the
  server's `data_rev` differs from the one last seen, `GET /api/data` and
  rewrite the device cache (never touching keys still in the queue). An
  unchanged account costs one small request per page load, not a full download.
  A push moves the stored revision (`fc.cloud.rev`) forward only when the
  server's answer is exactly one above it: a gap is another device's write,
  so the revision is left alone and the next boot downloads.
  With no network at all but a complete cache on the device, the app still
  boots from the cache and queues writes; with no cache it shows "Finch is
  offline — try again".
- Failures: a network error, a `5xx` or a `429` keeps the queue and retries
  with backoff while a banner says the change is on this device only; a `401`
  wipes the account's data from the device and returns to login; a refused
  write (`4xx`: too large, invalid) is retried key by key so the other keys
  still land, and the refused key is **parked** — kept in the queue, protected
  from hydrate, reported in a banner, pushed again only once that table is
  written again. Nothing is ever dropped silently. Any other error during a
  push (a full device store, a malformed answer) is caught: the queue is
  kept, the banner says so, and the push is retried with backoff.
- The banner sits above the tab bar on mobile and bottom right on desktop
  (the page gets bottom padding so the last row can scroll clear of it). It
  fades in (`.fc-rise`), has a Dismiss button (a dismissed banner stays away
  until the state changes), and when an offline spell ends it says "Synced.
  Your changes reached your account." for 2.5 s before going.
- Signing out revokes every session of the account on the server (the browser
  cannot delete its own HttpOnly cookie, so a best-effort clear would leave a
  live credential on a shared machine) and removes the account's data from the
  device; writes the server never acknowledged keep their value inside their
  queue entry and go up at the account's next sign-in on that device. The
  device remembers whose PIN and unsent profile change it holds
  (`fc.cloud.owner`, kept across sign-out): when a different account signs
  in, or the owner cannot be named, both are removed first. On the server
  the revocation is tied to the cookie's own token version, so a cookie
  that was already revoked cannot sign the account out again.

### Concurrency: versions, not merges

Every key carries a `version`. A write sends the version it last saw; if the
server's is newer (another device wrote) or the key was deleted meanwhile, the
server refuses that key, returns its current state, and the client applies it
locally (writes the value, or removes the key), shows the "updated on another
device — reload" banner, and drops its own attempt. Nothing is lost silently:
the losing write is the one the user just made on the device showing the banner. A key
written again during that round trip is the exception: the newer write is kept,
rebased on the version the server reported, and goes up next. Whole-table blobs are the unit of conflict, which fits a
personal finance app used from one device at a time; per-row merging would be
the next step if that assumption stops holding.

### Device-local, never uploaded

The session marker, the pin-lock flag and the **PIN hash** (`fc.pin.v1`): a
SHA-256 of four digits is the four digits, so it stays on the device even
though the rest of the profile (name, currencies, theme, onboarding state)
lives on the server. `fc.session.v1`, `fc.pinLocked.v1` and `fc.profiles.v1`
are rejected by the server's key rule by construction.

## Server

`server/` — Node 22 + Express + Postgres (PGlite in-process for dev/tests).
`server/README.md` has the run and deploy commands and the full security
properties (most with a test in `server/test/api.test.mjs`). Rate limiting is
worth calling out: the per-email cap throttles wrong guesses but always lets a
correct password through, so an attacker who knows your address cannot lock you
out; the per-IP cap is the hard anti-automation bound and `trust proxy` defaults
to 0 so a spoofed `X-Forwarded-For` cannot sidestep it (compose sets
`TRUST_PROXY=1` because Caddy is the one hop in front).
Every `/api` call is also bounded at 300 a minute per address (in memory),
and health probes share one database check for five seconds.

Schema (`server/db/migrations/001_init.sql`): `users(id, email unique,
password_hash, token_version, profile jsonb, data_rev)`,
`kv_store(user_id, key, value jsonb, version)` with PK `(user_id, key)`, and
`auth_attempts` for the persisted rate limiter. `003_row_bytes.sql` adds
`kv_store.bytes`, the stored size of each value, written with the value: the
quota check sums that column instead of measuring every row on every write.
Migrations run at start-up; on Fly, `server/fly/deploy-db.sh` applies them
ahead of the API (dump first, one transaction, same `schema_migrations`
table) and `server/fly/deploy-api.sh` deploys the API and waits for
`/api/health`.

Row-level security (`002_row_level_security.sql`): the data routes run each
request in one transaction as a restricted role, `finch_rls`, with the account
pinned in `app.user_id` (`asUser` in `server/src/db.js`). Policies on
`kv_store` and `users` then hide every other account's rows from that role,
so a statement that forgot its `WHERE user_id` returns nothing instead of
everyone's data. The role cannot read `password_hash`, email or
`auth_attempts`. Signup, login and migrations keep the login role. It does
not protect against someone holding the database password. Tested on PGlite
(`api.test.mjs` "row-level security") and on Postgres 16 in the Fly image
with a non-superuser login role (`docs/audits/fly-audit-2026-11-11.md`).

API: `POST /api/auth/{signup,login,logout,password}`, `GET /api/auth/me`,
`PATCH /api/auth/profile`, `DELETE /api/auth/account`; `GET /api/data`,
`GET /api/data/rev`, `PUT /api/data/bulk`, `DELETE /api/data/:key`;
`GET /api/health`. Same origin as the bundle, so there is no CORS and the
session cookie is `SameSite=Strict`.

## Deployment

`server/docker-compose.yml` (project `finch`): Caddy (automatic HTTPS, HSTS,
no admin API, 17 MB body cap, timeouts, JSON access log) → app container
(bundle + API, non-root, read-only root filesystem, built from the repo root
so the online bundle is baked in, tagged `finch-app:current` / `previous` for
rollback) → Postgres (not published, on an internal network Caddy cannot
reach, `finch_pgdata` volume). Every service drops all capabilities except
the few it needs, sets `no-new-privileges`, and has memory/CPU/process limits;
`npm run check:compose` (in `tests/`) fails if any of that is removed. Signup
is closed unless `.env` opens it (and, in production, closed when the setting
is missing). Secrets are files under `server/secrets/`
mounted through Compose `secrets:`; the app refuses to start with a short or
placeholder `JWT_SECRET`. postgres and caddy pin the major version; the app's
Node base refreshes with `docker compose build --pull app`. Update, rollback,
encrypted backups, secret rotation and incident steps: `server/README.md`.
Audit: `docs/audits/deploy-audit-2026-11-07.md`.

**Fly.io** is the second target: `fly.toml` at the repo root runs the same
API and bundle as one Fly app behind Fly Proxy, with no Caddy. The app then sends
HSTS itself (`HSTS=1`), writes its own JSON access log (`ACCESS_LOG=1`) and
takes the client address for rate limits from `Fly-Client-IP`
(`CLIENT_IP_HEADER`), because the last `X-Forwarded-For` entry on Fly is the
app's own address; all three are off under compose, where Caddy does them.
Postgres 16 is a second Fly app (`server/fly/db/`, Alpine) with no public
service: it is reachable only on the Fly private network, only as the
`finch` role, with a scram-sha-256 password held in `fly secrets`; its files
are on a Fly volume at `/data`. The API sleeps when idle; the database does
not. Two apps so that each is updated and restarted alone.
`npm run check:fly` (in `tests/`) guards both `fly.toml` files. Steps:
`server/README.md` "Deploy on Fly.io". Audit plan: `docs/audits/fly-audit-plan.md`;
results: `docs/audits/fly-audit-2026-11-11.md`.

## Testing

- `server/`: `npm test` — 60 tests (54 API on a fresh PGlite database, 6
  config parsing), including the signup gate,
  the session lifetime (re-issue, sliding window, 90-day ceiling), quota
  rollback, the bulk cap, deleted-key conflicts and migration idempotence.
- `tests/`: `npm run test:online` — builds `online/dist`, starts the server on
  :8767 with an in-memory database, and runs `online-flows.spec.mjs`: signup,
  write → server, second browser hydrated, offline queue surviving a reload,
  conflict (server wins + banner), pages render with the CSP, a session
  revoked elsewhere returns to login, sign-out leaves no data on the device.
- `tests/unit/online-auth.test.mjs` — the queue in a `node:vm` sandbox with a
  scripted `fetch`: coalescing, in-flight writes, parked keys surviving
  hydrate, backoff, profile patch isolation, offline boot from cache, two
  tabs, account switch, sign-out keeping unsent values, a revision gap, the
  flush lock, a write made during a conflict, an error thrown mid-push
  (16 tests).
- `tests/unit/store-cloud-hook.test.mjs` — the `save`/`removeKey` seam.
- The offline matrix (`npm test`) is unchanged and still enforces that no
  offline page talks to any host but the local server.

## Security review (2026-11-07, pre-deployment)

A review of the whole working tree: server, online client, build, Docker stack,
Android shell. Each candidate finding went to a separate reviewer told to prove
it unexploitable. No high or critical finding survived.

Fixed:

| Finding | Severity | Fix | Proof |
|---|---|---|---|
| Open signup: any visitor can create accounts, each with a 50 MB quota (disk exhaustion; only a per-IP limit) | Medium | `SIGNUP_ENABLED=0` / `ALLOWED_EMAILS` (`server/src/config.js`), checked in `/signup` before any hashing or insert; compose reads `FN_SIGNUP_ENABLED` / `FN_ALLOWED_EMAILS` from `.env` | `server/test/api.test.mjs` "signup gate", `server/test/config.test.mjs` |
| Deploy steps made the secrets world-readable (`chmod 644`) | Low | README: `chown 1000:1000` the two app secrets, `chmod 600` all | doc change |
| Vendored React/pdf.js downloaded without an integrity check, then trusted from cache | Low | `sha384` pin per file in `tests/scripts/build-web.mjs`, checked on download and on every cached copy | a tampered cache fails the build; a fresh download passes |
| Android `allowBackup="true"`: plaintext ledger in cloud backup / device transfer | Low | `allowBackup="false"` + `res/xml/data_extraction_rules.xml` | `aapt2 dump` of the built APK |

Accepted, with reasons:

- **CSP `script-src 'unsafe-inline'`** (Info). 28 pages carry small inline
  `<script>` blocks. No user data reaches an HTML sink (no
  `dangerouslySetInnerHTML`; `innerHTML` is only ever cleared; errors go through
  `textContent`). Hardening path: move the snippets to files or hash them.
- **newman's transitive advisories** in `tests/` (`npm audit`: 1 critical, 12
  high). newman is a dev-only test runner. It is not in the runtime image
  (stage 2 installs `server/` production dependencies only), not in `web/dist`
  and not in the APK. `server/` itself audits clean.
- **The webapp's own pages** still load React from unpkg without `integrity=`
  when served by `serve.py` for local development. The shipped bundles are
  vendored and pinned.
- **Per-email login cap lets a correct password through** by design (no lockout
  of the owner). The per-IP cap, the 12-character minimum and scrypt bound
  guessing.
- **Opt-in TradingView `tv.js`** is live third-party script on the Investments
  page when the user turns the chart on. It cannot be pinned.
- **The PIN** is a device-local convenience lock, not a credential: four digits,
  throttled client-side only.

### Pre-deployment checklist

1. In `tests/`: `npm run test:server`, `test:api`, `test:online`,
   `build:online:check` and `check:compose`. All green.
2. `server/.env`: `FN_DOMAIN` set to the real domain (DNS A/AAAA already
   pointing at the host). Signup stays closed (`FN_SIGNUP_ENABLED=0`) except
   for your first signup (README "First account").
3. `server/secrets/`: generated on the host with `umask 077`, never copied
   through chat or git. Then `chown 1000:1000 jwt_secret database_url` and
   `chmod 600 *`.
4. Host firewall: only 22, 80 and 443 (tcp, plus 443/udp) open. Postgres and
   :3000 are never published (compose keeps them internal). Docker-published
   ports bypass `ufw`.
5. `docker compose up -d --build`, then
   `curl https://<domain>/api/health` returns `{"status":"ok"}`.
   `curl -I https://<domain>/` shows HSTS and CSP.
6. Sign up with an allowed address. A second, unlisted address gets 403.
   Close signup again.
7. Install the encrypted `finch-backup` cron job (README "Backups"), check
   the off-site copy, and restore it once into a scratch stack.
8. An external uptime monitor on `/api/health`.
9. The checks that need Docker or the host: section 9 of
   `docs/audits/deploy-audit-2026-11-07.md` (image scan, Caddyfile validate, TLS,
   firewall, restore drill).

## Open decisions

- **Password reset.** None. A forgotten password means the account's data is
  unreachable through the app (the host admin can still `pg_dump` it). A reset
  flow needs an email provider — a new external dependency to choose.
- **Encryption at rest.** Data is plaintext JSONB readable by whoever runs the
  host. Client-side encryption would fix that but makes a server-side reset
  impossible, so the two decisions go together.
- **Android wrapper for the online version.** Not built. A WebView loading the
  real domain would work as is; packaging the online bundle inside an APK would
  not (the cookie would be third-party to `appassets.androidplatform.net`).
- **Per-device session revocation.** Revocation today is all-or-nothing:
  a password change or sign-out bumps `users.token_version` and invalidates
  every session of the account. Signing out one lost device therefore logs the
  user out everywhere. Selective revocation needs a `jti` per token and a small
  `sessions` (or revoked-token) table — a worthwhile future addition, not a
  current hole, since the safe lever already exists.
- **Signup existence oracle.** Signup returns 409 for an address that already
  has an account, so it reveals membership (rate-limited per IP). Hiding it
  needs the same email-verification flow as password reset, so the two go
  together.
