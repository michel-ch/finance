// Runs docs/postman/finch-online.postman_collection.json with newman against a
// throwaway server: ../server on :8768, in-memory PGlite, fresh account.
// `npm run test:api` from tests/.
import { spawn } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import newman from 'newman';

const HERE = dirname(fileURLToPath(import.meta.url));
const PORT = 8768;
const COLLECTION = join(HERE, '..', '..', 'docs', 'postman', 'finch-online.postman_collection.json');

const server = spawn(process.execPath, [join(HERE, '..', '..', 'server', 'src', 'index.js')], {
  env: { ...process.env, PORT: String(PORT), DATABASE_URL: 'pglite://memory', JWT_SECRET: 'newman-only-secret-not-for-production-use-000', COOKIE_SECURE: '0', NODE_ENV: 'test' },
  stdio: ['ignore', 'inherit', 'inherit'],
});

const deadline = Date.now() + 60_000;
while (true) {
  try {
    if ((await fetch(`http://127.0.0.1:${PORT}/api/health`)).ok) break;
  } catch { /* not up yet */ }
  if (Date.now() > deadline || server.exitCode !== null) { server.kill(); throw new Error('server did not start'); }
  await new Promise((r) => setTimeout(r, 250));
}

newman.run({ collection: COLLECTION, envVar: [{ key: 'baseUrl', value: `http://127.0.0.1:${PORT}` }], reporters: 'cli' }, (err, summary) => {
  server.kill();
  const failures = summary ? summary.run.failures.length : 1;
  if (err) console.error(err);
  process.exit(err || failures ? 1 : 0);
});
