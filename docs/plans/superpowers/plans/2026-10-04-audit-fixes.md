# Audit fixes

Date: 2026-10-04. Status: done. Phase 3 item 7 went further than planned: the fonts are vendored rather than dropped. Source: four-dimension audit (engine, UI data
flow, security/offline, tests/product fit) of the same day.

## Principle

Fix in the order the audit ranked damage to the monthly savings rate. Every engine
fix lands red-first in the node:vm unit suite; every UI fix that a Playwright test
can see gets one. One commit per phase. Mirror to Finance-demo at the end.

## Phase 1: engine (store.js, insights.js, annotate.js, import commit)

1. Imported rows in the Transfer category commit with `transfer: true`; `readTx`
   and `recompute` also treat `categoryId === 'cat_transfer'` as a transfer.
2. Cap it writes `currentSpend + cap` as the budget amount; `fixable` requires a
   cap of at least 1; the Cap-it test asserts the budget is not over cap.
3. `monthlyOf` converts rule currency to base; `expectedIncome`/`recurringCost`
   use it. Rules past `endDate` are skipped by forecast, tickRecurring, insights.
4. `addMonths` keeps the anchor day: callers pass the original day of month.
5. `savingsPlan`: fixed categories (housing regex, recurring-rule categories) are
   counted at actual spend, not projected; only discretionary spend is paced.
   Uncategorized is never prescribed; when untagged spend exceeds the gap the
   prescription says to categorise instead. Positive rows in expense categories
   net against spend rather than counting as income. `incomeSource` is rendered
   under the allowance line.
6. `parseAmountToken`: dot/space grouped integers ("1.234") read as thousands;
   U+202F accepted.
7. FX: partial EUR triangulation falls back to 1:1 with the right warning;
   recompute uses base amounts for budgets/goals/cards and converts into the
   account currency for balances; net-worth goal and idle-cash nudge convert;
   cross-currency transfer leg is converted into the destination currency.
8. `goalPace` parses `targetDate` as local; `create('accounts', {openingBalance})`
   without `balance` keeps the opening balance.

## Phase 2: UI

1. Forecast: memo depends on `data`; account toggles derive from current accounts.
2. Goal top-up: hidden for linked goals (their progress is the account); unlinked
   goals keep it.
3. Rent-vs-buy goal gets `title`, `deadline`, `icon`, `status`, `contribMonthly`.
4. Simulator planned tx: account currency, Uncategorized category; recompute skips
   `pending` rows dated after today.
5. Editing a tx on an archived account keeps that account (shown disabled).
6. Home / mobile "Upcoming": next 5 by `nextDate` within 30 days, signed by direction.
7. UTC sweep: display sites use `FCStore.parseLocalDate`; default dates use
   `FCStore.ymdLocal`.
8. Placeholder charts: goal contribution history derived from transactions on the
   linked account (hidden when none); Investments/Net-worth fake curve hidden.
9. Mobile add form gets an income/expense toggle and a local date default.
10. Copy: pluralise days, floor displayed rate at 0%, last-day wording.

## Phase 3: security and privacy

1. Backup export strips `passwordHash` and `pin`.
2. Restore validates every table is an array, confirms when the file belongs to
   another profile, and exports a snapshot first.
3. pdf.js: `isEvalSupported: false`.
4. CSV export escapes formula-leading cells.
5. Holdings table honours privacy blur; import raw-cell tooltips dropped when blurred.
6. PIN: failure counter with delay; change/remove PIN asks for the current one.
7. Google Fonts: removed from the pages; the token stylesheet falls back to the
   system stack (documented). CSP deferred (Babel needs unsafe-eval; needs its own
   verification pass).

## Phase 4: tests

1. The three tests that cannot fail are made to assert or deleted.
2. `insights-rentbuy` pins the clock in `open()`.
3. The five specs on plain `@playwright/test` import the page-error guard; PAGES
   arrays gain mobile pages and `insights`/`rentbuy`.
4. New: imported-transfer exclusion; idle lock routes to pin.html.

## Phase 5: docs, demo, graph

Data model (transfer flag on import), architecture (fonts, threat model note),
components, testing counts, verification matrix. Mirror. `graphify update .`

## Deferred, with reasons

- Mobile routes for Insights/Budgets/Settings and a working mobile bell: a shell
  change, not a fix; next plan.
- CSP header and SRI: need a verification pass against Babel and TradingView.
- Budgets-vs-allowance reconciliation, Insights partial-month scaling: product
  design, not bugs; next plan.
