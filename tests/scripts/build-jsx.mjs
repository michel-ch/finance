// Compile webapp/**/*.jsx to webapp/build/**/*.js with @babel/preset-react only.
//
// The pages load the compiled files; the .jsx stay the source of truth and the
// compiled output is committed so the app remains a static folder with no
// runtime compiler. This is the one compile step the project has.
//
//   node build-jsx.mjs                 # build (from tests/)
//   node build-jsx.mjs --check         # exit 1 if any compiled file is stale
//   node build-jsx.mjs --watch         # rebuild on change
//   node build-jsx.mjs --root ..\..\Finance-demo
//
// Output is deterministic (no source maps, no timestamps) so `--check` and the
// unit test can diff it byte for byte.

import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync, statSync, watch } from 'node:fs';
import { join, dirname, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { transformSync } from '@babel/core';
import presetReact from '@babel/preset-react';

const HERE = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const rootArg = args.includes('--root') ? args[args.indexOf('--root') + 1] : join(HERE, '..', '..');
// --root is relative to where the command runs (tests/), not to this file.
const ROOT = resolve(rootArg);
const SRC_DIRS = ['webapp/components', 'webapp/desktop'];
const OUT = join(ROOT, 'webapp', 'build');

export function compile(source, relPath) {
  const { code } = transformSync(source, {
    filename: relPath,
    presets: [[presetReact, { runtime: 'classic' }]],
    babelrc: false, configFile: false, sourceMaps: false, compact: false, comments: true,
  });
  return '// Generated from ' + relPath.replace(/\\/g, '/') + ' by tests/scripts/build-jsx.mjs. Edit the .jsx, then run `npm run build:jsx` in tests/.\n' + code + '\n';
}

export function sources(root = ROOT) {
  const out = [];
  for (const d of SRC_DIRS) {
    const dir = join(root, d);
    if (!existsSync(dir)) continue;
    for (const f of readdirSync(dir)) if (f.endsWith('.jsx')) out.push(join(dir, f));
  }
  return out;
}

export function outPath(src, root = ROOT) {
  const rel = relative(join(root, 'webapp'), src).replace(/\.jsx$/, '.js');
  return join(root, 'webapp', 'build', rel);
}

function build(check) {
  let stale = 0, written = 0;
  for (const src of sources()) {
    const rel = relative(ROOT, src);
    const code = compile(readFileSync(src, 'utf8'), rel);
    const dst = outPath(src);
    const current = existsSync(dst) ? readFileSync(dst, 'utf8') : null;
    if (current === code) continue;
    if (check) { console.log('stale:', relative(ROOT, dst)); stale++; continue; }
    mkdirSync(dirname(dst), { recursive: true });
    writeFileSync(dst, code);
    written++;
    console.log('built', relative(ROOT, dst));
  }
  if (check) {
    console.log(stale ? `${stale} compiled file(s) out of date; run: npm run build:jsx` : 'compiled output is current');
    process.exitCode = stale ? 1 : 0;
  } else {
    console.log(written ? `${written} file(s) compiled into ${relative(ROOT, OUT)}` : 'nothing to do');
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  build(args.includes('--check'));
  if (args.includes('--watch')) {
    console.log('watching', SRC_DIRS.join(', '));
    for (const d of SRC_DIRS) {
      watch(join(ROOT, d), (ev, f) => { if (f && f.endsWith('.jsx')) { try { build(false); } catch (e) { console.error(e.message); } } });
    }
  }
}
