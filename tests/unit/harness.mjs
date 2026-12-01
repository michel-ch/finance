// Dependency-free unit harness for webapp/store.js.
//
// store.js is a browser IIFE that reads `window`, `localStorage`, `console`, and
// `Date` as free globals and assigns `window.FCStore`. We load it into an isolated
// node:vm context so each test gets its own clean store + localStorage, and so we
// can override `Date` (a fixed "now") WITHOUT touching the real Date the test
// runner relies on. No bundler, no new dependencies — runs under `node --test`.

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import vm from 'node:vm';

const HERE = dirname(fileURLToPath(import.meta.url));
const STORE_SRC = readFileSync(join(HERE, '..', '..', 'webapp', 'store.js'), 'utf8');

// A Date whose no-arg constructor and .now() report a fixed instant, while every
// parsing form (new Date(str), new Date(y,m,d), copy) stays real. Lets engine code
// that calls `new Date()` internally (today, thisMonth, createdAt) run determin>.
function makeFixedDate(nowSpec) {
  const RealDate = Date;
  const fixedMs = nowSpec == null
    ? null
    : (nowSpec instanceof RealDate ? nowSpec.getTime() : RealDate.parse(nowSpec));
  function FixedDate(...args) {
    if (args.length === 0 && fixedMs != null) return new RealDate(fixedMs);
    return new RealDate(...args);
  }
  FixedDate.prototype = RealDate.prototype;
  FixedDate.now = () => (fixedMs != null ? fixedMs : RealDate.now());
  FixedDate.parse = (...a) => RealDate.parse(...a);
  FixedDate.UTC = (...a) => RealDate.UTC(...a);
  return FixedDate;
}

// Build a fresh FCStore bound to its own in-memory localStorage.
//   profile : the "logged in" profile (set null to test the no-profile guards)
//   now     : pinned wall clock, parsed as LOCAL time (mirrors how the app treats dates)
//   fcData  : value of window.FCData, used only by seedDemoData()
// Returns { FCStore, mem, warnings, localStorage }. `warnings` collects console.warn.
export function makeStore({
  profile = { id: 'p_test', baseCurrency: 'EUR' },
  now = '2026-06-10T12:00:00',
  fcData = null,
} = {}) {
  const mem = new Map();
  // Like the browser's Storage, stored keys are own enumerable properties
  // (so `Object.keys(localStorage)` lists them) and the methods are not.
  const localStorage = Object.create(null);
  Object.defineProperties(localStorage, {
    getItem: { value: (k) => (mem.has(k) ? mem.get(k) : null) },
    setItem: { value: (k, v) => { mem.set(k, String(v)); localStorage[k] = String(v); } },
    removeItem: { value: (k) => { mem.delete(k); delete localStorage[k]; } },
    clear: { value: () => { for (const k of mem.keys()) delete localStorage[k]; mem.clear(); } },
  });
  const warnings = [];
  const sandboxConsole = {
    log: () => {},
    warn: (...a) => warnings.push(a.join(' ')),
    error: (...a) => warnings.push(a.join(' ')),
  };
  // In a browser, `window` IS the global object, so `window.FCAuth` and bare
  // `FCAuth` are the same binding. store.js relies on that (e.g. buildForecast
  // reads bare `FCAuth`). Make the sandbox self-referential so both resolve.
  const sandbox = {
    localStorage,
    console: sandboxConsole,
    Date: makeFixedDate(now),
    FCAuth: { currentProfile: () => (profile ? { ...profile } : null) },
    FCData: fcData,
  };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(STORE_SRC, sandbox, { filename: 'webapp/store.js' });
  return { FCStore: sandbox.FCStore, mem, warnings, localStorage, sandbox };
}

// Load any Finch engine file (a browser IIFE that assigns onto `window`) into an
// isolated context. Same trick as makeStore, but without the localStorage plumbing:
// the pure engines (rentbuy.js) need nothing but `window` and `Math`.
//   relPath : path under webapp/, or an array of them loaded in order — mirrors
//             the script tags on a page (insights.js reads FCRentBuy.futureValue)
//   extras  : extra sandbox globals (e.g. a stub FCStore for insights.js)
// Returns the sandbox, so the caller picks the global it cares about.
export function loadEngine(relPath, extras = {}) {
  const paths = Array.isArray(relPath) ? relPath : [relPath];
  const warnings = [];
  const sandbox = {
    console: { log: () => {}, warn: (...a) => warnings.push(a.join(' ')), error: (...a) => warnings.push(a.join(' ')) },
    Date: makeFixedDate(extras.now || '2026-06-10T12:00:00'),
    ...extras,
  };
  sandbox.window = sandbox;
  sandbox.warnings = warnings;
  vm.createContext(sandbox);
  for (const rel of paths) {
    const src = readFileSync(join(HERE, '..', '..', 'webapp', rel), 'utf8');
    vm.runInContext(src, sandbox, { filename: 'webapp/' + rel });
  }
  return sandbox;
}

export function approx(actual, expected, eps = 1e-9) {
  return Math.abs(actual - expected) <= eps;
}
