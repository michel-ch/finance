# Plan: security audit for the Fly.io deployment

Goal: before the online version takes real data on Fly.io, prove that the
image, `fly.toml`, the secrets, the database, the edge and the account
boundary are safe, and that every user sees only their own data. This plan
replaces the host and Caddy phases of `docs/audits/deploy-audit-plan.md` (there is no
host to harden and no Caddy on Fly); the image and application findings from
`docs/audits/deploy-audit-2026-11-08.md` carry over and are re-checked, not assumed.

Output: `docs/fly-audit-<date>.md`. Each check gets **pass / fail / n.a.**,
the command or file:line that proves it, and for every fail a fix plus a
regression check (a test, a `check:fly` rule, or a checklist line).

Rules while auditing:

- Report first, fix after the owner picks.
- Live checks target only the owner's own Fly app, with test accounts created
  for the audit and deleted after. No load testing against Fly's shared edge.
- Scanners not already in the repo (`trivy`, `hadolint`, `testssl.sh`) run
  through `docker run --rm <image>`, only after asking. Nothing installed
  globally.
- No secret value is printed, pasted in chat or written to a file in the repo.
- "Pass" needs the command output. Anything not run is listed as skipped.

## What changed against the compose deployment

| Concern | Compose (audited 2026-11-08) | Fly.io | Where it lives now |
|---|---|---|---|
| TLS, HTTP to HTTPS | Caddy | Fly Proxy, `force_https = true` | `fly.toml` |
| HSTS | Caddy | the app, `HSTS=1` | `server/src/app.js`, test "HSTS is sent only when configured" |
| Client address for rate limits | `TRUST_PROXY=1`, rightmost `X-Forwarded-For` | `Fly-Client-IP` (the rightmost `X-Forwarded-For` entry on Fly is the app's own address) | `CLIENT_IP_HEADER`, test "the per-IP limiter keys on the platform client-IP header" |
| Access log | Caddy JSON log | the app, `ACCESS_LOG=1`, read with `fly logs` | test "the access log has method, path, status and client IP" |
| Slow-client timeouts | Caddy `timeouts` | Node `headersTimeout` 10 s, `requestTimeout` 120 s | `server/src/index.js` |
| Body cap | Caddy 17 MB, then Express | Express only (32 kB auth, 16 MB data) | `server/src/app.js` |
| Secrets | files, Compose `secrets:` | `fly secrets` (environment variables in the Machine) | Fly |
| Read-only root filesystem, dropped capabilities | compose flags | not available as flags: a Fly Machine is a microVM | accepted difference, see 2.6 |
| Postgres | container on an internal network | its own Fly app with no public service: private network only, one role, scram-sha-256 password from a secret (decision D1) | `server/fly/db/` |

## Phase 1: Local gates (no Fly account needed)

| # | Check | How |
|---|---|---|
| 1.1 | Server tests | `npm run test:server` (60 tests) |
| 1.2 | API collection | `npm run test:api` |
| 1.3 | Online end-to-end | `npm run test:online` |
| 1.4 | Bundle self-contained | `npm run build:online:check` |
| 1.5 | `fly.toml` hardening | `npm run check:fly` |
| 1.6 | Production dependencies clean | `npm audit --omit=dev` in `server/` |
| 1.7 | Everything to deploy is committed | `git status`: `server/`, `online/`, `fly.toml`, `.dockerignore` are untracked today |
| 1.8 | No secret in the tree or its history | `git grep` for key patterns, `git log -p` on `.env*`; `.env` and `secrets/` gitignored |

## Phase 2: Image and `fly.toml`

| # | Check | How | Known starting point |
|---|---|---|---|
| 2.1 | Base image pinned by digest | read `server/Dockerfile` | open (F8): `node:22-bookworm-slim` is tag-only |
| 2.2 | Image CVE scan | `trivy image` on the image `fly deploy` built (`fly image show`) | not run |
| 2.3 | SBOM kept per release | `trivy image --format cyclonedx` | open (F10) |
| 2.4 | Runtime image holds production files only | `fly ssh console -C "ls -R /app"`; no `.git`, tests, `.env` | proven for compose; repeat on the Fly image |
| 2.5 | Process runs as `node`, not root | `fly ssh console -C "id"` | Dockerfile sets `USER node`; prove Fly honours it |
| 2.6 | Writable root filesystem | accepted or not: nothing in the app writes to disk; a write would be lost on restart | decide and record |
| 2.7 | Build context excludes local files | `.dockerignore` allow-list; `fly deploy --build-only` and check the context size | allow-list present |
| 2.8 | Where the image is built | Fly remote builder or local Docker; who can push to the app's registry | decide and record |
| 2.9 | One Machine, expected size, auto-stop behaves | `fly status`, `fly scale show`; a request wakes a stopped Machine and migrations do not rerun | first deploy with `--ha=false` |
| 2.10 | Only 80/443 are public | `fly services list`; `fly ips list` shows no unexpected address | `http_service` only |

## Phase 3: Secrets and access to Fly

| # | Check | How |
|---|---|---|
| 3.1 | `JWT_SECRET` is 32+ random characters generated on the owner's machine, never in shell history, chat or git | review the command used; `fly secrets list` shows digests only |
| 3.2 | No secret in `fly.toml`, `[env]` or `[build.args]` | `npm run check:fly`; read the file |
| 3.3 | Secrets not visible in logs or error pages | `fly logs` after a deploy and after a forced 500 |
| 3.4 | Fly account: two-factor on, no unexpected org members, no long-lived personal token on a shared machine | Fly dashboard |
| 3.5 | Deploy tokens are app-scoped and can be revoked | `fly tokens list` |
| 3.6 | Rotation works: new `JWT_SECRET` logs every session out; database password rotation keeps the app up | run both once on the live app |
| 3.7 | `fly ssh console` access: who has it, and what a shell on the Machine can read (the environment holds the secrets) | record as residual risk |

## Phase 4: Edge, TLS and headers (live)

| # | Check | How |
|---|---|---|
| 4.1 | TLS protocols, ciphers, certificate chain | `docker run --rm drwetter/testssl.sh <domain>`, SSL Labs |
| 4.2 | `http://` redirects to `https://` on every path, including `/api/*` | `curl -I http://<domain>/api/health` |
| 4.3 | HSTS present on the `fly.dev` name and on the custom domain | `curl -I https://<domain>/` |
| 4.4 | CSP, `nosniff`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy` unchanged behind Fly | `curl -I`; compare with the test server |
| 4.5 | Session cookie is `__Host-`, `Secure`, `HttpOnly`, `SameSite=Strict` | sign in, read `Set-Cookie` |
| 4.6 | Headers Fly adds (`Server`, `Via`, `Fly-Request-Id`) reveal nothing sensitive | `curl -I`; accepted information exposure |
| 4.7 | Custom domain: certificate issued, DNS has no stale record pointing elsewhere, the `fly.dev` name behaves the same | `fly certs check` |
| 4.8 | CSRF guard still matches the origin behind the proxy | a same-origin write succeeds; one with a foreign `Origin` gets 403 |
| 4.9 | Oversized and slow requests are cut off | a 17 MB body gets 413; a stalled header is closed within the timeout |

## Phase 5: Client address and rate limits (live)

The limiter is only as good as the address it keys on, and the Fly docs do not
state every behaviour, so each is measured.

| # | Check | How | Expected |
|---|---|---|---|
| 5.1 | The logged client address is the real one | one request, then `fly logs` | the tester's public IP |
| 5.2 | A client-sent `Fly-Client-IP` is overwritten by the proxy | send the header with a made-up address | the log still shows the real IP; if not, this is a **high** finding (unlimited login guessing) |
| 5.3 | A client-sent `X-Forwarded-For` changes nothing | same, with `X-Forwarded-For` | no effect |
| 5.4 | A client-sent `X-Forwarded-Proto: http` cannot downgrade the cookie or break CSRF | send it on a login | cookie still `Secure`, `__Host-` |
| 5.5 | Login cap holds through the proxy | 31 wrong logins from one address | 429 from the 31st; a second address is unaffected |
| 5.6 | IPv6 clients are limited sensibly | repeat 5.5 over IPv6 | record whether one /64 can mint many budgets |
| 5.7 | The private network bypass | another app in the same Fly org can reach `:3000` on 6PN without the proxy and set any header | keep the org to this app, or record as accepted |

## Phase 6: Accounts and sessions

Re-run the application review from `docs/plans/server-plan.md` against the live app:
signup gate closed (403 for an unlisted address), login indistinguishable for
unknown email and wrong password, password change and "sign out everywhere"
revoke old cookies, the 90-day ceiling, account deletion needs the password.
Each already has a test in `server/test/api.test.mjs`; the audit confirms the
deployed configuration matches the tested one (`SIGNUP_ENABLED`, cookie
flags, `NODE_ENV=production`).

## Phase 7: Each user sees only their own data

| # | Check | How | Known starting point |
|---|---|---|---|
| 7.1 | Every SQL statement on `kv_store` and `users` is bound to the session's user id | read all queries in `server/src/app.js`; none takes a user id from the request | all use `req.user.id` |
| 7.2 | The user id comes only from a verified token | `readSession`: HS256 only, signature, `token_version`, ceiling | tested |
| 7.3 | Keys cannot name another account | `isOwnKey(key, req.user.id)` in `validate.js` | tests "keys are confined to the caller's own fc.data namespace" |
| 7.4 | Cross-account read, overwrite, delete, profile change and revision bump all fail | `server/test/api.test.mjs` "isolation between accounts" | passes |
| 7.5 | The same on the live app with two audit accounts | repeat 7.4 by hand or with the Postman collection | not run |
| 7.6 | No cached response crosses accounts | `/api/*` is `Cache-Control: no-store`; Fly does not cache; confirm no `Fly-Cache-Status: HIT` | header tested locally |
| 7.7 | A shared browser does not leak the previous account | sign out, sign in as another user | `online-flows` "sign-out leaves no data on the device"; unit "account switch" |
| 7.8 | Error messages and logs carry no other user's data | force a 400, 409 and 500; read the response and `fly logs` | access log is path, status, IP only |
| 7.9 | Defence in depth in the database | row-level security on `kv_store` and `users` (migration 002, `asUser`); on the live database: `\d kv_store` shows the policy, and the startup probe passed | added 2026-11-11, tests "row-level security"; proven on PGlite only, so confirm on the real Postgres (superuser and non-superuser login role both) |
| 7.10 | Who else can read everything | the Fly org members, anyone with the database URL, the database provider | plaintext JSONB (see "Encryption at rest" in `server-plan.md`); record as residual risk |

## Phase 8: Database

| # | Check | How |
|---|---|---|
| 8.1 | Not reachable from the internet; on the private network only the `finch` role gets in, with the password | `fly ips list -a <db>` lists nothing; `pg_hba.conf` in the Machine; a wrong password, the `postgres` role and another database are all refused |
| 8.1b | The password is strong, in no file, and the same in both apps | generated with `openssl rand`; `fly secrets list` on both apps; `npm run check:fly` |
| 8.2 | The app's role is not a superuser and owns only its database | `\du` |
| 8.3 | Pooling mode is compatible | migrations use a transaction-level advisory lock and single-connection transactions, which work under transaction pooling; confirm on the chosen service by deploying twice |
| 8.4 | Automatic backups exist; retention is known | provider dashboard (Fly's page does not state it) |
| 8.5 | An independent, encrypted, off-site dump | scheduled `pg_dump` through `fly mpg proxy` or the provider's export, encrypted with `age` |
| 8.6 | Restore drill | restore the latest dump into a scratch database, start the app against it, sign in |
| 8.7 | Region and data residency | cluster in an EU region, matching `primary_region = "cdg"` |
| 8.8 | Storage growth is bounded | 50 MB per account and closed signup; `auth_attempts` pruning works |

## Phase 9: Availability, cost and operations

| # | Check | How |
|---|---|---|
| 9.1 | A spending limit or billing alert is set | Fly dashboard |
| 9.2 | External uptime monitor on `/api/health` | the check also wakes a stopped Machine: pick the interval knowingly |
| 9.3 | Logs are kept somewhere | `fly logs` is a short live buffer; decide whether to ship logs |
| 9.4 | Rollback works | `fly releases`, then `fly deploy --image <previous>`; migrations are additive |
| 9.5 | Take the site offline without touching data | `fly scale count 0` |
| 9.6 | Incident steps written down | revoke sessions, close signup, rotate secrets, GDPR art. 33 notice within 72 hours |

## Decisions for the owner

- **D1. Which Postgres.** Decided 2026-11-11, changed the same day: Postgres
  16 as its own Fly app (`server/fly/db/`), data on a Fly volume, so the
  API and the database are updated and restarted separately. The first
  decision (Postgres inside the API's Machine, unix socket, no password)
  was dropped for that reason. What it costs: the database now listens on
  the Fly private network behind a password (8.1, 8.1b), and it runs all
  the time, because nothing can wake it. 8.3 is n.a. (no pooler), 8.4 is
  Fly volume snapshots, and 8.5/8.6 (your own encrypted dump and a restore
  drill) carry the whole backup story.
- **D2. Row-level security.** Decided 2026-11-11: added (check 7.9).
- **D3. Custom domain or `<app>.fly.dev`.** Decided 2026-11-11: launch on
  `<app>.fly.dev`, custom domain later. Check 4.7 is n.a. until then. When the
  domain is added: run phase 4 again on it, expect every device to sign in
  once more (the session cookie and the local cache belong to the old host
  name), and note that HSTS with `includeSubDomains` on a custom apex affects
  every subdomain of it.
- **D4. Always-on or auto-stop.** Decided 2026-11-11: auto-stop
  (`auto_stop_machines = "stop"`, `min_machines_running = 0`). The first
  request after idle waits for the Machine to boot. This applies to the API
  app only; the database app stays on. An uptime monitor that
  polls more often than the idle window keeps the Machine awake (check 9.2).

## Order of work

1. Phase 1 and the file half of phases 2 and 3 (no Fly account needed).
2. Owner: D1 to D4, create the two apps and the volume, set the secrets, deploy the database, then the API.
3. Phases 4, 5 and 7 live. 5.2 comes first: if it fails, stop and fix before
   opening signup.
4. Phases 8 and 9, then the report.
