# TESTING.md

Focused split of `AGENTS.md`. The full suite reference is `docs/testing.md`; the
smallest-meaningful-check matrix is `docs/verification-matrix.md`. Read those for detail;
this is the agent-facing summary.

## Layers

Two layers live under `tests/`:

1. **Unit** (`tests/unit/`) - fast, browser-free `node --test` coverage of the pure
   engines: `webapp/store.js`, `webapp/market.js`, `webapp/annotate.js`, `webapp/rentbuy.js` and
   `webapp/insights.js`. The harness
   exposes `makeStore()` (store.js in a `node:vm` sandbox with a stubbed `localStorage`
   and a pinnable clock) and `loadEngine()`, which takes one engine file or several
   loaded in page order.
2. **Functional / E2E** - Playwright specs driving the real app in Chromium. One
   consolidated `tests/playwright.config.mjs` runs each spec as a named **project** and
   auto-starts both static servers (prod `127.0.0.1:8765`, demo `127.0.0.1:8766`),
   reusing any already running. Demo projects need the sibling `Finance-demo` checkout.

Suite size: ~265 functional tests + 146 unit tests.

The suite serves the app with `webapp/serve.py ... --cache`. serve.py is threaded, speaks
HTTP/1.1 (keep-alive) and raises the listen backlog: each page opens ~20 connections, and
without those the OS resets the surplus, which surfaces as a randomly missing script and a
blank page. `--cache` uses plain http.server heuristics instead of the default
revalidate headers; JSX is compiled offline, so nothing is transpiled per navigation.

## Commands

Run from `C:\Users\mtx\desktop\Finance\tests` (these are the real scripts in
`tests/package.json` - do not invent others):

```
npm run test:unit     # node --test "unit/*.test.mjs"   (no browser, no server)
npm test              # playwright test                  (whole functional suite)
npm run test:all      # unit + playwright test
```

Per-suite convenience scripts: `test:auth-nav`, `test:qa-auth`, `test:qa-settings`,
`test:crud`, `test:width`, `test:mobile`, `test:visual`. Any spec can be run directly as a
project: `npx playwright test --project=<name>` (e.g. `qa-pages-1`, `qa-pages-2`,
`qa-pages-3`, `seed-verify`, `demo-seed`, `empty-prod`, `smoke-verify`, `crud-flows`).

E2E prereq: Chromium installed once via `npx playwright install chromium`.

There is **no format, lint, or type-check step** in this project - do not add one.

## Choosing the layer

| Change | Test |
|---|---|
| Money engine (`store.js`): FX, forecast, addMonths, recompute, tickRecurring | Unit: `tests/unit/store-engine.test.mjs` |
| A fixed bug | Regression test - red before the fix, green after |
| User flow (add/edit, import, onboarding, settings) | Playwright project mirroring the existing suites |
| A screen that can render-crash | Spec importing `test`/`expect` from `./no-page-errors.mjs`; add new page ids to the `PAGES` array in `smoke-verify.spec.mjs` |
| Seed / production-vs-demo behavior | `seed-verify` and `demo-seed` projects |
| Layout / overflow | `width-check` project |
| Mobile-specific behavior | `mobile-flows` project |

Use `docs/verification-matrix.md` to map a change type to the single smallest check.

## Rules

- Every behavior change gets a test; every bug fix gets a regression test written red
  first. Reproduce before you fix.
- Test observable behavior (persisted values, what renders, projection shape), not private
  internals.
- Keep tests deterministic: use the unit harness's pinned clock for date math; do not rely
  on wall-clock time or run order.
- An uncaught page error fails the test via the `no-page-errors.mjs` fixture. This is
  the guard against render-crash regressions.
- `tests/unit/jsx-build.test.mjs` fails when `webapp/build/` is older than the `.jsx`
  or a page still references a `.jsx`; `npm run build:jsx` fixes the first.
- Add a new spec as a `project` entry in `tests/playwright.config.mjs`. Use Playwright for
  flows and `node --test` for the engine; do not introduce another framework.
- Do not weaken, skip, or delete an existing test to go green. Do not leave `skip` /
  `only` / commented-out tests behind.

## Before finishing

Run `npm run test:unit` after any `store.js` change (fastest regression gate), and
`npm test` (or the relevant project) for behavior changes. If you changed shared `webapp/`
source, mirror it into the `Finance-demo` twin and re-run `seed-verify` / `demo-seed`.
