# Plan: Postman security collection (attacker's-eye API test)

Goal: one collection, `docs/postman/finch-security.postman_collection.json`,
that runs the attacks a real intruder would try against the Finch API and
asserts each one is refused cleanly: the right 4xx, no data leak, no 500, and
no state change. It complements `finch-online.postman_collection.json` (the
functional contract, 27 requests) and `server/test/api.test.mjs` (unit-level
proofs). It is organised by the OWASP API Security Top 10 (2023) plus
browser-session attacks.

## Ground rules

- **Own systems only.** A collection pre-request script refuses to send unless
  `baseUrl` is loopback, or `allowRemote` is `true` **and** the host is one the
  owner listed in the environment. No real credentials are stored. Throwaway
  accounts are created and deleted by the run itself.
- **Throwaway server by default.** `npm run test:api:security` (new, in
  `tests/`) spawns `server/` on :8769 with in-memory PGlite, like
  `run-api-collection.mjs` does.
- It is started with a **test-only** `JWT_SECRET` passed to the collection as
  `jwtTestSecret`, so the token-forgery folder can mint tokens. That folder is
  skipped automatically when the target is remote.
- **Two passes.** Pass A runs with rate limits lifted (every attack reaches its
  handler). Pass B runs with the real limits and executes only the rate-limit
  folder.
- **Every request asserts four things:** expected status; JSON error body with a
  stable `error` code; no stack trace, SQL text or file path in the body; and
  security headers present (`Cache-Control: no-store` on /api, CSP,
  `X-Content-Type-Options`). Shared as a collection-level test script.
- **State checks after each attack:** the victim's data is re-read and compared
  to a snapshot taken in setup, so "refused" also means "nothing changed".
- **Every new hole found** gets a regression test in `server/test/` (red first)
  as well as its request here.

## Setup folder

Two accounts, **attacker** (A) and **victim** (V). V writes known data
(`fc.data.<V>.transactions`, `.accounts`) and the collection snapshots V's
`GET /api/data`. Cookies are kept per account in variables, with the cookie jar
off, so requests can swap identities at will.

## Folders

### 1. Broken object level authorization (API1)
- A writes, reads and deletes `fc.data.<V-id>.<table>` via bulk PUT and
  `DELETE /api/data/:key`. Expect 400/403, and V's data unchanged.
- Key variants: an uppercase UUID; whitespace or a trailing dot; a URL-encoded
  separator (`%2e`); a double-encoded one; a Unicode homoglyph in the UUID;
  a `fc.data.<A-id>.x/../<V-id>.y`-style key; an overlong key; an empty table
  name; reserved keys (`fc.session.v1`, `fc.profiles.v1`, `fc.pin.v1`).
- Bulk batch mixing one legit key with one victim key: the whole batch is
  refused, or only the bad key is (document which), and V is untouched.

### 2. Broken authentication (API2)
- No cookie, an empty cookie, a malformed cookie, two session cookies,
  `fc_session` vs `__Host-fc_session` confusion.
- **Token forgery** (loopback only, CryptoJS in the sandbox):
  - `alg: none`, an empty signature, HS256 signed with the wrong secret, and a
    `kid`/`jku` header injection. Expect 401.
  - Validly signed but expired, `iat` in the future, `abs` older than 90 days,
    stale `tv` after a logout or password change, `sub` of a deleted user, and
    `sub` of V. Expect 401 on all except V's `sub`, which proves why the secret
    must stay secret.
- Login enumeration: unknown email vs wrong password. Identical status, body
  and headers. Timing is measured by a separate Node script; Postman's timer is
  too noisy.
- Session lifecycle:
  - The old cookie is dead after logout, after a password change and after
    account deletion.
  - A cookie from before a password change cannot change it again.
- Password change and account delete require the current password: wrong,
  empty, or an array/object in place of the string.
- Credential type confusion: `email`/`password` as arrays, objects, numbers,
  `null` or a 10 kB string, plus Unicode normalization of the email
  (`ADMIN@x` vs `admin@x`, fullwidth characters).

### 3. Broken object property level authorization / mass assignment (API3)
- Signup and `PATCH /profile` with extra fields: `id`, `email`, `password_hash`,
  `token_version`, `data_rev`, `created_at`, `isAdmin`, `__proto__`,
  `constructor.prototype`. None may stick: re-read `/me` and the DB-visible
  fields.
- Responses never contain `password_hash`, `token_version` or another user's id.

### 4. Unrestricted resource consumption (API4)
- Auth body just under and over 32 kB; data body over 16 MB; a single value
  over 8 MB; 65 items in one batch; profile over 64 kB.
- The account quota: fill it to 50 MB, then one more byte. Expect rollback and
  no partial write.
- JSON depth 25; a 1-million-element array; a huge numeric literal; duplicate
  keys; NUL bytes and lone surrogates in keys and values.
- `Content-Encoding: gzip` bomb, an unknown encoding, `Transfer-Encoding`
  oddities.
- `Content-Type` confusion: `text/plain`, `application/x-www-form-urlencoded`,
  `multipart`, a missing type, `application/json; charset=utf-7`.
- Concurrency (quota race, version race) runs in a Node script using
  `Promise.all`. newman is sequential.

### 5. Broken function level authorization (API5)
- Every route with every method (`TRACE`, `OPTIONS`, `PUT /auth/login`,
  `X-HTTP-Method-Override: DELETE`). Expect 404 or 405, never a handler.
- There is no admin surface: `/api/admin`, `/api/debug`, `/api/users` and
  `/api/data/all` all 404.

### 6. Sensitive business flows (API6)
- Signup gate:
  - Closed (`SIGNUP_ENABLED=0`): 403 with no row.
  - Allow-list: an unlisted address gets 403, and a listed one with case and
    space variants succeeds.
  - Pass B: the 11th signup per IP per hour gets 429.
- The signup 409 existence oracle (documented, accepted) is asserted so a
  future fix is visible.

### 7. Server-side request forgery (API7)
- The server makes no outbound requests. Assert that a URL-shaped profile value
  is stored as text and never fetched. The test server runs with outbound
  network blocked, so any fetch would surface as an error.

### 8. Security misconfiguration (API8)
- **CSRF:** every state-changing route
  - without `X-Requested-With`;
  - with a wrong value;
  - with `Origin: https://evil.example`, `Origin: null`, or
    `Sec-Fetch-Site: cross-site`;
  - with the header but a cross-site `Sec-Fetch-Site`.
  Expect 403, and nothing changed.
- **CORS:** a preflight from an evil origin gets no `Access-Control-Allow-*`
  in the answer.
- **Cookie attributes** on signup and login: `HttpOnly`, `SameSite=Strict`,
  `Path=/`, `Secure` + `__Host-` when the server runs with
  `COOKIE_SECURE=1`, `Max-Age` of 30 days.
- **Static files:**
  - `/../server/src/app.js`, `%2e%2e%2f`, `..%5c`, `/.env`, `/package.json`,
    `/.git/config`, `/src/app.js`, `/db/migrations/001_init.sql`: all 404.
  - A `.jsx` or `.md` source is absent from the bundle.
- **Error hygiene:** malformed JSON, bad percent-encoding in `:key`, an
  oversized header. Each gets a 4xx JSON body, with no stack and no Express
  default HTML.
- **Host header:** `Host: evil.example` does not appear in any response body or
  `Location`.
- **Response headers:** no `X-Powered-By` and no `Server`.

### 9. Inventory (API9)
- An enumerated list of the real routes is asserted. Any route the server
  answers that is not in the list is a failure (probed with a small wordlist
  of common API paths).

### 10. Injection (cross-cutting)
- SQL metacharacters in the email, key, table name and JSON values (`' OR 1=1--`,
  `"; DROP TABLE users;--`, `$1`, `\`): stored verbatim or refused, and the user
  count unchanged.
- Prototype pollution through nested `__proto__` / `constructor` /
  `prototype` in a value and in the profile. Afterwards the server still
  answers normally, which proves no global was polluted.
- Log injection: CRLF in the email or key never splits a log line (check the
  server's stdout in the runner).

## Teardown
Delete A and V, then assert `/me` returns 401 for both cookies.

## Runner and CI
- `tests/run-api-security.mjs`: spawns the server for pass A, then restarts it
  for pass B, runs newman with the JUnit and CLI reporters, and exits non-zero on
  any failure.
- `npm run test:api:security` is added to `docs/verification-matrix.md` for any
  change under `server/` or `online/src/`.
- `docs/postman/README.md` explains how to import the collection and run it
  against staging (`allowRemote=true` plus a listed staging host). Forgery and
  pass B are skipped there.

## Limits (stated, not hidden)
Postman cannot prove these, so they stay elsewhere:
- timing-equality: a Node script, statistical;
- races: a Node script;
- TLS configuration: testssl, in `docs/audits/deploy-audit-plan.md`;
- browser-only behaviour (CSP enforcement, cookie isolation): Playwright
  `online-flows.spec.mjs`.

## Build order
1. Write the runner, the safety guard, setup/teardown and the shared assertion
   script.
2. Folders 1, 2 and 8 first (highest impact), then 3, 4, 10 and the rest.
3. Run it. Each failure is triaged as a real hole (regression test plus fix,
   after the owner picks) or a wrong expectation (fix the request).
4. Update `docs/postman/README.md`, `docs/plans/server-plan.md` and the verification
   matrix.

Estimate: about 150 requests.
