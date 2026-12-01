# Verification matrix

Use this matrix to choose the smallest meaningful check after a change.

## Server prerequisites

- The consolidated `playwright.config.mjs` **auto-starts both servers** via its
  `webServer` block — prod `http://127.0.0.1:8765` (from `../webapp`) and demo
  `http://127.0.0.1:8766` (from `../../Finance-demo/webapp`) — and reuses any that are
  already up. You normally start nothing by hand.
- To run a server manually anyway: `rtk .\start.bat` from the repo root, or
  `rtk py -3 serve.py 8765` from `C:/Users/mtx/Desktop/Finance/webapp`.
- Demo projects need the sibling `C:/Users/mtx/Desktop/Finance-demo` checkout present.
- Unit tests (`rtk npm run test:unit`) need no server.

## Commands

Run npm scripts from `C:/Users/mtx/Desktop/Finance/tests`.

| Change type | Command |
|---|---|
| Store engine: FX, forecast, addMonths, recompute, tickRecurring | `rtk npm run test:unit` |
| Auth, signup, login, PIN, onboarding | `rtk npm run test:qa-auth` |
| Auth navigation, sidebar, privacy, logout | `rtk npm run test:auth-nav` |
| Store seed, restore, recompute (browser) | `rtk npx playwright test --project=seed-verify` |
| Demo seeds every table | `rtk npx playwright test --project=demo-seed` |
| Production empty state | `rtk npx playwright test --project=empty-prod` |
| Manual CRUD and modal flows | `rtk npm run test:crud` |
| Home, accounts, cards, transactions | `rtk npx playwright test --project=qa-pages-1` |
| Forecast, goals, budgets, recurring, simulator | `rtk npx playwright test --project=qa-pages-2` |
| Import, investments, net worth | `rtk npx playwright test --project=qa-pages-3` |
| Income model: payslip completion, usual/compare, match, year, parser (engine) | `rtk npm run test:unit` (`payroll` file) |
| Income page, payslip PDF import, Insights year block | `rtk npx playwright test --project=insights-rentbuy --project=qa-pages-3` |
| Annotation rules, PDF statement parser (engine) | `rtk npm run test:unit` (`annotate` file) |
| Any `.jsx` edit | `rtk npm run build:jsx` then `rtk npm run test:unit` (the `jsx-build` file fails on stale output) |
| Visual tokens, the Style switch, fonts (`tokens.css`, `fonts.css`) | `rtk npx playwright test --project=ui-system --project=smoke-verify --project=crud-flows` (`ui-system` measures every text token and status ink against bg/surface/sunken in all six style x theme pairs; the style-persistence test asserts Vault's accent resolves), then look at Glass light + dark, Vault, Mono in the browser |
| Shared atoms (`atoms.jsx`: MoneyDisplay, StatusPill, Icon, Nudge, SavingsPlanCard, Spinner, Skeleton, EmptyState, Segmented, Toasts) | `rtk npm run build:jsx`, then `rtk npx playwright test --project=ui-system --project=ui-home-shell --project=insights-rentbuy` |
| Screen layout or copy (design pass rules, `docs/plans/design-principles.md`) | the matching `ui-*` project: `ui-home-shell` (Home, shell header, toasts, boot skeleton, early theme), `ui-ledger` (Transactions, Budgets, Forecast, Accounts, Recurring, Net worth), `ui-planning` (Goals, Insights, Investments, Income, Rent vs. buy), `ui-mobile` (mobile shell and tabs), `ui-flows` (login/signup, Settings, Import, CRUD modals); then the older project for that screen in the rows above |
| Web bundle or Android shell (`tests/scripts/build-web.mjs`, `android/`) | `rtk npm run build:web:check`; `android\build-apk.bat`; install on a device or the API 35 emulator and relaunch once (data must persist) |
| Online version (`online/src/auth.js`, `server/`, the `save`/`removeKey` seam in `store.js`, the `FCCloud.ready()` gate in either `page.js`) | `rtk npm run test:server` (API, 60 tests), `rtk npm run test:api` (Postman collection, 27 requests) and `rtk npm run test:online` (end-to-end on :8767); plus `rtk npm run test:unit` for the seam and the queue. A change under `webapp/` that adds a raw `localStorage` write needs an online test showing it reaches the server. A change to `fly.toml`: `rtk npm run check:fly` |
| Audit regressions: transfers, fixed costs, currency, dates, backup validation (engine) | `rtk npm run test:unit` (`audit-fixes` file) |
| Offline contract (no foreign hosts), mobile pages render | `rtk npx playwright test --project=smoke-verify` |
| Cap it, month close, onboarding income rule | `rtk npx playwright test --project=insights-rentbuy --project=auth-nav` |
| Savings plan / Home card, market data, commodities (engine) | `rtk npm run test:unit` (`savings-plan`, `market-data` files) |
| Savings target (onboarding step, Settings), Home card copy, live-chart toggle | `rtk npx playwright test --project=insights-rentbuy --project=auth-nav --project=qa-auth` |
| Insights, nudges, rent vs. buy (engine) | `rtk npm run test:unit` |
| Insights, nudges, rent vs. buy (browser) | `rtk npx playwright test --project=insights-rentbuy` |
| Mobile add + forecast | `rtk npm run test:mobile` |
| Desktop/mobile render smoke and screenshots | `rtk npm run test:visual` |
| Width and mobile overflow | `rtk npm run test:width` |
| Settings | `rtk npm run test:qa-settings` |
| Whole functional suite | `rtk npm test` |
| Everything (unit + functional) | `rtk npm run test:all` |

## When not to run Playwright

Documentation-only changes do not need runtime verification. Use link and path
checks instead:

```powershell
rtk rg "codex-map|context-scopes|codex-workflows|verification-matrix" docs/README.md
rtk rg "webapp/|tests/|docs/" docs/codex-map.md docs/context-scopes.md docs/codex-workflows.md docs/verification-matrix.md
```

Check that routing docs stay compact:

```powershell
rtk powershell -NoProfile -Command '$files="docs/codex-map.md","docs/context-scopes.md","docs/codex-workflows.md","docs/verification-matrix.md"; foreach ($f in $files) { $n=(Get-Content $f | Measure-Object -Line).Lines; "$f $n" }'
```

## Interpreting failures

- `ERR_CONNECTION_REFUSED` means the app server is down; restart it and rerun.
- A demo failure may be caused by stale `Finance-demo`; verify the sibling copy
  before editing this checkout.
- A screenshot diff or changed PNG is not proof of a logic bug. Inspect the page
  and assertions before changing source.
