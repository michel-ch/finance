# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

`AGENTS.md` at the repo root is the complete, self-contained agent guide (conventions,
code-quality rules, testing policy, security constraints). Read it before non-trivial
work. This file is the short orientation layer; where the two overlap, AGENTS.md wins.

## Hard constraints

- **One compile step, no bundler.** The `.jsx` under `webapp/components/` and
  `webapp/desktop/` are the source; pages load the compiled `webapp/build/**/*.js`,
  produced by `npm run build:jsx` in `tests/` (Babel, `preset-react` only, deterministic,
  committed). After editing a `.jsx` run the build (or `npm run build:jsx:watch`); the
  unit suite fails when the output is stale. React/ReactDOM come from a CDN as UMD
  bundles. No bundler, no ES module `import`/`export`, no `package.json` for the app.
  Components are IIFEs that register on `window.FC.*`.
- **No backend, no network.** Zero `fetch`/XHR/WebSocket anywhere; all state is
  `localStorage`. Adding a remote call breaks the core offline guarantee. The one
  sanctioned exception is the TradingView chart on Investments, which loads `tv.js`
  only when `profile.liveCharts` is on (Settings -> Live market charts, default off)
  and renders nothing at all otherwise. CDN libraries loaded by a `<script>` tag at
  page load (React, and pdf.js on `import.html` only) are not runtime calls
  and are fine. Fonts are self-hosted (`webapp/fonts.css` + `webapp/fonts/`); do not
  reintroduce a Google Fonts link. `smoke-verify` fails any page that talks to a host
  other than the local server and unpkg.
- **No lint, no formatter, no type-check.** None are configured and none should be added.
  Match the style of the file you are editing by hand and review your own diff.
- **Two builds.** A sibling repo `C:\Users\mtx\Desktop\Finance-demo` mirrors `webapp/` and
  `docs/` (auto-seeds mock data, port 8766; production starts empty, port 8765). Mirror
  shared-source changes into it. See `docs/demo-vs-production.md`.

## Commands

Run the app (from repo root):

```bat
start.bat            :: serves webapp/ on http://localhost:8765
down.bat             :: stops 8765 (prod) and 8766 (demo)
py -3 serve.py 8765  :: manual equivalent, run from webapp/
```

`serve.py` is threaded, speaks HTTP/1.1 (keep-alive), and raises the listen backlog —
each page opens ~20 connections, and without those three the OS resets the surplus and a
random script goes missing. It sends `Cache-Control: no-cache` (revalidate, 304 when a
file is unchanged) so JSX edits still land on refresh; `--no-store` is the old
belt-and-braces mode and the test config passes `--cache` for plain heuristics.

Navigation speed (measured in `docs/perf-audit-2026-10-11.md`): JSX is compiled
offline (nothing is transpiled in the browser and Babel-standalone is gone), each
desktop page loads only atoms, the shell, its own screen file and the four modal files,
and React ships as the production build. Keep both when adding a page; `smoke-verify`
fails a page whose screen file is missing. The compiled files are plain scripts in one
global scope, so the shared destructure at the top of a JSX file must be
`var { Icon, ... } = window.FC;` or the second file to declare the name throws.

Tests (from `tests/` — the only place npm is used; `npm install` there once):

```bash
npm run test:unit                    # node --test unit/*.test.mjs (engine, no browser)
npm test                             # full Playwright suite; auto-starts both servers
npm run test:all                     # unit + functional
npx playwright test --project=crud-flows          # one suite
npx playwright test --project=crud-flows -g "name" # one test
npm run test:visual                  # separate config (visual.config.mjs)
```

Playwright projects (one per spec, defined in `tests/playwright.config.mjs`): `auth-nav`,
`qa-auth`, `qa-settings`, `crud-flows`, `qa-pages-1..3`, `insights-rentbuy`,
`smoke-verify`, `seed-verify`, `demo-seed`, `empty-prod`, `width-check`, `mobile-flows`.
The config runs serially (`workers: 1`, `fullyParallel: false`). The Playwright `webServer`
block starts *both* the production and demo servers, so `Finance-demo` must exist as a
sibling directory for the full suite to run.

Use `docs/verification-matrix.md` to pick the smallest meaningful check for a change.

## Architecture

Two shells over one source tree, each route a real `.html` page that mounts the same
React shell with a different active screen (`onNav(id)` sets `location.href = id+'.html'`
— real navigation, no SPA router, so every page load re-runs the auth guard).

- `webapp/desktop/page.js` — sidebar shell, `screenMap` of 18 screen keys. The boot
  guard waits for the *active* screen before rendering, and a page whose screen file
  is missing from its script list renders a message naming it.
- `webapp/mobile/page.js` — 6 bottom tabs (`home`, `transactions`, `forecast`, `goals`,
  `add`, `more`).

Three globals, no imports:

- `window.FCStore` (`webapp/store.js`) — data API **and** money engine: `getFxRate`
  (direct → inverse → EUR triangulation → 1:1 with warning), `buildForecast`, `addMonths`
  (month-end clamping), `parseLocalDate`/`ymdLocal` (local midnight, avoids UTC drift),
  `recompute` (re-derives balances/goal.current/budget.spent/card.cycleSpend from
  transactions, skipping transfer rows), `tickRecurring`.
- `window.FCAuth` (`webapp/auth.js`) — profiles, session, PIN (SHA-256, legacy djb2
  fallback), idle lock.
- `window.FCData` (`webapp/data.js`) — mock seed.
- `window.FCMarket` (`webapp/market.js`) — checked-in reference market data:
  mortgage rates, the long-run equity and 60/40 outlooks, and the latest French
  rent/house-price prints, plus raw-material spots (`commodity(ticker)`: XAU, XAG,
  BRENT, WTI and aliases) that prefill a holding's price. Every figure carries a
  `kind` (`spot`, `outlook`, `observed`), a date and a source. Loaded on every page **before** `insights.js`
  and `rentbuy.js`, which both read from it. `observed` series are display-only —
  a quarterly year-on-year print is not a ten-year growth rate.
- `window.FCInsights` (`webapp/insights.js`) — spending retrospective plus the
  motivational helpers behind every screen's nudge (`goalPace`, `budgetPace`,
  `recurringCost`, `savingsMomentum`, `netWorthMomentum`, `nudge`, `futureValue`)
  and `savingsPlan`, the engine behind the Home savings-target card: expected
  income (recurring `in` rules, else trailing median), spend allowance at
  `1 - profile.savingsTarget` (default 20%), day-of-month pace, and when behind,
  the one discretionary category to cap and whether that cap can close the gap.
  Loaded on every page. Helpers return `null` rather than guess when inputs are thin.
- `window.FCRentBuy` (`webapp/rentbuy.js`) — rent-vs-buy simulation with a France (2026)
  preset. Loaded only by `desktop/rentbuy.html`.
- `window.FCAnnotate` (`webapp/annotate.js`) — annotation memory for bank statements
  and the PDF statement parser. A rule in the `importRules` table is a merchant stem
  (`stem("CB CARREFOUR MARKET 12/09")` -> `carrefour market`) plus category, custom
  description and tags; `applyRules` labels staging rows before the history-based
  suggestion and never overrides a category the CSV supplied. `linesFromTextItems` +
  `parseStatementLines` turn pdf.js text positions into date/description/amount rows
  (balance lines dropped, debit/credit split by column). `similarTransactions` is the
  same merchant-stem match applied to the ledger instead of a staging row: the Edit
  Transaction modal uses it to offer "apply this category to N other transactions from
  the same seller" when editing a row that already shares a stem with others. Two-word
  stems favor precision over recall (misses a bank's inconsistent truncation of the
  same merchant, but never merges two different ones). Pure; loaded by
  `desktop/import.html`, and by every other desktop page for that modal.
- `window.FCPayroll` (`webapp/payroll.js`) — the income model. A row in the
  `payslips` table is gross, employee contributions, taxable net, tax at source
  and net paid (`complete()` derives a missing one), plus employer and period.
  `waterfall`, `usual` (median of the last three), `compare` (one sentence on this
  payslip against the usual), `match` (the ledger credit it landed as), `year`
  (gross earned, net kept, and what the ledger saved) and `parsePayslip` (French
  bulletin de paie vocabulary, from pdf.js lines). The savings rate stays on
  net-received income; payslips are context, never a second denominator. Loaded
  on every page after `insights.js`; the Income screen is `components/income-screen.jsx`.

Persistence: `localStorage`, per-profile namespaced `fc.data.{profileId}.{table}` across
16 tables; global keys `fc.profiles.v1`, `fc.session.v1`, `fc.pinLocked.v1`.

**Dates are local.** `FCStore.ymdLocal(d)` / `FCStore.parseLocalDate(s)` (and the
`FC.localDate` / `FC.todayIso` wrappers in `atoms.jsx`) are the only way to turn a
`YYYY-MM-DD` string into a Date or back. `new Date('YYYY-MM-DD')` is UTC midnight and
`toISOString()` is yesterday before 02:00 in Paris; both have bitten before.

**Transactions come in two shapes, deliberately.** Seed and demo rows carry `category`
(a NAME), `account` (a NAME), `amount`, and a precomputed `currencyConverted`. Rows from
the CRUD modals carry `categoryId`, `accountId`, `amountOriginal` — `crud-modals.jsx`
writes both and calls the old fields "legacy mirrors for screens using old shape".
Grouping by `categoryId` alone returns **nothing** for demo data. `store.js` absorbs this
via `txAccountAmount`/`txMatchesAccount`; `insights.js` via its own `readTx`. Transfers
are flagged `t.transfer` (boolean) — there is no `transferId`; the engines also treat
`categoryId === 'cat_transfer'` as a transfer because imported rows carry the category. Budget caps live in
`amount` (legacy mirror `budget`); goal progress in `current`.

Boot order in `page.js`: `requireSession` (→ `login.html`, or `pin.html` when idle-locked)
→ `loadOpts` → `seedIfEmpty` + `seedFxIfEmpty` → `tickRecurring` → `buildLiveData(profile)`
→ render.

Refresh-on-save is event-driven, not prop-driven: modals dispatch custom DOM events
(`fc:tx-saved`, `fc:account-saved`, `fc:goal-saved`, `fc:budget-saved`,
`fc:recurring-saved`, `fc:card-saved`, `fc:holdings-changed`, `fc:payslip-saved`, plus `fc:edit-*` openers)
and `page.js` re-runs `buildLiveData`. Do not bypass this with direct DOM data flow, and
do not touch `localStorage` directly when an `FCStore` method exists.

## Testing policy (short form)

Engine logic (`store.js`) → unit tests in `tests/unit/store-engine*.test.mjs` via the
`node:vm` harness (clock is pinned; do not use wall-clock time). User flows → a Playwright
project. Render-crash risk → import `test`/`expect` from `./no-page-errors.mjs` and add
new page ids to the `PAGES` array in `smoke-verify.spec.mjs`. Every bug fix gets a
regression test, written red first. Never weaken or skip a test to make the suite pass.

## Navigation

Code is the source of truth; `docs/` records intent. When they disagree, trust the code
and flag it. Routing docs: `docs/codex-map.md` (repo map), `docs/context-scopes.md`
(task → files), `docs/codex-workflows.md`, `docs/verification-matrix.md`. Deep references:
`docs/architecture.md`, `docs/data-model.md`, `docs/architecture-fluxes.md` (F1..F36 flux
list; the rendered diagrams still stop at F21) and `docs/diagrams/` (keep `.mmd` and `.drawio` in sync when structure changes).

Keep out of wide searches: `tests/node_modules/`, `tests/playwright-report/`,
`test-results/`, `screenshots/`, `export_UI/` (read-only mockups), `graphify-out/`.
