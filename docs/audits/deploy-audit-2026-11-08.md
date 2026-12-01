# Deployment audit, 2026-11-08 (re-run after fixes)

Plan followed: `docs/audits/deploy-audit-plan.md`, phases 1 to 7, against the current
working tree. Previous run: `docs/audits/deploy-audit-2026-11-07.md` (F1-F25, I1-I8).
Report only: no file other than this one was changed, nothing was installed,
staged or committed, `online/dist` was left as it was.

Environment: Windows workstation, Docker CLI 29.0.1, Compose v2.40.3, **Docker
daemon not running** (not started), no hadolint / trivy / testssl.sh / nmap /
caddy / age installed, no host, no domain. Node 24.2.0 on the workstation (the
image uses Node 22).

Status words: **resolved**, **partly** (fixed, with a gap named), **still open**,
**pass**, **fail** (severity), **not run** (command given), **n.a.**

## 1. Summary

### 1.1 Previous findings

| ID | Check | Status | Evidence | Remaining gap |
|---|---|---|---|---|
| F1 | 2.3 cap_drop / no-new-privileges | resolved | `docker-compose.yml:24-26` anchor merged at `:32`, `:61`, `:95`; `cap_add` `:35` (postgres), `:96` (caddy); resolved config shows all three | live `docker inspect` not run |
| F2 | 2.4 resource limits | resolved | `:36-38`, `:65-67`, `:99-101`; config: 1073741824 / 536870912 / 268435456 bytes | see N5 (app heap vs quota) |
| F3 | 2.5 network split | resolved | `:39`, `:68`, `:102`, `:117-120`; config: `finch_back internal: true`, caddy on `front` only | see N8 (app egress) |
| F4 | 3.7 access log | resolved | `Caddyfile:23-26` | live log line not checked |
| F5 | 6.1 scheduled encrypted dump | partly | `server/README.md:131-153` | script not runnable as written, no failure handling (N2); cron not installed (host) |
| F6 | X.1 signup fails open | resolved | `docker-compose.yml:77`, `.env.example:10`; empty-env config `SIGNUP_ENABLED: "0"`; asserted by `compose-check.mjs:29` | app default without compose is still open (`config.js`, info) |
| F7 | 5.3 app base never refreshed | resolved | `README.md:120-128`, compose header `:6-8` | - |
| F8 | 1.1 digest pins | still open (low) | `Dockerfile:6,17`, `docker-compose.yml:30,93` tag-only | owner decision, unchanged |
| F9 | 1.4 build stage installs test tooling | resolved | `Dockerfile:8-11`; `server/build-deps` lock: 47 packages, 0 newman/playwright entries, `npm audit` 0 | N3 moves the test tooling onto the host instead |
| F10 | 1.9 SBOM | still open (low) | nothing records one; README "Monitoring" mentions a scan, not an SBOM | - |
| F11 | 2.1 caddy runs as root | still open (low, reduced) | no `user:` on caddy; now root with only `NET_BIND_SERVICE`, read-only root, no-new-privileges | accept, or apply the old A.1 `user:` |
| F12 | 2.2 read-only root | resolved | app `:63-64`, caddy `:97-98` | live write test not run |
| F13 | 2.7 init | resolved | `:62` | - |
| F14 | 3.4 admin API | resolved | `Caddyfile:3` | live check not run |
| F15 | 3.5 edge body cap | resolved | `Caddyfile:18-20` (17 MB decimal > 16 MiB app limit) | live 413 test not run |
| F16 | 3.6 edge timeouts | resolved | `Caddyfile:4-11` | live slow-body test not run |
| F17 | 1.6 dockerignore denylist | resolved | `.dockerignore:4-16` allow-list; stage-1 simulation built a byte-identical bundle from only these paths (section 2, 1.6) | `webapp/` is allowed whole (info in 1.6) |
| F18 | 4.3 rotation procedure | partly | `README.md:155-170` | commands fail when the admin is not uid 1000 (N1); not rehearsed |
| F19 | 4.4 nested keystores not ignored | resolved | `.gitignore:93-95`; `git check-ignore --no-index` matches `android/app/release.jks`, `android/app/upload.keystore`, `android/app/keystore.properties`, `x/y/z.jks` | offline keystore backup: owner to confirm |
| F20 | 6.3 retention | partly | `README.md:144-151` | off-site `rsync -a` (`:146`) has no delete, so old dumps live forever off-site and the "gone within 6 months" sentence (`:150-151`) is false |
| F21 | 7.1 health does not touch DB | resolved | `app.js:44-49` `SELECT 1` -> 503; test `api.test.mjs:74-83` passes | external monitor itself: host |
| F22 | 7.2 deploy procedure | resolved | `README.md:110-129` | N3 (where the tests run), SBOM step absent (F10) |
| F23 | 7.3 rollback | partly | `docker-compose.yml:56`, config `image: finch-app:current`, `README.md:119,127-129` | three gaps, see 7.3 |
| F24 | 7.4 incident runbook | resolved | `README.md:172-186` | - |
| F25 | 7.5 scheduled audit/scan | partly | `README.md:177-179` says "weekly", gives no cron line or script | still a manual intention |

Counts for F1-F25: **17 resolved, 5 partly, 3 still open** (F8, F10, F11, all low).

| Info | Status | Evidence |
|---|---|---|
| I1 HTTP/3 port | resolved | `docker-compose.yml:108`, README `:71-72` opens 443/udp |
| I2 project name | resolved | `docker-compose.yml:15`; volume `finch_pgdata`; asserted `compose-check.mjs:24` |
| I3 postgres password in entrypoint env | unchanged, accepted | image design |
| I4 unhealthy not restarted | unchanged, now documented | `README.md:174-176` |
| I5 `*secret*` gitignore | still open | `.gitignore:55` (and `*credentials*` `:56`); hides nothing today (`git ls-files -o -i` over the build inputs is empty) |
| I6 image name | resolved | `finch-app:current` |
| I7 BREACH | n.a. | unchanged |
| I8 plaintext app<->postgres | acceptable now | `back` is internal (`:120`) |

### 1.2 New findings

| ID | Severity | Finding | One-line fix |
|---|---|---|---|
| N1 | low | Secret commands assume the admin is uid 1000: after `sudo chown 1000:1000` + mode 600, the rotation's `> secrets/jwt_secret` / `> secrets/database_url` fail with "Permission denied" and `chmod 600 secrets/*` fails with "Operation not permitted". The DB rotation then changes the role password (`\password`) but not `database_url`, and the app restart loses the database. | write through `sudo tee` and use `sudo chmod`; write the new files before `\password` |
| N2 | low | The backup script cannot run as written: no `#!/usr/bin/env bash` (cron's `/bin/sh` is dash, `set -o pipefail` is not portable), no `chmod +x`, no `mkdir -p /var/backups/finch`; a failed `pg_dump` leaves a truncated `.dump.age` that looks valid and gets synced; no alert; the crontab owner (needs docker access) is not named. | shebang + `mkdir -p` + write `"$f.part"` then `mv` + mail on failure, installed in root's (or the docker-group admin's) crontab |
| N3 | low | `README.md:117` runs `test:server`, `test:api`, `test:online` **on the production host**: that needs `npm install` in `tests/` there (Playwright plus browsers, newman with 19 advisories: 1 critical, 12 high, 6 moderate, re-measured today) and server dev deps. F9 kept that tree out of the image; this puts it on the host. | run the suites on the workstation/CI at the release commit; on the host only `node ../tests/scripts/compose-check.mjs` (built-ins only) |
| N4 | low | A `umask 077` shell (the README sets it in the deploy block `:78` and the rotation block `:158`, both in the interactive shell) followed by `git pull` writes changed files 0600. Caddy is root **without** DAC_OVERRIDE, so it cannot read a 0600 Caddyfile owned by the admin; `COPY` keeps source modes, so `/app/src/*.js` and `/app/public/*` would be root-owned 0600 and unreadable by `node` (uid 1000). | run `umask 077` in a subshell `( umask 077; ... )`; optionally `RUN chmod -R a+rX /app` before `USER node` |
| N5 | low (not decidable statically) | `mem_limit: 512m` on the app vs the 50 MB per-account quota (`app.js:18`). Node sizes the V8 heap from the cgroup limit (about 256 MB old space at 512 MB). `GET /api/data` parses every JSONB value into objects (`app.js:182-185`) and stringifies the whole account in one response; near quota this can exceed the heap, crash the process, and repeat on each load by that user. | load-test a 45-50 MB account; if it fails raise `mem_limit` (1g) or lower the quota |

Info notes (no severity): N6 pg_isready during first init, N7 health endpoint
cost and logging, N8 app has internet egress via `front`, N9 compose-check
coverage gaps, N10 Caddy behaviour under the new hardening, N11 deploy inputs
still untracked, N12 Node keep-alive vs Caddy upstream, N13 doc drift. Details
in the phase sections.

New: 0 critical, 0 high, 0 medium, 5 low, 8 info.

**Precondition before any deploy (N11):** the whole deploy stack is still
untracked: `server/`, `online/src/`, `.dockerignore`, `tests/scripts/build-web.mjs`,
`tests/scripts/compose-check.mjs`, 10 `webapp/fonts/*.woff2` (`git ls-files -o
--exclude-standard`). The documented deploy starts with `git pull` on the host,
which would fetch none of it. Commit first; re-run the 4.2 secret scan after
that commit.

### 1.3 Static checks run today

| Check | Result |
|---|---|
| `docker compose --env-file <empty> config` in `server/` | exit 0; name `finch`; only caddy publishes (80/tcp, 443/tcp, 443/udp); `SIGNUP_ENABLED: "0"`, `TRUST_PROXY: "1"`; networks `finch_front`, `finch_back` (internal) |
| `npm run check:compose` (tests/) | `compose hardening ok`, exit 0 |
| compose-check mutation test (scratch copy: `internal: false`, signup default 1, no-new-privileges removed) | exit 1 naming all five regressions; scratch copy deleted |
| `npm audit --omit=dev` in `server/` | found 0 vulnerabilities |
| `npm audit` in `server/build-deps` | found 0 vulnerabilities |
| `npm test` in `server/` | 39 tests, 39 pass, 0 fail |
| git history secret scan, all refs, 76 commits | 0 commits for every marker (section 5, 4.2) |
| `git check-ignore -v --no-index` keystore and secret paths | all ignored (section 5, 4.4) |
| Dockerfile stage 1 simulated in the scratchpad | `npm ci` 47 packages, `build-jsx.mjs`: nothing to do, `build-web.mjs --online`: 92 copied + 4 vendored (fresh downloads, sha384 verified); `diff -r` against `online/dist`: exit 0, 96 files, 3.8 MB; scratch copy deleted |
| `node build-jsx.mjs --check`, `node build-web.mjs --online --check` | current / self-contained |

## 2. Phase 1: Build and image

### 1.1 Digest pins - still open (low, F8)

Unchanged: `Dockerfile:6`, `:17` `node:22-bookworm-slim`; `docker-compose.yml:30`
`postgres:16-alpine`, `:93` `caddy:2-alpine`. The update cadence is now written
(`README.md:120-128`), which was the condition for accepting tag pins. Owner
decision; if accepted, record it in `docs/plans/server-plan.md` "Accepted".

### 1.2 Dockerfile lint - not run

Expected from reading: DL3003 on `Dockerfile:11` and `:15` (`RUN cd tests && ...`;
`WORKDIR /src/tests` would silence it). Nothing else obvious.

### 1.3 Image CVE scan - not run

Image name is now `finch-app:current` (resolved config). The runtime stage
still carries the base image's `npm`/`npx`/`corepack`; expect scanner hits there.

### 1.4 Build stage installs only what it runs - pass (F9 resolved)

`Dockerfile:10-11` copies `server/build-deps/package.json` and its lockfile into
`tests/` and runs `npm ci --ignore-scripts`. `server/build-deps/package.json`
lists only `@babel/core` and `@babel/preset-react` 7.29.7 (matching
`tests/package-lock.json`); its lockfile has 47 packages and no newman or
playwright entry. `build-jsx.mjs:18-19` resolves Babel from `tests/node_modules`
(confirmed by the simulation). Nit: no `--no-audit --no-fund`, so the build
still calls the registry's audit endpoint; harmless.

### 1.5 Runtime contents - pass by config, not run on the image

Unchanged from 2026-11-07: stage 2 (`Dockerfile:17-27`) copies `server/package*`,
`npm ci --omit=dev --ignore-scripts`, `server/src`, `server/db`, the bundle;
`USER node`. Note for N4: files are root-owned with the **source** mode bits.

### 1.6 Build context - pass (F17 resolved)

`.dockerignore:4` `*` then `:5-13` re-includes exactly what `Dockerfile` COPYs
(`webapp`, `online/src`, `tests/scripts/build-jsx.mjs`, `tests/scripts/build-web.mjs`,
`server/build-deps`, `server/package.json`, `server/package-lock.json`,
`server/src`, `server/db`); `:14-16` drop `node_modules` and Python caches
inside them. Every file the build steps read is covered:
`build-jsx.mjs:25-26` reads `webapp/components`, `webapp/desktop`,
`webapp/build`; `build-web.mjs:23-26` reads `webapp/` and `online/src/auth.js`
and writes `web/.vendor-cache` and `online/dist` inside the build stage.
Proof: the stage-1 simulation used only those paths and produced a bundle
byte-identical to `online/dist`. Allowed paths total about 3.1 MB on disk
(was about 7 MB).

Info: `webapp/` is allowed whole, and `build-web.mjs:56-57` excludes only
`serve.py`, `__pycache__`, `_template.html`, `.jsx`, `.pyc`, `.md`. Any other
stray file under `webapp/` on the build machine is published at `/app/public`.
On a clean clone there is none (`git ls-files -o -i --exclude-standard webapp`
is empty).

### 1.7 Vendored JS integrity - pass

`build-web.mjs:34-44`, `:121-147`. Re-proven today: the simulation had no cache,
downloaded all four files from unpkg and verified their sha384.

### 1.8 Reproducible bundle - pass (bundle), not run (image)

Simulated stage 1 vs the existing `online/dist`: `diff -r` exit 0. Same limits
as before: Node 24 here, Node 22 in the image (`docker build --target bundle`
not run).

### 1.9 SBOM - still open (low, F10)

### 1.10 Where the image is built - n.a. (decision)

Still on the host. Interacts with N3: building on the host is fine, testing on
it is what drags the test tooling there.

## 3. Phase 2: Container runtime hardening

### 2.1 Non-root - app pass, postgres pass by image design, caddy still open (F11)

Caddy is still uid 0 (`docker-compose.yml:92-115`, no `user:`), now with a
bounding set of `NET_BIND_SERVICE` only, `no-new-privileges` and a read-only
root. Uid 0 without DAC_OVERRIDE/FOWNER/CHOWN can only touch root-owned files
by their owner bits, and the only writable root-owned paths are `/data`,
`/config` (volumes) and `/tmp`. Residual risk is small; accept or apply the
earlier `user:` change.

### 2.2 Read-only root - pass by config (F12 resolved); will the services still work?

- **app**: nothing in `server/src` writes to disk (`index.js`, `db.js`
  read migrations only; `express.static` reads; `pg` writes nothing; the
  healthcheck's `node -e fetch(...)` writes nothing). PGlite is a dev
  dependency (`server/package.json`) and not installed by `--omit=dev`.
  `init: true` uses the daemon's bind-mounted `docker-init`, unaffected.
  `tmpfs: [/tmp]` gets Docker's default `noexec,nosuid,nodev` with no size
  cap, charged to the 512 MB memory cgroup. Expected to work.
- **caddy**: the image sets `XDG_DATA_HOME=/data` and `XDG_CONFIG_HOME=/config`,
  so certificates, locks, `instance.uuid` and `autosave.json` go to the two
  volumes. Volumes start root-owned from the image, so uid 0 without
  DAC_OVERRIDE still writes them as owner. Expected to work. One exception,
  N10.

### 2.3 Capabilities - pass by config (F1 resolved)

Reasoning on the official images:

- **postgres:16-alpine**: `docker-entrypoint.sh` runs as root, `file_env`
  reads `POSTGRES_PASSWORD_FILE` and **unsets** the `_FILE` variable *before*
  `exec su-exec postgres`, so the secret is read as root. The README leaves
  `postgres_password` owned by the admin, mode 600 (`README.md:85-86`): root
  can read it only through **DAC_OVERRIDE**, which is in `cap_add` (`:35`).
  `find $PGDATA ! -user postgres -exec chown` needs CHOWN, `chmod 700 $PGDATA`
  on a postgres-owned dir needs FOWNER, `su-exec` needs SETUID/SETGID.
  `su-exec` drops through `setuid()`, not a setuid binary, so
  `no-new-privileges` does not block it, and the postgres server ends with an
  empty capability set. `pg_isready`, `pg_dump`, `psql` via `exec` run as
  root over the local socket (`trust` for local connections in this image).
  Expected to start.
- **caddy:2-alpine**: `/usr/bin/caddy` carries the file capability
  `cap_net_bind_service=+ep`. If that capability were not in the bounding set,
  `execve` would fail with "operation not permitted" (the kernel refuses a
  file-capability binary that cannot get its capabilities). `cap_add:
  [NET_BIND_SERVICE]` (`:96`) keeps it in the bounding set, so the binary
  starts; as root, `no-new-privileges` only caps the result at what the
  process already had. **Do not drop that `cap_add`** even though Docker's
  `ip_unprivileged_port_start=0` would let the bind work without it (N9: the
  check does not assert this).
- **app**: no `cap_add`; uid 1000 needs none.

Live proof (not run): `docker compose up -d`, all three healthy, then
`docker compose logs postgres caddy | grep -iE 'operation not permitted|permission denied'` is empty.

### 2.4 Resource limits - pass by config (F2 resolved); N5

Postgres 1 GB with default `shared_buffers` 128 MB and `max_connections` 100
fits; `pids_limit: 200` covers 100 backends plus auxiliary processes; the app's
pool is 10 (`db.js:14`). Node threads count against `pids_limit` (about a dozen
per process, plus one healthcheck process every 30 s): 200 is ample.

**N5 (low, not decidable statically).** Node sizes the V8 heap from the cgroup
limit: at 512 MB the old space is about 256 MB. A near-quota account (50 MB
logical, `app.js:18`) on `GET /api/data` is decoded into JS objects by `pg`
(JSON.parse per JSONB value), collected in `items` and serialized again by
`res.json` (`app.js:181-186`): two to four times the logical size can be live
at once, and two concurrent loads double it. A V8 "heap limit" crash takes the
whole server down for every user, and recurs each time that account loads.
Typical ledgers are a few MB (`app.js:16` comment), so this is an edge case.
Check: `docker compose exec app node -p 'v8.getHeapStatistics().heap_size_limit/2**20'`,
then a staging account filled to about 45 MB and loaded twice in parallel while
`docker stats` runs. Fix if it fails: `mem_limit: 1g` (and optionally
`NODE_OPTIONS=--max-old-space-size=768`), or a lower `USER_QUOTA_BYTES`.

### 2.5 Network split - pass by config (F3 resolved)

`back` is `internal: true` (`:120`): Docker removes its external route but keeps
the embedded DNS and container-to-container traffic, so `app` resolves and
reaches `postgres:5432` there (`DATABASE_URL` host `postgres`, README `:81`).
Caddy and app share `front`, so `reverse_proxy app:3000` resolves. Caddy is not
on `back` (`compose-check.mjs:26`); postgres is not on `front` (`:27`).

**N8 (info).** `front` is not internal (Caddy needs it for ACME and the
published ports), so the app has outbound internet through it, which it never
needs. A compromised app could exfiltrate directly. Optional: a third network
`edge` (caddy only, not internal) and make `front` internal; Caddy keeps its
published ports through `edge`.

### 2.6 Only caddy publishes - pass by config

Resolved config: only caddy has `ports` (80/tcp, 443/tcp, 443/udp);
`compose-check.mjs:22` fails on any other service publishing.

### 2.7 init - pass (F13 resolved)

### 2.8 Healthchecks, restart, depends_on - pass

**N6 (info).** `pg_isready -U finch -d finch` (`:49`) checks the Unix socket.
On the very first start the entrypoint runs a temporary server with
`listen_addresses=''` during `initdb`, which `pg_isready` already reports as
ready; if the healthcheck fires in that window the app can start, get
ECONNREFUSED on TCP, exit (`index.js:8` throws), and be restarted. Rare (init
takes seconds, the first check is at 5 s), self-healing, first boot only.
One-line fix: `pg_isready -h 127.0.0.1 -U finch -d finch`.

### 2.9 Log rotation - pass

Unchanged, `:17-22`, merged into all three (resolved config).

### 2.10 Daemon settings - not run (host)

## 4. Phase 3: Edge (Caddy and TLS)

### Caddyfile syntax (static reading; `caddy validate` not run)

- Global block `Caddyfile:1-12`: `admin off` and
  `servers { timeouts { read_header, read_body, idle } }` are valid Caddy 2
  global options (`write` is the fourth name, deliberately unset).
- `request_body { max_size 17MB }` (`:18-20`) is a valid directive; Caddy's
  size units are decimal, so 17,000,000 bytes, above Express's 16 MiB
  (16,777,216). Since Caddy 2.7 an over-limit body read surfaces as 413.
- `log { output stdout; format json }` (`:23-26`) is valid in a site block.
- Indentation is tabs, so `caddy fmt` should not warn.

### 3.1-3.3 - not run (domain); 3.2/3.3 pass by config, unchanged

### 3.4 Admin API - pass by config (F14 resolved)

Consequences checked: `caddy reload` and `caddy stop` need the admin endpoint
and no longer work; nothing in the repo uses them (`grep "caddy reload"` over
`docs/` and `server/` is empty). Compose stops Caddy by signal and README
`:184` uses `docker compose stop caddy`. Apply Caddyfile changes with
`docker compose restart caddy` (the comment at `Caddyfile:2` says so).

### 3.5 Body cap - pass by config (F15 resolved)

### 3.6 Timeouts - pass by config (F16 resolved)

`read_body 2m` leaves room for a 16 MB upload at about 1 Mbit/s. The timeouts
apply to HTTP/1.1 and HTTP/2; HTTP/3 is governed by QUIC idle timeouts.

**N12 (info, pre-existing, not from the fixes).** Node's default
`server.keepAliveTimeout` is 5 s; Caddy keeps idle upstream connections for
longer. A request sent on a connection Node is closing at that instant fails,
and Go's transport retries it only for GET/HEAD/OPTIONS, so a rare POST or PUT
can see a 502. Optional: `server.keepAliveTimeout = 65000` in `index.js`, or
`transport http { keepalive 4s }` in the `reverse_proxy` block.

### 3.7 Access log - pass by config (F4 resolved)

Caddy redacts `Cookie`, `Set-Cookie`, `Authorization` and `Proxy-Authorization`
by default; the API reads no query string (unchanged). Client IPs and user
agents are now retained for up to 30 MB of rotation: state it in the privacy text.

### 3.8, 3.9 - pass by config, not run live

3.8 is now airtight by config: only Caddy can reach `app:3000` (`front`), and
postgres cannot (`back` only).

**N10 (info) Caddy under the new hardening.**
- With `FN_DOMAIN=localhost` (smoke tests only) Caddy tries to install its
  local root CA into the container's system trust store; on a read-only root
  this logs an error and carries on. Harmless; real domains use ACME.
- With 443/udp published, quic-go asks for a larger UDP receive buffer; without
  `net.core.rmem_max` raised on the host (and with no CAP_NET_ADMIN) it logs
  "failed to sufficiently increase receive buffer size". Harmless; optionally
  `sysctl -w net.core.rmem_max=7500000 net.core.wmem_max=7500000` on the host.

## 5. Phase 4: Secrets lifecycle

### 4.1 Generated on the host, mode 600, owned by the reader - pass (procedure), N1, not run (host)

`README.md:78-86`: `umask 077` before generating, `sudo chown 1000:1000` the two
app secrets, `chmod 600`. Compose file secrets are bind mounts that keep host
owner and mode, so: app (uid 1000) reads its two; postgres reads its own as
root via DAC_OVERRIDE (2.3). Nit: `mkdir -p secrets && umask 077` creates the
directory before the umask, so `secrets/` itself is 0755 (names listable, not
contents).

**N1 (low).** If the admin's uid is not 1000:
- deploy: `chmod 600 secrets/*` (`:86`) fails on the two files just chowned to
  1000 ("Operation not permitted"); cosmetic, `umask 077` already made them 600.
- rotation: `openssl ... > secrets/jwt_secret` (`:160`) and
  `printf ... > secrets/database_url` (`:167`) cannot open a 1000-owned 0600
  file ("Permission denied"). In the DB branch, `\password finch` (`:165`) has
  already changed the role password, so the following `docker compose restart
  app` (`:169`) starts an app that cannot log in to Postgres: outage until fixed
  by hand. `docs/plans/server-plan.md:206-207` has the same `chown` without `sudo`.
Fix: `openssl rand -base64 48 | tr -d '\n=+/' | sudo tee secrets/jwt_secret >/dev/null`,
the same `sudo tee` for `database_url`, `sudo chmod 600 secrets/*`; for the DB
password, write the new files first (or as `*.new`), then `\password`, then
move them in and restart. If the admin is uid 1000, all commands work as
written.

### 4.2 Never in git, image, logs - pass (git, working tree), not run (image)

All refs, 76 commits (no commit since the last audit): `git log --all -S` found
**no commit** for `JWT_SECRET=`, `postgres://`, `BEGIN PRIVATE`, `BEGIN RSA`,
`BEGIN OPENSSH`, `BEGIN EC PRIVATE`, `storePassword`, `keyPassword`,
`POSTGRES_PASSWORD=`, `DATABASE_URL=`, `AKIA`, `ghp_`, `github_pat_`, `xoxb-`,
`AIza`, `AGE-SECRET-KEY`, `age1`; regex sweeps `sk-[A-Za-z0-9_-]{20,}` and
`AGE-SECRET-KEY-1[0-9A-Z]{20,}` found none. No tracked secret-bearing file.

Untracked files a `git add` would pick up: 66. Secret-shaped names: none.
Content hits: `android/app/build.gradle.kts:36,38` (`storePassword` /
`keyPassword` read from `keystore.properties` via `getProperty`, no literal) and
`docs/audits/deploy-audit-2026-11-07.md` (pattern names and placeholder commands).
Neither holds a value. History still says nothing about `server/` etc. until
they are committed (N11).

Logs: the new health handler (`app.js:47`) swallows the DB error and logs
nothing, so no connection string can leak through it (see N7).

### 4.3 Rotation procedure - partly (F18): written, N1, not rehearsed

Commands checked: `\password finch` is the right psql meta-command (prompts
twice, sends a pre-hashed `ALTER ROLE`, keeps the password off the command
line and out of the server log). `docker compose restart app` re-reads both
secret files at start (`config.js` `fromEnvOrFile`); bind mounts are
re-established on each start, so even a replaced inode is picked up. The
`printf '%s' '<new password>'` lines put the password into shell history; use
`read -rs NEW` and `"$NEW"` instead.

### 4.4 Keystore - pass (F19 resolved), not run (offline backup)

`git check-ignore -v --no-index`: `android/app/release.jks` -> `.gitignore:94`,
`android/app/upload.keystore` -> `:95`, `android/app/keystore.properties` ->
`:93`, `android/fn-release.jks` -> `:94`, `android/keystore.properties` -> `:93`,
`x/y/z.jks` -> `:94`, `server/secrets/jwt_secret` -> `:98`, `server/.env` ->
`:51`; `server/.env.example` matches only the negation `:101` (tracked as
intended).

## 6. Phase 5: Host - not run (needs host)

Unchanged from 2026-11-07 section 6. 5.1 now expects 22/tcp, 80/tcp, 443/tcp
and 443/udp. 5.3 cadence: resolved by `README.md:120-128` (F7).

**N4 (low) host umask vs file modes.** Git writes files with
`0666 & ~umask`. A `git pull` in a shell where `umask 077` was set (README
deploy block `:78` and rotation block `:158` both set it in the interactive
shell, not a subshell; a hardened `.bashrc` does the same) leaves every
changed file 0600, owned by the admin. Effects:
- `server/Caddyfile` 0600: Caddy (root, no DAC_OVERRIDE) cannot read the bind
  mount and fails to start.
- `server/src/*.js`, `server/db/migrations/*.sql`, `webapp/**`: `COPY` keeps the
  mode, so in the image they are root-owned 0600 and `node` (uid 1000) cannot
  read them: the app crash-loops or serves 404/500 for the bundle.
Today the workstation copies are 0644 (`stat`). Fix: `( umask 077; ...secret
commands... )` in a subshell; optionally `RUN chmod -R a+rX /app/src /app/db /app/public`
before `USER node`; add `stat -c '%a %n' server/Caddyfile server/src/app.js`
(expect 644) to the deploy steps.

## 7. Phase 6 and 7: Data protection, recovery, operations

### 6.1 Encrypted scheduled dump - partly (F5), N2

`README.md:138-147`: `pg_dump -Fc` piped into `age -r` before anything is
written, public key only on the host, off-site copy. The pipeline itself is
correct (`-T` keeps the stream binary; local socket auth is `trust` in this
image). **N2 (low)**, as written:
- no shebang: cron runs it through `/bin/sh` (dash on Debian/Ubuntu); `set -o
  pipefail` is not portable there and older dash rejects it, so the job can die
  on line 1 every night;
- no `chmod +x`, no `mkdir -p /var/backups/finch`;
- `> "$f"` creates the file before `pg_dump` runs; a failed dump leaves a
  short, valid-looking `.dump.age` (under `set -e` the script stops, but the
  file stays and the next successful night's `rsync` ships it);
- no alert on failure; cron mails only if an MTA exists;
- which crontab: it needs docker access (root, or the docker-group admin).
Fix:

```bash
#!/usr/bin/env bash
set -euo pipefail
umask 077
cd /srv/finch/server
d=/var/backups/finch; mkdir -p "$d"
f=$d/finch-$(date +%F).dump.age
docker compose exec -T postgres pg_dump -U finch -Fc finch | age -r age1<key> > "$f.part"
mv "$f.part" "$f"
find "$d" -name 'finch-*.dump.age' -mtime +14 ! -name 'finch-*-01.dump.age' -delete
find "$d" -name 'finch-*-01.dump.age' -mtime +183 -delete
rsync -a "$d/" backup-host:finch/
```

plus `chmod 700 /usr/local/bin/finch-backup`, root's crontab, and a failure
mail (`|| mail -s 'finch backup failed' you@...`) or a dead-man check on the
off-site side. Regress: checklist step 7 (`docs/plans/server-plan.md:216-217`) on the
**cron** run, not a manual one.

### 6.2 Restore drill - not run (host)

Command checked: `age -d -i key.txt X | docker compose exec -T postgres
pg_restore -U finch -d finch --clean --if-exists --single-transaction`
(`README.md:153`) is valid: custom format restores from stdin (no `-j`),
`--if-exists` requires `--clean`, which is given, and `--single-transaction`
makes a failed restore leave the target untouched. Restore with the app
stopped (or before its first start) so `--clean` does not fight live sessions.
The earlier drill note still applies: a scratch project (`-p finch-drill`) and
no published ports while the live stack runs. Note that `name: finch` in the
file is overridden by `-p`, as intended for a drill.

### 6.3 Retention - partly (F20)

The two `find` lines (`README.md:144-145`) are correct: non-first-of-month
dumps older than 14 days go, first-of-month dumps older than about 6 months
go (`-mtime +N` means strictly more than N days). Gap: `rsync -a` (`:146`)
never deletes on the backup host, so every dump stays off-site forever, and
the sentence "a deleted account is gone from every backup within 6 months"
(`:150-151`) is false. Fix: run the same two `find` lines on the backup host
(preferred: a wiped local directory does not propagate), or `rsync -a --delete`
if that trade-off is accepted.

### 6.4 Volume permissions - not run (host)

Volume is now `finch_pgdata`: `sudo ls -ld /var/lib/docker/volumes/finch_pgdata/_data`.

### 7.1 Uptime monitor - pass (endpoint, F21 resolved), not run (monitor)

**N7 (info) health endpoint.** `app.js:46-49` runs `SELECT 1` on every
unauthenticated call through the shared pool of 10 (`db.js:14`), with no rate
limit and no `connectionTimeoutMillis`. Cost per call is one trivial query; the
login path already reaches the database before any limit applies (`limited()`
at `app.js:97`), so this adds no new class of load, and Caddy's timeouts bound
slow clients. No information leak: the 503 body is the fixed
`{"status":"unavailable"}` and nothing is logged. Trade-offs to know: a DB
outage leaves **no line** in the app log (add one `console.error` with the
error code only, if wanted); with a hung (not refused) database the query waits
on the pool indefinitely, so the compose healthcheck reports unhealthy through
its 5 s timeout while the handler keeps waiting; `/api/health` is registered
before the `no-store` middleware (`app.js:50`), so it is the one API response
without `Cache-Control: no-store` (harmless). Monitoring cost: a 5-minute
external monitor plus the 30 s compose check is negligible.

### 7.2 Deploy procedure - pass (F22 resolved), N3

**N3 (low).** `README.md:117` runs `npm run test:server && npm run test:api &&
npm run test:online` on the host. That requires `npm install` in `tests/` on
the production host (Playwright, its browsers, newman: `npm audit` there
reports 19 advisories, 1 critical, 12 high, 6 moderate) and `npm install` in
`server/` with dev dependencies (PGlite) for `test:server`. Fix: run the three
suites on the workstation (or CI) at the commit being released, and on the host
run only `node ../tests/scripts/compose-check.mjs` (Node built-ins only; it needs Node
and the docker CLI on the host, nothing from npm). Same for the deploy block
`:87` (`npm run check:compose` works without `node_modules`, but needs npm).

### 7.3 Rollback - partly (F23)

`image: finch-app:${FN_RELEASE:-current}` with `build:` (`docker-compose.yml:56-59`)
works for the happy path: `docker tag current previous`, build, `up -d`, then
`FN_RELEASE=previous docker compose up -d app` runs the kept image (shell
variables override `.env`, and `up` does not rebuild an image that exists).
Gaps:

1. The override lives only in that one command. Every later
   `docker compose up -d` (README's own "First account" `:97`, "Stop new
   accounts" `:183`, a reboot is fine since `restart` reuses the container)
   recreates the app from `.env`'s `FN_RELEASE=current`, i.e. the bad build,
   silently.
2. If `finch-app:previous` does not exist (first deploy, or a pruned image),
   `up` builds the **current** source and tags it `previous`: a "rollback"
   that redeploys the new code.
3. After a rollback, the next deploy's `docker tag finch-app:current
   finch-app:previous` (`:119`) overwrites the good image with the bad one.

Fix: roll back with
`docker image inspect finch-app:previous >/dev/null && sed -i 's/^FN_RELEASE=.*/FN_RELEASE=previous/' .env && docker compose up -d --no-build app`,
and set it back to `current` on the next good deploy. Also, `docker compose
pull` (`:120`) tries to pull `finch-app:current` from Docker Hub and warns
"must be built from source" (the `library/` namespace cannot be squatted);
`docker compose pull postgres caddy` (or `--ignore-buildable`) is quieter.

### 7.4 Incident response - pass (F24 resolved)

### 7.5 Dependency watch - pass (snapshot), partly (F25 schedule)

Today: `server/` production deps 0 vulnerabilities, `server/build-deps` 0.
`README.md:177-179` says "weekly" but gives no cron line or script, and
`trivy image finch-app:current` assumes trivy on the host (the plan says
`docker run --rm aquasec/trivy`). Fix: one cron line on the host, e.g.
`0 6 * * 1 cd /srv/finch/server && npm audit --omit=dev --audit-level=high && docker run --rm -v /var/run/docker.sock:/var/run/docker.sock aquasec/trivy image --exit-code 1 --severity HIGH,CRITICAL finch-app:current`
(mail on non-zero). `npm audit` on the host needs Node and `server/package-lock.json` only.

## 8. Other notes

- **N9 (info) compose-check coverage.** `tests/scripts/compose-check.mjs` catches the
  main regressions (mutation test above) but does not assert: caddy
  `read_only`; caddy `cap_add == [NET_BIND_SERVICE]` (2.3); app `cap_add`
  empty; postgres `cap_add` exactly the five; `privileged` absent; caddy's
  published ports exactly 80/443(/udp); `image` tag form. Its temp directory
  (`mkdtempSync`, `:13`) is not removed (trivial).
- **N11 (info) untracked deploy inputs**: see the precondition in 1.2. The
  10 untracked `webapp/fonts/*.woff2` are referenced by `webapp/fonts.css`; a
  host built from git without them ships a bundle with missing fonts.
- **N13 (info) doc drift.** `server/README.md:17-18` says 35 + 3 tests and
  `docs/plans/server-plan.md:145` says 38; `npm test` runs 39.
  `docs/plans/server-plan.md:141` and `:219-221` point at the 2026-11-07 audit.
  `docs/plans/server-plan.md:206-207` `chown` without `sudo` (N1).
- `config.js` `signupEnabled: env.SIGNUP_ENABLED !== '0'`: the app itself still
  defaults to open signup when run outside compose (`docker run finch-app`
  without the variable). Compose fails closed (F6), which is the deployed
  path; info only.

## 9. Not run: commands for later

Needs the Docker daemon (local is fine):

| # | Command |
|---|---|
| 1.2 | `docker run --rm -i hadolint/hadolint < server/Dockerfile` (expect DL3003 at :11, :15) |
| 1.3 | `cd server && docker compose build app`; `docker run --rm -v /var/run/docker.sock:/var/run/docker.sock aquasec/trivy image finch-app:current` (and `postgres:16-alpine`, `caddy:2-alpine`) |
| 1.4 | `docker build --target bundle -t finch-bundle -f server/Dockerfile .` shows `added 47 packages`; `docker run --rm finch-bundle ls tests/node_modules \| grep -c newman` is 0 |
| 1.5 | `docker run --rm --entrypoint sh finch-app:current -c 'id; ls -la /app /app/src /app/public \| head -40; ls /app/node_modules'` (modes 644, see N4); `docker history --no-trunc finch-app:current` |
| 1.6 | from repo root: `docker build --progress=plain -f server/Dockerfile . 2>&1 \| grep 'transferring context'` (expect about 3 MB) |
| 1.8 | sha256 list of `/app/public` in the image vs `online/dist` (2026-11-07, 1.8), proves Node 22 output equals Node 24 |
| 1.9 | `docker run --rm -v /var/run/docker.sock:/var/run/docker.sock aquasec/trivy image --format cyclonedx finch-app:current > sbom.cdx.json` |
| Caddyfile | `docker run --rm -v "$PWD/server/Caddyfile:/etc/caddy/Caddyfile:ro" -e FN_DOMAIN=example.com caddy:2-alpine caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile` |
| 2.1-2.3 | with throwaway secrets: `docker compose up -d`; all healthy; `docker compose logs postgres caddy \| grep -iE 'operation not permitted\|permission denied\|read-only'` (only the N10 localhost trust-store line expected); `docker compose exec app id`; `docker compose top`; `docker inspect --format '{{.Name}} {{.HostConfig.CapDrop}} {{.HostConfig.CapAdd}} {{.HostConfig.SecurityOpt}} {{.HostConfig.ReadonlyRootfs}}' $(docker compose ps -q)` |
| 2.2 | `docker compose exec app sh -c 'touch /app/x'` and `docker compose exec caddy touch /etc/x` both fail with "Read-only file system" |
| 2.4 / N5 | `docker compose exec app node -p 'v8.getHeapStatistics().heap_size_limit/2**20'`; 45 MB staging account, two parallel `GET /api/data`, `docker stats --no-stream` |
| 2.5 | `docker compose exec caddy getent hosts postgres` prints nothing; `docker compose exec app getent hosts postgres` prints an address |
| 2.7 | `docker compose exec app ps -o pid,comm` shows `docker-init` as PID 1 (if `ps` exists in the slim image; else `cat /proc/1/comm`) |
| 3.4 | `docker compose exec caddy wget -qO- http://localhost:2019/config/ ; echo "exit=$?"` non-zero |
| N6 | first boot on an empty volume: `docker compose logs app \| grep -c ECONNREFUSED` |
| 7.3 | rehearse: build A, tag previous, build B, roll back with the 7.3 command, then `docker compose up -d app` and confirm it stays on A |

Needs the real host and domain (unchanged from 2026-11-07 section 9, volume name updated):

| # | Command |
|---|---|
| 2.6 | `ss -tlnp`; `ss -ulnp \| grep 443`; `docker compose ps --format '{{.Name}} {{.Ports}}'` |
| 2.10 | `cat /etc/docker/daemon.json`; `ss -tlnp \| grep -E ':2375\|:2376'`; `docker info` |
| 3.1 | `docker run --rm drwetter/testssl.sh https://<domain>`; SSL Labs |
| 3.2, 3.3 | `curl -sI http://<domain>/`; `curl -sI https://<domain>/`; `curl -sI https://<domain>/api/health`; securityheaders.com |
| 3.5 | `head -c 20000000 /dev/zero \| curl -s -o /dev/null -w '%{http_code}\n' -X PUT --data-binary @- https://<domain>/api/data/bulk` prints 413 |
| 3.6 | slow-body test (2026-11-07, 3.6): Caddy closes after about 2 min |
| 3.7 | `docker compose logs caddy \| tail -1` after a logged-in request: JSON, `"Cookie":["REDACTED"]` |
| 3.8 | spoofed `X-Forwarded-For` login, then the `auth_attempts` query (2026-11-07, 3.8) |
| 3.9 | `curl -sk -H 'Host: evil.example' https://<ip>/`; same over http |
| 4.1 | `stat -c '%U:%G %a %n' server/secrets/*`; `id -u` of the admin (N1) |
| N4 | `umask`; `stat -c '%a %n' server/Caddyfile server/src/app.js` (expect 644) |
| 5.1-5.6 | 2026-11-07 section 6 (firewall now 22, 80, 443/tcp, 443/udp) |
| 6.1 | after the first cron night: `ls -l /var/backups/finch`; `age -d -i key.txt <file> \| pg_restore -l \| head`; off-site copy present |
| 6.2 | restore drill (2026-11-07, 6.2) with the README command; record the time |
| 6.4 | `docker compose exec postgres stat -c '%U %a' /var/lib/postgresql/data`; `sudo ls -ld /var/lib/docker/volumes/finch_pgdata/_data` |
| 7.1 | external monitor configured on `https://<domain>/api/health`; stop postgres briefly and confirm it alerts on 503 |
| 7.5 | the weekly cron line installed and one run mailed |
