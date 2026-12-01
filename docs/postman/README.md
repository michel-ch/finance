# Postman collection: Finch online API

`finch-online.postman_collection.json` runs the whole `server/` API in one go:
sign up a fresh account, every endpoint, the security guards (CSRF, namespace,
prototype pollution, stale/deleted-key conflicts, identical 401s), then delete
the account. 27 requests, each with assertions; run the collection top to bottom.

## Against a local server

```bash
cd server
cp .env.example .env            # set JWT_SECRET (32+ chars); keep COOKIE_SECURE=0 for plain http
npm install && npm run dev      # http://localhost:3000, PGlite database in ./data
```

Then either import the collection into Postman (variables are on the collection:
`baseUrl`, `password`, `newPassword`; `email`/`userId` are filled by the signup
request) and use **Run collection**, or headless:

```bash
npx newman run docs/postman/finch-online.postman_collection.json --env-var baseUrl=http://localhost:3000
```

`npm run test:api` in `tests/` does exactly that against a throwaway server on
:8768 (in-memory database, fresh account), so the collection is kept honest by CI.

## Against a deployment

`--env-var baseUrl=https://your.domain.example`. The session cookie is HttpOnly
and `__Host-` prefixed over HTTPS; Postman and newman keep it in their cookie
jar, nothing to copy by hand. The run leaves no account behind (the last requests
delete it), but it does consume one signup against the per-IP limit (10/hour).
