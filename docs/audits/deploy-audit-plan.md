# Plan: deployment audit (standard and secure)

Goal: before the online version goes on a real host, prove that the build,
the container stack, the host and the run-time operations follow standard
practice and leave no exposed surface. Scope: `server/Dockerfile`,
`server/docker-compose.yml`, `server/Caddyfile`, `.dockerignore`, the secrets
flow, the host itself, backups, updates and incident response. The application
code was reviewed separately (`docs/plans/server-plan.md`, "Security review").

Output: `docs/deploy-audit-<date>.md`. Each check gets **pass / fail / n.a.**,
the command or file:line that proves it, and for every fail a fix plus a
regression check (a test, a CI step, or a line in the pre-deployment checklist).

Rules while auditing:
- Report first, fix after the owner picks.
- Scanners not already in the repo (`hadolint`, `trivy`, `testssl.sh`, `nmap`)
  are run through `docker run --rm <image>`, with no global install, and only
  after asking.
- Live checks target only hosts the owner names.

## Phase 1: Build and image (supply chain)

| # | Check | How | Known starting point |
|---|---|---|---|
| 1.1 | Base images pinned by **digest**, not just by tag | read Dockerfile/compose | `node:22-bookworm-slim`, `postgres:16-alpine` and `caddy:2-alpine` are tag-only |
| 1.2 | Dockerfile lint | `docker run --rm -i hadolint/hadolint < server/Dockerfile` | not run yet |
| 1.3 | Image CVE scan, OS and npm layers | `trivy image finch-app`, plus postgres and caddy | not run yet |
| 1.4 | Build stage installs only what it runs | read stage 1 | it runs `npm ci` on the whole `tests/` lockfile (newman, Playwright) when it only needs Babel |
| 1.5 | Runtime has production dependencies only, no dev files, no `.git`, no secrets | `docker run --rm finch-app ls -R /app`, `docker history --no-trunc` | stage 2 looks clean; prove it |
| 1.6 | `.dockerignore` keeps secrets, `.env`, data and keystores out of the context | read the file, then `docker build` with `--progress=plain` and check the context size | covers `server/secrets` and `.env` |
| 1.7 | Vendored JS integrity | `build-web.mjs` sha384 pins | done (2026-11-07) |
| 1.8 | Reproducible: the same commit gives the same bundle | build twice, diff `online/dist` | not run yet |
| 1.9 | SBOM recorded for the release | `trivy image --format cyclonedx` | none |
| 1.10 | Where the image is built | decide: on the host (needs internet and dev dependencies there) or in CI, pushed to a registry | built on the host today |

## Phase 2: Container runtime hardening (compose)

| # | Check | Target |
|---|---|---|
| 2.1 | Non-root everywhere | app runs as `USER node`; confirm the effective uid of the caddy and postgres processes |
| 2.2 | `read_only: true` root filesystem plus `tmpfs` where needed | app, caddy |
| 2.3 | `cap_drop: [ALL]` (caddy adds back only `NET_BIND_SERVICE`), `security_opt: [no-new-privileges:true]` | all three |
| 2.4 | Resource limits: `mem_limit`, `cpus`, `pids_limit` | all three (a runaway request cannot take the host down) |
| 2.5 | Network split: `front` (caddy <-> app) and `back` (app <-> postgres, `internal: true`) | today all three share one default network, so caddy can reach postgres |
| 2.6 | Only caddy publishes ports; postgres and :3000 are never published | `docker compose config`, `ss -tlnp` on the host |
| 2.7 | `init: true` on the app (signal handling, zombie reaping) | app |
| 2.8 | Healthchecks and `restart` policies sane, `depends_on` gated on health | already present; verify |
| 2.9 | Log rotation bounded | `x-logging` 10m x 3, present |
| 2.10 | Docker daemon: no TCP socket, `userns-remap` considered, `live-restore` | host `daemon.json` |

## Phase 3: Edge (Caddy and TLS)

| # | Check | How |
|---|---|---|
| 3.1 | TLS grade, protocols, OCSP, cert chain | `docker run --rm drwetter/testssl.sh <domain>` and SSL Labs |
| 3.2 | HTTP redirects to HTTPS, HSTS on the real domain | `curl -I http://<domain>`, `curl -I https://<domain>` |
| 3.3 | Response headers: CSP, `X-Content-Type-Options`, `Referrer-Policy`, frame-ancestors, no `Server` | `curl -I`, securityheaders.com |
| 3.4 | Caddy admin API off or unreachable (`admin off` in the global block) | Caddyfile |
| 3.5 | Request body cap at the edge (`request_body max_size`) matching the app's largest limit | Caddyfile |
| 3.6 | Timeouts against slow-client attacks (`servers { timeouts {...} }`) | Caddyfile |
| 3.7 | Access logs on, without query strings or cookies, rotated | Caddy logs nothing by default; incident response needs them |
| 3.8 | `X-Forwarded-For` overwritten by Caddy, and the app trusts exactly 1 hop | spoof the header from outside, then check `auth_attempts.scope` |
| 3.9 | Only the domain is served; an unknown `Host` gets no app | `curl -H 'Host: evil' https://<ip> -k` |

## Phase 4: Secrets lifecycle

| # | Check |
|---|---|
| 4.1 | Generated on the host, mode 600, owned by the reading uid (README updated 2026-11-07) |
| 4.2 | Never in git (`git log -p -S` for each secret's prefix), never in the image (`docker history`), never in logs |
| 4.3 | Rotation procedure written and rehearsed: a new `JWT_SECRET` logs every session out (expected); the DB password changes via `ALTER ROLE` and both secret files |
| 4.4 | The Android release keystore and `keystore.properties` stay gitignored and backed up offline (confirmed ignored 2026-11-07) |

## Phase 5: Host

| # | Check |
|---|---|
| 5.1 | Firewall: inbound 22, 80 and 443 only (`ufw status` / `nft list ruleset`); external `nmap -Pn -p- <host>` from another machine |
| 5.2 | SSH: keys only, no root login, fail2ban or an equivalent |
| 5.3 | Automatic security updates for the OS; a documented cadence for `docker compose pull && up -d` (images are tag-pinned so patches arrive) |
| 5.4 | Non-root admin user; membership of the `docker` group is equivalent to root, so keep it minimal |
| 5.5 | Disk: alert at 80 %; the Postgres volume and the backups do not share one full disk |
| 5.6 | Clock sync (session expiry depends on it) |

## Phase 6: Data protection and recovery

| # | Check |
|---|---|
| 6.1 | Scheduled `pg_dump` (cron or a systemd timer), **encrypted** (`age`/`gpg`) before leaving the host, kept off-site |
| 6.2 | Restore drill: a fresh stack from the latest dump, log in, data matches; record the time it takes |
| 6.3 | Retention: how many dumps, for how long; deleting an account also ages out of the backups |
| 6.4 | Volume permissions: `pgdata` owned by postgres, not world-readable |

## Phase 7: Operations

| # | Check |
|---|---|
| 7.1 | External uptime monitor on `/api/health` |
| 7.2 | Deploy procedure written step by step: pull the commit, run the tests, build, `up -d`, health check, smoke login |
| 7.3 | Rollback: keep the previous image tag; migrations are forward-only, so take a dump before every deploy |
| 7.4 | Incident response: where the logs are, how to revoke every session (rotate `JWT_SECRET`), how to close signup (`FN_SIGNUP_ENABLED=0`), who to tell |
| 7.5 | Dependency watch: `npm audit` in `server/` and an image rescan on a schedule |

## Phase 8: Report and fix

1. Fill the table, attach the scanner output, and mark each fail by severity.
2. The owner picks the fixes. Each fix lands with its check: a compose
   assertion via `docker compose config`, a test, or a checklist line.
3. Re-run the failed checks and the full test matrix, then update
   `docs/plans/server-plan.md` "Pre-deployment checklist".

Effort: phases 1-2 and 4 can be done locally today. Phases 3, 5 and 6.2 need
the real host and domain.
