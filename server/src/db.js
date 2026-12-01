import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const MIGRATIONS = join(dirname(fileURLToPath(import.meta.url)), '..', 'db', 'migrations');

// Both drivers are wrapped behind the same tiny surface: query(text, params),
// exec(multiStatementSql) and tx(fn) where fn receives the same surface bound
// to one connection. JSONB values are always passed as JSON strings with an
// explicit ::jsonb cast so the two drivers behave identically.
export async function openDb(url) {
  if (url.startsWith('pglite://')) return openPglite(url.slice('pglite://'.length));
  const { default: pg } = await import('pg');
  const pool = new pg.Pool({ connectionString: url, max: 10 });
  // An idle client losing its connection (Postgres restart) emits here; with no
  // listener Node exits. Active queries reject on their own and the pool reconnects.
  pool.on('error', (e) => console.error(`[finch-server] idle pg client error: ${e.message}`));
  return {
    isPostgres: true,
    query: (text, params) => pool.query(text, params),
    exec: (text) => pool.query(text),
    async tx(fn) {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const out = await fn({ query: (t, p) => client.query(t, p), exec: (t) => client.query(t) });
        await client.query('COMMIT');
        return out;
      } catch (e) {
        await client.query('ROLLBACK');
        throw e;
      } finally {
        client.release();
      }
    },
    close: () => pool.end(),
  };
}

// In-process Postgres (WASM). `pglite://memory` for tests and local dev,
// `pglite:///some/dir` to persist to disk. Dev dependency only.
async function openPglite(path) {
  const { PGlite } = await import('@electric-sql/pglite');
  const db = new PGlite(!path || path === 'memory' ? undefined : path);
  await db.waitReady;
  return {
    query: (text, params) => db.query(text, params),
    exec: (text) => db.exec(text),
    tx: (fn) => db.transaction((t) => fn({ query: (text, params) => t.query(text, params), exec: (text) => t.exec(text) })),
    close: () => db.close(),
  };
}

// Run fn in one transaction as the restricted role with the account pinned:
// row-level security (migration 002) then limits every statement to that
// account's rows. Both settings end with the transaction.
export function asUser(db, userId, fn) {
  return db.tx(async (t) => {
    // One statement; setting `role` this way is SET LOCAL ROLE.
    await t.query("SELECT set_config('role', 'finch_rls', true), set_config('app.user_id', $1, true)", [userId]);
    return fn(t);
  });
}

export async function migrate(db) {
  await db.exec('CREATE TABLE IF NOT EXISTS schema_migrations (name TEXT PRIMARY KEY, applied_at TIMESTAMPTZ NOT NULL DEFAULT now())');
  const files = readdirSync(MIGRATIONS).filter((f) => f.endsWith('.sql')).sort();
  const applied = [];
  // One session-level advisory lock so two app instances starting together
  // cannot both apply the same migration (PGlite is single-process).
  return db.tx(async (t) => {
    if (db.isPostgres) await t.query('SELECT pg_advisory_xact_lock(727001)');
    const done = new Set((await t.query('SELECT name FROM schema_migrations')).rows.map((r) => r.name));
    for (const name of files) {
      if (done.has(name)) continue;
      await t.exec(readFileSync(join(MIGRATIONS, name), 'utf8'));
      await t.query('INSERT INTO schema_migrations (name) VALUES ($1)', [name]);
      applied.push(name);
    }
    return applied;
  });
}
