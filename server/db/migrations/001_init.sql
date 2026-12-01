-- One account = one login = one set of data. See docs/server-plan.md for why
-- kv_store is a generic key-value table rather than a table per entity.

CREATE TABLE users (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email         TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    token_version INTEGER NOT NULL DEFAULT 0,
    profile       JSONB NOT NULL DEFAULT '{}'::jsonb,
    data_rev      INTEGER NOT NULL DEFAULT 0,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Mirrors webapp/store.js's localStorage key scheme: one row per
-- `fc.data.<userId>.<table>` key. `version` is per key for optimistic
-- concurrency; `users.data_rev` bumps once per write so a client can ask
-- "anything new since I last hydrated?" with one cheap request.
CREATE TABLE kv_store (
    user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    key        TEXT NOT NULL CHECK (length(key) <= 200),
    value      JSONB NOT NULL,
    version    INTEGER NOT NULL DEFAULT 1,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, key)
);

-- Rate-limit ledger for /api/auth/*; survives restarts, unlike an in-memory map.
CREATE TABLE auth_attempts (
    id    BIGSERIAL PRIMARY KEY,
    scope TEXT NOT NULL,
    at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX auth_attempts_scope_at ON auth_attempts (scope, at);
