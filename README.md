# Finch

Local-first personal finance cockpit. Multi-account, multi-currency, with
forecasting, budgets, goals, recurring rules, investments, and a privacy-blur
toggle. **No bundler, and in its offline version no backend** — the JSX is compiled
offline into committed scripts (`npm run build:jsx` in `tests/`), and all data lives in
`localStorage`, namespaced per profile. A separate online version (accounts, data on a
server) is described under "Two versions" below.

<p align="center">
  <img src="docs/design/screenshots/desktop/01-home.png" alt="Finch home dashboard" width="900">
</p>

## Quick start

```bat
start.bat   :: launches the dev server on http://localhost:8765/
down.bat    :: stops whatever is listening on 8765 (production) / 8766 (demo)
```

Requirements: **Python 3** (already present on most Windows installs as `py` or
`python`). If Python is missing, `start.bat` falls back to `npx http-server`.

See [`docs/getting-started.md`](docs/getting-started.md) for the full setup,
first-launch flow, keyboard shortcuts, and reset paths.

## Two builds

Finch ships in two parallel folders that share 99% of the source:

| Build      | Folder         | Port | First-run state                          |
|------------|----------------|------|------------------------------------------|
| Production | `Finance/`     | 8765 | Empty (just 12 default categories)       |
| Demo       | `Finance-demo/`| 8766 | Auto-seeded mock (5 accounts, 13 tx, …)  |

The demo build shows a **DEMO** chip in the sidebar so you always know which one
you're in. They run side by side on different origins, so each has its own
isolated `localStorage`. See [`docs/demo-vs-production.md`](docs/demo-vs-production.md)
for the full diff and how to keep them in sync.

## Platform targets

`web/`, `android/` and `online/` package the same `webapp/` source — they are not forks:

```bash
cd tests && npm run build:web      # web/dist: fully offline static bundle (React, pdf.js vendored)
cd ../android && gradlew.bat assembleDebug   # app/build/outputs/apk/debug/FN-<version>-debug.apk
cd ../tests && npm run build:online   # online/dist: same bundle, server-backed accounts (online/src/auth.js)
```

The Android app runs the bundle in a WebView served from the APK's assets on a real
origin, so the `localStorage` database persists like anywhere else. All output folders
are generated and gitignored. See [`docs/platforms.md`](docs/platforms.md).

### Two versions: offline and online

The **offline** version (web bundle, Android) is what the rest of this README
describes: no backend, nothing leaves the device. The **online** version is a separate
product from the same source: email + password accounts, data stored in Postgres
behind a small API in [`server/`](server/), served from one origin with automatic
HTTPS via Docker Compose. It differs from the offline bundle by exactly one file
swapped at build time. Design, trade-offs and status: [`docs/plans/server-plan.md`](docs/plans/server-plan.md);
run and deploy: [`server/README.md`](server/README.md).

## Architecture

Three "flux" views of the runtime, each a filtered slice of one master flux
table. Component ids and flux ids (`F1..F36`; the rendered diagrams currently stop at
F21, see the sync note in `docs/architecture-fluxes.md`) are stable across all views. Finch
is **offline and local-only** in its default version: there is no backend and no network flux (the one opt-in exception is a TradingView chart on Investments, off by default; the separate online version adds `server/`, see above). Each
view below is the rendered draw.io diagram (SVG); the editable `.drawio` source
and the full flux descriptions are linked under it.

Master flux list and glossary: [`docs/architecture-fluxes.md`](docs/architecture-fluxes.md).

### Context (L0)

The big picture: the User reaches the Browser Runtime, which drives the App
Logic (auth + store + money engine), which reads and writes Local Storage.
Nothing crosses the External / Network boundary (offline version; the online version's
`/api` calls are documented in `docs/plans/server-plan.md`, not in these diagrams).

<img src="docs/diagrams/architecture-context.svg" alt="Finch architecture - context (L0)" width="680">

*Context (L0): top-level fluxes F1, F10, F12/F13, F19.
Source: [architecture-context.drawio](docs/diagrams/architecture-context.drawio) -
[flux descriptions](docs/architecture-fluxes.md).*

### Runtime + Auth

The request, authentication, render, and save path: page load and session guard,
signup/login/PIN, idle auto-lock, screen render, transaction and entry saves,
cross-page navigation, and settings changes.

<img src="docs/diagrams/architecture-runtime.svg" alt="Finch architecture - runtime and auth fluxes" width="900">

*Runtime + Auth: F1-F6, F10-F14, F20, F21.
Source: [architecture-runtime.drawio](docs/diagrams/architecture-runtime.drawio) -
[flux descriptions](docs/architecture-fluxes.md).*

### Data / Storage

The persistence and money-engine view: seeding, recurring tick, snapshot build,
CRUD persistence, forecast, FX conversion, import/export, and restore - plus the
engine functions and the per-profile localStorage tables.

<img src="docs/diagrams/architecture-data.svg" alt="Finch architecture - data and money-engine fluxes" width="900">

Key table relationships (companion entity view):

```mermaid
erDiagram
  accounts ||--o{ transactions : "has"
  accounts ||--o{ holdings : "holds"
  accounts ||--o{ recurring : "schedules"
  categories ||--o{ transactions : "tags"
  categories ||--o{ budgets : "limits"
  goals ||--o{ transactions : "funded by"
  transactions }o--|| transactions : "transfer pair"
  fxCache ||--o{ accounts : "converts"

  accounts {
    string id
    string currency
    number balance
  }
  transactions {
    string id
    string accountId
    string categoryId
    bool transfer
    number amountOriginal
  }
  recurring {
    string id
    string accountId
    string direction
    string nextDate
  }
  goals {
    string id
    number target
    number current
  }
  budgets {
    string id
    string categoryId
    string month
    number amount
    number spent
  }
  holdings {
    string id
    string accountId
    number units
  }
  fxCache {
    string pair
    number rate
  }
```

*Data / Storage: F7-F10, F12, F13, F15-F19.
Source: [architecture-data.drawio](docs/diagrams/architecture-data.drawio) -
[flux descriptions](docs/architecture-fluxes.md).*

## Layout

```
Finance/
├── README.md              # You are here
├── .gitignore             # Excludes node_modules, test artifacts, Playwright caches
├── start.bat              # Single-command launcher
├── down.bat               # Stops the dev server on 8765 / 8766
├── docs/                  # Developer reference — start at docs/README.md
│   ├── audits/            # Dated audits and the plans they ran
│   ├── plans/             # Roadmap, server plan, design principles
│   └── design/            # export_UI/ (read-only mockups) and screenshots/ (every page)
├── tests/                 # e2e/ Playwright specs, unit/ engine tests, scripts/ build and checks
└── webapp/                # The shipped app
    ├── index.html         # Auth-aware splash that routes
    ├── auth.js            # Profile + session API (FCAuth)
    ├── store.js           # Per-profile data API (FCStore)
    ├── market.js          # Dated, sourced market constants (FCMarket)
    ├── insights.js        # Retrospective + nudge helpers (FCInsights)
    ├── rentbuy.js         # Rent-vs-buy simulation (FCRentBuy)
    ├── tokens.css         # Design tokens: Glass / Vault / Mono styles x light + dark x accents
    ├── components/        # Shared React components — atoms, screens, shells
    ├── desktop/           # Desktop pages + modal overrides
    ├── mobile/            # Mobile pages + bottom tab bar + FAB
    └── serve.py           # Dev server: http.server with no-cache headers
```

## Screens

### Accounts — multi-currency tiles, 30-day sparkline, type filter chips

<p align="center">
  <img src="docs/design/screenshots/desktop/02-accounts.png" alt="Accounts" width="900">
</p>

### Transactions — search, account/category/date/currency filters, bulk select with Recategorize & Tag

<p align="center">
  <img src="docs/design/screenshots/desktop/04-transactions.png" alt="Transactions" width="900">
</p>

### Forecast — projection chart, per-account toggles, and an inline "what if I bought this?" simulator

<p align="center">
  <img src="docs/design/screenshots/desktop/05-forecast.png" alt="Forecast" width="900">
</p>

### Goals — progress rings, off-track flagging, and clickable suggestions that actually mutate the goal

<p align="center">
  <img src="docs/design/screenshots/desktop/07-goals.png" alt="Goals" width="900">
</p>

### Budgets — monthly envelopes with prev/next month, reset to zero, hard-cap badges

<p align="center">
  <img src="docs/design/screenshots/desktop/08-budgets.png" alt="Budgets" width="900">
</p>

### Insights — "Where did I f*** up?" biggest hits, category leaks vs your 3-month average, what the habit compounds to, goal impact, then wins

Opens blunt and closes on progress. Transfers and income are excluded from every spend
figure, and below two months of history the comparisons are replaced by an empty state
rather than deltas against a one-week baseline.

### Rent vs. buy — mortgage against renting-and-investing, with a France (2026) preset

Generic sliders plus an Annex-A French edition carrying frais de notaire, ADI, taxe
fonciere, copro and the CTO / assurance-vie / PEA exit tax on the renter's gains. Every
simplification the model makes is listed in the UI.

### "Can I afford?" simulator — verdict, goal impact, save scenarios, add as planned tx

<p align="center">
  <img src="docs/design/screenshots/desktop/06-simulator.png" alt="Simulator" width="900">
</p>

### Mobile — bottom-tab nav, themed thin scrollbar, working full-page Add screen

<p align="center">
  <img src="docs/design/screenshots/mobile/01-home.png" alt="Mobile home" width="220">
  &nbsp;
  <img src="docs/design/screenshots/mobile/02-transactions.png" alt="Mobile activity" width="220">
  &nbsp;
  <img src="docs/design/screenshots/mobile/04-goals.png" alt="Mobile goals" width="220">
  &nbsp;
  <img src="docs/design/screenshots/mobile/06-add.png" alt="Mobile add transaction" width="220">
</p>

The full gallery — 13 desktop pages, 6 mobile pages, 4 auth/onboarding screens —
lives in [`screenshots/`](docs/design/screenshots/README.md), all captured against the demo
data seed. Insights and Rent vs. buy are not in the gallery yet.

## Documentation

The complete developer reference lives in [`docs/`](docs/README.md):

| File | What's in it |
|---|---|
| [`docs/getting-started.md`](docs/getting-started.md) | Run the app, requirements, reset paths, keyboard shortcuts |
| [`docs/architecture.md`](docs/architecture.md) | Directory layout, runtime composition, page bootstrap |
| [`docs/auth.md`](docs/auth.md) | Profiles, login/signup/PIN, session lifecycle |
| [`docs/data-model.md`](docs/data-model.md) | The schema in `store.js`, seed behavior, cached fields |
| [`docs/components.md`](docs/components.md) | Atoms, screens, modals — what they expect |
| [`docs/adding-a-page.md`](docs/adding-a-page.md) | Recipe for landing a new desktop or mobile page |
| [`docs/testing.md`](docs/testing.md) | Playwright suites — how to run, what they cover |
| [`docs/demo-vs-production.md`](docs/demo-vs-production.md) | The two builds and how to maintain both |
| [`docs/plans/roadmap.md`](docs/plans/roadmap.md) | What's in v1, what's deferred, open questions |

## Tech choices, briefly

- **Why a compile step but no bundler?** The app ran Babel in the browser until
  2026-10-11; measured, that was 1.1 to 1.5 s of every page load
  (`docs/audits/perf-audit-2026-10-11.md`). The `.jsx` are now compiled offline with the
  React preset only and the output is committed, so `start.bat` still works on a
  fresh Windows install with just Python: nothing is built at run time. Editing a
  screen means running `npm run build:jsx` in `tests/`; the unit suite fails when the
  output is stale.
- **Why static HTML pages?** Each "page" is a real `.html` file that loads the
  same React shell with a different active screen. Browser back/forward and
  bookmarks work; each reload re-runs the auth guard. No SPA router needed.
- **Why `localStorage`?** Local-first; the user runs the app locally, not from a
  CDN. The schema is multi-user-ready (every row has `profileId` + `householdId`)
  but the v1 UX is single-profile.

## License

Personal project; no license declared.
