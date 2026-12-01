// online/src/auth.js's queue, hydrate and account-switch logic, run in a
// node:vm sandbox with a scripted fetch and a captured setTimeout. The
// Playwright suite (online-flows.spec.mjs) covers the same code against the
// real server; this pins the branches that are awkward to reach from a browser.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const HERE = dirname(fileURLToPath(import.meta.url));
const SRC = readFileSync(join(HERE, '..', '..', 'online', 'src', 'auth.js'), 'utf8');
const U1 = '11111111-1111-4111-8111-111111111111';
const U2 = '22222222-2222-4222-8222-222222222222';
const k = (uid, table) => `fc.data.${uid}.${table}`;

function element() {
  return {
    style: {}, dataset: {}, children: [], className: '', id: '', _text: '',
    appendChild(c) { this.children.push(c); },
    remove() { this.removed = true; },
    addEventListener() {}, setAttribute() {},
    set innerHTML(v) { this.children = []; },
    set textContent(v) { this._text = v; }, get textContent() { return this._text; },
  };
}

// `respond(method, path, body)` returns [status, json] for each request.
function makeClient({ respond, session = U1, navigator = {} } = {}) {
  const mem = new Map();
  const localStorage = Object.create(null);
  Object.defineProperties(localStorage, {
    getItem: { value: (key) => (mem.has(key) ? mem.get(key) : null) },
    setItem: { value: (key, v) => { mem.set(key, String(v)); localStorage[key] = String(v); } },
    removeItem: { value: (key) => { mem.delete(key); delete localStorage[key]; } },
  });
  if (session) localStorage.setItem('fc.session.v1', JSON.stringify({ profileId: session }));

  const calls = [], timers = [];
  const body = element();
  const sandbox = {
    localStorage, console: { error() {}, log() {} }, crypto: globalThis.crypto, TextEncoder, navigator,
    document: { createElement: element, body, documentElement: body, getElementById: () => null, addEventListener() {}, visibilityState: 'visible' },
    location: { pathname: '/desktop/home.html', replace(url) { sandbox.redirectedTo = url; }, reload() {} },
    setTimeout(fn, ms) { timers.push({ fn, ms }); return timers.length; },
    clearTimeout() {},
    prompt: () => null,
    fetch(path, opts) {
      const parsed = opts.body ? JSON.parse(opts.body) : undefined;
      calls.push({ method: opts.method, path, body: parsed });
      const [status, json] = respond(opts.method, path, parsed) || [200, {}];
      return Promise.resolve({ ok: status < 400, status, text: () => Promise.resolve(JSON.stringify(json)) });
    },
  };
  sandbox.window = sandbox;
  sandbox.addEventListener = () => {};
  vm.createContext(sandbox);
  vm.runInContext(SRC, sandbox, { filename: 'online/src/auth.js' });
  const stored = (key) => JSON.parse(localStorage.getItem(key));
  const banner = () => body.children.find((c) => c.id === 'fc-cloud-banner' && !c.removed) || null;
  // What store.js does: write the table, then tell the queue.
  const write = (key, value) => { localStorage.setItem(key, JSON.stringify(value)); sandbox.FCCloud.onSave(key); };
  const runTimers = async () => { for (const t of timers.splice(0)) await t.fn(); };
  return { FCCloud: sandbox.FCCloud, FCAuth: sandbox.FCAuth, localStorage, calls, timers, stored, banner, write, runTimers, sandbox };
}

const okBulk = (rev, body) => [200, { rev, results: Object.fromEntries(body.items.map((it) => [it.key, { version: (it.baseVersion || 0) + 1 }])), conflicts: {} }];

test('a queued save is pushed once with the current value, versions and rev recorded, queue emptied', async () => {
  const c = makeClient({ respond: (m, p, body) => (m === 'PUT' ? okBulk(7, body) : [200, {}]) });
  c.localStorage.setItem('fc.cloud.rev', '6');   // a hydrate happened before: pushes may advance the rev
  c.write(k(U1, 'goals'), [{ id: 'g1' }]);
  c.write(k(U1, 'goals'), [{ id: 'g1' }, { id: 'g2' }]);   // coalesced: one key, latest value
  c.localStorage.setItem('fc.session.v1', JSON.stringify({ profileId: U1 }));
  c.FCCloud.onSave('fc.session.v1');                       // device-local: never queued
  assert.equal(c.timers.length, 1, 'one flush scheduled for the burst');
  await c.runTimers();
  assert.equal(c.calls.length, 1);
  assert.deepEqual(c.calls[0].body.items.map((i) => i.key), [k(U1, 'goals')]);
  assert.equal(c.calls[0].body.items[0].value.length, 2);
  assert.equal(c.calls[0].body.items[0].baseVersion, null);
  assert.equal(c.FCCloud.hasPending(), false);
  assert.equal(c.stored('fc.cloud.versions')[k(U1, 'goals')], 1);
  assert.equal(c.stored('fc.cloud.rev'), 7);
});

test('a save made while a flush is in flight is kept and builds on the version just assigned', async () => {
  let c;
  c = makeClient({
    respond: (m, p, body) => {
      if (m !== 'PUT') return [200, {}];
      if (c.calls.length === 1) c.write(k(U1, 'goals'), ['written during flight']);
      return okBulk(c.calls.length, body);
    },
  });
  c.write(k(U1, 'goals'), ['first']);
  await c.runTimers();
  assert.equal(c.calls[0].body.items[0].value[0], 'first');
  assert.equal(c.FCCloud.hasPending(), true, 'the newer value is still queued');
  assert.equal(c.timers.length, 1, 'and a follow-up flush is scheduled');
  await c.runTimers();
  assert.equal(c.calls[1].body.items[0].value[0], 'written during flight');
  assert.equal(c.calls[1].body.items[0].baseVersion, 1);
  assert.equal(c.FCCloud.hasPending(), false);
});

test('a refused key is parked, protected from hydrate, and retried only once it is written again', async () => {
  let reject = true;
  const c = makeClient({
    respond: (m, p, body) => {
      if (m === 'PUT') return reject && body.items.some((i) => i.key.endsWith('.transactions')) ? [413, { error: 'value_too_large', message: 'too big' }] : okBulk(2, body);
      if (p === '/api/auth/me') return [200, { user: { id: U1, email: 'a@b.c' }, profile: {}, dataRev: 9 }];
      if (p === '/api/data') return [200, { rev: 9, items: { [k(U1, 'transactions')]: { value: ['server copy'], version: 1 } } }];
      return [404, {}];
    },
  });
  c.write(k(U1, 'transactions'), ['huge local ledger']);
  c.write(k(U1, 'accounts'), ['fine']);
  await c.runTimers();
  // The batch was refused as a whole, then re-sent one key at a time: accounts landed.
  assert.deepEqual(c.calls.slice(1).map((x) => x.body.items.map((i) => i.key)).sort(), [[k(U1, 'accounts')], [k(U1, 'transactions')]]);
  assert.equal(c.banner().dataset.state, 'rejected');
  assert.equal(c.FCCloud.hasPending(), false, 'nothing retriable left');
  assert.equal(c.stored('fc.cloud.pending')[k(U1, 'transactions')].stuck, 'too big');

  await c.FCCloud.ready();
  assert.equal(c.stored(k(U1, 'transactions'))[0], 'huge local ledger', 'hydrate did not overwrite the parked key');

  reject = false;
  c.write(k(U1, 'transactions'), ['trimmed ledger']);
  assert.equal(c.FCCloud.hasPending(), true);
  await c.runTimers();
  assert.equal(c.calls.at(-1).body.items[0].value[0], 'trimmed ledger');
  assert.equal(c.stored('fc.cloud.pending')[k(U1, 'transactions')], undefined);
});

test('a 500 and a 429 keep the write and retry with backoff; the banner clears on success', async () => {
  for (const status of [500, 429]) {
    let fail = true;
    const c = makeClient({ respond: (m, p, body) => (fail ? [status, {}] : okBulk(1, body)) });
    c.write(k(U1, 'goals'), [1]);
    await c.runTimers();
    assert.equal(c.FCCloud.hasPending(), true, `${status} keeps the write`);
    assert.equal(c.banner().dataset.state, 'offline');
    assert.deepEqual(c.timers.map((t) => t.ms), [2000], `${status} schedules one retry`);
    fail = false;
    await c.runTimers();
    assert.equal(c.FCCloud.hasPending(), false);
    // Recovery says so briefly, then the banner goes.
    assert.equal(c.banner().dataset.state, 'synced');
    await c.runTimers();
    assert.equal(c.banner(), null);
  }
});

test('a profile patch is not lost when an unrelated data write is refused', async () => {
  const c = makeClient({
    respond: (m, p, body) => {
      if (m === 'PUT') return [400, { error: 'invalid_value', message: 'nope' }];
      if (m === 'PATCH') return [200, { profile: body }];
      return [200, {}];
    },
  });
  c.localStorage.setItem('fc.profiles.v1', JSON.stringify([{ id: U1, email: 'a@b.c' }]));
  c.write(k(U1, 'goals'), [1]);
  c.FCAuth.updateProfile({ onboarded: true });
  await c.runTimers();
  assert.deepEqual(c.calls.filter((x) => x.method === 'PATCH').map((x) => x.body), [{ onboarded: true }]);
  assert.equal(c.localStorage.getItem('fc.cloud.pendingProfile'), null);
});

test('ready(): hydrates what changed, keeps a still-queued key, drops keys the server no longer has', async () => {
  const c = makeClient({
    respond: (m, p) => {
      if (m === 'PUT') return [500, {}];
      if (p === '/api/auth/me') return [200, { user: { id: U1, email: 'a@b.c' }, profile: { name: 'Ada', onboarded: true }, dataRev: 3 }];
      if (p === '/api/data') return [200, { rev: 3, items: { [k(U1, 'goals')]: { value: ['from server'], version: 2 }, [k(U1, 'budgets')]: { value: ['server budgets'], version: 5 } } }];
      return [404, {}];
    },
  });
  c.localStorage.setItem(k(U1, 'stale'), '["gone on the server"]');
  c.write(k(U1, 'budgets'), ['local, unpushed']);
  assert.equal(await c.FCCloud.ready(), true);
  assert.deepEqual(c.calls.map((x) => x.method + ' ' + x.path), ['PUT /api/data/bulk', 'GET /api/auth/me', 'GET /api/data']);
  assert.equal(c.stored(k(U1, 'goals'))[0], 'from server');
  assert.equal(c.stored(k(U1, 'budgets'))[0], 'local, unpushed', 'a pending key outranks the snapshot');
  assert.equal(c.localStorage.getItem(k(U1, 'stale')), null);
  assert.equal(c.stored('fc.cloud.rev'), 3);
  assert.equal(c.stored('fc.profiles.v1')[0].name, 'Ada');
  assert.equal(c.FCAuth.currentProfile().id, U1);
  assert.equal(c.FCAuth.currentProfile().onboarded, true);
});

test('ready(): one request when nothing changed; works from the cache when the network is down; 401 goes to login', async () => {
  const same = makeClient({ respond: () => [200, { user: { id: U1, email: 'a@b.c' }, profile: {}, dataRev: 3 }] });
  same.localStorage.setItem('fc.cloud.rev', '3');
  await same.FCCloud.ready();
  assert.deepEqual(same.calls.map((x) => x.path), ['/api/auth/me']);

  const down = makeClient({ respond: () => { throw new TypeError('Failed to fetch'); } });
  down.sandbox.fetch = () => Promise.reject(new TypeError('Failed to fetch'));
  down.localStorage.setItem('fc.profiles.v1', JSON.stringify([{ id: U1, email: 'a@b.c', name: 'Ada' }]));
  down.localStorage.setItem('fc.cloud.rev', '3');
  assert.equal(await down.FCCloud.ready(), true, 'a complete device cache boots offline');
  assert.equal(down.banner().dataset.state, 'offline');
  const fresh = makeClient({ respond: () => [200, {}] });
  fresh.sandbox.fetch = () => Promise.reject(new TypeError('Failed to fetch'));
  await assert.rejects(fresh.FCCloud.ready(), /Cannot reach the server/, 'no cache yet: boot cannot proceed');

  const dead = makeClient({ respond: () => [401, { error: 'unauthenticated' }] });
  dead.localStorage.setItem(k(U1, 'goals'), '[1]');
  dead.write(k(U1, 'budgets'), [1]);
  await dead.runTimers();
  assert.equal(dead.sandbox.redirectedTo, '../login.html');
  assert.equal(dead.localStorage.getItem('fc.session.v1'), null);
  assert.equal(dead.localStorage.getItem(k(U1, 'goals')), null, 'a lost session leaves no data on the device');
});

test('two tabs share one queue: a version learned in one tab is used by the other', async () => {
  const respond = (m, p, body) => (m === 'PUT' ? okBulk(1, body) : [200, {}]);
  const a = makeClient({ respond });
  const b = makeClient({ respond });
  // Both tabs see the same localStorage: point B at A's storage.
  b.sandbox.localStorage = a.localStorage;
  a.write(k(U1, 'goals'), ['from A']);
  await a.runTimers();
  assert.equal(a.stored('fc.cloud.versions')[k(U1, 'goals')], 1);
  a.localStorage.setItem(k(U1, 'goals'), JSON.stringify(['from B']));
  b.FCCloud.onSave(k(U1, 'goals'));
  await b.runTimers();
  assert.equal(b.calls[0].body.items[0].baseVersion, 1, 'tab B sends the version tab A learned');
});

test('another account signing in drops the previous account\'s cache and PIN but keeps its unsent writes for later', async () => {
  const c = makeClient({ respond: () => [200, { user: { id: U2, email: 'b@b.c' }, profile: { name: 'Bob' }, dataRev: 0 }] });
  c.localStorage.setItem('fc.pin.v1', '"hash"');
  c.write(k(U1, 'goals'), ['unsent by A']);
  c.calls.length = 0;
  await c.FCAuth.login('b@b.c', 'pw');
  assert.equal(c.localStorage.getItem(k(U1, 'goals')), null);
  assert.equal(c.localStorage.getItem('fc.pin.v1'), null);
  assert.equal(c.stored('fc.session.v1').profileId, U2);
  assert.equal(c.FCAuth.currentProfile().name, 'Bob');
  assert.equal(c.FCCloud.hasPending(), false, 'nothing of B\'s to push');
  assert.deepEqual(c.stored('fc.cloud.pending')[k(U1, 'goals')].v, ['unsent by A'], 'A\'s write waits, value included');
  // Deleting an account is the one case its queue goes too.
  c.sandbox.prompt = () => 'pw';
  await c.FCAuth.deleteProfile();
  assert.deepEqual(c.stored('fc.cloud.pending')[k(U1, 'goals')].v, ['unsent by A'], 'deleting B leaves A\'s queue alone');
});

test('a parked write is still reported after a reload', async () => {
  const c = makeClient({ respond: (m, p) => (p === '/api/auth/me' ? [200, { user: { id: U1, email: 'a@b.c' }, profile: {}, dataRev: 3 }] : [200, {}]) });
  c.localStorage.setItem('fc.cloud.rev', '3');
  c.localStorage.setItem('fc.cloud.pending', JSON.stringify({ [k(U1, 'transactions')]: { seq: 'x', base: null, del: false, stuck: 'too big' } }));
  await c.FCCloud.ready();
  assert.equal(c.banner().dataset.state, 'rejected');
  assert.match(c.banner().children[0].textContent, /too big/);
});

test('logout drops the data cache but keeps unsent writes, with their values, for the next sign-in', async () => {
  const c = makeClient({ respond: () => [500, {}] });
  c.localStorage.setItem('fc.profiles.v1', JSON.stringify([{ id: U1, email: 'a@b.c' }]));
  c.write(k(U1, 'goals'), ['synced earlier']);
  c.write(k(U1, 'budgets'), ['never made it']);
  await c.runTimers();                      // 500: both stay queued
  c.FCAuth.logout();
  assert.equal(c.localStorage.getItem(k(U1, 'budgets')), null);
  assert.equal(c.FCAuth.isLoggedIn(), false);
  assert.equal(c.FCCloud.hasPending(), false, 'nothing to push while signed out');
  const pending = c.stored('fc.cloud.pending');
  assert.deepEqual(pending[k(U1, 'budgets')].v, ['never made it']);
  assert.equal(c.calls.at(-1).path, '/api/auth/logout');

  // Same account signs back in: the queue goes up first, and the device is
  // then hydrated in full — the push reporting the latest rev must not count
  // as "cache is current" when the cache was wiped at sign-out.
  const sent = [], paths = [];
  c.sandbox.fetch = (path, opts) => {
    const body = opts.body ? JSON.parse(opts.body) : undefined;
    paths.push(path);
    const reply = (json) => Promise.resolve({ ok: true, status: 200, text: () => Promise.resolve(JSON.stringify(json)) });
    if (opts.method === 'PUT') { sent.push(...body.items); return reply(okBulk(4, body)[1]); }
    if (path === '/api/auth/me') return reply({ user: { id: U1, email: 'a@b.c' }, profile: {}, dataRev: 4 });
    if (path === '/api/data') return reply({ rev: 4, items: { [k(U1, 'goals')]: { value: ['synced earlier'], version: 1 }, [k(U1, 'budgets')]: { value: ['never made it'], version: 1 } } });
    return reply({});
  };
  c.localStorage.setItem('fc.session.v1', JSON.stringify({ profileId: U1 }));
  await c.FCCloud.ready();
  assert.deepEqual(sent.find((i) => i.key === k(U1, 'budgets')).value, ['never made it']);
  assert.equal(c.localStorage.getItem('fc.cloud.pending'), '{}');
  assert.ok(paths.includes('/api/data'), 'hydrated after the push');
  assert.deepEqual(c.stored(k(U1, 'goals')), ['synced earlier']);
  assert.equal(c.stored('fc.cloud.rev'), 4);
});

// ---- regressions from the 2026-11-11 review ----

test('a push that skips a revision does not mark the cache current: the other device\'s change is fetched at next boot', async () => {
  const c = makeClient({
    respond: (m, p, body) => {
      if (m === 'PUT') return okBulk(7, body);   // the server is at 7: someone else wrote revision 6
      if (p === '/api/auth/me') return [200, { user: { id: U1, email: 'a@b.c' }, profile: {}, dataRev: 7 }];
      if (p === '/api/data') return [200, { rev: 7, items: { [k(U1, 'transactions')]: { value: ['from the phone'], version: 3 } } }];
      return [404, {}];
    },
  });
  c.localStorage.setItem('fc.cloud.rev', '5');
  c.write(k(U1, 'goals'), ['from this laptop']);
  await c.runTimers();
  assert.equal(c.stored('fc.cloud.rev'), 5, 'revision 6 was never seen here');
  c.calls.length = 0;
  await c.FCCloud.ready();
  assert.ok(c.calls.some((x) => x.path === '/api/data'), 'boot hydrates');
  assert.deepEqual(c.stored(k(U1, 'transactions')), ['from the phone']);
});

test('after a sign-out, the next account does not inherit the previous one\'s PIN or unsent profile change; the same account keeps its PIN', async () => {
  let who = U1;
  const c = makeClient({ session: null, respond: (m, p) => (m === 'POST' && p === '/api/auth/login' ? [200, { user: { id: who, email: 'x@b.c' }, profile: { name: who }, dataRev: 0 }] : [500, {}]) });
  await c.FCAuth.login('a@b.c', 'pw');
  c.localStorage.setItem('fc.pin.v1', '"hash of A\'s pin"');
  c.localStorage.setItem('fc.cloud.pendingProfile', JSON.stringify({ baseCurrency: 'USD' }));
  c.FCAuth.logout();

  await c.FCAuth.login('a@b.c', 'pw');
  assert.equal(c.stored('fc.pin.v1'), 'hash of A\'s pin', 'same account: PIN kept');
  assert.equal(c.FCAuth.isPinLocked(), true);
  c.FCAuth.logout();

  who = U2;
  const b = await c.FCAuth.login('b@b.c', 'pw');
  assert.equal(c.localStorage.getItem('fc.pin.v1'), null, 'B is not locked behind A\'s PIN');
  assert.equal(c.FCAuth.isPinLocked(), false);
  assert.equal(c.localStorage.getItem('fc.cloud.pendingProfile'), null, 'A\'s settings change is not sent to B\'s account');
  assert.equal(b.baseCurrency, undefined);
});

test('a conflict answer does not discard a write made while the push was in flight', async () => {
  let c;
  c = makeClient({
    respond: (m, p, body) => {
      if (m !== 'PUT') return [200, {}];
      if (c.calls.length === 1) {
        c.write(k(U1, 'goals'), ['typed during the round trip']);
        return [200, { rev: 2, results: {}, conflicts: { [k(U1, 'goals')]: { value: ['other copy'], version: 5 } } }];
      }
      return okBulk(3, body);
    },
  });
  c.localStorage.setItem('fc.cloud.versions', JSON.stringify({ [k(U1, 'goals')]: 4 }));
  c.write(k(U1, 'goals'), ['first']);
  await c.runTimers();
  assert.deepEqual(c.stored(k(U1, 'goals')), ['typed during the round trip'], 'the newer local value stands');
  assert.equal(c.FCCloud.hasPending(), true);
  await c.runTimers();
  assert.deepEqual(c.calls.at(-1).body.items[0].value, ['typed during the round trip']);
  assert.equal(c.calls.at(-1).body.items[0].baseVersion, 5, 'rebased on the version the server reported');
  assert.equal(c.FCCloud.hasPending(), false);
});

test('two tabs flushing at the same moment push the shared queue once', async () => {
  // navigator.locks stand-in: one holder at a time, shared by both tabs.
  let tail = Promise.resolve();
  const navigator = { locks: { request: (name, fn) => { const run = tail.then(fn); tail = run.catch(() => {}); return run; } } };
  const respond = (m, p, body) => (m === 'PUT' ? okBulk(1, body) : [200, {}]);
  const a = makeClient({ respond, navigator });
  const b = makeClient({ respond, navigator });
  b.sandbox.localStorage = a.localStorage;
  a.write(k(U1, 'goals'), ['once']);
  await Promise.all([a.FCCloud.flush(), b.FCCloud.flush()]);
  assert.equal(a.calls.length + b.calls.length, 1, 'the second tab found the queue already sent');
  assert.equal(a.banner() || b.banner(), null, 'and no false "updated on another device"');
});

test('an unexpected failure inside a flush does not stop every later sync', async () => {
  let broken = true;
  const c = makeClient({ respond: (m, p, body) => (m !== 'PUT' ? [200, {}] : broken ? [200, null] : okBulk(1, body)) });
  c.write(k(U1, 'goals'), ['kept']);
  await c.runTimers();                       // the handler throws on the null body; nothing may escape
  assert.equal(c.FCCloud.hasPending(), true, 'the write is still queued');
  assert.ok(c.banner(), 'and the user is told');
  broken = false;
  await c.runTimers();
  assert.equal(c.calls.length, 2, 'the retry ran');
  assert.equal(c.FCCloud.hasPending(), false);
});
