# Codex map

Read this before scanning source.

This file is the fast map for agentic work in Finch. Use it to choose the
smallest useful context window before opening code.

## Repo shape

| Path | Purpose | Read when |
|---|---|---|
| `webapp/` | Shipped static app | Any implementation task |
| `webapp/auth.js` | Profiles, login, PIN, session routing | Auth or onboarding work |
| `webapp/store.js` | `localStorage` data API, seed, recompute, forecast | Data, money, seed, restore work |
| `webapp/data.js` | Demo fixture data on `window.FCData` | Demo seed or visual data work |
| `webapp/market.js` | `window.FCMarket`: dated, sourced mortgage rates and return outlooks | Refreshing market assumptions, projection rates |
| `webapp/payroll.js` | `window.FCPayroll`: payslips, gross-to-net waterfall, usual/compare, ledger match, yearly block, payslip PDF parser | Income screen, payslip import |
| `webapp/annotate.js` | `window.FCAnnotate`: statement annotation rules (`importRules`) and the PDF statement parser | Import labelling, PDF statements, merchant stems |
| `webapp/insights.js` | `window.FCInsights`: retrospective + the nudge helpers every screen uses | Insights, nudges, pace/ETA, compounding work |
| `webapp/rentbuy.js` | `window.FCRentBuy`: rent-vs-buy simulation, generic + France presets | Rent-vs-buy work only |
| `webapp/components/` | Shared React screen components loaded by Babel | Screen UI or shared rendering work |
| `webapp/desktop/` | Desktop HTML pages, bootstrap, modal overrides | Desktop page, CRUD, import, settings work |
| `webapp/mobile/` | Mobile HTML pages and mobile shell | Mobile navigation/layout work |
| `tests/` | Playwright suites and configs | Verification or regression tests |
| `docs/` | Architecture, contracts, testing, Codex routing | Read before source |
| `export_UI/` | Original/reference mockups | Visual-reference tasks only |

## First docs to read

| Task area | Start here |
|---|---|
| Overall architecture | `docs/architecture.md` |
| Auth, signup, PIN, onboarding | `docs/auth.md` |
| Store, schema, seed, recompute | `docs/data-model.md` |
| Components and screens | `docs/components.md` |
| New desktop/mobile page | `docs/adding-a-page.md` |
| Production vs demo behavior | `docs/demo-vs-production.md` |
| Tests and verification | `docs/testing.md`, `docs/verification-matrix.md` |
| Exact source scope | `docs/context-scopes.md` |
| Agent working rules | `docs/codex-workflows.md` |

## Do not open unless the task explicitly needs it

These paths are large, generated, binary, stale-reference, or low signal for
normal coding tasks:

- `screenshots/**`
- `tests/screenshots/**`
- `graphify-out/**`
- `export_UI/**` except visual-reference tasks
- `*.png`, `*.jpg`, `*.jpeg`, `*.gif`, `*.webp`
- `*.mp4`, `*.mp3`, `*.wav`, `*.pdf`, archives
- `tests/package-lock.json`
- Playwright reports, trace output, and generated test artifacts

## Context rules

- Start with the task area's doc, then the minimal source scope.
- Do not infer business rules from screenshots.
- Do not scan all `webapp/components/` if one screen file is enough.
- Treat `webapp/` as the shipped source of truth.
- Treat `export_UI/` as reference material, not implementation source.
- If production and demo disagree, read `docs/demo-vs-production.md` before editing.
- If docs and shipped behavior disagree, fix the stale doc or make a tracked
  implementation gap explicit.
