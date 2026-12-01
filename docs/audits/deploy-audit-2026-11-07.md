# Deployment audit, 2026-11-07

Plan followed: `docs/audits/deploy-audit-plan.md`, phases 1 to 7. Report only: no file
other than this one was changed, nothing was staged or committed.

Environment of this run: Windows workstation, Docker CLI 29.0.1 and Compose
v2.40.3 present but **the Docker daemon was not running**, no scanner
(hadolint, trivy, testssl.sh, nmap) installed, no host and no domain. So:

- `docker compose config` was run (it parses files, no daemon needed).
- Everything needing a built image, a running stack, the real host or the
  domain is **not run**, with the exact command to run later (section 9).
- Where a "needs host" check can still be judged from config files, the
  verdict says "by config" and the live command is listed too.

Status words: **pass**, **fail** (with a severity), **not run** (reason and
command given), **n.a.** (does not apply, or a decision rather than a check).

## 1. Summary of fails

| ID | Check | Severity | One-line fix |
|---|---|---|---|
| F1 | 2.3 No `cap_drop`, no `no-new-privileges` on any service | medium | `cap_drop: [ALL]` + `security_opt: ["no-new-privileges:true"]` on all three, minimal `cap_add` (A.1) |
| F2 | 2.4 No memory / CPU / pids limits | medium | `mem_limit`, `cpus`, `pids_limit` per service (A.1) |
| F3 | 2.5 One flat network: caddy can reach `postgres:5432` | medium | `front` + `back` (`internal: true`) networks, postgres on `back` only (A.1) |
| F4 | 3.7 No access log anywhere (Caddy logs none, the app logs none per request) | medium | `log { output stdout; format json }` in the site block (A.2) |
| F5 | 6.1 Backup is a manual, plaintext `pg_dump` copied off the host | medium | systemd timer / cron running `pg_dump` piped through `age` before it leaves the host (section 7) |
| F6 | X.1 Compose defaults to **open signup** when `.env` is missing or blank | medium | `SIGNUP_ENABLED: ${FN_SIGNUP_ENABLED:-0}` (fail closed) |
| F7 | 5.3 / 1.1 The app's base image is never refreshed: `docker compose pull` skips built images, `up -d --build` reuses the cached `node:22-bookworm-slim` | medium | document and use `docker compose build --pull app && docker compose up -d` |
| F8 | 1.1 Base images pinned by tag only, no digest | low | pin `@sha256:` digests and bump them on a schedule (or accept, see 1.1) |
| F9 | 1.4 Build stage installs the whole `tests/` lockfile (Playwright, newman and its 19 advisories) to run Babel | low | install only `@babel/core` + `@babel/preset-react` in stage 1 |
| F10 | 1.9 No SBOM recorded | low | `trivy image --format cyclonedx` per release |
| F11 | 2.1 Caddy runs as root (image default, no `user:`) | low | `user: "1000:1000"` after a one-time chown of `/data` `/config` (A.1); F1 is the bigger win |
| F12 | 2.2 No read-only root filesystem on app or caddy | low | `read_only: true` + `tmpfs: [/tmp]` (A.1) |
| F13 | 2.7 No `init: true` on the app | low | `init: true` |
| F14 | 3.4 Caddy admin API left on (`localhost:2019` in the caddy container) | low | global `{ admin off }` (A.2) |
| F15 | 3.5 No request body cap at the edge | low | `request_body { max_size 17MB }` (A.2) |
| F16 | 3.6 No explicit server timeouts at the edge | low | global `servers { timeouts { ... } }` (A.2) |
| F17 | 1.6 `.dockerignore` is a denylist; the build context still carries `.playwright-mcp/` (3.1 MB screenshots and console logs), `.claude/`, `tools/`, and has no `**/.env*` / `**/*.jks` rule | low | allowlist `.dockerignore` (A.3) |
| F18 | 4.3 Secret rotation procedure not written | low | add the procedure in 4.3 to `server/README.md` |
| F19 | 4.4 Keystore ignore rules are top-level only: `android/app/release.jks` would be committed | low | `**/*.jks`, `**/*.keystore`, `**/keystore.properties` in `.gitignore` |
| F20 | 6.3 No backup retention; a deleted account lives on in every old dump | low | keep N dumps (e.g. 14 daily + 6 monthly), state it in the README and the privacy text |
| F21 | 7.1 No external uptime monitor; `/api/health` does not touch the database | low | external monitor on `/api/health`; optionally a `SELECT 1` in the handler |
| F22 | 7.2 Deploy procedure incomplete (no tests, no dump before deploy, no smoke login, no `--pull`) | low | step list in 7.2 into `server/README.md` |
| F23 | 7.3 No rollback: the built image is `server-app:latest`, overwritten on every build | low | `image: finch-app:${FN_RELEASE:-current}` and tag each release |
| F24 | 7.4 No incident-response runbook | low | runbook in 7.4 into `server/README.md` |
| F25 | 7.5 No scheduled `npm audit` / image rescan (CI is local-only, `.github/` is gitignored) | low | weekly cron on the host or CI job (7.5) |

Counts: 0 critical, 0 high, 7 medium, 18 low. Info notes are in section 8.

What passed outright: no secret in git history or in the files about to be
committed (4.2); keystore, `.env` and `server/secrets/` ignored (4.4, 1.6);
vendored JS sha384-pinned (1.7); online bundle byte-identical across two
builds (1.8); `server/` production dependencies audit clean (7.5); only Caddy
publishes ports (2.6, by config); healthchecks, restart policies and log
rotation present (2.8, 2.9); `TRUST_PROXY=1` matches the single Caddy hop
(3.8, by config).

## 2. Phase 1: Build and image

### 1.1 Base images pinned by digest - fail (low)

Evidence: `server/Dockerfile:6` and `:15` `FROM node:22-bookworm-slim`;
`server/docker-compose.yml:18` `image: postgres:16-alpine`, `:64`
`image: caddy:2-alpine`. No `@sha256:` anywhere. The compose header
(`docker-compose.yml:6-7`) records this as a deliberate choice so that
patches arrive on `pull`.

Trade-off: digest pins make builds repeatable and stop a hijacked tag, but
then patches only arrive when someone bumps the digest. For a one-person
host, either is defensible if the update cadence is written down (see F7).

Fix (if pinning):

```dockerfile
FROM node:22-bookworm-slim@sha256:<digest> AS bundle
...
FROM node:22-bookworm-slim@sha256:<digest>
```

```yaml
image: postgres:16-alpine@sha256:<digest>
image: caddy:2-alpine@sha256:<digest>
```

Get each digest with `docker buildx imagetools inspect node:22-bookworm-slim`
(the `Digest:` line of the index). Verify / regress: a checklist line "digests
bumped this month", and `grep -c '@sha256:' server/Dockerfile server/docker-compose.yml`
returns 2 and 2.

### 1.2 Dockerfile lint - not run

Reason: no daemon, hadolint not installed. Command:
`docker run --rm -i hadolint/hadolint < server/Dockerfile`.
Expected from reading: DL3003 ("use WORKDIR to switch to a directory") on
`Dockerfile:9` and `:13` (`RUN cd tests && ...`). No other obvious hit
(no `latest`, no `apt-get`, `USER` set, exec-form `CMD`).

### 1.3 Image CVE scan - not run

Reason: no daemon, no trivy. Note the image name: compose has no `image:` key
for `app`, so the built image is **`server-app`** (project name `server` from
the directory), not `finch-app` as the plan says. Commands:

```bash
cd server && docker compose build app
docker run --rm -v /var/run/docker.sock:/var/run/docker.sock aquasec/trivy image --scanners vuln server-app
docker run --rm -v /var/run/docker.sock:/var/run/docker.sock aquasec/trivy image --scanners vuln postgres:16-alpine
docker run --rm -v /var/run/docker.sock:/var/run/docker.sock aquasec/trivy image --scanners vuln caddy:2-alpine
```

Expect findings in npm's own bundled dependencies: the runtime stage keeps
`npm` / `npx` / `corepack` from the base image although nothing runs them.

### 1.4 Build stage installs only what it runs - fail (low)

Evidence: `Dockerfile:8-9` copies `tests/package.json` + lockfile and runs
`npm ci --ignore-scripts --omit=optional`, which installs every dependency
and devDependency: `playwright`, `playwright-core`, `@playwright/test`,
`newman` (`tests/package.json:5-14`). Stage 1 only runs `build-jsx.mjs`
(imports `@babel/core` and `@babel/preset-react`, `build-jsx.mjs:18-19`) and
`build-web.mjs` (no dependencies, `build-web.mjs:11`). `npm audit` in `tests/`
reports 19 advisories (1 critical, 12 high, 6 moderate), all in the newman
tree. Mitigations already present: `--ignore-scripts` (no install-time code
runs) and none of it reaches stage 2. Risk is supply-chain exposure of the
builder plus slower builds.

Fix (stage 1):

Preferred (lockfile-backed): add a tiny `tests/build-deps/package.json`
holding only `@babel/core` and `@babel/preset-react` at the versions locked
today (both 7.29.7), commit its `package-lock.json`, and in stage 1:

```dockerfile
FROM node:22-bookworm-slim AS bundle
WORKDIR /src
COPY tests/build-deps/package.json tests/build-deps/package-lock.json tests/
RUN cd tests && npm ci --ignore-scripts --no-audit --no-fund
```

Quick alternative without a new lockfile (top-level versions pinned,
transitive ones float):
`RUN cd tests && npm install --no-save --no-package-lock --ignore-scripts @babel/core@7.29.7 @babel/preset-react@7.29.7`.
Either way, verify: `docker build --progress=plain ...` shows `added N packages` with N
in the tens, not hundreds, and `docker run --rm --entrypoint ls <stage1> node_modules | grep -c newman`
is 0 (build the stage with `--target bundle -t finch-bundle`).

### 1.5 Runtime: production deps only, no dev files, no `.git`, no secrets - pass by config, not run on the image

Evidence: stage 2 copies only `server/package*.json` (`Dockerfile:18`),
`npm ci --omit=dev --ignore-scripts` (`:19`), `server/src` (`:20`),
`server/db` (`:21`) and the built bundle (`:22`). No `ARG`/`ENV` holds a
secret (`:16` sets `NODE_ENV`, `PORT`, `PUBLIC_DIR` only). Files are
root-owned and the process runs as `node` (`:23`), so the app cannot rewrite
its own code. The bundle that lands in `/app/public` was inspected locally
(`online/dist`, 96 files: html, js, css, fonts, 4 vendored libs; no `.jsx`,
`.md`, `.map`, `.py` or dotfiles).

Proof still needed (not run):

```bash
docker run --rm --entrypoint sh server-app -c 'id; ls -la /app; ls -R /app/src /app/db; ls /app/node_modules'
docker history --no-trunc server-app | grep -iE 'secret|password|token|postgres://' ; echo "exit=$? (1 = clean)"
```

### 1.6 `.dockerignore` keeps secrets, `.env`, data and keystores out - pass for the image, fail (low) for the context (F17)

Evidence: `.dockerignore:14-16` excludes `server/secrets`, `server/.env`,
`server/data`; `:4` excludes `android` (so `android/fn-release.jks` and
`android/keystore.properties` never enter the context); `:2-3` node_modules
and `.git`. The image is safe regardless, because the Dockerfile copies
named paths only.

Gap: it is a denylist. Still sent to the builder: `.playwright-mcp/`
(3.1 MB of app screenshots and console logs, gitignored but not
dockerignored), `.claude/`, `.github/`, `tools/`, `tests/` specs, and any
future `.env`, `*.jks` or secret file outside the listed paths. `*.md` on
`:18` only matches the root (Docker patterns have no implicit `**/`).
Estimated context today about 7 MB.

Fix: allowlist (A.3). Verify: from the repo root,
`docker build --progress=plain -f server/Dockerfile . 2>&1 | grep 'transferring context'`
reports roughly 4 MB, and the build still succeeds.

### 1.7 Vendored JS integrity - pass

Evidence: `tests/scripts/build-web.mjs:34-44` pins sha384 for React, ReactDOM,
pdf.js and its worker; `:121-147` verifies on download and on every cached
copy, with a message that forbids "just update the pin". In Docker the
cache is excluded (`web` in `.dockerignore:5`), so the image build always
re-downloads and re-verifies.

### 1.8 Reproducible bundle - pass (bundle), not run (image)

Evidence: `node build-web.mjs --online` run twice from `tests/`, first output
copied to the scratch directory, then `diff -r <copy> ../online/dist`:
exit 0, 96 files, 3.8 MB. `node build-jsx.mjs --check`: "compiled output is
current". `online/dist` was left rebuilt.

Limits of the proof: same machine, same Node (host 24.2.0; the Docker stage
uses Node 22), same cached vendor files. The image itself is not
reproducible (tag-pinned bases, `npm ci` layer timestamps). To check the
shipped bundle matches the local one once an image exists:

```bash
docker run --rm --entrypoint sh server-app -c 'cd /app/public && find . -type f | sort | xargs sha256sum' > img.sha
(cd online/dist && find . -type f | sort | xargs sha256sum) > local.sha
diff img.sha local.sha
```

### 1.9 SBOM recorded - fail (low)

None exists. Fix, per release:

```bash
docker run --rm -v /var/run/docker.sock:/var/run/docker.sock aquasec/trivy \
  image --format cyclonedx server-app > sbom/finch-app-$(git rev-parse --short HEAD).cdx.json
```

Regress: a line in the deploy procedure (7.2), file kept next to the release tag.

### 1.10 Where the image is built - n.a. (decision)

Today: on the host (`docker compose up -d --build`, README line 85). That
needs outbound access to the npm registry and unpkg on the server, and puts
the full `tests/` dependency tree (F9) on the production host's builder.
Recommendation for a one-person setup: keep building on the host but fix F9
first; move to CI + registry only if a second host appears. Decision for the
owner.

## 3. Phase 2: Container runtime hardening

`docker compose config` (run in `server/`, no `.env` present) resolved the
stack as follows: services `postgres`, `app`, `caddy`; one network
`server_default` for all three; `caddy` publishes 80/tcp and 443/tcp;
`app` and `postgres` publish nothing; `SIGNUP_ENABLED: "1"`,
`ALLOWED_EMAILS: ""`; json-file logging 10m x 3 on all three. No `cap_drop`,
`security_opt`, `read_only`, `user`, `init`, `mem_limit`, `cpus` or
`pids_limit` keys on any service.

### 2.1 Non-root everywhere - pass for app (by config), fail (low) for caddy (F11), postgres by image design

- app: `USER node` (`Dockerfile:23`), uid 1000. Pass by config.
- postgres: the official entrypoint starts as root, creates/chowns the data
  directory, reads `POSTGRES_PASSWORD_FILE`, then re-executes as `postgres`
  through `su-exec`. Expected pass.
- caddy: the official `caddy:2-alpine` image has no `USER`; Caddy, the one
  process parsing traffic from the internet, runs as root in the container.

Fix for caddy (optional after F1, which removes most of the root
capabilities anyway): see A.1. One-time before the first start as non-root:
`docker compose run --rm --no-deps --user 0 --entrypoint chown caddy -R 1000:1000 /data /config`.

Verify (not run): `docker compose exec app id`, `docker compose exec caddy id`,
`docker compose top` (caddy and the postgres backends must not show uid 0).

### 2.2 `read_only` root filesystem - fail (low) (F12)

Neither app nor caddy sets `read_only`. The app writes nothing at run time
(no uploads to disk, logs to stdout); Caddy writes only `/data` and
`/config`, which are volumes. Fix in A.1. Verify:
`docker compose exec app sh -c 'touch /app/x'` fails with "Read-only file
system", and the stack stays healthy through a login and a data save.

### 2.3 `cap_drop: [ALL]`, `no-new-privileges` - fail (medium) (F1)

Evidence: absent from all three services (`docker compose config` output).
Each container keeps Docker's default capability set (CHOWN, DAC_OVERRIDE,
FOWNER, SETUID, SETGID, NET_RAW, ...), and Caddy runs as root with them.

Fix in A.1: app drops all and adds none; caddy adds back `NET_BIND_SERVICE`
only; postgres needs `CHOWN DAC_OVERRIDE FOWNER SETGID SETUID` for its
root-then-drop entrypoint. Verify: `docker compose up -d` reaches healthy,
then `docker inspect --format '{{.Name}} {{.HostConfig.CapDrop}} {{.HostConfig.CapAdd}} {{.HostConfig.SecurityOpt}}' $(docker compose ps -q)`.
Regress with the compose assertion in A.4.

### 2.4 Resource limits - fail (medium) (F2)

Evidence: no `mem_limit`, `cpus`, `pids_limit`. The app accepts 16 MB JSON
bodies (`server/src/app.js:174`) and serves accounts up to 50 MB
(`app.js:18`); a burst of large requests can push the host into swap or the
OOM killer, which may pick Postgres. Fix in A.1 (starting values: app 512m,
postgres 1g, caddy 256m; pids 200/200/100). Verify: `docker stats --no-stream`
under a 16 MB upload, and the A.4 assertion.

### 2.5 Network split - fail (medium) (F3)

Evidence: all three on `server_default` (`docker compose config`). Caddy can
open TCP to `postgres:5432`; postgres can reach `app:3000`, where
`TRUST_PROXY=1` means a spoofed `X-Forwarded-For` from inside the network
would be believed. Fix in A.1 (`front` for caddy and app, `back` with
`internal: true` for app and postgres). Verify:
`docker compose exec caddy getent hosts postgres` prints nothing (the name
does not resolve outside `back`), and A.4.

### 2.6 Only caddy publishes ports - pass by config, not run on host

Evidence: only `caddy` has `ports` (`docker-compose.yml:69-71`); `app` has
`EXPOSE 3000` in the Dockerfile, which publishes nothing. Live check on the
host: `ss -tlnp` shows only `:22`, `:80`, `:443` listening on public
addresses, and `docker compose ps --format '{{.Name}} {{.Ports}}'`.
Note (info): ports Docker publishes bypass `ufw`'s INPUT rules, so the
firewall does not protect a port published by mistake later; A.4 guards it.

### 2.7 `init: true` on the app - fail (low) (F13)

Evidence: absent. Node is PID 1; `server/src/index.js:16-20` does handle
SIGINT/SIGTERM, so shutdown works, and the app spawns no children, so zombie
reaping is moot today. Cheap insurance: `init: true` (A.1). Verify:
`docker compose exec app ps -o pid,comm` shows `docker-init` (or `tini`) as PID 1.

### 2.8 Healthchecks, restart, `depends_on` - pass

Evidence: postgres `pg_isready` every 5s (`docker-compose.yml:29-33`); app
fetches `/api/health` every 30s with a 15s start period (`:56-61`); caddy
waits for app healthy, app waits for postgres healthy (`:53-55`, `:76-78`);
`restart: unless-stopped` on all three. Info: caddy has no healthcheck, and
Compose never restarts an *unhealthy* container (only an exited one); the
external monitor (7.1) covers that. `/api/health` returns ok without touching
the database (`app.js:44`), so a lost DB connection is not seen (F21).

### 2.9 Log rotation bounded - pass

Evidence: `x-logging` json-file `max-size: 10m`, `max-file: 3`
(`docker-compose.yml:9-14`), merged into all three services (confirmed in
the resolved config).

### 2.10 Docker daemon settings - not run (needs host)

Commands on the host:

```bash
cat /etc/docker/daemon.json
ss -tlnp | grep -E ':2375|:2376' ; echo "exit=$? (1 = no TCP socket)"
docker info --format 'live-restore={{.LiveRestoreEnabled}} security={{.SecurityOptions}}'
```

Suggested `daemon.json`: `{"live-restore": true, "no-new-privileges": true, "log-driver": "json-file", "log-opts": {"max-size": "10m", "max-file": "3"}}`.
`userns-remap` is worth considering but changes volume ownership; decide
before the first `up`, not after.

## 4. Phase 3: Edge (Caddy and TLS)

`server/Caddyfile` is 9 lines: one site block `{$FN_DOMAIN:localhost}` with
`encode`, HSTS on non-localhost hosts, `header -Server`, `reverse_proxy app:3000`.
There is no global options block, no `log`, no `request_body`, no `timeouts`.

### 3.1 TLS grade, protocols, OCSP, chain - not run (needs domain)

By config: Caddy's automatic HTTPS defaults (TLS 1.2 and 1.3 only, modern
ciphers, OCSP stapling, ACME certificate) are not overridden. Command:
`docker run --rm drwetter/testssl.sh --quiet --sneaky https://<domain>` and
SSL Labs. Expect A or A+.

### 3.2 HTTP to HTTPS, HSTS - pass by config, not run live

Evidence: a named site address enables Caddy's automatic HTTP->HTTPS
redirect; `Caddyfile:5-6` sends `Strict-Transport-Security: max-age=31536000; includeSubDomains`
on every host except localhost. Commands:
`curl -sI http://<domain>/ | grep -iE '^(HTTP|location)'` (308 to https) and
`curl -sI https://<domain>/ | grep -i strict-transport`.

### 3.3 Response headers - pass by config, not run live

Evidence: the app sets CSP (with `frame-ancestors 'none'`, `object-src 'none'`,
`base-uri 'self'`), `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`,
`Referrer-Policy: no-referrer`, `Permissions-Policy` on every response
(`app.js:276-300`) and drops `X-Powered-By` (`app.js:37`); Caddy strips
`Server` (`Caddyfile:7`; header deletions are deferred to response write, so
they apply to proxied responses). Known and accepted elsewhere:
`script-src 'unsafe-inline'` (`docs/plans/server-plan.md` "Accepted"). Info:
responses Caddy generates itself (502 while the app restarts) carry none of
the app headers. Command: `curl -sI https://<domain>/ ; curl -sI https://<domain>/api/health`
and securityheaders.com.

### 3.4 Caddy admin API off - fail (low) (F14)

Evidence: no global block in `Caddyfile`, so the admin API listens on
`localhost:2019` inside the caddy container. Not reachable from the network
(loopback of that container only), hence low; but anything running in the
caddy container can rewrite the proxy config. Fix (A.2):

```
{
	admin off
}
```

Consequence: `caddy reload` stops working; apply Caddyfile changes with
`docker compose restart caddy`. Verify:
`docker compose exec caddy wget -qO- http://localhost:2019/config/ ; echo "exit=$?"`
is non-zero (connection refused).

### 3.5 Request body cap at the edge - fail (low) (F15)

Evidence: no `request_body` directive. The app already caps bodies
(`express.json` 32 kb on `/api/auth`, `app.js:51`; 16 mb on `/api/data`,
`app.js:174`), so this is defence in depth: Caddy should refuse a 1 GB body
before streaming it to Node. Fix (A.2): `request_body { max_size 17MB }`.
Express's `16mb` is 16 MiB (16,777,216 bytes); Caddy's `MB` is decimal. 17MB
sits just above the app limit, so a borderline body still gets the app's own
JSON 413 and only grossly oversized ones are cut at the edge. Verify:
`head -c 20000000 /dev/zero | curl -s -o /dev/null -w '%{http_code}\n' -X PUT --data-binary @- https://<domain>/api/data`
prints 413, with no matching line in `docker compose logs app`.

### 3.6 Timeouts against slow clients - fail (low) (F16)

Evidence: no `servers { timeouts }`. Caddy's built-in defaults (idle 5m,
read_header 1m, no read_body or write timeout; check against
`docker compose exec caddy caddy version`) leave the body read unbounded at
the edge; Node's own `requestTimeout` (300 s default) is the only backstop.
Fix (A.2): `read_header 10s`, `read_body 2m` (a 16 MB upload at 1 Mbit/s
takes about 130 s), `idle 2m`; leave `write` unset because a 50 MB account
download on a slow link can legitimately take minutes. Verify: open a
connection that sends headers then one byte per 10 s
(`(printf 'PUT /api/data HTTP/1.1\r\nHost: <domain>\r\nContent-Length: 100\r\n\r\n'; while sleep 10; do printf x; done) | openssl s_client -quiet -connect <domain>:443`)
and confirm Caddy closes it after about 2 minutes.

### 3.7 Access logs - fail (medium) (F4)

Evidence: no `log` directive in `Caddyfile`, and the app writes no
per-request log (`index.js:10,13` and `app.js:265` are its only output:
migrations, the listen line, and 500 errors with method and path). After an
incident there would be no record of who called what.

Fix (A.2): `log { output stdout; format json }` in the site block. stdout
goes to Docker's json-file driver, which already rotates at 10m x 3. Caddy
redacts `Cookie`, `Set-Cookie` and `Authorization` from logs by default
(unless `log_credentials` is turned on, which it is not), and the API takes
no query-string parameters (`grep req.query server/src/*.js` is empty), so no
credential or ledger data reaches the log. Client IPs are personal data:
the 30 MB rotation bounds their retention; state that in the privacy text.
Verify: `docker compose logs caddy | tail -1` is a JSON line with
`"request":{"remote_ip":...,"uri":"/api/health"...}` and `"Cookie":["REDACTED"]`
after a logged-in request.

### 3.8 `X-Forwarded-For` overwritten, app trusts exactly 1 hop - pass by config, not run live

Evidence: compose sets `TRUST_PROXY: 1` (`docker-compose.yml:45`), parsed at
`config.js:27`, applied at `app.js:38`; the local default is 0
(`.env.example:27`). Caddy 2.5+ with no `trusted_proxies` discards a
client-supplied `X-Forwarded-For` and sets it to the real peer address, so
`req.ip` is the client. The per-IP limiter keys on it (`app.js:54`, `:85`).
Live test:

```bash
curl -s -o /dev/null -w '%{http_code}\n' -X POST https://<domain>/api/auth/login \
  -H 'Content-Type: application/json' -H 'X-Requested-With: FinchOnline' \
  -H 'X-Forwarded-For: 203.0.113.9' -d '{"email":"nobody@example.invalid","password":"wrong-password-123"}'
docker compose exec -T postgres psql -U finch -d finch -c \
  "select scope, at from auth_attempts where scope like 'login-ip:%' order by id desc limit 3"
```

Pass if the scope shows your real IP, never `203.0.113.9`. Requires F3 to be
airtight: today any container on the shared network can reach `app:3000`
directly and set the header itself.

### 3.9 Unknown `Host` gets no app - pass by config, not run live

Evidence: the only site is `{$FN_DOMAIN}`; on HTTPS an unknown SNI has no
certificate (on-demand TLS is off), on HTTP an unmatched host is not
proxied. Commands:
`curl -sk -o /dev/null -w '%{http_code}\n' -H 'Host: evil.example' https://<ip>/`
(TLS alert or no app content) and
`curl -s -H 'Host: evil.example' http://<ip>/api/health` (must not return `{"status":"ok"}`).

## 5. Phase 4: Secrets lifecycle

### 4.1 Generated on the host, mode 600, owned by the reading uid - pass (procedure), not run (host)

Evidence: `server/README.md:76-84`: `openssl rand` on the host, `chown 1000:1000`
the two app-read files (app runs as uid 1000), `chmod 600 secrets/*`;
`postgres_password` stays owned by the admin and is read by the postgres
entrypoint as root. `config.js:5-8` reads `*_FILE` paths; `config.js:12-14`
refuses a short or "changeme" JWT secret. Hardening (info): run `umask 077`
before generating, so files are never briefly 0644 between `>` and `chmod`.
Host check: `stat -c '%U:%G %a %n' server/secrets/*` shows `1000:1000 600`
for `jwt_secret` and `database_url`, `<admin>:<admin> 600` for
`postgres_password`.

### 4.2 Never in git, never in the image, never in logs - pass (git, config), not run (image)

Git, all refs, 76 commits: `git log --all -S<string>` returned no commit for
`JWT_SECRET=`, `postgres://`, `BEGIN PRIVATE`, `BEGIN RSA`, `BEGIN OPENSSH`,
`.jks`, `storePassword`, `keyPassword`, `POSTGRES_PASSWORD=`, `DATABASE_URL=`,
`AKIA`, `ghp_`, `github_pat_`, `xoxb-`, `AIza`. `sk-` matched three commits
on `AGENTS.md` / `docs/README.md`, but the regex `sk-[A-Za-z0-9_-]{20,}` matched
nothing (ordinary words like "risk-"). The generic `[A-Za-z0-9+/]{40,}` sweep
hit only SRI `integrity="sha384-..."` hashes, lockfile hashes and file paths.
No secret-bearing file is tracked (`git ls-files | grep -E '\.jks$|keystore|\.env$|secrets/|\.pem$'` empty).

Important caveat: `server/`, `online/`, `android/`, `.dockerignore` and
`docs/postman/` are **untracked**, so history says nothing about them yet.
The 38 files a `git add` would pick up there were scanned in the working
tree: only placeholders (`.env.example:20` "changeme...", README
`<password>`, test-only secrets in `server/test/*.mjs`). Re-run this check
after the first commit of `server/`.

Image: by config no secret is copied or set (1.5). Not run:
`docker history --no-trunc server-app` (command in 1.5).

Logs: `config.js:13` names the variable, never the value; `app.js:265` logs
method, path (no query) and the error message; nothing logs request bodies.
Pass by reading.

### 4.3 Rotation procedure written and rehearsed - fail (low) (F18)

Not written anywhere (`grep -i rotat server/README.md docs/plans/server-plan.md`
is empty). Procedure to add to `server/README.md`:

```bash
# JWT secret: logs every session out (expected)
umask 077; openssl rand -base64 48 | tr -d '\n=+/' > secrets/jwt_secret
sudo chown 1000:1000 secrets/jwt_secret
docker compose restart app            # the secret is read once at start-up

# Database password: POSTGRES_PASSWORD_FILE is only read on first init
NEW=$(openssl rand -base64 32 | tr -d '\n=+/')
docker compose exec -T postgres psql -U finch -d finch -c "ALTER ROLE finch PASSWORD '$NEW'"
printf '%s' "$NEW" > secrets/postgres_password
printf 'postgres://finch:%s@postgres:5432/finch' "$NEW" > secrets/database_url
sudo chown 1000:1000 secrets/database_url; chmod 600 secrets/*
docker compose restart app
unset NEW
```

(The new password appears briefly on the `psql` command line; to avoid that,
run `docker compose exec postgres psql -U finch -d finch` and use `\password finch`.)

Regress: rehearse once on a scratch stack and record the date in the
pre-deployment checklist.

### 4.4 Android keystore stays ignored and backed up - pass (ignored), fail (low) (F19), not run (backup)

Evidence: `git check-ignore -v` matches `android/fn-release.jks`
(`.gitignore:94`), `android/keystore.properties` (`:93`), `server/secrets/*`
(`:98`), `server/.env` and root `.env` (`:51`); `server/.env.example` is
re-included (`:101`). Both keystore files exist on disk and are untracked.
`android` is in `.dockerignore`.

Gap: `android/app/release.jks` and `android/app/upload.keystore` are **not
ignored** (tested with `git check-ignore --no-index`). Fix in `.gitignore`:

```
**/*.jks
**/*.keystore
**/keystore.properties
```

Verify: `git check-ignore -v --no-index android/app/x.jks` prints a rule.
Offline backup of the keystore: owner to confirm (losing it means no update
to the installed APK can ever be signed again).

## 6. Phase 5: Host - not run (needs host)

| # | Status | Command / note |
|---|---|---|
| 5.1 | not run | `sudo ufw status verbose` or `sudo nft list ruleset`; from another machine `nmap -Pn -p- <host>` and `nmap -Pn -sU --top-ports 50 <host>`. Expect 22, 80, 443 only. Docker-published ports bypass ufw (2.6). Note: HTTP/3 needs `443/udp` (section 8, I1). |
| 5.2 | not run | `sudo sshd -T | grep -E 'passwordauthentication|permitrootlogin|pubkeyauthentication'` (expect no, no, yes); `sudo fail2ban-client status sshd` |
| 5.3 | **fail (medium) (F7)** for the documented cadence; host part not run | The compose comment (`docker-compose.yml:6-7`) says patches "arrive on the next `docker compose pull`". True for postgres and caddy; **false for the app**, whose base `node:22-bookworm-slim` is only refreshed by `docker compose build --pull`. README line 85 uses `up -d --build` without `--pull`, which reuses the cached base and the cached `npm ci` layer. Fix: document `docker compose pull && docker compose build --pull app && docker compose up -d` monthly (and after any Node or Debian advisory). Host: `systemctl status unattended-upgrades`, `cat /etc/apt/apt.conf.d/20auto-upgrades`. |
| 5.4 | not run | `id <admin>`; `getent group docker` lists only the admin (docker group = root). |
| 5.5 | not run | `df -h /var/lib/docker <backup dir>`; alert at 80 % (monitoring agent or a cron `df` check). Backups must not live on the Docker disk only. |
| 5.6 | not run | `timedatectl` shows `System clock synchronized: yes`. |

## 7. Phase 6 and 7: Data protection, recovery, operations

### 6.1 Scheduled, encrypted, off-site `pg_dump` - fail (medium) (F5)

Evidence: `server/README.md:97-102` gives a correct manual command
(`pg_dump -Fc`, `-T`) and says "copy the file off the host", with no
schedule and no encryption. The dump is the whole ledger of every account
in plaintext. Fix (systemd timer or cron, as the admin user):

```bash
# /usr/local/bin/finch-backup  (age public key only on the host; private key offline)
set -euo pipefail
cd /srv/finch/server
f=/var/backups/finch/finch-$(date +%F).dump.age
docker compose exec -T postgres pg_dump -U finch -Fc finch | age -r age1<recipient> > "$f"
rclone copy "$f" offsite:finch/      # or scp/rsync to another machine
```

`crontab`: `15 3 * * * /usr/local/bin/finch-backup`. Verify: the file is
non-empty, `age -d -i key.txt f | pg_restore -l | head` lists tables, and the
off-site copy exists.

### 6.2 Restore drill - not run (needs host)

Command (scratch project, so the live volume is untouched):

```bash
cp -r server /tmp/finch-drill && cd /tmp/finch-drill
docker compose -p finch-drill up -d postgres
age -d -i key.txt latest.dump.age | docker compose -p finch-drill exec -T postgres pg_restore -U finch -d finch --clean --if-exists --single-transaction
docker compose -p finch-drill up -d   # then log in through a tunnel, compare /api/data/rev
```

Record the time it took. Note the drill needs its own `secrets/` and must not
publish 80/443 while the live stack runs (override `ports`).

### 6.3 Retention - fail (low) (F20)

No policy. Fix: keep 14 daily and 6 monthly, delete older in the backup
script (`find /var/backups/finch -name '*.age' -mtime +14 ...`), and say in
the README / privacy text that a deleted account disappears from backups
after at most 6 months.

### 6.4 Volume permissions - not run (needs host)

Expected pass by image design (initdb sets 0700). Command:
`docker compose exec postgres stat -c '%U %a' /var/lib/postgresql/data`
(expect `postgres 700`) and `sudo ls -ld /var/lib/docker/volumes/server_pgdata/_data`.

### 7.1 External uptime monitor - fail (low) (F21)

Nothing configured. Fix: any external checker on
`https://<domain>/api/health` every 5 minutes with an email alert. Note that
the handler (`app.js:44`) answers without querying the database; adding a
`SELECT 1` there would make both this monitor and the compose healthcheck
see a dead DB connection (an app-code change, owner's call).

### 7.2 Deploy procedure - fail (low) (F22)

`server/README.md:67-95` plus `docs/plans/server-plan.md:189-207` cover first
install. Missing for every later deploy:

1. `git pull` the release commit; in `tests/`: `npm run test:server`, `test:api`, `test:online`, `build:online:check`.
2. Backup now (`/usr/local/bin/finch-backup`), because migrations are forward-only.
3. `docker tag finch-app:current finch-app:previous` (after F23).
4. `docker compose pull && docker compose build --pull app && docker compose up -d`.
5. `curl https://<domain>/api/health`, then a real login and one save.
6. Record the SBOM (1.9).

### 7.3 Rollback - fail (low) (F23)

Evidence: `app` has `build:` and no `image:`, so each build overwrites
`server-app:latest`; there is no previous image to return to. Fix:

```yaml
  app:
    image: finch-app:${FN_RELEASE:-current}
    build: ...
```

Roll back with `FN_RELEASE=previous docker compose up -d app`; if the
release ran a migration, restore the pre-deploy dump first.

### 7.4 Incident response - fail (low) (F24)

Not written. Content for `server/README.md`:

- Logs: `docker compose logs --since 24h caddy app` (access log after F4); copy them off before they rotate (30 MB per service).
- Revoke every session: rotate `JWT_SECRET` (4.3), `docker compose restart app`.
- Close signup: `FN_SIGNUP_ENABLED=0` in `.env`, `docker compose up -d app`.
- Take the site down: `docker compose stop caddy` (data untouched).
- Who to tell: the account holders; if other people's personal data leaked, the GDPR breach-notification rule (art. 33, supervisory authority within 72 hours) may apply.

### 7.5 Dependency watch - pass (snapshot), fail (low) for the schedule (F25)

Evidence: `npm audit --omit=dev` in `server/`: "found 0 vulnerabilities";
runtime tree `express@4.22.3`, `jsonwebtoken@9.0.3`, `pg@8.23.1`. No schedule
exists (`.github/` is gitignored, `.gitignore:38-39`). Fix: weekly cron on
the host,
`cd /srv/finch/server && npm audit --omit=dev --audit-level=high && docker run --rm -v /var/run/docker.sock:/var/run/docker.sock aquasec/trivy image --exit-code 1 --severity HIGH,CRITICAL server-app`,
mailing the output on a non-zero exit.

### X.1 (extra) Compose default opens signup - fail (medium) (F6)

Evidence: `docker-compose.yml:48-49` `SIGNUP_ENABLED: ${FN_SIGNUP_ENABLED:-1}`,
`ALLOWED_EMAILS: ${FN_ALLOWED_EMAILS:-}`. With no `server/.env` (the state of
this checkout) `docker compose config` resolves `SIGNUP_ENABLED: "1"`,
`ALLOWED_EMAILS: ""`, and `config.js:31-35` then lets anyone sign up and
claim 50 MB. `.env.example:11-12` ships the same open values. The fix
documented in `docs/plans/server-plan.md:163` therefore fails open if the owner
forgets one step.

Fix:

```yaml
      SIGNUP_ENABLED: ${FN_SIGNUP_ENABLED:-0}
```

and in `.env.example` `FN_SIGNUP_ENABLED=0` with a comment "set to 1 together
with FN_ALLOWED_EMAILS for the first signup". Optionally make the domain
mandatory too: `FN_DOMAIN: ${FN_DOMAIN:?set FN_DOMAIN in server/.env}`.
Verify / regress: with no `.env`, `docker compose config | grep SIGNUP_ENABLED`
prints `"0"` (add to A.4).

## 8. Info notes (no fix required)

- I1. HTTP/3: Caddy advertises h3 but only `443/tcp` is published; clients
  fall back silently. Publish `"443:443/udp"` or ignore.
- I2. The compose project name comes from the directory (`server`), so the
  data volume is `server_pgdata`. Running compose from a renamed or copied
  directory starts against an empty database. Adding `name: finch` at the top
  of the compose file fixes it, but only **before** the first deploy (after,
  it orphans the volume).
- I3. The postgres entrypoint exports the password read from
  `POSTGRES_PASSWORD_FILE` into its process environment
  (`/proc/<pid>/environ` inside that container). Accepted by the official
  image design.
- I4. Compose does not restart unhealthy containers; the external monitor
  (7.1) is the only alert.
- I5. `.gitignore:55` `*secret*` would silently ignore any future source file
  with "secret" in its name (e.g. `server/src/secrets.js`).
- I6. The plan calls the image `finch-app`; compose actually builds
  `server-app` (1.3). F23's `image:` key makes the plan's name true.
- I7. `encode zstd gzip` compresses authenticated JSON; BREACH-style attacks
  need cross-site authenticated requests, which the `SameSite=Strict` cookie
  and the CSRF guard rule out. n.a.
- I8. Traffic between app and postgres is plaintext on the Docker network
  (no `sslmode`). Acceptable on one host once F3 isolates `back`.

## 9. Not run: commands for later

Needs the Docker daemon (local is fine):

| # | Command |
|---|---|
| 1.2 | `docker run --rm -i hadolint/hadolint < server/Dockerfile` |
| 1.3 | `cd server && docker compose build app`, then `docker run --rm -v /var/run/docker.sock:/var/run/docker.sock aquasec/trivy image server-app` (and `postgres:16-alpine`, `caddy:2-alpine`) |
| 1.5 | `docker run --rm --entrypoint sh server-app -c 'id; ls -la /app; ls /app/node_modules'`; `docker history --no-trunc server-app` |
| 1.6 | from repo root: `docker build --progress=plain -f server/Dockerfile . 2>&1 \| grep 'transferring context'` |
| 1.8 | sha256 list of `/app/public` in the image vs `online/dist` (commands in 1.8) |
| 1.9 | `docker run --rm -v /var/run/docker.sock:/var/run/docker.sock aquasec/trivy image --format cyclonedx server-app > sbom.cdx.json` |
| 2.1-2.4, 2.7 | after `docker compose up -d`: `docker compose exec app id`, `docker compose exec caddy id`, `docker compose top`, `docker inspect` (2.3), `docker stats --no-stream` |
| 2.5 | `docker compose exec caddy getent hosts postgres` (expect nothing after F3) |
| 3.4 | `docker compose exec caddy wget -qO- http://localhost:2019/config/` (expect failure after F14) |

Needs the real host and domain:

| # | Command |
|---|---|
| 2.6 | `ss -tlnp`; `docker compose ps --format '{{.Name}} {{.Ports}}'` |
| 2.10 | `cat /etc/docker/daemon.json`; `ss -tlnp \| grep -E ':2375\|:2376'`; `docker info` |
| 3.1 | `docker run --rm drwetter/testssl.sh https://<domain>`; SSL Labs |
| 3.2, 3.3 | `curl -sI http://<domain>/`; `curl -sI https://<domain>/`; securityheaders.com |
| 3.5, 3.6 | oversized body and slow-body tests (commands in 3.5, 3.6) |
| 3.7 | `docker compose logs caddy \| tail -1` after a logged-in request |
| 3.8 | spoofed `X-Forwarded-For` login, then `auth_attempts` query (command in 3.8) |
| 3.9 | `curl -sk -H 'Host: evil.example' https://<ip>/`; same over http |
| 4.1 | `stat -c '%U:%G %a %n' server/secrets/*` |
| 5.1-5.6 | table in section 6 |
| 6.2, 6.4 | restore drill and `stat` (section 7) |

## Appendix A. Proposed snippets

### A.1 `server/docker-compose.yml` (only the changed keys)

```yaml
services:
  postgres:
    networks: [back]
    security_opt: ["no-new-privileges:true"]
    cap_drop: [ALL]
    cap_add: [CHOWN, DAC_OVERRIDE, FOWNER, SETGID, SETUID]   # root-then-su-exec entrypoint
    mem_limit: 1g
    cpus: 1.0
    pids_limit: 200

  app:
    image: finch-app:${FN_RELEASE:-current}                  # F23
    networks: [front, back]
    init: true                                               # F13
    read_only: true                                          # F12
    tmpfs: [/tmp]
    security_opt: ["no-new-privileges:true"]
    cap_drop: [ALL]
    mem_limit: 512m
    cpus: 1.0
    pids_limit: 200
    environment:
      SIGNUP_ENABLED: ${FN_SIGNUP_ENABLED:-0}                # F6

  caddy:
    networks: [front]
    user: "1000:1000"            # F11, after the one-time chown of /data and /config (2.1)
    read_only: true
    tmpfs: [/tmp]
    security_opt: ["no-new-privileges:true"]
    cap_drop: [ALL]
    cap_add: [NET_BIND_SERVICE]
    mem_limit: 256m
    cpus: 0.5
    pids_limit: 100

networks:
  front:
  back:
    internal: true
```

If Caddy then fails to bind :80/:443 as uid 1000, add
`sysctls: { net.ipv4.ip_unprivileged_port_start: 0 }` to the caddy service
(Docker 20.10+ already sets it by default) or drop the `user:` line and keep
the rest. If postgres fails to start, `docker compose logs postgres` names the
missing capability.

### A.2 `server/Caddyfile`

```
{
	admin off
	servers {
		timeouts {
			read_header 10s
			read_body 2m
			idle 2m
		}
	}
}

{$FN_DOMAIN:localhost} {
	encode zstd gzip
	request_body {
		max_size 17MB
	}
	log {
		output stdout
		format json
	}
	# HSTS only on a real domain (see the original comment)
	@real not host localhost
	header @real Strict-Transport-Security "max-age=31536000; includeSubDomains"
	header -Server
	reverse_proxy app:3000
}
```

Validate without starting the stack:
`docker run --rm -v "$PWD/server/Caddyfile:/etc/caddy/Caddyfile:ro" -e FN_DOMAIN=example.com caddy:2-alpine caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile`.

### A.3 `.dockerignore` as an allowlist

```
*
!webapp/
!online/src/
!tests/package.json
!tests/package-lock.json
!tests/scripts/build-jsx.mjs
!tests/scripts/build-web.mjs
!server/package.json
!server/package-lock.json
!server/src/
!server/db/
**/node_modules
**/__pycache__
**/*.pyc
```

### A.4 Regression check: compose assertions

A script (e.g. `tests/scripts/compose-check.mjs`, run in the pre-deployment checklist
and in CI once CI exists) that fails on any regression of F1, F2, F3, F6, F12,
F13 and 2.6:

```bash
cd server && docker compose config --format json | node -e '
const c = JSON.parse(require("fs").readFileSync(0, "utf8")); const fail = [];
for (const [n, s] of Object.entries(c.services)) {
  if (!(s.cap_drop || []).includes("ALL")) fail.push(n + ": cap_drop ALL");
  if (!(s.security_opt || []).includes("no-new-privileges:true")) fail.push(n + ": no-new-privileges");
  if (!s.mem_limit || !s.pids_limit || !s.cpus) fail.push(n + ": resource limits");
  if (n !== "caddy" && s.ports) fail.push(n + ": publishes ports");
}
if (c.services.caddy.networks.back) fail.push("caddy is on back");
if (!c.networks.back || !c.networks.back.internal) fail.push("back is not internal");
if (!c.services.app.read_only || !c.services.app.init) fail.push("app: read_only/init");
if (c.services.app.environment.SIGNUP_ENABLED !== "0") fail.push("signup open by default");
if (fail.length) { console.error(fail.join("\n")); process.exit(1); } console.log("compose ok");'
```

Run it with no `server/.env` present (or `--env-file /dev/null`) so the
defaults are what is tested.
