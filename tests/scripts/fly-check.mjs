// Fails if the Fly.io configuration loses its hardening (see
// docs/audits/fly-audit-plan.md): fly.toml (the API app) and server/fly/db (the
// database app). Reads the files as text: the settings checked are single
// `key = value` lines, so no TOML parser is needed.
//   node fly-check.mjs        (from tests/; part of the pre-deployment checklist)
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const flyDir = join(root, 'server', 'fly');
// Comments and blank lines out, so a commented-out setting does not count.
const settings = (file) => readFileSync(file, 'utf8')
  .split('\n').map((l) => l.replace(/\s+#.*$/, '').trim()).filter((l) => l && !l.startsWith('#')).join('\n');

const fail = [];

// ---- the API app ----
const text = settings(join(root, 'fly.toml'));
const has = (key, value, toml = text) => new RegExp(`^${key}\\s*=\\s*${value}$`, 'm').test(toml);
if (!has('force_https', 'true')) fail.push('force_https must be true');
if (!has('SIGNUP_ENABLED', '"0"')) fail.push('signup is open by default');
if (!has('HSTS', '"1"')) fail.push('HSTS must be on (no Caddy in front)');
if (!has('TRUST_PROXY', '"1"')) fail.push('TRUST_PROXY must be 1 behind Fly Proxy');
if (!has('CLIENT_IP_HEADER', '"Fly-Client-IP"')) fail.push('CLIENT_IP_HEADER must be Fly-Client-IP (rate limits would share one address)');
if (!has('ACCESS_LOG', '"1"')) fail.push('ACCESS_LOG must be on');
if (!has('NODE_ENV', '"production"')) fail.push('NODE_ENV must be production (Secure cookies, DATABASE_URL required)');
if (!has('dockerfile', '"server/fly/Dockerfile"')) fail.push('build must use server/fly/Dockerfile');
if (!has('path', '"/api/health"')) fail.push('health check must hit /api/health');
if (!/^USER node$/m.test(readFileSync(join(flyDir, 'Dockerfile'), 'utf8'))) fail.push('server/fly/Dockerfile must run as USER node');
// Secrets belong in `fly secrets`, never in a committed file.
for (const name of ['JWT_SECRET', 'DATABASE_URL', 'ALLOWED_EMAILS', 'PASSWORD']) {
  if (new RegExp(`^\\w*${name}\\w*\\s*=`, 'm').test(text)) fail.push(`${name} must not be in fly.toml`);
}

// ---- the database app: private, password from a secret, app role not a superuser ----
const dbToml = settings(join(flyDir, 'db', 'fly.toml'));
const start = readFileSync(join(flyDir, 'db', 'start.sh'), 'utf8');
if (/^\[+(http_service|services)/m.test(dbToml)) fail.push('db: must expose no service (it would get a public address)');
if (!has('destination', '"/data"', dbToml)) fail.push('db: the volume must be mounted at /data (or every deploy starts empty)');
if (!has('kill_signal', '"SIGINT"', dbToml)) fail.push('db: kill_signal must be SIGINT (Postgres fast shutdown)');
if (/PASSWORD\w*\s*=/.test(dbToml)) fail.push('db: the password must not be in fly.toml');
if (!start.includes('fdaa::/8')) fail.push('db: pg_hba must default to the Fly private network');
if (!start.includes('scram-sha-256')) fail.push('db: password authentication must be scram-sha-256');
if (/SUPERUSER|\btrust\b/.test(start)) fail.push('db: no superuser app role and no trust authentication');

if (fail.length) { console.error(fail.join('\n')); process.exit(1); }
console.log('fly hardening ok (api + db)');
