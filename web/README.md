# Finch — web bundle

The deployable web version of Finch: a static, fully offline copy of `../webapp/`
with React, ReactDOM and pdf.js vendored into `dist/vendor/` instead of loaded
from unpkg. Drop `dist/` on any static host, or open it from a local server; it
needs no backend and makes no network request at run time (the opt-in TradingView
chart excepted).

`dist/` is generated and gitignored. `../webapp/` stays the single source; this
folder is the packaging target, exactly as `../android/` is the other one.

## Build

```bash
cd ../tests
npm run build:web          # compiles the JSX, then writes dist/ (and mirrors it into android/app/src/main/assets/www)
npm run build:web:check    # exit 1 if dist/ is missing or any page still references unpkg
```

`node build-web.mjs --no-android` skips the Android mirror. Vendored files are
cached in `.vendor-cache/` (gitignored) so a rebuild never needs the network.

## Serve locally

```bash
cd dist
py -3 -m http.server 8080      # then open http://localhost:8080/
```

`index.html` routes to the login/profile picker and from there to the desktop or
mobile shell by viewport width, same as the development server on 8765.

## What differs from `../webapp/`

| | `webapp/` (development) | `web/dist/` (bundle) |
|---|---|---|
| React, ReactDOM, pdf.js | unpkg CDN `<script>` tags | `vendor/*.min.js` next to the pages |
| pdf.js worker | unpkg | `vendor/pdf.worker.min.js` (resolved next to `pdf.min.js` at run time) |
| `.jsx` sources, `serve.py`, `_template.html` | present | left out; pages load the compiled `build/**/*.js` only |
| Everything else (pages, `build/`, css, fonts, engines) | | identical copy |
