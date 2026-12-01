// Fails if server/docker-compose.yml loses its hardening (see
// docs/audits/deploy-audit-2026-11-07.md). Resolves the file with an empty env file so
// the defaults are what is checked, not a local .env. Needs only the docker
// CLI (`docker compose config` does not talk to the daemon).
//   node compose-check.mjs        (from tests/; part of the pre-deployment checklist)
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SERVER = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'server');
const emptyEnv = join(mkdtempSync(join(tmpdir(), 'finch-compose-')), 'empty.env');
writeFileSync(emptyEnv, '');
const c = JSON.parse(execFileSync('docker', ['compose', '--env-file', emptyEnv, 'config', '--format', 'json'], { cwd: SERVER, encoding: 'utf8' }));

const fail = [];
for (const [name, s] of Object.entries(c.services)) {
  if (!(s.cap_drop || []).includes('ALL')) fail.push(`${name}: cap_drop ALL`);
  if (!(s.security_opt || []).includes('no-new-privileges:true')) fail.push(`${name}: no-new-privileges`);
  if (!s.mem_limit || !s.pids_limit || !s.cpus) fail.push(`${name}: memory/cpu/pids limits`);
  if (name !== 'caddy' && s.ports) fail.push(`${name}: publishes ports`);
}
if (c.name !== 'finch') fail.push('project name is not finch (the volume would change)');
if (!c.networks?.back?.internal) fail.push('back network is not internal');
if (c.services.caddy.networks?.back) fail.push('caddy can reach postgres (on back)');
if (c.services.postgres.networks?.front) fail.push('postgres is on front');
if (!c.services.app.read_only || !c.services.app.init) fail.push('app: read_only / init');
if (c.services.app.environment.SIGNUP_ENABLED !== '0') fail.push('signup is open by default');
if (c.services.app.environment.TRUST_PROXY !== '1') fail.push('app: TRUST_PROXY must be 1 behind Caddy');

if (fail.length) { console.error(fail.join('\n')); process.exit(1); }
console.log('compose hardening ok');
