# Roadmap

What ships in v1, what doesn't, and the open questions inherited from
`master-spec.md` §29.

## Shipped in v1

### Accounts & sessions
- Email + password signup and login (local-only, casual privacy).
- Optional 4-digit PIN gate.
- Two parallel builds: production (empty signup) and demo (mock-seeded signup) that
  share the same source tree and run side by side on different ports.

### Pages & shell
- 14 desktop pages: home, accounts, cards, transactions, forecast, simulator, goals,
  budgets, recurring, investments, networth, import, onboarding, settings.
- 7 mobile pages with a real bottom-tab shell, FAB, and a working mobile add-transaction form.
- Sidebar nav for all 12 sections + bottom Settings cog.
- No 1320px width cap — `<main>` fills the available column on any monitor width.
- Empty states on Goals, Investments, Net Worth, Recurring, Cards, Forecast, Simulator
  (master-spec §22 partial coverage).

### Data entry & editing
- Add / edit transaction modal with currency override, transfer pairing, recurring-rule
  creation. Header button + Cmd/Ctrl+N + transaction-row click all open it.
- 5 CRUD modals (account / card / goal / budget / recurring) + holding form.
- **Bulk delete transactions** modal — filter by date range, account, category, currency,
  tag, amount range, type (expense/income/transfer/pending). Live preview shows matched
  count + first 5 example rows; two-click confirm when deleting all.
- **Select all + Delete** in the Transactions filter bar / selection bar — picks every
  row in the current filter and deletes via `FCStore.remove` so the new recompute step
  cascades correctly.
- **Holding delete** works for both id-based rows and legacy id-less seed rows
  (modal falls back to ticker-matching).
- 3-step CSV import flow with column mapping, duplicate detection, staging review, commit.
  Auto-detects the field separator (`,` / `;` / `\t` / `|`) and headerless files (toggle
  to override). Two columns can map to *Description* and are concatenated, so French bank
  exports with split debit/credit labels parse correctly. Step 3 is a spreadsheet view:
  the visible CSV columns sit on the left (ignored columns hidden by default with a
  "Show N ignored cols" toggle), and four accent-bordered columns are appended for
  editing — Description (text input), Category (dropdown), Tags (multi-value chip input
  with `<datalist>` autocomplete from existing transactions' tags + the `tags` table),
  and the parsed Amount. Opening / closing balance summary rows are detected via column-
  count outlier and surfaced in a banner above the table instead of being imported as
  transactions. New tags are persisted to the `tags` table on commit. A bulk
  "Tag selected" input applies a tag to every selected row at once. Description is split
  into two columns — the bank's original is read-only, the custom description is editable
  with a ↺ revert button when it diverges. **Category auto-suggestion** prefills the
  dropdown when a row's normalized description stem (or a tag the user just added) matches
  a previously-categorized transaction; suggested cells are accent-bordered with a ✨
  glyph and clear on manual override. **Inflow / outflow / net banner** shows the
  period (start-of-month → last date) plus totals across the staging rows, excluding
  the Transfer category, and recomputes live as rows are re-categorized. **Default
  account** picker at the top of step 3 — every committed row writes both `accountId`
  and `account` (name) so the Transactions screen's name-based filter sees imported rows.
- 4-step onboarding wired to `FCAuth` + `FCStore` (base currency, active currencies,
  savings target, first account).

### Motivation layer
- **Savings target** (`profile.savingsTarget`, default 20%) set in onboarding step 3 or
  Settings. `FCInsights.savingsPlan` turns it into a spend allowance paced by day of
  month; `FC.SavingsPlanCard` is the first card on Home (desktop and mobile). When behind,
  it names one discretionary category and the cap that closes the gap, or says plainly
  when no single cut can. **Cap it** writes that cap as this month's budget in one click.
- **Month close**: the first five days of a month open with last month's result on the
  card and in the bell ("September closed at 23%. Target met."); mid-month the bell only
  speaks when the plan is behind pace.
- **Income up front**: onboarding step 3 also asks what comes in and on which day, and
  writes a monthly income rule so the plan runs on rules from day one.
- **Insights screen**: biggest expenses, category leaks vs a trailing baseline, what the
  habit compounds to, goal impact, wins last.
- **Nudges** on every money screen via `FC.ScreenNudge`. Home's nudge is silent by design;
  the plan card owns that story.
- **Rent vs. buy** simulator (generic + France 2026 presets) with a provenance card for
  its market assumptions.
- **Market data** (`market.js`): dated, sourced constants for mortgage rates, return
  outlooks, French rent/house-price prints and raw-material spots. Offline by design;
  `AS_OF` is bumped by hand and the UI warns after six months.

### Investments
- Holdings list with **Avg buy** column + delta % under current price.
- **Current price** field on the holding form (previously holdings were valued at cost, so
  P/L was always zero). Raw-material tickers (XAU, XAG, BRENT, WTI and aliases) prefill
  price, currency and name from the dated spots in `market.js`; `priceAsOf` is stamped.
- **Live TradingView chart** with a ticker search, behind Settings -> Live market charts
  (default off). The one sanctioned network exception; nothing loads while it is off.
- **Export holdings as CSV** — Ticker / Name / Quantity / Currency / Avg buy / Price /
  Cost basis / Value / Unrealized P/L / P/L %.

### Net worth
- Allocation treemap derived from real account balances (top 5 + percentages).
- Liabilities panel sums credit-card cycle balances; "no active credit-card balance" row
  when zero.
- **Export PNG** — real PNG via `<canvas>.toBlob()` at 2× retina, with `var(--…)` colors
  resolved before rasterizing.

### Budgets
- Month navigation: ← / → arrows actually change month; "X days remaining" derived from
  the live calendar.
- **Per-row Reset button** — non-destructive: snaps `spentBaseline` to current spend so
  the bar drops to 0 without touching any transactions. Future txs in the same
  month/category fill it back up from zero.

### Data integrity
- **`FCStore.recompute()`** — single source of truth that re-derives `account.balance`,
  `goal.current`, `budget.spent`, and `card.cycleSpend` from the transactions table.
  Auto-fires after every cache-affecting mutation (including raw `set()` writes used by
  bulk delete). Idempotent. Legacy seeded balances are detected and back-filled via the
  `_recomputed` flag so visible values are preserved on first run.
- **Scoped recompute** — when the trigger is a self-mutation on a single row
  (`update('budgets', id, …)`), only that row gets re-derived; siblings keep their
  cached values. Tx mutations still cascade across every dependent row.
- **Transaction account normalization** — `TransactionsScreen` builds an `accountByAny`
  lookup keyed by both `id` and `name` and overrides each transaction's `account`
  display field on render, so the name-based Account filter recognizes rows from any
  of the three historical write formats (modal, modern import, legacy import that
  stored an id in the `account` slot). Read-side only; no data migration.
- **`FCStore.tickRecurring()`** — boot-time pass that rolls every recurring rule's
  `nextDate` forward until it is in the future (daily / weekly / monthly / yearly).
  Idempotent; safe to call again. Does not create transactions.

### Currency
- **`FCStore.getFxRate(from, to)`** — single point of truth for currency conversion.
  Direct lookup → inverse → triangulation via EUR → fallback `1`. All screens use it
  in place of the previously-hardcoded `0.92` / `1.17` constants. `add-transaction.jsx`
  also uses it for `fxRateSnapshot` at write time.
- **`FCStore.seedFxIfEmpty()`** — seeds USD / GBP / CHF / JPY / CAD / AUD → EUR on
  first boot. Editable via DevTools; a Settings UI is on the deferred list.

### Forecasting
- **`FCStore.buildForecast({ days, accountIds, baseCurrency })`** — Layer 1
  deterministic engine. Returns a daily projection in base currency, with each
  recurring rule applied as an outflow on its occurrence date. Per-account toggles
  in the Forecast screen rebuild via this engine on change.

### Auth & security
- **SHA-256 password / PIN hashing** with dual-verify migration: legacy djb2 hashes
  are detected on login and rewritten in place on success. `signup` / `login` /
  `setPin` / `verifyPin` are all Promise-returning.
- **Idle auto-lock** is fully wired. `desktop/page.js` watches input events and
  tracks `lastActivityAt`; on `visibilitychange` it also locks if a tab has been
  hidden longer than the timeout (background `setTimeout` doesn't fire reliably).
- **Net worth** = `Σ(account.balance · fx) + Σ(holding.qty · price · fx) - Σ(credit_card.cycleSpend · fx)`.
  All terms converted to base currency via `getFxRate`. Computed in `buildLiveData`
  for both shells.

### Import polish
- CSV import auto-detects DMY vs MDY date order from the date column (any
  first-segment > 12 proves DMY; any second-segment > 12 proves MDY). Default
  remains DMY for ambiguous EU bank exports.
- **Remembered annotations** (`importRules`, `annotate.js`): annotate a merchant once
  (category, custom description, tags) and every later statement, CSV or PDF, arrives
  labelled. Rules beat the history-based suggestion; Forget on the source step.
- **PDF statements**: text PDFs are read with pdf.js and parsed by baseline and column
  into rows that go straight to review. Scanned PDFs are reported as unreadable.

### Settings
- All 9 sections: User, Currencies, Categories, Import templates, Recurring rules, Backup,
  Appearance, Privacy, About.
- Backup → Export JSON / Restore JSON / **Clear all data** (wipes user-data tables, keeps
  credentials + categories).
- **Currency-in-use warning** when removing a currency tied to one or more accounts.
- **Idle auto-lock** — see Auth & security above. The Settings input is the same
  `idleLockMinutes` profile field; the watcher lives in `desktop/page.js`.

### UX polish
- Privacy blur (header eye + Cmd/Ctrl+B), persists per profile.
- Theme + accent (teal / indigo / amber) persist per profile.
- Keyboard shortcuts: Cmd/Ctrl + N / K / B / , / 1..9 (visible badge hints removed).
- Local-first persistence via `localStorage`, namespaced per profile.
- Dev server (`webapp/serve.py`) sends `Cache-Control: no-store`, so JSX edits show up on
  a normal refresh — no Ctrl+Shift+R needed.
- **Notification bell** in the header — click opens a popover listing bills due in the
  next 7 days, over-cap budgets, off-track / slipping goals, pending transactions, and
  overdrawn accounts. Each item navigates to its source page. Red dot only when at
  least one item is active.
- **No more page-level width caps on full-screen pages.** The Import screen previously
  capped its inner container at 1100px and Settings at 880px, leaving the right half of
  wide monitors empty. Both caps are gone, so the Import spreadsheet (8+ columns) and
  Settings forms now span the available column. Modals, the auth pages (login / signup /
  PIN), and the multi-step Onboarding flow keep their narrow widths intentionally.

### Design handoff, phase 2: Transactions and the Edit sheet (2026-10-31)
- Transactions: 36px search capped at 360px, accounts as pills, `--accent-soft`
  selection bar, 8×16 day headers, 84px date column, amounts 13/600 coloured only for
  income. Edit sheet: 560px, −/+ segmented + 48px display amount + native currency
  select, two-column Date / Account / Merchant / Card grid, category chips in the
  category's own colour, similar-seller banner, checkbox Transfer / Repeats, Delete at
  the footer's left when editing (a transfer takes its paired leg). Every tested control
  kept its name; the mobile Add form is untouched.

### Design system pass (2026-11-08)
- The 20 rules the user set (filler badges, redundant labels, italics, mono, a design
  system, the real product, the main feature, spacing, specific headlines, the CTA, one
  accent, icons, embellishments, nested radii, contrast, headline wrapping, optical
  alignment, tabular nums, loading states, useful motion), applied as system + layouts.
- `tokens.css`: every text token and a new set of status inks (`--positive-ink` etc.)
  clear 4.5:1 on bg/surface/sunken in all six style x theme pairs; tabular figures on
  `body`; Vault amounts no longer in mono; `--sp-5`, `--fs-hero/h3/label/caption`,
  `--fw-*`, `--z-*`, nested radii (`--r-card-in-N`), `--shadow-fab`; `.fc-eyebrow`,
  `.fc-dot`, `.fc-seg`, `.fc-spinner`, `.fc-skeleton`, `.fc-flash`, `.fc-rise`,
  toasts; button disabled/busy/pressed states; sentence-case pills.
- `atoms.jsx`: `Icon` honours `style` (the previous-month chevron never rotated) and
  gains ten icons; `MoneyDisplay` reads the type tokens, uses inks and flashes on
  change; `StatusPill` dot instead of glyphs; neutral `Avatar`; `Nudge` without the side
  stripe; new `Spinner`, `Skeleton`, `EmptyState`, `Segmented`, `Toasts`.
- Screens (five parallel agents, one `ui-*` Playwright project each): Home hero and
  KPI strip, quiet transaction rows and a More actions menu, Budgets remaining + per
  day, Forecast 2:1 with Lowest point first, Goals status once, Insights hero + Cap it,
  a real Investments allocation bar, Income and Rent vs. buy heroes, one primary per
  screen, `EmptyState` everywhere, early theme in `<head>`, boot skeletons, single
  submit on every form, build-true login/signup copy, sync banner states.
- Bugs fixed on the way: mobile net-worth arrow always green, dead mobile forecast
  horizons, "Last saved saved", wrong "Last 7 days" / "Next 5 days" labels, double
  submits, a header popover trapped by `backdrop-filter`, a dark flash for light-theme
  users, export file names a day early before 02:00, false frankfurter.app copy.
- Next: `docs/plans/design-principles.md` (proposal, five open decisions) and a
  `ui-slop` spec that enforces it.

### Design handoff, phase 2: Home (2026-10-31)
- Home follows the handoff's order: nudge, savings plan, net worth + forecast, then a
  three-card row (Upcoming bills · Recent activity · Goals & budgets), then Accounts.
  `SavingsPlanCard` is the handoff's "Flow" card: eyebrow with month and status pill,
  target caption, 44px hero rate, a 28px spent / projected / saved bar with a target
  line, four figures, same sentences and the same Cap / Change-target actions. Goals
  render as rows (name, 72px bar, status pill) with up to three budget strips under
  them. Space Grotesk and JetBrains Mono are now self-hosted for Vault
  (`tests/scripts/fetch-fonts.mjs`). Not built: the two Home heatmaps and the bar chart from
  `screens.md`; they are new features (monthly aggregation by category across years),
  not a restyle, and belong to their own step.

### Design handoff, phase 1: tokens and platform targets (2026-10-31)
- `webapp/tokens.css` carries the handoff's three styles (Glass default, Vault, Mono) x
  light/dark, keyed by `data-style`, mapped onto the existing token names with the
  handoff's names as aliases; Settings -> Appearance gains a Style picker; page wrappers
  paint `--frame-bg`. Tertiary text darkened per theme to clear 4.5:1 (the handoff's
  values did not). Per-screen refinement from `screens.md` is phase 2.
- `web/` and `android/` are packaging targets for the one `webapp/` source:
  `npm run build:web` writes a fully offline bundle (React, ReactDOM, pdf.js vendored)
  and mirrors it into the Android assets; `android/` is a Gradle/Kotlin WebView shell
  (`WebViewAssetLoader`) that builds to `FN-<version>-debug.apk`. See `docs/platforms.md`.

### Import matches an existing row (2026-10-29)
- A transaction added by hand ahead of the statement rarely carries the bank's exact
  title, so the Import flow now matches staging rows to the ledger on date + exact
  amount only (not wording). A matched row is flagged, selected by default, and on
  commit renames the existing transaction to the bank's wording — never a second row,
  so the amount is neither doubled nor removed; category, account and date stay as
  filed. Untick it, or Exclude duplicates, to leave the existing row alone.

### Apply to similar transactions (2026-10-29)
- `FCAnnotate.similarTransactions`: the same merchant-stem match the Import flow uses
  for `importRules`, applied to the ledger instead of a staging row. Editing an existing
  transaction and picking a category shows "apply this category to N other transactions
  from the same seller" when others share its stem; ticking it updates only those rows'
  category on save (never amount, date, account or tags, never a new row). `annotate.js`
  is now loaded on every desktop page, not just Import, for this. Two-word stems favor
  precision over recall by design — a bank's inconsistent truncation of the same
  merchant is a known miss, not a bug; two different merchants never merge.

### Navigation speed (2026-10-11)
- Measured in `docs/audits/perf-audit-2026-10-11.md`: a warm sidebar click spent 1.1 to 1.5 s in
  Babel. Now: JSX compiled offline into committed `webapp/build/` (one compile step, no
  bundler), each page loads only its own screen file, production React, Transactions
  paged at 200 rows, server revalidates instead of `no-store`.

### Income model (2026-10-11)
- `payslips` table and `FCPayroll`: gross, employee contributions, taxable net, tax at
  source, net paid; a missing field is derived. Income screen with the waterfall, the
  comparison to the usual payslip, whether the bank saw it, a twelve-month table and
  the calendar-year block (gross earned, net kept, saved per the bank). Payslip PDFs
  import from the Import page; Transactions marks the row a payslip landed as; Insights
  shows "What you earned"; onboarding takes an optional gross. The savings rate is
  untouched: payslips are context on top of net-received income.
  Plan: `docs/plans/superpowers/plans/2026-10-11-income-model.md`.

### Audit fixes (2026-10-04)
- Engine: imported transfers flagged and excluded; fixed costs counted, not projected;
  Uncategorized never prescribed; refunds net against spend; rule currency and
  `endDate` honoured; `addMonths` anchored on the original day; recompute converts
  per currency; partial FX triangulation no longer silently treats a currency as EUR.
- UI: forecast refreshes on save; linked goals get "Move money to it" instead of a
  top-up that was overwritten; rent-vs-buy goal renders; simulator planned purchase in
  the account's currency and off today's balance; archived account kept on edit;
  upcoming bills filtered and sorted; local dates everywhere; placeholder charts
  labelled as illustrative; mobile income toggle.
- Security: fonts self-hosted; backup strips secrets and restore validates and
  confirms; pdf.js without eval; CSV formula escaping; blur on holdings; PIN attempt
  throttle and re-auth on change.
- Tests: network egress guard and mobile pages in `smoke-verify`; page-error guard on
  every spec; three tests that could not fail now can; clock pinned for the plan
  fixtures. Plan: `docs/plans/superpowers/plans/2026-10-04-audit-fixes.md`.

### Tests
- Unit layer (`npm run test:unit`): store engine, market data, annotation rules,
  savings plan, audit regressions — no browser or server.
- Consolidated Playwright config (one project per spec): `auth-nav`, `qa-auth`,
  `qa-pages-1/2/3`, `qa-settings`, `crud-flows`, `smoke-verify`, `seed-verify`,
  `demo-seed`, `empty-prod`, `width-check`, `mobile-flows`. `qa-pages-*` fail on any
  uncaught page error.
- ~269 functional tests + 150 unit tests. CI in
  `.github/workflows/test.yml`.

## Deferred — known gaps

These are the items the verification agents flagged but didn't ship in this iteration.
None are blockers for using the app.

### Functional

- **Account detail view** (master-spec §18.3). Today the Accounts list shows cards;
  clicking opens the edit form. The detail view with balance chart, linked-cards
  section, transactions tab, and monthly stats has not been built.
- **ETF benchmark comparison** (§18.10). The disabled "Choose benchmark" card was
  removed in the 2026-11 design pass (the allocation bar took its place). A comparison
  needs a price *history*, which neither the checked-in spots in `market.js` nor the
  opt-in TradingView iframe expose to the app.
- **Recurring "skip next occurrence"** (§18.6). The `canSkip` flag exists; the
  per-rule "skip just next" inline action does not.
- **Budgets drill-down** (§18.7). Tapping a category opens the edit modal instead of
  showing the contributing transactions.
- **Onboarding finish prompt** (§18.1). The "Add a recurring expense to unlock
  forecasting →" prompt at the bottom of the home dashboard after first onboarding is
  not surfaced.
- **Right-click context menus** (§24). Transaction rows don't have a context menu yet.
- ~~**Toast system** (§22).~~ Done 2026-11: `FC.Toasts` confirms every save event,
  bottom centre (above the tab bar on mobile).
- **"View as table" chart fallback** (§21, §26). Charts have no non-chart fallback.
- ~~**Empty states for Transactions / Budgets list** (§22).~~ Done 2026-11 with
  `FC.EmptyState`.
- **Header search.** The shell's search box keeps a query no screen reads; wiring it
  means Transactions reading e.g. `?q=` on load.

### Architectural

- **`FxProvider`**. `getFxRate` reads from a manual `fxCache` table. The next step is
  a refresh routine that pulls from `frankfurter.app` per spec §4 and stamps the
  table on a schedule.
- **Settings UI for FX rates**. Today the rate table is only editable via DevTools.
- **`PriceProvider`**. No live prices yet. `yahoo-finance2` primary + Stooq fallback
  per spec §7.
- **Credit-card settlement timing**. Cards are stored and `cycleSpend` deducts from
  net worth, but the forecast engine doesn't yet apply purchase → settlement-date
  timing per spec §3 / §8.
- **Layer 2 / Layer 3 forecasting**. Layer 1 (deterministic, per-account, recurring-
  rule driven) ships. Layer 2 variance bands and Layer 3 goal pressure-test
  suggestions are still stubbed.
- **Recurring income** vs expenses. The form only accepts positive amounts and the
  engine treats every occurrence as an outflow. Add an income type chip on the
  recurring form so salary / dividends can be modeled.
- **Forecast event markers on chart**. The events panel in the right rail lists
  every occurrence; the matching glyphs on the chart line itself still expect the
  old `p.event` shape. Joining `projection` to `events` by date would fix it.
- **OCR import adapter**. Architecture supports it (everything goes through
  `ImportStaging`), but no OCR provider is wired.

### Polish

- A few `formatMoney(.+, 'EUR')` call sites still hard-code EUR instead of the entity's
  currency. Search `webapp/components/` to clean up.
- `MoneyDisplay` doesn't yet expose the spec'd `showCode` prop.
- Settings uses native `confirm()` / `prompt()` for destructive actions and PIN entry,
  and so do the Goals suggestions and the Simulator buttons; a custom modal would be
  nicer (Income's inline delete confirm is the pattern).
- Raw hex left in components: `CardChip` / `CreditCardTile` (`extra-screens.jsx`),
  `Treemap`'s `#fff` (`secondary-screens.jsx`, needs an on-fill token), and the
  chrome-only `PhoneFrame` / `MobileAddSheet` / `Field` in `mobile-screens.jsx`.
- Dead code: `ImportScreen` and `OnboardingScreen` in `extra-screens.jsx` (overridden
  by the `desktop/` flow files) and the chrome-only mobile components above.
- The mobile pages lift `.fc-toasts` above the tab bar with a page `<style>` rule; a
  `--toast-bottom` token would be cleaner.
- The Simulator's `ForecastMini` is still a drawn shape, not the real projection.

## Open questions from `master-spec.md` §29

These are the explicit "don't silently choose" decisions. None blocks shipping v1; all
should be resolved before the relevant feature lands.

| # | Question | Default in this build |
|---|---|---|
| 1 | Default categories? | 12-category seed on every new profile (production); the seed is the only auto-data on signup. Full mock data only seeds in the **demo build** |
| 2 | Historical FX backfill on first import — eager or lazy? | Lazy (per-tx snapshot via `getFxRate` at write time) |
| 3 | PIN scope — casual privacy or full encryption-at-rest? | **Casual privacy.** SHA-256 hashing of passwords + PINs; data at rest is not encrypted |
| 4 | OCR target — local Tesseract or cloud? | Deferred; not yet wired |
| 5 | FX provider — abstract from day one? | Yes — `FCStore.getFxRate` is the call site; reads from `fxCache`. Live provider pending |
| 6 | Crypto support in v1? | Schema supports it; no provider |
| 7 | Yahoo Finance failure tolerance | Deferred until provider lands |
| 8 | Mobile — Electron-only or Tauri/RN companion? | Web-first (no Electron); mobile responsive in-browser |
| 9 | Brand mark / logo | Single-glyph "ƒ" in a square; no formal mark |
| 10 | Accent color final pick | Teal default; indigo + amber available |
| 11 | Empty-state illustration style | Abstract (no mascots) |
| 12 | Chart library | Hand-rolled SVG (no Chart.js / Recharts yet) |
| 13 | Custom display font for hero numbers | Yes — self-hosted `Newsreader` / `Inter Tight` / `Geist` (`webapp/fonts/`) |

## Migration notes

When the deferred items land, watch for these:

- Adding `FxProvider` changes `fxCache` from a manually-seeded table to a
  scheduled-refresh table. Existing rows can stay as-is — the provider just
  overwrites them on its first run. Transactions written before this change carry
  whatever rate `getFxRate` returned at write time, which is closer to correct than
  the old hardcoded `1` but still snapshot-of-cache.
- Promoting `priceCache` and `fxCache` from per-profile to install-wide is a
  localStorage key rename, not a schema change.
- Multi-profile UI (profile picker) requires only Settings additions and a switcher;
  the schema is already namespaced by `profileId`.
- Existing profiles still carry djb2 password / PIN hashes; the first successful
  login or PIN unlock after the SHA-256 migration rewrites the hash in place. No
  user action required.
