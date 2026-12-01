// Build the Finch web bundle: a static, fully offline copy of webapp/ with
// React, ReactDOM and pdf.js vendored next to it instead of fetched from unpkg.
//
//   node build-web.mjs            -> web/dist and android/app/src/main/assets/www
//   node build-web.mjs --no-android
//   node build-web.mjs --online   -> online/dist: the same bundle with online/src/auth.js
//                                    (server-backed FCAuth + FCCloud) in place of webapp/auth.js
//   node build-web.mjs --check    -> exit 1 if the bundle is missing or still points at unpkg
//                                    (combine with --online to check online/dist)
//
// Run from tests/ (the only place npm is used). No dependencies: node 18+ for
// global fetch. Vendored files are cached in web/.vendor-cache so a rebuild
// never needs the network again. All output folders are gitignored; this
// script is the source of truth for what ships in them.

import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '..', '..');
const SRC = join(ROOT, 'webapp');
const CACHE = join(ROOT, 'web', '.vendor-cache');
const ANDROID_WWW = join(ROOT, 'android', 'app', 'src', 'main', 'assets', 'www');
const ONLINE_AUTH = join(ROOT, 'online', 'src', 'auth.js');

// The exact CDN files the pages reference today (see webapp/desktop/*.html).
// Each is rewritten to ../vendor/<file> — every page that loads them sits one
// folder below the bundle root (desktop/, mobile/).
// sha384 pins the bytes that ship in the APK and the server image: a download
// or a cached copy that differs fails the build. Bumping a version means
// updating its hash (agreed between unpkg and jsdelivr when these were pinned).
const VENDOR = [
  { url: 'https://unpkg.com/react@18.3.1/umd/react.production.min.js', file: 'react.production.min.js',
    sha384: 'DGyLxAyjq0f9SPpVevD6IgztCFlnMF6oW/XQGmfe+IsZ8TqEiDrcHkMLKI6fiB/Z' },
  { url: 'https://unpkg.com/react-dom@18.3.1/umd/react-dom.production.min.js', file: 'react-dom.production.min.js',
    sha384: 'gTGxhz21lVGYNMcdJOyq01Edg0jhn/c22nsx0kyqP0TxaV5WVdsSH1fSDUf5YJj1' },
  { url: 'https://unpkg.com/pdfjs-dist@3.11.174/build/pdf.min.js', file: 'pdf.min.js',
    sha384: '/1qUCSGwTur9vjf/z9lmu/eCUYbpOTgSjmpbMQZ1/CtX2v/WcAIKqRv+U1DUCG6e' },
  // Not in any <script> tag: import-flow.jsx resolves it next to pdf.min.js at run time.
  { url: 'https://unpkg.com/pdfjs-dist@3.11.174/build/pdf.worker.min.js', file: 'pdf.worker.min.js',
    sha384: 'SnzOobpRMLXZ52iJvZm/C0fYw0OQemTXzTjIsdsfMcrCtCEe9qgzxTd3RSklO5x2' },
];

// Dev-only files that have no business in a shipped bundle.
const EXCLUDE = new Set(['serve.py', '__pycache__', '_template.html']);
const EXCLUDE_EXT = new Set(['.jsx', '.pyc', '.md']);

const args = new Set(process.argv.slice(2));
const online = args.has('--online');
const DIST = online ? join(ROOT, 'online', 'dist') : join(ROOT, 'web', 'dist');
const withAndroid = !online && !args.has('--no-android');

if (args.has('--check')) {
  process.exit(check() ? 0 : 1);
}

await build();

async function build() {
  rmSync(DIST, { recursive: true, force: true });
  mkdirSync(DIST, { recursive: true });

  const copied = copyTree(SRC, DIST);
  const vendored = await vendor(join(DIST, 'vendor'));
  const rewritten = rewriteHtml(DIST);

  console.log(`copied ${copied} files from webapp/ into ${relative(ROOT, DIST)}`);
  console.log(`vendored ${vendored.length} libraries into ${relative(ROOT, join(DIST, 'vendor'))}`);
  console.log(`rewrote CDN script tags in ${rewritten} pages`);

  if (online) {
    // The one difference between the builds. Page copy that depends on where
    // data lives (sign-in / sign-up text, password floor) is FCAuth.copy.
    cpSync(ONLINE_AUTH, join(DIST, 'auth.js'));
    console.log(`online: replaced auth.js with ${relative(ROOT, ONLINE_AUTH)}`);
  }

  if (withAndroid) {
    rmSync(ANDROID_WWW, { recursive: true, force: true });
    mkdirSync(dirname(ANDROID_WWW), { recursive: true });
    cpSync(DIST, ANDROID_WWW, { recursive: true });
    console.log(`mirrored the bundle into ${relative(ROOT, ANDROID_WWW)}`);
  }

  if (!check()) process.exit(1);
}

function copyTree(from, to) {
  let n = 0;
  for (const name of readdirSync(from)) {
    if (EXCLUDE.has(name)) continue;
    const src = join(from, name);
    const dst = join(to, name);
    if (statSync(src).isDirectory()) {
      mkdirSync(dst, { recursive: true });
      n += copyTree(src, dst);
      continue;
    }
    if (EXCLUDE_EXT.has(ext(name))) continue;
    cpSync(src, dst);
    n++;
  }
  return n;
}

async function vendor(dir) {
  mkdirSync(dir, { recursive: true });
  mkdirSync(CACHE, { recursive: true });
  const done = [];
  for (const { url, file, sha384 } of VENDOR) {
    const cached = join(CACHE, file);
    if (!existsSync(cached)) {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`download failed ${res.status} for ${url}`);
      const bytes = Buffer.from(await res.arrayBuffer());
      verifyHash(bytes, sha384, url);
      writeFileSync(cached, bytes);
      console.log(`fetched ${file} (${statSync(cached).size} bytes)`);
    }
    verifyHash(readFileSync(cached), sha384, cached);
    cpSync(cached, join(dir, file));
    done.push(file);
  }
  return done;
}

function verifyHash(bytes, expected, source) {
  const actual = createHash('sha384').update(bytes).digest('base64');
  if (actual !== expected) {
    throw new Error(`sha384 mismatch for ${source}: expected ${expected}, got ${actual} (delete web/.vendor-cache to refetch; never just update the pin)`);
  }
}

function rewriteHtml(dir) {
  let n = 0;
  for (const path of walk(dir, (p) => ext(p) === '.html')) {
    const before = readFileSync(path, 'utf8');
    let after = before;
    for (const { url, file } of VENDOR) {
      after = after.split(url).join(`../vendor/${file}`);
    }
    // crossorigin is a CDN-only attribute; harmless but meaningless on same-origin files.
    after = after.replace(/\s+crossorigin="anonymous"(?=[^>]*\.\.\/vendor\/)/g, '')
                 .replace(/(src="\.\.\/vendor\/[^"]+")\s+crossorigin="anonymous"/g, '$1');
    if (after !== before) {
      writeFileSync(path, after);
      n++;
    }
  }
  return n;
}

function check() {
  const label = online ? 'online bundle' : 'web bundle';
  const index = join(DIST, 'index.html');
  if (!existsSync(index)) {
    console.error(`missing ${relative(ROOT, index)} — run: npm run ${online ? 'build:online' : 'build:web'}`);
    return false;
  }
  const stale = [];
  for (const path of walk(DIST, (p) => ext(p) === '.html')) {
    if (readFileSync(path, 'utf8').includes('unpkg.com')) stale.push(relative(DIST, path));
  }
  for (const { file } of VENDOR) {
    if (!existsSync(join(DIST, 'vendor', file))) stale.push(`vendor/${file} (missing)`);
  }
  if (stale.length) {
    console.error(`${label} still depends on the CDN:\n  ` + stale.join('\n  '));
    return false;
  }
  const hasCloud = readFileSync(join(DIST, 'auth.js'), 'utf8').includes('window.FCCloud = FCCloud');
  if (online !== hasCloud) {
    console.error(`${label} has the wrong auth.js (${hasCloud ? 'online' : 'offline'} variant)`);
    return false;
  }
  console.log(`${label} is self-contained`);
  return true;
}

function* walk(dir, pick) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) yield* walk(p, pick);
    else if (pick(p)) yield p;
  }
}

function ext(p) {
  const i = p.lastIndexOf('.');
  return i < 0 ? '' : p.slice(i).toLowerCase();
}
