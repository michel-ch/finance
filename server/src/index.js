import { createApp } from './app.js';
import { loadConfig } from './config.js';
import { asUser, migrate, openDb } from './db.js';

const config = loadConfig();
if (!config.databaseUrl) throw new Error('DATABASE_URL is required in production');

const db = await openDb(config.databaseUrl);
const applied = await migrate(db);
if (applied.length) console.log(`[finch-server] applied migrations: ${applied.join(', ')}`);
// Fail at start, not on the first save, if this login role cannot switch to the restricted one.
await asUser(db, '00000000-0000-0000-0000-000000000000', (t) => t.query('SELECT count(*) FROM kv_store'));

const server = createApp({ db, config }).listen(config.port, () => {
  console.log(`[finch-server] listening on ${config.port}${config.publicDir ? ` (serving ${config.publicDir})` : ''}`);
});
// Slow-client bounds (Caddy sets the same under compose); the body window
// leaves room for a 16 MB upload.
server.headersTimeout = 10_000;
server.requestTimeout = 120_000;

for (const sig of ['SIGINT', 'SIGTERM']) {
  process.on(sig, () => {
    server.close(() => db.close().then(() => process.exit(0), () => process.exit(0)));
  });
}
