# Testing

Two layers live in `tests/`:

1. **Unit tests** (`tests/unit/`) — fast, dependency-free Node tests for the pure
   money-engine logic in `webapp/store.js`. No browser, no server. Run with `node --test`.
2. **End-to-end / QA suites** — Playwright specs driving the real app in Chromium.
   A single consolidated `playwright.config.mjs` runs every spec as a named **project**
   and auto-starts both static servers.

## Layout

```
tests/
├── package.json                  # @playwright/test only; npm scripts below
├── playwright.config.mjs         # ONE config — every spec is a project; starts both servers
├── visual.config.mjs             # Opt-in screenshot suite (needs curated baselines)
├── no-page-errors.mjs            # Fixture: an uncaught page error FAILS the test
├── qa-pages-1.global-setup.mjs   # ndjson cleanup, wired as the run's globalSetup
├── qa-pages-1.global-teardown.mjs
├── unit/
│   ├── harness.mjs               # makeStore() + loadEngine() in a node:vm sandbox, pinnable clock
│   ├── market-data.test.mjs      # 8 unit tests: series shape, staleness, consumer anti-drift
│   ├── savings-plan.test.mjs     # 12 unit tests: income base, pace edges, prescription, streak
│   ├── store-engine.test.mjs     # 14 unit tests: FX, forecast, addMonths, recompute, tickRecurring
│   ├── store-engine-extra.test.mjs # 7 more: multi-currency forecast, goal recompute, fx triangulation
│   ├── rentbuy-engine.test.mjs   # 18: spec section 11 validation checks + France preset invariants
│   ├── insights-engine.test.mjs  # 16: dual tx shape, transfer exclusion, FX, baseline, empty state
│   └── insights-motivation.test.mjs # 29: futureValue, goalPace, budgetPace, recurringCost, momentum, nudge()
├── auth-nav.spec.mjs             # End-to-end auth + navigation
├── qa-auth.spec.mjs              # Splash routing + signup + login + PIN + onboarding
├── qa-settings.spec.mjs          # Settings sections + sidebar + chrome + shortcuts
├── crud-flows.spec.mjs           # Add/edit transaction, account, goal, budget, recurring, holding
├── qa-pages-1.spec.mjs           # Home / accounts / cards / transactions
├── qa-pages-2.spec.mjs           # Forecast / simulator / goals / budgets / recurring
├── qa-pages-3.spec.mjs           # Investments / networth / import (+ downloads)
├── insights-rentbuy.spec.mjs     # Rent vs. buy + Insights + the nudge on ordinary screens
├── smoke-verify.spec.mjs         # Per-page render-without-crash (mock seed)
├── empty-prod.spec.mjs           # Per-page render-without-crash (no user data)
├── seed-verify.spec.mjs          # prod starts empty / demo auto-seeds (+ store recompute/restore)
├── demo-seed.spec.mjs            # demo seeds every screen-relevant table
├── width-check.spec.mjs          # desktop fill + mobile overflow
├── mobile-flows.spec.mjs         # mobile add FX conversion + forecast events
├── visual.spec.mjs               # screenshot impl vs reference (opt-in)
└── screenshots/                  # failure + visual screenshots (gitignored)
```

The previous 12 near-identical per-spec config files were collapsed into the single
`playwright.config.mjs` — one `project` entry per spec, each with its own viewport and
timeout.

## Prereqs

- **Unit tests** need only Node 18+ (developed on Node 24).
- **E2E** needs Chromium (installed once via `npx playwright install chromium`). The
  config's `webServer` block **auto-starts both static servers** — prod :8765 from
  `../webapp` and demo :8766 from `../../Finance-demo/webapp` — so you no longer have to
  launch them by hand. `reuseExistingServer: true` means an already-running server (e.g.
  one started by `start.bat`) is reused instead of spawning a duplicate. The demo server
  requires the sibling `Finance-demo` checkout.

## Run

```sh
cd tests

npm run test:unit        # node --test "unit/*.test.mjs"  — engine unit tests, no browser
npm test                 # whole functional suite (all projects; both servers auto-started)
npm run test:all         # unit + functional

# One suite at a time — the project name matches the spec:
npx playwright test --project=qa-pages-2
npx playwright test --project=crud-flows
npx playwright test --project=mobile-flows

# Convenience scripts: test:auth-nav, test:qa-auth, test:qa-settings,
# test:crud, test:width, test:mobile, test:visual
```

`npm test` runs the entire functional matrix in one command (it used to run only
`auth-nav`). Last full run: **231 passed, 1 skipped** (~10.4 min, workers=1) plus
**150 unit tests**.

The suite serves the app with `webapp/serve.py ... --cache`. serve.py is threaded, speaks
HTTP/1.1 (keep-alive) and raises the listen backlog. Without those, a page opening its
~20 script tags overflows the default backlog of 5, the OS resets the surplus connections,
and a random script goes missing — which showed up as blank pages and wildly variable
results rather than as an error. Fixing it took the suite from ~43 min to ~10 min and,
more importantly, from 176 tests actually completing to 232. `--cache` uses plain
http.server heuristics instead of the default revalidate headers. Since the JSX is
compiled offline nothing is transpiled per navigation either way.

## Fail-on-page-error

`no-page-errors.mjs` extends Playwright's `test` with an auto fixture: any uncaught page
error (a real runtime `ReferenceError`, etc.) **fails the test**. `qa-pages-1/2/3` import `test` and `expect` from it, so a
render crash is now a red test instead of a line buried in a JSON report. This is the
guard that catches the investments legacy-holding `ReferenceError` class of bug.

## Unit layer — `tests/unit/`

`harness.mjs` loads `webapp/store.js` into an isolated `node:vm` context with a stubbed
`localStorage`, a fake `FCAuth`/`FCData`, and a **pinnable clock** (so date math is
deterministic). `store-engine.test.mjs` then asserts the engine directly:

- `getFxRate` — direct / inverse / EUR triangulation / 1:1 fallback (+warn).
- `buildForecast` — signed income vs outflow, the `<= horizon` boundary, projection shape.
- `addMonths` — month-end and leap-year clamping (via forecast occurrence dates).
- `recompute` — transfers excluded from budgets, cap-spend goals, and card cycle spend.
- `tickRecurring` — rolls past-due dates forward, clamps, skips custom/undated, idempotent.
- `seedDemoData` — no `Infinity` `fxRateSnapshot` on a zero-amount converted row.

Run after any change to `webapp/store.js` — it's the fastest regression gate.

## What each E2E suite covers

| Project | Scope | Tests |
|---|---|---|
| `auth-nav` | First-launch journey: splash → signup → onboarding → home, sidebar, privacy, theme, logout | 8 |
| `qa-auth` | Splash routing + signup + login + PIN + onboarding (4 steps) | 27 |
| `qa-settings` | Settings sections + sidebar + header chrome + keyboard shortcuts; backup validation and foreign-profile confirm; PIN re-auth; idle lock to pin.html with attempt throttle | 40 |
| `crud-flows` | Add/edit transaction (incl. transfer pair + recurring direction), account, goal, budget, recurring, holding — asserts persisted values | 14 |
| `qa-pages-1` | Home / Accounts / Cards / Transactions — every button, filter chip, row click, empty state | 30 |
| `qa-pages-2` | Forecast / Simulator / Goals / Budgets / Recurring — horizon picker, sliders, modals, month arrows | 30 |
| `qa-pages-3` | Investments / Net Worth / Import — CSV + PNG downloads, 3-step import flow, remembered annotations (learn, reapply, forget), PDF statement to review, payslip PDF to the Income page | 26 |
| `insights-rentbuy` | Rent vs. buy verdict + France preset + goal write path; market-data provenance on screen; Insights biggest hits, transfer exclusion, empty state; the Home savings-plan card (behind/unfixable copy, target from Settings), commodity price prefill, the opt-in live chart and its toggle, Cap it writing a budget, the month-close line and bell item under a pinned clock, and the Budgets nudge | 19 |
| `smoke-verify` | Each of the 15 desktop pages and 6 mobile pages renders >20 nodes with no page error, and reaches no host other than the local server and unpkg (mock seed) | 21 |
| `empty-prod` | Each page renders with only credentials + categories (production safety net) | 15 |
| `seed-verify` | prod profile starts empty / demo auto-seeds; plus store recompute + restore | 6 |
| `demo-seed` | demo seeds every screen-relevant table (accounts, cards, txns, goals, budgets, recurring=5, holdings, 12 categories) + per-page render | 13 |
| `width-check` | desktop `main` fills the viewport; the 6 mobile pages have no horizontal overflow | 7 |
| `mobile-flows` | mobile add converts foreign currency via `getFxRate`; mobile forecast renders recurring events | 2 |

`seed-verify` and `demo-seed` are the regression gates for the production-vs-demo seed
split — run them after any change to `webapp/store.js` or either build's `page.js`.

## CI

`.github/workflows/test.yml` runs on push / PR to `main`:

- **unit** — `npm run test:unit`. Fully portable: no browser, no server, no second repo.
- **e2e** — checks out the demo build as a sibling, installs Chromium, runs
  `npx playwright test`. The demo checkout assumes `<owner>/Finance-demo`; a private demo
  repo needs a `DEMO_REPO_TOKEN` secret. Adjust the `repository:` slug if it differs.

## Updating the suites

Standard Playwright runner. To add a case:

```js
test('new account creates a card option', async ({ page }) => {
  // ...
});
```

Add a new spec by giving it a `project` entry in `playwright.config.mjs`. If you add a
new page, the smoke suite picks it up — add the page id to the `PAGES` array at the top of
`smoke-verify.spec.mjs`. For pages that can render-crash, import `test`/`expect` from
`./no-page-errors.mjs` so a runtime error fails the test.

## Known limitations

- Tests run headless by default. Pass `--headed` to watch.
- `visual.spec.mjs` is screenshot-only (no pixel diff) and needs curated reference
  baselines, so it stays out of the default run — invoke via `npm run test:visual`.
