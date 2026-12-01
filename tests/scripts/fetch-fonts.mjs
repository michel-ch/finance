// Fetch Google Fonts families as self-hosted woff2 files, the way webapp/fonts.css
// already vendors Geist, Geist Mono, Inter Tight and Newsreader: latin + latin-ext
// subsets only, one file per family/weight/subset, no Google request at run time.
//
//   node fetch-fonts.mjs "Space Grotesk:400,500,700" "JetBrains Mono:400,500"
//
// Writes webapp/fonts/<Family>-<weight>-<subset>.woff2 and prints the @font-face
// blocks to append to webapp/fonts.css. Tooling only; never runs in the app.

import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const FONTS_DIR = join(ROOT, 'webapp', 'fonts');
// A woff2-capable browser UA makes the CSS2 endpoint return woff2 with unicode-range.
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';
const SUBSETS = new Set(['latin', 'latin-ext']);

const specs = process.argv.slice(2);
if (!specs.length) { console.error('usage: node fetch-fonts.mjs "Family:400,500" ...'); process.exit(1); }
mkdirSync(FONTS_DIR, { recursive: true });

let css = '';
for (const spec of specs) {
  const [family, weights] = spec.split(':');
  const url = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(family).replace(/%20/g, '+')}:wght@${weights.split(',').join(';')}&display=swap`;
  const res = await fetch(url, { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error(`${res.status} for ${url}`);
  const text = await res.text();
  // Blocks look like: /* latin */ @font-face { ... font-weight: 400; src: url(...) format('woff2'); unicode-range: ...; }
  const re = /\/\*\s*([a-z-]+)\s*\*\/\s*@font-face\s*\{([^}]*)\}/g;
  let m;
  while ((m = re.exec(text))) {
    const subset = m[1];
    if (!SUBSETS.has(subset)) continue;
    const body = m[2];
    const weight = /font-weight:\s*(\d+)/.exec(body)[1];
    const src = /url\(([^)]+)\)\s*format\('woff2'\)/.exec(body)[1];
    const range = /unicode-range:\s*([^;]+);/.exec(body)[1].trim();
    const file = `${family.replace(/\s+/g, '')}-${weight}-${subset}.woff2`;
    const out = join(FONTS_DIR, file);
    if (!existsSync(out)) {
      const bin = await fetch(src);
      if (!bin.ok) throw new Error(`${bin.status} for ${src}`);
      writeFileSync(out, Buffer.from(await bin.arrayBuffer()));
      console.error(`fetched ${file}`);
    }
    css += `/* ${subset} */\n@font-face {\n  font-family: '${family}';\n  font-style: normal;\n  font-weight: ${weight};\n  font-display: swap;\n  src: url(fonts/${file}) format('woff2');\n  unicode-range: ${range};\n}\n`;
  }
}
process.stdout.write(css);
