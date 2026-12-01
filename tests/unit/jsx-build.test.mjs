// The pages load webapp/build/**/*.js, compiled from the .jsx by tests/scripts/build-jsx.mjs.
// This test fails when a .jsx was edited without rebuilding, and when a page still
// points at a .jsx or at Babel-standalone.
// Run from C:\Users\mtx\desktop\Finance\tests:  npm run test:unit   (fix: npm run build:jsx)

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { join, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { compile, sources, outPath } from '../scripts/build-jsx.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

test('every compiled file in webapp/build matches its .jsx source', () => {
  const stale = [];
  for (const src of sources(ROOT)) {
    const dst = outPath(src, ROOT);
    const expected = compile(readFileSync(src, 'utf8'), relative(ROOT, src));
    if (!existsSync(dst) || readFileSync(dst, 'utf8') !== expected) stale.push(relative(ROOT, dst));
  }
  assert.deepEqual(stale, [], 'out of date: ' + stale.join(', ') + ' -> run `npm run build:jsx` in tests/');
});

test('no page loads JSX through Babel-standalone any more', () => {
  const pages = [];
  for (const d of ['webapp', 'webapp/desktop', 'webapp/mobile']) {
    for (const f of readdirSync(join(ROOT, d))) if (f.endsWith('.html') && !f.startsWith('_')) pages.push(join(d, f));   // _template.html carries a placeholder
  }
  const offenders = pages.filter(p => /text\/babel|@babel\/standalone/.test(readFileSync(join(ROOT, p), 'utf8')));
  assert.deepEqual(offenders, []);
  // and every script a page references under build/ exists
  const missing = [];
  for (const p of pages) {
    const html = readFileSync(join(ROOT, p), 'utf8');
    for (const m of html.matchAll(/<script src="((?:\.\.\/)?build\/[^"]+)"><\/script>/g)) {
      if (!existsSync(join(ROOT, dirname(p), m[1]))) missing.push(p + ' -> ' + m[1]);
    }
  }
  assert.deepEqual(missing, []);
});
