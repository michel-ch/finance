# Testing

Two layers live in `tests/`:

1. **Unit tests** (`tests/unit/`) — fast, dependency-free Node tests for the pure
   money-engine logic in `webapp/store.js`, the other engines, and the online
   version's sync queue (`online/src/auth.js`, with a scripted `fetch`). No browser,
   no server. Run with `node --test`.
2. **End-to-end / QA suites** — Playwright specs driving the real app in Chromium.
   A single consolidated `playwright.config.mjs` runs every spec as a named **project**
   and auto-starts both static servers.

## Layout

```
tests/
├── package.json                  # @playwright/test only; npm scripts below
├── playwright.config.mjs         # ONE config — every spec is a project; starts both servers
├── visual.config.mjs             # Opt-in screenshot suite (needs curated baselines)
├── online.config.mjs             # Opt-in: builds online/dist, starts server/ on :8767 (PGlite), runs online-flows
├── scripts/                      # build and check scripts the npm scripts call
│   ├── build-jsx.mjs             # compiles webapp/**/*.jsx into webapp/build (build:jsx)
│   ├── build-web.mjs             # web/dist, the Android assets, and online/dist with --online
│   ├── fetch-fonts.mjs           # downloads the self-hosted font files
│   ├── compose-check.mjs         # check:compose
│   ├── fly-check.mjs             # check:fly
│   └── run-api-collection.mjs    # `npm run test:api`: throwaway server on :8768 + newman on docs/postman/finch-online.postman_collection.json
├── unit/
│   ├── harness.mjs               # makeStore() + loadEngine() in a node:vm sandbox, pinnable clock
│   ├── market-data.test.mjs      # 8 unit tests: series shape, staleness, consumer anti-drift
│   ├── savings-plan.test.mjs     # 12 unit tests: income base, pace edges, prescription, streak
│   ├── online-auth.test.mjs      # 16: the online sync queue in node:vm — coalescing, in-flight writes, parked keys, backoff, two tabs, sign-out, revision gap, flush lock, thrown errors
│   ├── store-cloud-hook.test.mjs # 3: save/removeKey notify FCCloud when present, wipeProfileData scope
│   ├── store-engine.test.mjs     # 14 unit tests: FX, forecast, addMonths, recompute, tickRecurring
│   ├── store-engine-extra.test.mjs # 7 more: multi-currency forecast, goal recompute, fx triangulation
│   ├── rentbuy-engine.test.mjs   # 18: spec section 11 validation checks + France preset invariants
│   ├── insights-engine.test.mjs  # 16: dual tx shape, transfer exclusion, FX, baseline, empty state
│   └── insights-motivation.test.mjs # 29: futureValue, goalPace, budgetPace, recurringCost, momentum, nudge()
├── e2e/                          # Playwright specs, one project each
│   ├── no-page-errors.mjs            # Fixture: an uncaught page error FAILS the test
│   ├── qa-pages-1.global-setup.mjs   # ndjson cleanup, wired as the run's globalSetup
│   ├── qa-pages-1.global-teardown.mjs
│   ├── online-flows.spec.mjs         # Online version: signup, write -> server, 2nd device hydrate, offline queue, conflict, sign-out
│   ├── auth-nav.spec.mjs             # End-to-end auth + navigation
│   ├── qa-auth.spec.mjs              # Splash routing + signup + login + PIN + onboarding
│   ├── qa-settings.spec.mjs          # Settings sections + sidebar + chrome + shortcuts
│   ├── crud-flows.spec.mjs           # Add/edit transaction, account, goal, budget, recurring, holding
│   ├── qa-pages-1.spec.mjs           # Home / accounts / cards / transactions
│   ├── qa-pages-2.spec.mjs           # Forecast / simulator / goals / budgets / recurring
│   ├── qa-pages-3.spec.mjs           # Investments / networth / import (+ downloads)
│   ├── insights-rentbuy.spec.mjs     # Rent vs. buy + Insights + the nudge on ordinary screens
│   ├── smoke-verify.spec.mjs         # Per-page render-without-crash (mock seed)
│   ├── empty-prod.spec.mjs           # Per-page render-without-crash (no user data)
│   ├── seed-verify.spec.mjs          # prod starts empty / demo auto-seeds (+ store recompute/restore)
│   ├── demo-seed.spec.mjs            # demo seeds every screen-relevant table
│   ├── width-check.spec.mjs          # desktop fill + mobile overflow
│   ├── mobile-flows.spec.mjs         # mobile add FX conversion + forecast events
│   ├── ui-system.spec.mjs            # design system: contrast of every text token, tabular figures, Icon style
│   ├── ui-home-shell.spec.mjs        # Home hierarchy, shell header, toasts, boot skeleton, early theme
│   ├── ui-ledger.spec.mjs            # Transactions rows/menu, Budgets, Forecast, Accounts/Recurring/Net worth
│   ├── ui-planning.spec.mjs          # Goals, Insights, Investments, Income, Rent vs. buy
│   ├── ui-mobile.spec.mjs            # mobile shell and the six tabs
│   ├── ui-flows.spec.mjs             # login/signup, Settings, Import, CRUD modals
│   ├── visual.spec.mjs               # screenshot impl vs reference (opt-in)
│   └── fixtures/                 # payslip.pdf, statement.pdf and the scripts that make them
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

# The online version (opt-in, not part of `npm test`):
npm run test:server      # server/ API tests: node --test on a fresh in-process PGlite database (60 tests)
npm run test:online      # builds online/dist, starts server/ on :8767 with PGlite, runs online-flows.spec.mjs (8 tests)
npm run test:api         # the Postman collection (docs/postman/) via newman against a throwaway server on :8768 (27 requests)
```

The Postman collection in `docs/postman/` is the "test the whole API at once" entry
point: import it into Postman and run it against any server (local or deployed), or
let `test:api` run it headless. It signs up a fresh account, exercises every endpoint
and guard, and deletes the account at the end.

`test:online` needs `npm install` in `server/` once. The server is a fresh process
with an in-memory database every run, so the suite is hermetic; it covers signup,
a write reaching the server under the account's namespace, a second browser being
hydrated, writes queued while `/api/data/bulk` is unreachable surviving a reload and
syncing afterwards, a conflicting write (server wins, banner shown), the main pages
rendering under the CSP with no console errors, a session revoked elsewhere sending
the device back to login, and sign-out leaving no account data on the device.

`npm test` runs the entire functional matrix in one command (it used to run only
`auth-nav`). Last full run (2026-11-11, after the code-review fixes): **375 passed, 1 skipped,
2 failed** (of 378, ~9 min, workers=1) plus **169 unit tests**, **60 server tests** and **10 online tests**.
The two failures are the pre-existing prefill tests below. Two `qa-pages-2` tests (goals edit-affordance prefill at
`qa-pages-2.spec.mjs:549`, budgets row-click prefill at `:729` — both assert the
first input of the edit dialog is non-empty and get `""`) now fail consistently,
including when the project runs alone; the simulator account-dropdown switch still
flakes occasionally. Pre-existing, not tied to a specific recent change; not yet
chased down. The packaging targets have their own check: `npm run build:web:check`
fails if `web/dist/` is missing or any page still references unpkg, and the Android
Gradle build fails with a clear message when the web assets are absent (see
`docs/platforms.md`).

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
| `crud-flows` | Add/edit transaction (incl. transfer pair + recurring direction, style persistence, Delete + paired transfer leg), account, goal, budget, recurring, holding — asserts persisted values | 17 |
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
| `ui-system` | every text token and status ink clears 4.5:1 on bg/surface/sunken in all six style x theme pairs; body figures are tabular; `Icon` honours `style`; a nudge button names its screen | 4 |
| `ui-home-shell` | savings plan is the hero, equal KPI tiles, no invented history, truthful labels, secondary header Add, no header blur, portaled notifications, toasts, boot skeleton, theme before first paint | 13 |
| `ui-ledger` | quiet transaction rows (dots, no Transfer pill), More actions menu, local-date export names, Budgets remaining + per day + Add budget, Forecast layout and actions, empty states; a filter chip option is clickable | 19 |
| `ui-planning` | goal status once, Insights hero + Cap it, real allocation bar, Income net-paid hero + inline delete confirm, Rent vs. buy gap, offline FX copy; Cap it keeps an existing budget's settings | 23 |
| `ui-mobile` | net-worth arrow follows sign, horizon selector, truthful bills window, single save on double tap, FAB shadow, toast above tab bar, skeleton, icon scale | 20 |
| `ui-flows` | early theme, single submit on login/signup/modals, build-true copy, Settings one primary + Segmented + saved time, Import progress and busy commit; a failed write hands the form back (add transaction, CRUD modal, onboarding, import) | 22 |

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
