# Why sidebar navigation is slow (measured 2026-10-11)

Status: fixes 1 to 6 applied the same day. Fix 5 (offline precompile into committed
`webapp/build/`, `tests/scripts/build-jsx.mjs`) superseded fix 1 and removed Babel-standalone
from every page; the "no build step" rule became "one compile step, no bundler". Fix 7
(service worker) is unnecessary once nothing is transpiled at run time.

Method: headless Chromium, logged-in profile with 1,600 transactions (realistic since the
LCL import), five pages, cold and warm, cached and no-store server, dev and production
React. Per-script execution timed by injected marks; per-JSX-file transpile timed by
wrapping `window.FC` registrations (Babel runs the files in order). The machine was under
variable load, so minimum warm times are the clean numbers.

## Where the time goes (warm, typical page 1.6 to 2.2 s to first paint)

| Phase | Time | Share |
|---|---|---|
| Babel transpiling ~332 KB of JSX in the browser | 1.1 to 1.5 s | 65 to 75% |
| `babel.min.js` parse and execute (3.1 MB) | 0.21 to 0.31 s | 12 to 18% |
| React + ReactDOM development builds, eval | 0.12 to 0.18 s | 7 to 10% |
| Our own scripts (auth, store, market, insights, payroll) | 0.05 to 0.19 s | 3 to 8% |
| Render after the last file registers | 0.05 s (small pages) | 3% |

Two multipliers inside the transpile figure:

- Babel-standalone's default presets are `react` and `es2015`. The ES2015 down-levelling
  is pure waste in a modern browser and costs about 65% of the transpile: the same 14
  files take 1.0 to 1.7 s with the default and 0.33 to 0.39 s with `react` only.
- About half of the bytes a page transpiles are screens it never renders (`home.html`
  loads forecast, transactions, goals, secondary, extra and income screens).

Transactions is the slowest route for a different reason: it renders all 1,600 rows
(30,000 DOM nodes) in one commit, 0.75 to 1.3 s of render plus 0.4 to 0.6 s of post-paint
work. With 100 rows the same page renders in 84 ms.

Not the problem: `localStorage` parsing (1 to 15 ms per load even though `FCStore.list`
is called 33 to 38 times), `seedIfEmpty` / `tickRecurring` (0 ms), `buildForecast` (1 ms),
HTTP `no-store` (loopback downloads cost 8 to 25 ms a file; at most 0.1 to 0.25 s in total),
fonts and CSS. The server's cache flag changes little because Babel re-transpiles on
every load regardless of HTTP caching.

## Fixes, ranked by payoff per effort

| # | Fix | Gain per navigation | Effort | Policy |
|---|---|---|---|---|
| 1 | `data-presets="react"` on every `<script type="text/babel">` | 0.7 to 1.0 s | one attribute per tag, template too | none |
| 2 | Each page loads only its own screen's JSX (plus atoms, shell, modals) | 0.5 to 0.75 s now, 0.15 to 0.25 s after 1 | HTML edits, grep for cross-file helpers | none |
| 3 | `react.production.min.js` / `react-dom.production.min.js` | 0.11 to 0.16 s eval, 22% faster render, 950 KB cold | two URLs per page | none |
| 4 | Transactions: render the first 100 to 200 rows with "show more" | 1.0 to 1.8 s on that page, grows with data | medium, bulk-select must respect the cut | none |
| 5 | Precompile JSX offline into checked-in `.js` | 1.3 to 1.8 s (transpile and Babel both gone; eval of output is 6 ms) | script plus a sync check | **changes the "no build step" rule** |
| 6 | `Cache-Control: no-cache` + ETag by default, `no-store` behind a dev flag | 0.05 to 0.25 s | trivial in serve.py | none |
| 7 | Service worker caching transpiled output | most of 1 and 2 without precompiling | high, new infrastructure | none in letter |
| 8 | Replace the 30 ms boot poll with a done event | up to 30 ms | trivial | none |

Expected: fixes 1 + 2 + 3 + 6 take a warm sidebar click from 1.6 to 2.2 s down to about
0.6 to 0.8 s with no policy change. Fix 5 on top reaches about 0.3 s. Transactions needs
fix 4 either way.

Raw runs and scripts: the session scratchpad (`perf2.mjs`, `an3.cjs`, `*.json`).
