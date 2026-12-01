// Only the per-user data tables sync; device-local keys (fc.session.v1,
// fc.pinLocked.v1, fc.profiles.v1) are rejected by construction.
const KEY_RE = /^fc\.data\.([0-9a-f-]{36})\.([A-Za-z0-9_-]{1,64})$/;

export function isOwnKey(key, userId) {
  if (typeof key !== 'string' || key.length > 200) return false;
  const m = KEY_RE.exec(key);
  return !!m && m[1] === userId;
}

const BAD_PROPS = new Set(['__proto__', 'constructor', 'prototype']);
const MAX_DEPTH = 24;
// Postgres text/jsonb cannot hold NUL or a lone UTF-16 surrogate; refuse up front instead of 500ing.
const BAD_CHARS = /\u0000|[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/;

// Returns a problem description, or null when the value is plain JSON data.
export function jsonProblem(v, depth = 0) {
  if (depth > MAX_DEPTH) return 'too deeply nested';
  if (v === null) return null;
  const t = typeof v;
  if (t === 'string') return BAD_CHARS.test(v) ? 'string contains NUL or a lone surrogate' : null;
  if (t === 'boolean') return null;
  if (t === 'number') return Number.isFinite(v) ? null : 'non-finite number';
  if (Array.isArray(v)) {
    for (const x of v) { const p = jsonProblem(x, depth + 1); if (p) return p; }
    return null;
  }
  if (t === 'object') {
    for (const k of Object.keys(v)) {
      if (BAD_PROPS.has(k)) return 'forbidden property name';
      if (BAD_CHARS.test(k)) return 'property name contains NUL or a lone surrogate';
      const p = jsonProblem(v[k], depth + 1);
      if (p) return p;
    }
    return null;
  }
  return 'unsupported value type';
}

export function normalizeEmail(s) { return String(s || '').trim().toLowerCase(); }

export function isValidEmail(s) {
  return typeof s === 'string' && s.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);
}

export const PASSWORD_MIN = 12, PASSWORD_MAX = 128;
export function isValidPassword(s) {
  return typeof s === 'string' && s.length >= PASSWORD_MIN && s.length <= PASSWORD_MAX;
}
