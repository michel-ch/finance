# ARCHITECTURE.md

Condensed, agent-facing map of Finch. This is a focused split of `AGENTS.md`. For the
deep reference read `docs/architecture.md` (runtime composition, boot, data flow) and
`docs/data-model.md` (the 14-table schema and recompute formulas). For visual maps see
`docs/diagrams/` and the master flux list `docs/architecture-fluxes.md`. Code is the
source of truth; when this doc and the code disagree, trust the code and flag it.

## What it is

A static, fully offline personal-finance app. Plain HTML pages load React + ReactDOM
(UMD, from a CDN) and the compiled screens from `webapp/build/`, produced offline from
the `.jsx` by `npm run build:jsx` (Babel, React preset only, committed). There is no
bundler, no SPA router, and no backend. Persistence is `localStorage` only.
Verified: zero `fetch`/XHR/axios/WebSocket calls - do not add a network edge. The one
opt-in exception is the TradingView chart on Investments (`LiveChartCard` in
`secondary-screens.jsx`): it injects `s3.tradingview.com/tv.js` only when
`profile.liveCharts` is true, which Settings -> Live market charts controls and which
defaults to off. With the flag off not even the script tag exists. Libraries pulled
from a CDN by a `<script>` tag at page load are a different thing: React and
pdf.js (`import.html` only, for reading PDF statements) load that way. Fonts are
self-hosted under `webapp/fonts/` (they used to come from Google on every page load);
`smoke-verify` asserts that no page reaches a host other than the local server and
unpkg.

Threat model, stated plainly: the PIN and the session are `localStorage` flags next to
the unencrypted data, so they deter a shoulder-surfer, not someone with DevTools on
the unlocked machine. Wrong PINs are rate-limited (`fc.pinAttempts.v1`), changing a
PIN asks for the current one, and a backup never contains the password or PIN hash.

## Two shells, one source tree

- **Desktop** - boots from `webapp/desktop/page.js`; sidebar nav; `screenMap` of 18
  keys: `home`, `forecast`, `transactions`, `goals`, `accounts`, `budgets`, `recurring`,
  `investments`, `networth`, `cards`, `import`, `simulator`, `rentbuy`, `insights`, `income`,
  `profiles`, `onboarding`, `settings`.

  The boot guard waits for the **active** screen before rendering; a page whose script
  list lacks its screen file renders a message naming the missing file.
- **Mobile** - boots from `webapp/mobile/page.js`; 6 bottom tabs: `home`, `transactions`,
  `forecast`, `goals`, `add`, `more`.

Each route is its own `.html` file that mounts the same React shell with a different
active screen. Navigation is real: `onNav(id)` -> `location.href = id + '.html'`, so back/
forward and bookmarks work and each load re-runs the auth guard.

## Globals on `window`

- `window.FC.*` - screens and helpers, registered by JSX IIFEs in `components/*.jsx` and
  `desktop/*.jsx`.
- `window.FCStore` (`webapp/store.js`) - `localStorage` data API + money engine.
- `window.FCAuth` (`webapp/auth.js`) - profiles, session, PIN (SHA-256 with legacy djb2
  fallback).
- `window.FCData` (`webapp/data.js`) - mock seed.
- `window.FCMarket` (`webapp/market.js`) - checked-in reference market data. The app
  is offline by contract, so mortgage rates and return outlooks are dated, sourced
  constants in one file rather than bare numbers spread across the engines. Each
  series carries a `kind`: `spot` (transact at it today), `outlook` (a published
  multi-year assumption, safe to compound) and `observed` (the latest print of an
  index - reference only, never compounded). Loaded on every page before
  `insights.js` and `rentbuy.js`.
- `window.FCInsights` (`webapp/insights.js`) - spending retrospective plus the
  motivational helpers behind each screen's nudge (`goalPace`, `budgetPace`,
  `recurringCost`, `savingsMomentum`, `netWorthMomentum`, `nudge`, `futureValue`)
  and `savingsPlan`, which drives the Home savings-target card (`FC.SavingsPlanCard`
  in `atoms.jsx`): allowance = expected income x (1 - `profile.savingsTarget`),
  pace by day of month, and one prescribed category cap when behind. The Home
  nudge returns null on purpose so the savings story is told once.
  Loaded on every page. Every helper returns `null` rather than guess when the inputs
  cannot support an honest answer.
- `window.FCRentBuy` (`webapp/rentbuy.js`) - rent-vs-buy simulation with a France (2026)
  preset. Loaded only by `desktop/rentbuy.html`, since it is mortgage math no other
  screen needs.

## Persistence

`localStorage`, per-profile namespaced as `fc.data.{profileId}.{table}`. Global auth keys:
`fc.profiles.v1`, `fc.session.v1`, `fc.pinLocked.v1`. 16 tables: `accounts`, `cards`,
`transactions`, `categories`, `tags`, `recurring`, `goals`, `budgets`, `holdings`,
`dcaPlans`, `importStaging`, `importTemplates`, `importRules`, `payslips`, `priceCache`, `fxCache`.

## Two transaction shapes

Seed and demo rows carry `category` (a NAME), `account` (a NAME), `amount` and a
precomputed `currencyConverted`. Rows written by the CRUD modals carry `categoryId`,
`accountId`, `amountOriginal` - `crud-modals.jsx` writes both and calls the old fields
"legacy mirrors for screens using old shape". Grouping by `categoryId` alone returns
**nothing** for demo data. `store.js` absorbs this with `txAccountAmount` /
`txMatchesAccount`; `insights.js` with its own `readTx`.

Transfers are flagged `t.transfer` (a boolean) - there is no `transferId` field. Budget
caps live in `amount` (legacy mirror `budget`); goal progress in `current`.

## Money engine (`store.js`)

- `getFxRate(from, to)` - direct -> inverse -> EUR triangulation -> 1:1 fallback (+warn).
- `buildForecast({days, accountIds, baseCurrency})` -> `{history, projection:[{d,date,v}],
  events:[{date,t,n,a}]}`.
- `addMonths` - month-end clamp.
- `parseLocalDate` / `ymdLocal` - local-midnight date handling.
- `recompute` - re-derives `account.balance`, `goal.current`, `budget.spent`,
  `card.cycleSpend` from transactions; skips transfer rows.
- `tickRecurring` - rolls each rule's `nextDate` forward; `direction === 'in'` is income,
  otherwise outflow.

## Boot order (`page.js`)

`requireSession` guard (-> `login.html`, or `pin.html` when idle-locked) -> `loadOpts`
(theme/accent) -> `seedIfEmpty` + `seedFxIfEmpty` -> `tickRecurring` ->
`buildLiveData(profile)` -> render the active screen.

## Refresh-on-save

Modals dispatch custom DOM events; `page.js` listens and re-runs `buildLiveData` so
screens update without a reload. Events: `fc:add-transaction`, `fc:tx-saved`,
`fc:account-saved`, `fc:card-saved`, `fc:goal-saved`, `fc:budget-saved`,
`fc:recurring-saved`, `fc:holdings-changed`, plus the `fc:edit-*` openers.

## Two builds

Production lives in `C:\Users\mtx\desktop\Finance` (port 8765, starts empty). A demo twin
at `C:\Users\mtx\desktop\Finance-demo` (port 8766, auto-seeds mock data) mirrors `webapp/`
and `docs/`. Keep shared changes in sync; see `docs/demo-vs-production.md`.

## Diagrams

Keep architecture diagrams under `docs/diagrams/` (context, runtime, data) in both `.mmd`
and `.drawio` form, and the end-to-end flow list in `docs/architecture-fluxes.md`. Method
reference: `C:\Users\mtx\Desktop\md\HOWTO-flux-diagrams-mermaid-to-drawio.md`. Update them
when a structural change makes them stale.
