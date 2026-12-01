import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApp } from '../src/app.js';
import { asUser, migrate, openDb } from '../src/db.js';

const PASSWORD = 'correct horse battery';
const DAY = 86400 * 1000;
let clock = Date.now();
const config = {
  jwtSecret: 'test-secret-'.padEnd(48, 'x'), cookieSecure: false, publicDir: null, trustProxy: 1,
  // Every test shares one IP; keep the per-email login limit real, lift the per-IP ones.
  rateLimits: { signupIp: { max: 10000, windowSec: 3600 }, loginIp: { max: 10000, windowSec: 900 }, apiIp: { max: 1e9, windowSec: 60 } },
  now: () => clock,
  userQuotaBytes: 1.5 * 1024 * 1024,
};

let db, server, base;

before(async () => {
  db = await openDb('pglite://memory');
  await migrate(db);
  config.publicDir = mkdtempSync(join(tmpdir(), 'finch-public-'));
  writeFileSync(join(config.publicDir, 'index.html'), '<!doctype html><title>online</title>');
  server = createApp({ db, config }).listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(async () => { server.close(); await db.close(); });

// Minimal browser stand-in: remembers the session cookie, sends the CSRF header.
function client() {
  let cookie = '';
  async function call(method, path, body, { csrf = true, headers = {} } = {}) {
    const res = await fetch(base + path, {
      method,
      headers: {
        ...(body !== undefined ? { 'content-type': 'application/json' } : {}),
        ...(csrf ? { 'x-requested-with': 'FinchOnline' } : {}),
        ...(cookie ? { cookie } : {}),
        ...headers,
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const set = res.headers.get('set-cookie');
    if (set) cookie = set.includes('Max-Age=0') ? '' : set.split(';')[0];
    const text = await res.text();
    return { status: res.status, body: text ? JSON.parse(text) : null, headers: res.headers, cookie };
  }
  return { call, get cookie() { return cookie; } };
}

let n = 0;
const email = () => `user${++n}@example.com`;
async function signedUp(profile = { name: 'Test' }) {
  const c = client();
  const mail = email();
  const r = await c.call('POST', '/api/auth/signup', { email: mail, password: PASSWORD, profile });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  return { c, email: mail, user: r.body.user };
}
const key = (userId, table) => `fc.data.${userId}.${table}`;

describe('auth', () => {
  test('health needs no session or header', async () => {
    const r = await client().call('GET', '/api/health');
    assert.deepEqual(r.body, { status: 'ok' });
    assert.ok(r.headers.get('content-security-policy').includes("default-src 'self'"));
    assert.equal(r.headers.get('x-powered-by'), null);
  });

  test('health is 503 when the database does not answer', async () => {
    const down = { query: async () => { throw new Error('connection refused'); } };
    const s = createApp({ db: down, config }).listen(0);
    await new Promise((r) => s.once('listening', r));
    try {
      const r = await fetch(`http://127.0.0.1:${s.address().port}/api/health`);
      assert.equal(r.status, 503);
      assert.deepEqual(await r.json(), { status: 'unavailable' });
    } finally { s.close(); }
  });

  test('signup validates email and password length', async () => {
    const c = client();
    assert.equal((await c.call('POST', '/api/auth/signup', { email: 'nope', password: PASSWORD })).status, 400);
    const short = await c.call('POST', '/api/auth/signup', { email: email(), password: 'short' });
    assert.equal(short.status, 400);
    assert.equal(short.body.error, 'weak_password');
  });

  test('signup sets an HttpOnly Strict cookie and /me reads it back', async () => {
    const { c, email: mail } = await signedUp({ name: 'Ada', baseCurrency: 'EUR' });
    assert.match(c.cookie, /^fc_session=/);
    const me = await c.call('GET', '/api/auth/me');
    assert.equal(me.status, 200);
    assert.equal(me.body.user.email, mail);
    assert.deepEqual(me.body.profile, { name: 'Ada', baseCurrency: 'EUR' });
    assert.equal(me.body.dataRev, 0);
  });

  test('email is normalized: duplicate differing only by case is a 409', async () => {
    const { email: mail } = await signedUp();
    const r = await client().call('POST', '/api/auth/signup', { email: ` ${mail.toUpperCase()} `, password: PASSWORD });
    assert.equal(r.status, 409);
    assert.equal(r.body.error, 'email_taken');
  });

  test('login: wrong password and unknown email are indistinguishable', async () => {
    const { email: mail } = await signedUp();
    const wrong = await client().call('POST', '/api/auth/login', { email: mail, password: 'not it, not it!' });
    const unknown = await client().call('POST', '/api/auth/login', { email: email(), password: PASSWORD });
    assert.equal(wrong.status, 401);
    assert.equal(unknown.status, 401);
    assert.deepEqual(wrong.body, unknown.body);
    const ok = await client().call('POST', '/api/auth/login', { email: mail.toUpperCase(), password: PASSWORD });
    assert.equal(ok.status, 200);
  });

  test('wrong guesses past the per-email cap are refused, but the real password still gets in (no lockout DoS)', async () => {
    const { email: mail } = await signedUp();
    for (let i = 0; i < 10; i++) {
      assert.equal((await client().call('POST', '/api/auth/login', { email: mail, password: 'wrong wrong wrong' })).status, 401);
    }
    // 11th wrong guess is now rate-limited...
    assert.equal((await client().call('POST', '/api/auth/login', { email: mail, password: 'wrong wrong wrong' })).status, 429);
    // ...but the owner's correct password is never locked out by someone else's failures.
    assert.equal((await client().call('POST', '/api/auth/login', { email: mail, password: PASSWORD })).status, 200);
  });

  test('profile patch merges and persists', async () => {
    const { c } = await signedUp({ name: 'A', theme: 'dark' });
    const r = await c.call('PATCH', '/api/auth/profile', { theme: 'light', onboarded: true });
    assert.deepEqual(r.body.profile, { name: 'A', theme: 'light', onboarded: true });
    const identity = await c.call('PATCH', '/api/auth/profile', { email: 'other@example.com', id: 'x', density: 'compact' });
    assert.deepEqual(identity.body.profile, { name: 'A', theme: 'light', onboarded: true, density: 'compact' }, 'email/id are not settings');
    assert.equal((await c.call('PATCH', '/api/auth/profile', { __proto__: { x: 1 }, a: 1 })).status, 200); // literal __proto__ is not an own key
    assert.equal((await c.call('PATCH', '/api/auth/profile', JSON.parse('{"__proto__":{"polluted":1}}'))).status, 400);
  });

  test('password change invalidates the old session cookie', async () => {
    const { c } = await signedUp();
    const old = c.cookie;
    const r = await c.call('POST', '/api/auth/password', { current: PASSWORD, next: 'a brand new passphrase' });
    assert.equal(r.status, 200);
    assert.equal((await c.call('GET', '/api/auth/me')).status, 200);
    const stale = await fetch(`${base}/api/auth/me`, { headers: { cookie: old } });
    assert.equal(stale.status, 401);
  });

  test('session: re-signed after a day, slides past 30 days, dies at the 90-day ceiling', async () => {
    const { c } = await signedUp();
    const t0 = clock;
    try {
      clock = t0 + 2 * DAY;
      let r = await c.call('GET', '/api/auth/me');
      assert.equal(r.status, 200);
      assert.match(r.headers.get('set-cookie') || '', /fc_session=/, 'cookie re-issued after more than a day');
      // Each call below is within 30 days of the cookie the previous one issued, so the
      // session slides; the original login cookie alone would have died on day 30.
      for (const day of [31, 60, 85]) {
        clock = t0 + day * DAY;
        assert.equal((await c.call('GET', '/api/auth/me')).status, 200, `day ${day}`);
      }
      clock = t0 + 91 * DAY;   // cookie from day 85 is valid until day 115, but the login is older than 90 days
      r = await c.call('GET', '/api/auth/me');
      assert.equal(r.status, 401);
      assert.equal(c.cookie, '', 'the 401 cleared the cookie');
    } finally {
      clock = Date.now();
    }
  });

  test('logout clears the cookie and revokes every session', async () => {
    const { c, email: mail } = await signedUp();
    const other = client();
    assert.equal((await other.call('POST', '/api/auth/login', { email: mail, password: PASSWORD })).status, 200);
    await c.call('POST', '/api/auth/logout', {});
    assert.equal(c.cookie, '');
    assert.equal((await other.call('GET', '/api/auth/me')).status, 401);
  });

  test('a cookie that was already revoked cannot sign the account out again', async () => {
    const { c, email: mail } = await signedUp();
    const revoked = c.cookie;
    await c.call('POST', '/api/auth/logout', {});
    const fresh = client();
    assert.equal((await fresh.call('POST', '/api/auth/login', { email: mail, password: PASSWORD })).status, 200);
    const replay = await fetch(`${base}/api/auth/logout`, { method: 'POST', headers: { cookie: revoked, 'x-requested-with': 'FinchOnline', 'content-type': 'application/json' }, body: '{}' });
    assert.equal(replay.status, 200, 'logout itself always answers ok');
    assert.equal((await fresh.call('GET', '/api/auth/me')).status, 200, 'the live session survives the replay');
  });

  test('account deletion needs the password and cascades the data', async () => {
    const { c, user } = await signedUp();
    await c.call('PUT', '/api/data/bulk', { items: [{ key: key(user.id, 'accounts'), value: [{ id: 'a1' }] }] });
    assert.equal((await c.call('DELETE', '/api/auth/account', { password: 'wrong wrong wrong' })).status, 401);
    assert.equal((await c.call('DELETE', '/api/auth/account', { password: PASSWORD })).status, 200);
    assert.equal((await c.call('GET', '/api/auth/me')).status, 401);
    assert.equal((await db.query('SELECT count(*)::int AS n FROM kv_store WHERE user_id = $1', [user.id])).rows[0].n, 0);
  });
});

describe('csrf', () => {
  test('state-changing calls need the custom header and a same-origin Origin', async () => {
    const { c } = await signedUp();
    assert.equal((await c.call('POST', '/api/auth/logout', {}, { csrf: false })).status, 403);
    assert.equal((await c.call('PATCH', '/api/auth/profile', { a: 1 }, { headers: { origin: 'https://evil.example' } })).status, 403);
    assert.equal((await c.call('PATCH', '/api/auth/profile', { a: 1 }, { headers: { origin: base } })).status, 200);
    assert.equal((await c.call('PATCH', '/api/auth/profile', { a: 1 }, { headers: { 'sec-fetch-site': 'cross-site' } })).status, 403);
  });
});

describe('data', () => {
  test('bulk put, get, rev, delete round trip', async () => {
    const { c, user } = await signedUp();
    const tx = key(user.id, 'transactions'), acc = key(user.id, 'accounts');
    const put = await c.call('PUT', '/api/data/bulk', { items: [{ key: tx, value: [{ id: 't1', amount: -5 }] }, { key: acc, value: [] }] });
    assert.equal(put.status, 200, JSON.stringify(put.body));
    assert.equal(put.body.rev, 1);
    assert.deepEqual(put.body.results, { [tx]: { version: 1 }, [acc]: { version: 1 } });
    assert.deepEqual(put.body.conflicts, {});

    const all = await c.call('GET', '/api/data');
    assert.equal(all.body.rev, 1);
    assert.deepEqual(all.body.items[tx], { value: [{ id: 't1', amount: -5 }], version: 1 });
    assert.equal((await c.call('GET', '/api/data/rev')).body.rev, 1);
    assert.equal((await c.call('GET', '/api/auth/me')).body.dataRev, 1);

    const del = await c.call('DELETE', `/api/data/${encodeURIComponent(acc)}`);
    assert.equal(del.body.rev, 2);
    assert.equal((await c.call('GET', '/api/data')).body.items[acc], undefined);
    assert.equal((await c.call('DELETE', `/api/data/${encodeURIComponent(acc)}`)).body.rev, 2);
  });

  test('a stale baseVersion is a conflict, not an overwrite', async () => {
    const { c, user } = await signedUp();
    const k = key(user.id, 'goals');
    await c.call('PUT', '/api/data/bulk', { items: [{ key: k, value: ['device A'] }] });
    const second = await c.call('PUT', '/api/data/bulk', { items: [{ key: k, value: ['device B'], baseVersion: 1 }] });
    assert.deepEqual(second.body.results, { [k]: { version: 2 } });
    const stale = await c.call('PUT', '/api/data/bulk', { items: [{ key: k, value: ['device A again'], baseVersion: 1 }] });
    assert.equal(stale.status, 200);
    assert.deepEqual(stale.body.results, {});
    assert.deepEqual(stale.body.conflicts, { [k]: { value: ['device B'], version: 2 } });
    assert.equal(stale.body.rev, second.body.rev, 'a conflict-only batch does not bump the rev');
    const forced = await c.call('PUT', '/api/data/bulk', { items: [{ key: k, value: ['merged'], baseVersion: 2 }] });
    assert.deepEqual(forced.body.results, { [k]: { version: 3 } });

    // Deleted on another device: an edit built on the old version must not resurrect it.
    await c.call('DELETE', `/api/data/${encodeURIComponent(k)}`);
    const ghost = await c.call('PUT', '/api/data/bulk', { items: [{ key: k, value: ['edited after delete'], baseVersion: 3 }] });
    assert.deepEqual(ghost.body.conflicts, { [k]: { value: null, version: 0 } });
    assert.equal((await c.call('GET', '/api/data')).body.items[k], undefined);
    const fresh = await c.call('PUT', '/api/data/bulk', { items: [{ key: k, value: ['new life'], baseVersion: null }] });
    assert.deepEqual(fresh.body.results, { [k]: { version: 1 } });
  });

  test('profile settings are capped at 64 kB', async () => {
    const { c } = await signedUp();
    const r = await c.call('PATCH', '/api/auth/profile', { note: 'x'.repeat(30 * 1024) });
    assert.equal(r.status, 200);
    const r2 = await c.call('PATCH', '/api/auth/profile', { note2: 'y'.repeat(30 * 1024) });
    assert.equal(r2.status, 200);
    const r3 = await c.call('PATCH', '/api/auth/profile', { note3: 'z'.repeat(30 * 1024) });
    assert.equal(r3.status, 413);
    assert.equal(r3.body.error, 'profile_too_large');
  });

  test('/api responses are never cacheable', async () => {
    const { c } = await signedUp();
    assert.equal((await c.call('GET', '/api/data')).headers.get('cache-control'), 'no-store');
  });

  test('keys are confined to the caller\'s own fc.data namespace', async () => {
    const { c, user } = await signedUp();
    const other = await signedUp();
    for (const k of ['fc.session.v1', 'fc.profiles.v1', key(other.user.id, 'accounts'), `fc.data.${user.id}.`, 'x'.repeat(201)]) {
      const r = await c.call('PUT', '/api/data/bulk', { items: [{ key: k, value: 1 }] });
      assert.equal(r.status, 400, k);
      assert.equal(r.body.error, 'invalid_key');
    }
    assert.equal((await c.call('DELETE', '/api/data/fc.session.v1')).status, 400);
  });

  test('values must be plain JSON: no __proto__, no deep nesting, no NaN', async () => {
    const { c, user } = await signedUp();
    const k = key(user.id, 'budgets');
    const proto = await c.call('PUT', '/api/data/bulk', { items: [{ key: k, value: JSON.parse('[{"__proto__":{"admin":true}}]') }] });
    assert.equal(proto.status, 400);
    assert.equal(proto.body.error, 'invalid_value');
    let deep = 1;
    for (let i = 0; i < 30; i++) deep = [deep];
    assert.equal((await c.call('PUT', '/api/data/bulk', { items: [{ key: k, value: deep }] })).status, 400);
    assert.equal((await c.call('PUT', '/api/data/bulk', { items: [{ key: k }] })).status, 400);
    assert.equal((await c.call('PUT', '/api/data/bulk', { items: [] })).status, 400);
    assert.equal((await c.call('PUT', '/api/data/bulk', { items: [{ key: k, value: 1 }, { key: k, value: 2 }] })).status, 400);
  });

  test('oversized single values are refused with 413', async () => {
    const { c, user } = await signedUp();
    const r = await c.call('PUT', '/api/data/bulk', { items: [{ key: key(user.id, 'transactions'), value: 'x'.repeat(8 * 1024 * 1024 + 10) }] });
    assert.equal(r.status, 413);
    assert.equal(r.body.error, 'value_too_large');
  });

  test('the stored size of each row tracks its value, so the quota never re-reads the account', async () => {
    const { c, user } = await signedUp();
    const put = (table, value) => c.call('PUT', '/api/data/bulk', { items: [{ key: key(user.id, table), value }] });
    await put('goals', [{ id: 'g1', name: 'x'.repeat(500) }]);
    await put('accounts', [{ id: 'a1' }]);
    await put('goals', [{ id: 'g1' }]);   // overwritten with something smaller
    const r = (await db.query('SELECT sum(bytes)::int AS stored, sum(octet_length(value::text))::int AS actual FROM kv_store WHERE user_id = $1', [user.id])).rows[0];
    assert.equal(r.stored, r.actual);
    assert.ok(r.stored > 0);
  });

  test('the per-account quota rolls the whole batch back and keeps earlier values', async () => {
    const { c, user } = await signedUp();
    const big = 'x'.repeat(1000 * 1000);
    const first = await c.call('PUT', '/api/data/bulk', { items: [{ key: key(user.id, 'transactions'), value: big }] });
    assert.equal(first.status, 200);
    const second = await c.call('PUT', '/api/data/bulk', { items: [{ key: key(user.id, 'payslips'), value: big }] });
    assert.equal(second.status, 413);
    assert.equal(second.body.error, 'quota_exceeded');
    const all = await c.call('GET', '/api/data');
    assert.equal(all.body.rev, first.body.rev, 'a rolled-back batch does not bump the rev');
    assert.equal(all.body.items[key(user.id, 'transactions')].value.length, big.length);
    assert.equal(all.body.items[key(user.id, 'payslips')], undefined);
  });

  test('a bulk batch is capped at 64 items', async () => {
    const { c, user } = await signedUp();
    const items = Array.from({ length: 65 }, (_, i) => ({ key: key(user.id, `t${i}`), value: [] }));
    const r = await c.call('PUT', '/api/data/bulk', { items });
    assert.equal(r.status, 400);
    assert.equal(r.body.error, 'invalid_items');
    assert.equal((await c.call('PUT', '/api/data/bulk', { items: items.slice(0, 64) })).status, 200);
  });

  test('a user cannot read another user\'s keys', async () => {
    const a = await signedUp(), b = await signedUp();
    await a.c.call('PUT', '/api/data/bulk', { items: [{ key: key(a.user.id, 'accounts'), value: ['secret'] }] });
    assert.deepEqual((await b.c.call('GET', '/api/data')).body.items, {});
  });

  test('data routes require a session', async () => {
    assert.equal((await client().call('GET', '/api/data')).status, 401);
    assert.equal((await client().call('PUT', '/api/data/bulk', { items: [] })).status, 401);
  });
});

describe('hostile input never 500s', () => {
  test('NUL and lone surrogates in values are a 400', async () => {
    const { c, user } = await signedUp();
    for (const value of ['a\u0000b', 'a\ud800b', { 'k\u0000': 1 }]) {
      const r = await c.call('PUT', '/api/data/bulk', { items: [{ key: key(user.id, 'notes'), value }] });
      assert.equal(r.status, 400, JSON.stringify(value));
      assert.equal(r.body.error, 'invalid_value');
    }
    assert.equal((await c.call('PATCH', '/api/auth/profile', { name: 'x\u0000' })).status, 400);
  });

  test('bad percent-encoding in the key path is a 400', async () => {
    const { c } = await signedUp();
    const r = await c.call('DELETE', '/api/data/%ZZ');
    assert.equal(r.status, 400);
    assert.equal(r.body.error, 'bad_request');
  });

  test('an unsupported Content-Encoding is a 4xx JSON error', async () => {
    const r = await client().call('POST', '/api/auth/login', { email: 'a@b.c', password: 'x' }, { headers: { 'content-encoding': 'gzip' } });
    assert.ok(r.status >= 400 && r.status < 500, String(r.status));
    assert.equal(r.body.error, 'bad_request');
  });

  test('baseVersion must be a non-negative integer, not something Number() would coerce', async () => {
    const { c, user } = await signedUp();
    for (const baseVersion of ['1', true, [], -1, 1.5]) {
      const r = await c.call('PUT', '/api/data/bulk', { items: [{ key: key(user.id, 'goals'), value: [], baseVersion }] });
      assert.equal(r.status, 400, JSON.stringify(baseVersion));
      assert.equal(r.body.error, 'invalid_version');
    }
  });

  test('a page outside /api that does not exist is a plain 404, not a framework page', async () => {
    const r = await fetch(`${base}/nope.html`);
    assert.equal(r.status, 404);
    assert.match(r.headers.get('content-type'), /text\/plain/);
  });
});

describe('signup gate', () => {
  test('closed signup is a 403 and creates no account', async () => {
    config.signupEnabled = false;
    try {
      const mail = email();
      const r = await client().call('POST', '/api/auth/signup', { email: mail, password: PASSWORD });
      assert.equal(r.status, 403);
      assert.equal(r.body.error, 'signup_closed');
      assert.equal(r.cookie, '');
      assert.equal((await db.query('SELECT 1 FROM users WHERE email = $1', [mail])).rows.length, 0);
    } finally { delete config.signupEnabled; }
  });

  test('an allow-list admits only the listed addresses, case-insensitively', async () => {
    const listed = email(), other = email();
    config.allowedEmails = [listed];
    try {
      const no = await client().call('POST', '/api/auth/signup', { email: other, password: PASSWORD });
      assert.equal(no.status, 403);
      assert.equal(no.body.error, 'signup_closed');
      const yes = await client().call('POST', '/api/auth/signup', { email: ` ${listed.toUpperCase()} `, password: PASSWORD });
      assert.equal(yes.status, 201);
    } finally { delete config.allowedEmails; }
  });

  test('login still works for existing accounts when signup is closed', async () => {
    const { email: mail } = await signedUp();
    config.signupEnabled = false;
    try {
      assert.equal((await client().call('POST', '/api/auth/login', { email: mail, password: PASSWORD })).status, 200);
    } finally { delete config.signupEnabled; }
  });
});

describe('rate limits', () => {
  test('login and signup draw on separate per-IP budgets', async () => {
    const { email: mail } = await signedUp();
    await client().call('POST', '/api/auth/login', { email: mail, password: 'wrong wrong wrong' });
    const scopes = (await db.query("SELECT DISTINCT scope FROM auth_attempts WHERE scope LIKE '%-ip:%'")).rows.map((r) => r.scope.split(':')[0]).sort();
    assert.deepEqual(scopes, ['login-ip', 'signup-ip']);
  });

  test('guessing the password on a live session is rate-limited, but the real password still works', async () => {
    const { c } = await signedUp();
    for (let i = 0; i < 10; i++) {
      assert.equal((await c.call('POST', '/api/auth/password', { current: 'wrong wrong wrong', next: 'a perfectly fine new one' })).status, 401);
    }
    // A wrong guess past the cap is refused...
    assert.equal((await c.call('POST', '/api/auth/password', { current: 'wrong wrong wrong', next: 'a perfectly fine new one' })).status, 429);
    // ...but the owner, who knows the password, is not locked out of their own re-auth.
    assert.equal((await c.call('POST', '/api/auth/password', { current: PASSWORD, next: 'a perfectly fine new one' })).status, 200);
  });
});

describe('migrations', () => {
  test('a second start applies nothing and keeps the data', async () => {
    const { c, user } = await signedUp();
    await c.call('PUT', '/api/data/bulk', { items: [{ key: key(user.id, 'cards'), value: [{ id: 'c1' }] }] });
    assert.deepEqual(await migrate(db), []);
    assert.equal((await c.call('GET', '/api/data')).body.items[key(user.id, 'cards')].value[0].id, 'c1');
  });
});

describe('static', () => {
  test('the online bundle is served from the same origin, API 404s stay JSON', async () => {
    const page = await fetch(`${base}/`);
    assert.equal(page.status, 200);
    assert.match(await page.text(), /<title>online<\/title>/);
    const missing = await fetch(`${base}/api/nothing`);
    assert.equal(missing.status, 404);
    assert.deepEqual(await missing.json(), { error: 'not_found' });
  });
});

// A second app on the same database, configured the way fly.toml runs it:
// no Caddy in front, so the app itself sends HSTS, reads the client address
// from the platform's header and writes the access log.
describe('platform edge (Fly.io)', () => {
  let edge, edgeBase;
  const lines = [];
  before(async () => {
    edge = createApp({ db, config: { ...config, hsts: true, clientIpHeader: 'fly-client-ip', trustProxy: 1, accessLog: (l) => lines.push(l) } }).listen(0);
    await new Promise((r) => edge.once('listening', r));
    edgeBase = `http://127.0.0.1:${edge.address().port}`;
  });
  after(() => edge.close());

  test('HSTS is sent only when configured', async () => {
    assert.equal((await fetch(`${edgeBase}/api/health`)).headers.get('strict-transport-security'), 'max-age=31536000; includeSubDomains');
    assert.equal((await fetch(`${base}/api/health`)).headers.get('strict-transport-security'), null);
  });

  test('the per-IP limiter keys on the platform client-IP header, not on X-Forwarded-For', async () => {
    const post = (ip) => fetch(`${edgeBase}/api/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-requested-with': 'FinchOnline', 'fly-client-ip': ip, 'x-forwarded-for': `6.6.6.6, ${ip}, 66.241.124.1` },
      body: JSON.stringify({ email: 'nobody@example.com', password: 'wrong wrong wrong' }),
    });
    await post('203.0.113.7');
    await post('203.0.113.8');
    const scopes = (await db.query("SELECT scope FROM auth_attempts WHERE scope LIKE 'login-ip:203.0.113.%' ORDER BY scope")).rows.map((r) => r.scope);
    assert.deepEqual(scopes, ['login-ip:203.0.113.7', 'login-ip:203.0.113.8']);
  });

  test('the access log has method, path, status and client IP, and no cookie or body', async () => {
    lines.length = 0;
    await fetch(`${edgeBase}/api/auth/me`, { headers: { 'fly-client-ip': '203.0.113.9', cookie: 'fc_session=should-not-appear' } });
    const line = JSON.parse(lines.at(-1));
    assert.deepEqual([line.method, line.path, line.status, line.ip], ['GET', '/api/auth/me', 401, '203.0.113.9']);
    assert.doesNotMatch(lines.at(-1), /should-not-appear/);
  });
});

describe('isolation between accounts', () => {
  test('one account cannot read, overwrite, delete or bump another account\'s data or profile', async () => {
    const a = await signedUp({ name: 'Alice' }), b = await signedUp({ name: 'Bob' });
    const ka = key(a.user.id, 'transactions');
    await a.c.call('PUT', '/api/data/bulk', { items: [{ key: ka, value: [{ id: 't1', amount: 42 }] }] });
    const revA = (await a.c.call('GET', '/api/data/rev')).body.rev;

    assert.equal((await b.c.call('PUT', '/api/data/bulk', { items: [{ key: ka, value: [] }] })).status, 400);
    assert.equal((await b.c.call('DELETE', `/api/data/${ka}`)).status, 400);
    assert.deepEqual((await b.c.call('GET', '/api/data')).body.items, {});
    await b.c.call('PATCH', '/api/auth/profile', { profile: { name: 'Mallory' } });
    assert.equal((await b.c.call('GET', '/api/auth/me')).body.user.id, b.user.id);

    const after = await a.c.call('GET', '/api/data');
    assert.deepEqual(after.body.items[ka].value, [{ id: 't1', amount: 42 }]);
    assert.equal(after.body.rev, revA);
    assert.equal((await a.c.call('GET', '/api/auth/me')).body.profile.name, 'Alice');
    // Deleting B leaves A's rows alone.
    await b.c.call('DELETE', '/api/auth/account', { password: PASSWORD });
    assert.equal(Object.keys((await a.c.call('GET', '/api/data')).body.items).length, 1);
  });
});

// Second barrier behind the WHERE clauses: the data routes run as a restricted
// database role with the account pinned, and Postgres itself hides other rows.
describe('row-level security', () => {
  test('inside asUser an unfiltered query sees only that account, and cannot write for another', async () => {
    const a = await signedUp(), b = await signedUp();
    await a.c.call('PUT', '/api/data/bulk', { items: [{ key: key(a.user.id, 'goals'), value: [1] }] });
    await b.c.call('PUT', '/api/data/bulk', { items: [{ key: key(b.user.id, 'goals'), value: [2] }] });

    const owners = (await asUser(db, a.user.id, (t) => t.query('SELECT DISTINCT user_id FROM kv_store'))).rows.map((r) => r.user_id);
    assert.deepEqual(owners, [a.user.id]);
    const accounts = (await asUser(db, a.user.id, (t) => t.query('SELECT id FROM users'))).rows.map((r) => r.id);
    assert.deepEqual(accounts, [a.user.id]);

    await assert.rejects(asUser(db, a.user.id, (t) => t.query("INSERT INTO kv_store (user_id, key, value) VALUES ($1, 'x', '1'::jsonb)", [b.user.id])), /row-level security/);
    const touched = await asUser(db, a.user.id, (t) => t.query('UPDATE kv_store SET version = version + 100 WHERE user_id = $1', [b.user.id]));
    assert.equal(touched.rowCount ?? touched.affectedRows, 0);
    assert.equal((await asUser(db, a.user.id, (t) => t.query('DELETE FROM kv_store WHERE user_id = $1 RETURNING 1', [b.user.id]))).rows.length, 0);
    assert.deepEqual((await b.c.call('GET', '/api/data')).body.items[key(b.user.id, 'goals')], { value: [2], version: 1 });
  });

  test('the restricted role cannot read password hashes or the rate-limit ledger', async () => {
    const a = await signedUp();
    await assert.rejects(asUser(db, a.user.id, (t) => t.query('SELECT password_hash FROM users')), /permission denied/);
    await assert.rejects(asUser(db, a.user.id, (t) => t.query('SELECT * FROM auth_attempts')), /permission denied/);
  });

  test('the role and the pinned account end with the transaction', async () => {
    const a = await signedUp();
    await asUser(db, a.user.id, (t) => t.query('SELECT 1'));
    const r = (await db.query("SELECT current_user <> 'finch_rls' AS reset, coalesce(current_setting('app.user_id', true), '') AS pinned")).rows[0];
    assert.deepEqual(r, { reset: true, pinned: '' });
  });

  test('every kv_store statement in app.js runs inside asUser', () => {
    const src = readFileSync(new URL('../src/app.js', import.meta.url), 'utf8');
    const loose = src.split('\n').filter((l) => /kv_store/.test(l) && /db\.query/.test(l));
    assert.deepEqual(loose, []);
    assert.equal(src.includes('db.tx('), false, 'data transactions go through asUser, not db.tx');
  });
});

// Fly has no request rate limiting: the app bounds how hard one address can
// hit the API, and how often a health probe reaches the database.
describe('flood protection', () => {
  test('one address is refused past the per-minute API budget; another address is not', async () => {
    const s = createApp({ db, config: { ...config, clientIpHeader: 'fly-client-ip', rateLimits: { ...config.rateLimits, apiIp: { max: 5, windowSec: 60 } } } }).listen(0);
    await new Promise((r) => s.once('listening', r));
    const hit = (ip) => fetch(`http://127.0.0.1:${s.address().port}/api/auth/me`, { headers: { 'fly-client-ip': ip } });
    try {
      for (let i = 0; i < 5; i++) assert.equal((await hit('203.0.113.20')).status, 401);
      const over = await hit('203.0.113.20');
      assert.equal(over.status, 429);
      assert.equal((await over.json()).error, 'rate_limited');
      assert.ok(Number(over.headers.get('retry-after')) > 0);
      assert.equal((await hit('203.0.113.21')).status, 401);
      // The window passes: the budget is back.
      clock += 61 * 1000;
      assert.equal((await hit('203.0.113.20')).status, 401);
    } finally { s.close(); }
  });

  test('health probes share one database check for a few seconds', async () => {
    let queries = 0;
    const counting = { query: async () => { queries++; return { rows: [] }; } };
    const s = createApp({ db: counting, config }).listen(0);
    await new Promise((r) => s.once('listening', r));
    try {
      for (let i = 0; i < 5; i++) assert.equal((await fetch(`http://127.0.0.1:${s.address().port}/api/health`)).status, 200);
      assert.equal(queries, 1);
      clock += 6 * 1000;
      await fetch(`http://127.0.0.1:${s.address().port}/api/health`);
      assert.equal(queries, 2);
    } finally { s.close(); }
  });
});

// Hostile input as an attacker would send it. Each case asserts the attack
// has no effect, not merely that the request fails.
describe('injection', () => {
  const SQLI = ["' OR '1'='1", "'; DROP TABLE users; --", "x' UNION SELECT password_hash FROM users --", '$1; SELECT pg_sleep(5)', "\'; DELETE FROM kv_store; --"];

  test('SQL in the login email or password never signs in and never changes the tables', async () => {
    const { email: mail } = await signedUp();
    const before = (await db.query('SELECT count(*)::int AS n FROM users')).rows[0].n;
    for (const p of SQLI) {
      assert.equal((await client().call('POST', '/api/auth/login', { email: p, password: PASSWORD })).status, 401, p);
      assert.equal((await client().call('POST', '/api/auth/login', { email: mail, password: p + ' padding to twelve' })).status, 401, p);
      assert.equal((await client().call('POST', '/api/auth/login', { email: `${mail}' OR '1'='1`, password: PASSWORD })).status, 401, p);
    }
    assert.equal((await db.query('SELECT count(*)::int AS n FROM users')).rows[0].n, before);
    // Type confusion: objects and arrays where strings belong are refused, not coerced.
    for (const body of [{ email: { $ne: null }, password: { $ne: null } }, { email: [mail], password: [PASSWORD] }, { email: mail, password: true }]) {
      assert.equal((await client().call('POST', '/api/auth/login', body)).status, 401);
    }
  });

  test('SQL in a data key is refused; SQL in a value is stored as inert text', async () => {
    const a = await signedUp(), b = await signedUp();
    await b.c.call('PUT', '/api/data/bulk', { items: [{ key: key(b.user.id, 'accounts'), value: ['b-secret'] }] });
    for (const p of SQLI) {
      const k = `fc.data.${a.user.id}.x${p}`;
      assert.equal((await a.c.call('PUT', '/api/data/bulk', { items: [{ key: k, value: 1 }] })).status, 400, p);
      assert.equal((await a.c.call('DELETE', `/api/data/${encodeURIComponent(k)}`)).status, 400, p);
    }
    const k = key(a.user.id, 'transactions');
    const put = await a.c.call('PUT', '/api/data/bulk', { items: [{ key: k, value: SQLI.map((d) => ({ description: d })) }] });
    assert.equal(put.status, 200);
    assert.deepEqual((await a.c.call('GET', '/api/data')).body.items[k].value.map((r) => r.description), SQLI);
    assert.deepEqual((await a.c.call('PATCH', '/api/auth/profile', { name: SQLI[1] })).body.profile.name, SQLI[1]);
    // Nothing above reached the other account or the schema.
    assert.deepEqual((await b.c.call('GET', '/api/data')).body.items[key(b.user.id, 'accounts')].value, ['b-secret']);
    assert.equal((await db.query("SELECT count(*)::int AS n FROM information_schema.tables WHERE table_name IN ('users', 'kv_store', 'auth_attempts')")).rows[0].n, 3);
  });

  test('script markup in values comes back byte for byte as JSON, never as HTML', async () => {
    const { c, user } = await signedUp();
    const xss = '<script>alert(1)</script><img src=x onerror=alert(1)>';
    const k = key(user.id, 'goals');
    await c.call('PUT', '/api/data/bulk', { items: [{ key: k, value: [{ name: xss }] }] });
    const r = await c.call('GET', '/api/data');
    assert.equal(r.body.items[k].value[0].name, xss);
    assert.match(r.headers.get('content-type'), /^application\/json/);
    assert.equal(r.headers.get('x-content-type-options'), 'nosniff');
    // An error that echoes input is JSON too.
    const bad = await c.call('PUT', '/api/data/bulk', { items: [{ key: xss, value: 1 }] });
    assert.match(bad.headers.get('content-type'), /^application\/json/);
  });

  test('forged or unsigned session tokens are not accepted', async () => {
    const { user } = await signedUp();
    const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
    const now = Math.floor(clock / 1000);
    const claims = { sub: user.id, tv: 0, abs: now, iat: now, exp: now + 3600 };
    const forged = [
      `${b64({ alg: 'none', typ: 'JWT' })}.${b64(claims)}.`,
      `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64(claims)}.${Buffer.from('guess').toString('base64url')}`,
      `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ ...claims, sub: "' OR 1=1 --" })}.x`,
    ];
    for (const t of forged) {
      const r = await fetch(`${base}/api/data`, { headers: { cookie: `fc_session=${t}` } });
      assert.equal(r.status, 401, t.slice(0, 30));
    }
  });

  test('path traversal out of the public folder is a 404 or 400, never a file', async () => {
    for (const p of ['/../src/app.js', '/..%2f..%2fpackage.json', '/%2e%2e/%2e%2e/package.json', '/..%5c..%5cpackage.json', '/.env', '/api/../../package.json']) {
      const r = await fetch(base + p);
      assert.ok(r.status === 404 || r.status === 400 || r.status === 403, `${p} -> ${r.status}`);
      assert.doesNotMatch(await r.text(), /finch-server|JWT_SECRET|createApp/);
    }
  });

  test('prototype pollution through the profile or a value is refused and pollutes nothing', async () => {
    const { c, user } = await signedUp();
    const send = (path, method, raw) => fetch(base + path, { method, headers: { 'content-type': 'application/json', 'x-requested-with': 'FinchOnline', cookie: c.cookie }, body: raw });
    assert.equal((await send('/api/auth/profile', 'PATCH', '{"profile":{"__proto__":{"admin":true}}}')).status, 400);
    assert.equal((await send('/api/data/bulk', 'PUT', `{"items":[{"key":"${key(user.id, 'x')}","value":{"constructor":{"prototype":{"admin":true}}}}]}`)).status, 400);
    assert.equal({}.admin, undefined);
  });
});
