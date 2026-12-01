# Context scopes

Use this table to choose the minimum context for common Finch tasks. Read the
listed docs first, then inspect only the source and tests needed for that row.

| Task | Read first | Source files | Tests |
|---|---|---|---|
| Auth, signup, login, PIN, onboarding | `docs/auth.md`, `docs/architecture.md` | `webapp/auth.js`, `webapp/login.html`, `webapp/signup.html`, `webapp/pin.html`, `webapp/desktop/onboarding-flow.jsx`, `webapp/desktop/onboarding.html` | `tests/e2e/qa-auth.spec.mjs`, `tests/e2e/auth-nav.spec.mjs` |
| Store, data model, seed, restore, recompute | `docs/data-model.md`, `docs/demo-vs-production.md` | `webapp/store.js`, `webapp/data.js` | `tests/e2e/seed-verify.spec.mjs`, `tests/e2e/demo-seed.spec.mjs`, `tests/e2e/empty-prod.spec.mjs` |
| Transactions and manual add/edit | `docs/data-model.md`, `docs/components.md` | `webapp/desktop/add-transaction.jsx`, `webapp/components/transactions-screen.jsx`, `webapp/desktop/bulk-delete-tx.jsx` | `tests/e2e/crud-flows.spec.mjs`, `tests/e2e/qa-pages-1.spec.mjs`, `tests/e2e/ui-ledger.spec.mjs` |
| CSV import flow | `docs/data-model.md`, `docs/components.md` | `webapp/desktop/import-flow.jsx`, `webapp/desktop/import.html`, `webapp/components/transactions-screen.jsx` | `tests/e2e/qa-pages-3.spec.mjs`, `tests/e2e/ui-flows.spec.mjs` |
| Forecast, goals, budgets, recurring, simulator | `docs/data-model.md`, `docs/components.md` | `webapp/components/forecast-screen.jsx`, `webapp/components/goals-screen.jsx`, `webapp/components/secondary-screens.jsx`, `webapp/components/extra-screens.jsx`, `webapp/desktop/crud-modals.jsx` | `tests/e2e/qa-pages-2.spec.mjs`, `tests/e2e/ui-ledger.spec.mjs`, `tests/e2e/ui-planning.spec.mjs` |
| Accounts, cards, investments, net worth | `docs/data-model.md`, `docs/components.md` | `webapp/components/secondary-screens.jsx`, `webapp/components/extra-screens.jsx`, `webapp/desktop/holding-form.jsx`, `webapp/desktop/crud-modals.jsx` | `tests/e2e/qa-pages-1.spec.mjs`, `tests/e2e/qa-pages-3.spec.mjs`, `tests/e2e/ui-ledger.spec.mjs`, `tests/e2e/ui-planning.spec.mjs` |
| Income: payslips, gross to net | `docs/data-model.md` (`payslips`, `incomeProfile`) | `webapp/payroll.js`, `webapp/components/income-screen.jsx`, `webapp/desktop/import-flow.jsx` (payslip PDF), `webapp/components/insights-screen.jsx` (year block), `webapp/components/transactions-screen.jsx` (marker) | `tests/unit/payroll.test.mjs`, `tests/e2e/insights-rentbuy.spec.mjs` (income block), `tests/e2e/qa-pages-3.spec.mjs` (payslip PDF), `tests/e2e/fixtures/payslip.pdf` |
| Import: CSV/PDF statements, remembered annotations | `docs/components.md` (ImportScreen), `docs/data-model.md` (`importRules`) | `webapp/annotate.js`, `webapp/desktop/import-flow.jsx`, `webapp/desktop/import.html` (pdf.js tag) | `tests/unit/annotate.test.mjs`, `tests/e2e/qa-pages-3.spec.mjs` (import block), `tests/e2e/fixtures/statement.pdf` |
| Insights, nudges, savings plan, rent vs. buy | `docs/components.md`, `docs/data-model.md` | `webapp/market.js`, `webapp/insights.js`, `webapp/rentbuy.js`, `webapp/components/insights-screen.jsx`, `webapp/components/rentbuy-screen.jsx`, `webapp/components/atoms.jsx` (Nudge, SavingsPlanCard), `webapp/desktop/settings-screen.jsx` + `webapp/desktop/onboarding-flow.jsx` (savings target) | `tests/unit/market-data.test.mjs`, `tests/unit/savings-plan.test.mjs`, `tests/unit/insights-*.test.mjs`, `tests/unit/rentbuy-engine.test.mjs`, `tests/e2e/insights-rentbuy.spec.mjs`, `tests/e2e/ui-planning.spec.mjs` |
| Mobile shell and mobile screens | `docs/components.md`, `docs/architecture.md` | `webapp/mobile/page.js`, `webapp/mobile/*.html`, `webapp/components/mobile-screens.jsx` | `tests/e2e/ui-mobile.spec.mjs`, `tests/e2e/mobile-flows.spec.mjs`, `tests/e2e/visual.spec.mjs`, `tests/e2e/width-check.spec.mjs` |
| Shared atoms, tokens, accessibility, design rules | `docs/components.md` (Design system), `docs/plans/design-principles.md` | `webapp/components/atoms.jsx`, `webapp/tokens.css`, relevant screen file only | `tests/e2e/ui-system.spec.mjs`, the screen's `tests/ui-*.spec.mjs`, `tests/e2e/visual.spec.mjs`, `tests/e2e/width-check.spec.mjs` |
| Desktop page routing and shell | `docs/architecture.md`, `docs/adding-a-page.md` | `webapp/desktop/page.js`, `webapp/components/desktop-shell.jsx`, target `webapp/desktop/*.html` | `tests/e2e/auth-nav.spec.mjs`, `tests/e2e/smoke-verify.spec.mjs` |
| Settings | `docs/auth.md`, `docs/components.md` | `webapp/desktop/settings-screen.jsx`, `webapp/desktop/settings.html`, `webapp/auth.js` | `tests/e2e/qa-settings.spec.mjs`, `tests/e2e/auth-nav.spec.mjs`, `tests/e2e/ui-flows.spec.mjs` |
| Test suite maintenance | `docs/testing.md`, `docs/verification-matrix.md` | Relevant `tests/*.spec.mjs`, `tests/unit/*`, and `tests/playwright.config.mjs` | The project/spec being changed |
| Platform targets: web bundle, Android shell, visual styles | `docs/platforms.md`, `web/README.md`, `android/README.md` | `tests/scripts/build-web.mjs`, `tests/scripts/fetch-fonts.mjs`, `android/app/**`, `webapp/tokens.css`, `webapp/fonts.css` | `npm run build:web:check`; `smoke-verify`; `crud-flows` (style persistence); install the APK and relaunch |
| Docs, launcher, static server | `docs/README.md`, `docs/architecture.md`, `docs/testing.md` | `README.md`, `docs/*.md`, `start.bat`, `down.bat`, `webapp/serve.py` | Doc/link checks; no Playwright unless behavior changed |

## Scope habits

- For a one-file bug, read one doc plus that file and its focused test.
- For cross-page behavior, read `docs/architecture.md` before touching HTML.
- For money calculations, read `docs/data-model.md` before changing components.
- For mobile parity, compare against the desktop source only after reading the
  mobile row above.
- For generated or visual artifacts, inspect `docs/design/export_UI/` or screenshots only
  when the user asks about visual reference output.
