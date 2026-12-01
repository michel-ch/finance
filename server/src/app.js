import express from 'express';
import jwt from 'jsonwebtoken';
import { existsSync } from 'node:fs';
import { isIP } from 'node:net';
import { asUser } from './db.js';
import { dummyHash, hashPassword, verifyPassword } from './password.js';
import { PASSWORD_MAX, PASSWORD_MIN, isOwnKey, isValidEmail, isValidPassword, jsonProblem, normalizeEmail } from './validate.js';

// __Host- cookies cannot be set by a sibling subdomain and are always Secure+Path=/;
// plain http (local runs) cannot use the prefix.
const cookieName = (config) => (config.cookieSecure ? '__Host-fc_session' : 'fc_session');
const SLIDING_DAYS = 30;          // cookie/JWT lifetime, extended on use
const ABSOLUTE_DAYS = 90;         // hard ceiling from the original login
const REISSUE_AFTER_SEC = 86400;  // re-sign at most once a day
const CSRF_HEADER = 'x-requested-with';
const CSRF_VALUE = 'FinchOnline';
const MAX_BULK_ITEMS = 64;
const MAX_VALUE_BYTES = 8 * 1024 * 1024;   // one table is one value; a long ledger is a few MB
const MAX_PROFILE_BYTES = 64 * 1024;
const USER_QUOTA_BYTES = 50 * 1024 * 1024;
const LIMITS = {
  loginIp:    { max: 30, windowSec: 900 },
  loginEmail: { max: 10, windowSec: 900 },
  signupIp:   { max: 10, windowSec: 3600 },
  apiIp:      { max: 300, windowSec: 60 },   // every /api call; far above what the app itself sends
};

class HttpError extends Error {
  constructor(status, code, message) { super(message || code); this.status = status; this.code = code; }
}
const bad = (code, message) => new HttpError(400, code, message);
const tooMany = () => new HttpError(429, 'rate_limited', 'Too many attempts, try again later.');
const weakPassword = () => bad('weak_password', `Password must be ${PASSWORD_MIN} to ${PASSWORD_MAX} characters.`);
const USER_COLS = 'id, email, password_hash, token_version, profile, data_rev, created_at';
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

export function createApp({ db, config }) {
  const limits = { ...LIMITS, ...(config.rateLimits || {}) };
  const quotaBytes = config.userQuotaBytes || USER_QUOTA_BYTES;
  // Tests inject a clock; sign/verify use it too so session lifetimes are testable.
  const nowSec = () => nowSecOf(config);
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', config.trustProxy);
  app.use(securityHeaders);
  // With no Caddy in front (Fly.io) the app sends HSTS and writes the access log itself.
  if (config.hsts) app.use((req, res, next) => { res.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains'); next(); });
  // The platform's own client-address header when there is one: on Fly.io the
  // rightmost X-Forwarded-For entry is the app's address, the same for everyone.
  const clientIp = (req) => {
    const fromHeader = config.clientIpHeader && req.get(config.clientIpHeader);
    return fromHeader && isIP(fromHeader) ? fromHeader : req.ip;
  };
  if (config.accessLog) {
    app.use((req, res, next) => {
      const start = Date.now(), path = req.path;   // routers rewrite req.url as they match
      // Path only: no query string, headers, cookies or body ever reach the log.
      res.on('finish', () => config.accessLog(JSON.stringify({ t: new Date().toISOString(), method: req.method, path, status: res.statusCode, ms: Date.now() - start, ip: clientIp(req) })));
      next();
    });
  }

  const api = express.Router();
  app.use('/api', api);

  // Flood bound per address on every /api call, in memory (one Machine). The
  // login and signup limits further down are stricter and live in the database.
  const hits = new Map();
  let nextSweep = 0;   // expired entries are dropped at most once per window
  api.use((req, res, next) => {
    const now = nowSec(), ip = clientIp(req);
    let h = hits.get(ip);
    if (!h || now >= h.reset) {
      if (hits.size > 10000 && now >= nextSweep) {
        for (const [k, v] of hits) if (now >= v.reset) hits.delete(k);
        nextSweep = now + limits.apiIp.windowSec;
      }
      hits.set(ip, h = { n: 0, reset: now + limits.apiIp.windowSec });
    }
    if (++h.n > limits.apiIp.max) {
      res.set('Retry-After', String(h.reset - now));
      return next(new HttpError(429, 'rate_limited', 'Too many requests, slow down.'));
    }
    next();
  });

  // Checks the database too, so the health check and an uptime monitor see a
  // lost connection instead of a process that merely runs. One check serves
  // every probe for five seconds, so probes cannot be used to load the database.
  let health = { at: -Infinity, ok: false };
  api.get('/health', wrap(async (req, res) => {
    if (nowSec() - health.at >= 5) {
      health = { at: nowSec(), ok: await db.query('SELECT 1').then(() => true, () => false) };
    }
    if (!health.ok) return res.status(503).json({ status: 'unavailable' });
    res.json({ status: 'ok' });
  }));
  api.use((req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
  api.use(csrfGuard);

  // ---- auth -------------------------------------------------------------

  const auth = express.Router();
  api.use('/auth', express.json({ limit: '32kb', strict: true }), auth);

  auth.post('/signup', wrap(async (req, res) => {
    const ip = `signup-ip:${clientIp(req)}`;
    if (await limited(db, ip, limits.signupIp)) throw tooMany();
    await recordAttempt(db, ip);

    const email = normalizeEmail(req.body?.email);
    const { password, profile } = req.body || {};
    if (!isValidEmail(email)) throw bad('invalid_email', 'Enter a valid email address.');
    if (config.signupEnabled === false || (config.allowedEmails && !config.allowedEmails.includes(email))) {
      throw new HttpError(403, 'signup_closed', 'Sign-up is closed on this server.');
    }
    if (!isValidPassword(password)) throw weakPassword();
    if (profile != null && (typeof profile !== 'object' || Array.isArray(profile) || jsonProblem(profile))) throw bad('invalid_profile');

    const passwordHash = await hashPassword(password);
    let user;
    try {
      user = (await db.query(
        'INSERT INTO users (email, password_hash, profile) VALUES ($1, $2, $3::jsonb) RETURNING ' + USER_COLS,
        [email, passwordHash, JSON.stringify(profile || {})]
      )).rows[0];
    } catch (e) {
      if (e.code === '23505') throw new HttpError(409, 'email_taken', 'An account with this email already exists.');
      throw e;
    }
    issueCookie(res, config, user, nowSec());
    res.status(201).json(mePayload(user));
  }));

  auth.post('/login', wrap(async (req, res) => {
    const email = normalizeEmail(req.body?.email);
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const ipScope = `login-ip:${clientIp(req)}`, emailScope = `email:${email}`;
    // The per-IP cap is a hard anti-automation block. The per-email cap must
    // NOT hard-block before the password check, or anyone who knows an address
    // could lock its owner out: a correct password is always honoured, only
    // wrong guesses past the cap are refused. scrypt runs unconditionally so an
    // unknown email costs the same as a wrong password (no existence oracle);
    // the CPU cost of guess-spam is bounded by the per-IP cap.
    if (await limited(db, ipScope, limits.loginIp)) throw tooMany();
    const ipAttempt = await recordAttempt(db, ipScope);
    const user = (await db.query(`SELECT ${USER_COLS} FROM users WHERE email = $1`, [email])).rows[0];
    if (!(await passwordWithinBudget(emailScope, password, user ? user.password_hash : dummyHash)) || !user) {
      throw new HttpError(401, 'invalid_credentials', 'Wrong email or password.');
    }
    await db.query('DELETE FROM auth_attempts WHERE id = $1', [ipAttempt]);
    issueCookie(res, config, user, nowSec());
    res.json(mePayload(user));
  }));

  // Signing out revokes every session of the account: the browser cannot
  // delete an HttpOnly cookie itself, so a best-effort clear would leave a
  // 30-day credential on a shared machine whenever the request did not land.
  auth.post('/logout', wrap(async (req, res) => {
    const session = await readSession(req, config);
    // Only a session that is still live may revoke: a signed but already
    // revoked cookie must not be able to sign the owner out over and over.
    if (session) await db.query('UPDATE users SET token_version = token_version + 1 WHERE id = $1 AND token_version = $2', [session.sub, session.tv]);
    clearCookie(res, config);
    res.json({ ok: true });
  }));

  auth.use(wrap(requireAuth(db, config)));

  auth.get('/me', (req, res) => res.json(mePayload(req.user)));

  auth.patch('/profile', wrap(async (req, res) => {
    const patch = req.body;
    if (!patch || typeof patch !== 'object' || Array.isArray(patch) || jsonProblem(patch)) throw bad('invalid_profile');
    delete patch.id;      // identity lives in the users row, never in the settings blob
    delete patch.email;
    const row = (await db.query(
      'UPDATE users SET profile = profile || $2::jsonb WHERE id = $1 AND octet_length((profile || $2::jsonb)::text) <= $3 RETURNING profile',
      [req.user.id, JSON.stringify(patch), MAX_PROFILE_BYTES]
    )).rows[0];
    if (!row) throw new HttpError(413, 'profile_too_large', 'Profile settings are too large.');
    res.json({ profile: row.profile });
  }));

  // One password check against the per-email budget, shared by login and by
  // re-authentication on a live session (a stolen cookie must not allow
  // unlimited guessing). A correct password is always honoured, so the owner
  // is never locked out; only wrong guesses past the cap raise 429.
  async function passwordWithinBudget(scope, password, hash) {
    const overBudget = await limited(db, scope, limits.loginEmail);
    const id = await recordAttempt(db, scope);
    if (await verifyPassword(password, hash)) { await db.query('DELETE FROM auth_attempts WHERE id = $1', [id]); return true; }
    if (overBudget) throw tooMany();
    return false;
  }
  const checkPassword = (req, password) => passwordWithinBudget(`email:${req.user.email}`, String(password ?? ''), req.user.password_hash);

  auth.post('/password', wrap(async (req, res) => {
    const { current, next } = req.body || {};
    if (!isValidPassword(next)) throw weakPassword();
    if (!(await checkPassword(req, current))) throw new HttpError(401, 'invalid_credentials', 'Current password is wrong.');
    // Guarded on the hash we verified against: two concurrent changes cannot both win.
    const row = (await db.query(
      'UPDATE users SET password_hash = $2, token_version = token_version + 1 WHERE id = $1 AND password_hash = $3 RETURNING token_version',
      [req.user.id, await hashPassword(next), req.user.password_hash]
    )).rows[0];
    if (!row) throw new HttpError(409, 'password_changed', 'The password was changed in another session; sign in again.');
    issueCookie(res, config, { ...req.user, token_version: row.token_version }, nowSec());
    res.json({ ok: true });
  }));

  auth.delete('/account', wrap(async (req, res) => {
    if (!(await checkPassword(req, req.body?.password))) throw new HttpError(401, 'invalid_credentials', 'Password is wrong.');
    await db.query('DELETE FROM users WHERE id = $1', [req.user.id]);
    clearCookie(res, config);
    res.json({ ok: true });
  }));

  // ---- data -------------------------------------------------------------

  const data = express.Router();
  // Authenticate before parsing: nobody without a session gets to make the server chew on a 16 MB body.
  api.use('/data', wrap(requireAuth(db, config)), express.json({ limit: '16mb', strict: true }), data);

  const bumpRev = async (t, userId) => (await t.query('UPDATE users SET data_rev = data_rev + 1 WHERE id = $1 RETURNING data_rev', [userId])).rows[0].data_rev;

  data.get('/', wrap(async (req, res) => {
    const rows = (await asUser(db, req.user.id, (t) => t.query('SELECT key, value, version FROM kv_store WHERE user_id = $1', [req.user.id]))).rows;
    const items = {};
    for (const r of rows) items[r.key] = { value: r.value, version: r.version };
    res.json({ rev: req.user.data_rev, items });
  }));

  data.get('/rev', (req, res) => res.json({ rev: req.user.data_rev }));

  data.put('/bulk', wrap(async (req, res) => {
    const items = req.body?.items;
    if (!Array.isArray(items) || items.length === 0 || items.length > MAX_BULK_ITEMS) throw bad('invalid_items', `items must hold 1 to ${MAX_BULK_ITEMS} entries.`);
    const seen = new Set();
    const prepared = items.map((it) => {
      if (!it || typeof it !== 'object' || !isOwnKey(it.key, req.user.id)) throw bad('invalid_key', `Key not allowed: ${String(it?.key).slice(0, 80)}`);
      if (seen.has(it.key)) throw bad('duplicate_key', it.key);
      seen.add(it.key);
      const problem = jsonProblem(it.value);
      if (it.value === undefined || problem) throw bad('invalid_value', `${it.key}: ${problem || 'missing value'}`);
      const json = JSON.stringify(it.value);
      if (Buffer.byteLength(json) > MAX_VALUE_BYTES) throw new HttpError(413, 'value_too_large', `${it.key} exceeds ${MAX_VALUE_BYTES} bytes.`);
      const baseVersion = it.baseVersion == null ? null : it.baseVersion;
      if (baseVersion !== null && (!Number.isInteger(baseVersion) || baseVersion < 0)) throw bad('invalid_version', it.key);
      return { key: it.key, json, baseVersion };
    }).sort((a, b) => (a.key < b.key ? -1 : 1));   // one lock order for every client: no deadlock between two batches

    const out = await asUser(db, req.user.id, async (t) => {
      const results = {}, conflicts = {};
      for (const { key, json, baseVersion } of prepared) {
        // The lock needs only the version; the stored value is read back on a conflict alone.
        const cur = (await t.query('SELECT version FROM kv_store WHERE user_id = $1 AND key = $2 FOR UPDATE', [req.user.id, key])).rows[0];
        // A baseVersion is the version the client last saw. If the row moved
        // on since (another device wrote, or deleted it), the client's blob
        // would overwrite that wholesale, so refuse and hand back the current
        // state — `value: null` meaning "gone".
        if (baseVersion !== null && (!cur || cur.version !== baseVersion)) {
          conflicts[key] = cur
            ? { value: (await t.query('SELECT value FROM kv_store WHERE user_id = $1 AND key = $2', [req.user.id, key])).rows[0].value, version: cur.version }
            : { value: null, version: 0 };
          continue;
        }
        const row = (await t.query(
          `INSERT INTO kv_store (user_id, key, value, bytes) VALUES ($1, $2, $3::jsonb, octet_length(($3::jsonb)::text))
           ON CONFLICT (user_id, key) DO UPDATE SET value = EXCLUDED.value, bytes = EXCLUDED.bytes, version = kv_store.version + 1, updated_at = now()
           RETURNING version`,
          [req.user.id, key, json]
        )).rows[0];
        results[key] = { version: row.version };
      }
      // Logical size, not on-disk: TOAST compression would make the limit depend on how repetitive the data is.
      // `bytes` is stored per row (migration 003), so this never reads the values themselves.
      const used = (await t.query('SELECT coalesce(sum(bytes), 0)::int AS bytes FROM kv_store WHERE user_id = $1', [req.user.id])).rows[0].bytes;
      if (used > quotaBytes) throw new HttpError(413, 'quota_exceeded', 'Account storage limit reached.');
      const rev = Object.keys(results).length ? await bumpRev(t, req.user.id) : req.user.data_rev;
      return { rev, results, conflicts };
    });
    res.json(out);
  }));

  data.delete('/:key', wrap(async (req, res) => {
    const key = req.params.key;
    if (!isOwnKey(key, req.user.id)) throw bad('invalid_key');
    const rev = await asUser(db, req.user.id, async (t) => {
      const gone = (await t.query('DELETE FROM kv_store WHERE user_id = $1 AND key = $2 RETURNING 1', [req.user.id, key])).rows.length;
      return gone ? bumpRev(t, req.user.id) : req.user.data_rev;
    });
    res.json({ rev });
  }));

  api.use((req, res) => res.status(404).json({ error: 'not_found' }));

  // ---- static online bundle (same origin as the API: no CORS, Strict cookies) ----

  if (config.publicDir && existsSync(config.publicDir)) {
    app.use(express.static(config.publicDir, { index: 'index.html' }));
  }
  app.use((req, res) => res.status(404).type('text/plain').send('Not found'));

  // Four parameters mark this as the error handler, so `next` stays in the signature.
  app.use((err, req, res, next) => {
    if (err instanceof HttpError) {
      return res.status(err.status).json({ error: err.code, message: err.message });
    }
    if (err?.type === 'entity.too.large') return res.status(413).json({ error: 'payload_too_large', message: 'Request body too large.' });
    if (err?.type === 'entity.parse.failed' || err?.type === 'entity.verify.failed') return res.status(400).json({ error: 'invalid_json', message: 'Body must be JSON.' });
    // Anything else the framework already classified as the client's fault:
    // bad percent-encoding in a path (URIError), unsupported Content-Encoding, ...
    if (err instanceof URIError || (Number.isInteger(err?.status) && err.status >= 400 && err.status < 500)) {
      return res.status(err.status || 400).json({ error: 'bad_request', message: 'Malformed request.' });
    }
    console.error(`[finch-server] ${req.method} ${req.path}: ${err?.message || err}`);
    res.status(500).json({ error: 'server_error', message: 'Something went wrong.' });
  });

  return app;
}

// ---- helpers --------------------------------------------------------------

function nowSecOf(config) { return Math.floor((config.now ? config.now() : Date.now()) / 1000); }

function securityHeaders(req, res, next) {
  res.set({
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'no-referrer',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
    // Inline <script>/<style> are part of the page source (login.html etc.);
    // TradingView is the one opt-in third party (Settings -> Live market charts).
    'Content-Security-Policy': [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline' https://s3.tradingview.com https://*.tradingview.com",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob:",
      "font-src 'self'",
      "connect-src 'self'",
      "frame-src https://*.tradingview.com",
      "worker-src 'self' blob:",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      "frame-ancestors 'none'",
    ].join('; '),
  });
  next();
}

// Cookie auth needs a CSRF guard: every state-changing call must carry a
// custom header (which a cross-site form cannot set) and, when the browser
// sends them, a same-origin Origin / Sec-Fetch-Site.
function csrfGuard(req, res, next) {
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') return next();
  if (req.get(CSRF_HEADER) !== CSRF_VALUE) return next(new HttpError(403, 'csrf', 'Missing request header.'));
  const origin = req.get('origin');
  if (origin && origin !== `${req.protocol}://${req.get('host')}`) return next(new HttpError(403, 'csrf', 'Cross-origin request refused.'));
  const site = req.get('sec-fetch-site');
  if (site && site !== 'same-origin' && site !== 'none') return next(new HttpError(403, 'csrf', 'Cross-site request refused.'));
  next();
}

function parseCookies(header) {
  const out = {};
  for (const part of String(header || '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = part.slice(i + 1).trim();
  }
  return out;
}

function issueCookie(res, config, user, loginAt) {
  const token = jwt.sign({ sub: user.id, tv: user.token_version, abs: loginAt, iat: nowSecOf(config) }, config.jwtSecret, { algorithm: 'HS256', expiresIn: `${SLIDING_DAYS}d` });
  res.append('Set-Cookie', `${cookieName(config)}=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${SLIDING_DAYS * 86400}${config.cookieSecure ? '; Secure' : ''}`);
}

function clearCookie(res, config) {
  res.append('Set-Cookie', `${cookieName(config)}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0${config.cookieSecure ? '; Secure' : ''}`);
}

async function readSession(req, config) {
  const token = parseCookies(req.get('cookie'))[cookieName(config)];
  if (!token) return null;
  try {
    const claims = jwt.verify(token, config.jwtSecret, { algorithms: ['HS256'], clockTimestamp: nowSecOf(config) });
    if (!claims.abs || nowSecOf(config) - claims.abs > ABSOLUTE_DAYS * 86400) return null;
    return claims;
  } catch {
    return null;
  }
}

function requireAuth(db, config) {
  return async (req, res, next) => {
    const claims = await readSession(req, config);
    const user = claims
      ? (await db.query(`SELECT ${USER_COLS} FROM users WHERE id = $1`, [claims.sub])).rows[0]
      : null;
    if (!user || user.token_version !== claims.tv) {
      clearCookie(res, config);
      return next(new HttpError(401, 'unauthenticated', 'Please sign in.'));
    }
    if (nowSecOf(config) - claims.iat > REISSUE_AFTER_SEC) issueCookie(res, config, user, claims.abs);
    req.user = user;
    next();
  };
}

function mePayload(user) {
  return {
    user: { id: user.id, email: user.email, createdAt: user.created_at },
    profile: user.profile,
    dataRev: user.data_rev,
  };
}

async function limited(db, scope, { max, windowSec }) {
  const r = await db.query(
    "SELECT count(*)::int AS n FROM auth_attempts WHERE scope = $1 AND at > now() - ($2::int * interval '1 second')",
    [scope, windowSec]
  );
  return r.rows[0].n >= max;
}

async function recordAttempt(db, scope) {
  const { id } = (await db.query('INSERT INTO auth_attempts (scope) VALUES ($1) RETURNING id', [scope])).rows[0];
  if (Math.random() < 0.01) await db.query("DELETE FROM auth_attempts WHERE at < now() - interval '1 day'");
  return id;
}
