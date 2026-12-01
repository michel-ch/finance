# Components

The component library follows master-spec §19. Atoms live in
`webapp/components/atoms.jsx`; screens are split across the other files in
`webapp/components/`; modals and overrides are in `webapp/desktop/*.jsx`.

All components register on `window.FC.*` rather than via JS modules. This is a
consequence of compiling each file to a plain script — there are no imports. To use a component,
read it off `window.FC` at call time.

```js
const { MoneyDisplay, Sparkline, Icon } = window.FC;
```

## Atoms — `components/atoms.jsx`

| Atom | Purpose | Notable props |
|---|---|---|
| `formatMoney(amount, currency, opts?)` | Currency-aware formatter (function, not component) | `signed`, `decimals` |
| `MoneyDisplay` | Single source of truth for monetary values. Always tabular numerals; honors blur in both single-currency and dual-currency render paths | `amount`, `currency`, `originalAmount`, `originalCurrency`, `size`, `colorize`, `signed`, `blurred`, `display` |
| `Sparkline` | Tiny trend SVG | `values`, `width`, `height`, `color`, `blurred` |
| `StatusPill` | Goal status (on-track / slipping / off-track / pending / forecast). Sentence case, a 6px dot and the ink colour; no glyphs | `status`, `label` |
| `ProgressRing` | Circular progress indicator | `value` (0..1), `size` |
| `Icon` | Outlined Lucide-style icons, one stroke weight, sizes 12/14/16/20/24 only. Names: home, wallet, list, trend, target, pie, repeat, chart, coins, settings, eye, eye-off, plus, search, filter, chevron, chevron-left, chevron-down, arrow, arrow-up, arrow-down, arrow-up-right, bell, calendar, clock, inbox, scissors, file, refresh, flag, more, sparkles, sun, moon, check, alert, lock, info, upload, user, credit-card, sim, grid, sliders, play, star, coffee, car, bag, zap, drop, box, trash, shield, x. `style` is passed to the `<svg>` (so `rotate(...)` works) | `name`, `size`, `color`, `strokeWidth`, `style` |
| `Avatar` | Initials in a circle. Neutral (sunken fill) unless `color` is given: the accent belongs to each screen's primary action | `initials`, `size`, `color` |
| `Nudge` | Motivational callout: tinted card at `--r-card`, 16px tone icon, no side stripe. Renders nothing when handed a falsy nudge, so screens can pass an engine result straight through. The action button reads `nudge.actionLabel`, else "Open" plus the screen's sidebar label | `nudge` (`{tone, title, detail, action, actionLabel}`), `onNav`, `style` |
| `Spinner` | Inline busy indicator (`.fc-spinner`, `role="status"`) | `size`, `label` |
| `Skeleton` | Placeholder block while data loads (`.fc-skeleton`) | `width`, `height`, `radius`, `style` |
| `EmptyState` | Line icon, title, one sentence, one action. Replaces emoji empty states. `data-testid="empty-state"` | `icon`, `title`, `detail`, `action` (`{label, onClick}`), `style` |
| `Segmented` | Segmented control (`.fc-seg`); the selected item has `aria-pressed="true"` | `options` (`[{value,label}]`), `value`, `onChange`, `label` |
| `Toasts` | One-line save confirmations, portaled to `document.body`. Listens to every `fc:*-saved` event (and `fc:holdings-changed`) with a default message per table, and to `fc:toast`; `event.detail.message` overrides the default. Identical messages within 1.5s collapse. Mounted once per shell. `data-testid="toast"` | — |
| `upcomingBills(bills, limit, days)` | Helper, not a component: recurring rules due within `days`, soonest first. Home and mobile "Upcoming" use it; income rules render positive | — |
| `ScreenNudge` | Asks `FCInsights.nudge(id, ctx)` for this screen's single most actionable message and renders it. One line per screen | `id`, `data`, `onNav`, `style` |
| `SavingsPlanCard` | The lead card on Home, laid out per the design handoff's "Flow" card: eyebrow `SAVINGS PLAN · <month>` with an on-track / slipping / off-track `StatusPill`, a right caption `Target 20% · €640` (plus the streak), the projected rate as the 56px hero figure beside the sentence (36px when `compact`; `data-testid="savings-rate"`), a 28px bar showing spent, projected spend and saved as shares of income with a 2px target line and a pace tick, four figures (Income / Projected spend / Saved / Gap or Room left), the allowance-source caption, then the actions. Status reads from the pill, not a colored edge. Calls `FCInsights.savingsPlan` with `data.profile.savingsTarget` and says, in the Insights voice, the projected rate, the target, the gap in currency and the one cut that fixes it. When that cut can close the gap, a **Cap it** button writes this month's budget for the category at the whole-month cap (`prescription.monthCap`, spent so far plus what may still be spent; `fc:budget-saved`). The allowance line names where the income figure comes from (monthly rule, 3-month median, this month's ledger) and the card flags uncategorized spend before trusting the cut. Days 1-5 of a month lead with last month's result (`data-testid="month-close"`). Spend bar with a pace tick; one-line scoreboard. `data-testid="savings-plan"` | `data`, `blurred`, `onNav`, `compact`, `style` |

### `MoneyDisplay` rules

- Always uses `font-variant-numeric: tabular-nums` so columns align.
- When `originalCurrency` is set and differs from `currency`, renders both: original on
  top, base-currency conversion below as `≈ €X.XX`.
- When `blurred` is true, replaces the value with `••••` of comparable visual width.
  Both single-currency and dual-currency branches honor this (fixed in this build).
- `size` accepts `hero | display | h1 | h2 | body | small | micro`. `hero` and `display`
  clamp down on narrow screens; the rest read the `--fs-*` tokens.
- `colorize` uses the ink tokens (`--positive-ink`, `--negative-ink`), which clear 4.5:1 as text.
- A value that changes while on screen flashes once (`.fc-flash`), so a save is visible
  where it landed. The first render does not flash.

## Design system (2026-11)

`webapp/tokens.css` is the vocabulary; components use it instead of literals.
`tests/e2e/ui-system.spec.mjs` guards the parts a screen cannot opt out of.

- **Contrast.** Every text token and every status ink clears WCAG AA (4.5:1) on `--bg`,
  `--surface` and `--surface-sunken` in all six style x theme pairs. Status colours as
  text use `--positive-ink / --negative-ink / --warning-ink / --info-ink / --accent-ink`;
  the plain `--positive` etc. are fills and strokes.
- **Numbers.** `font-variant-numeric: tabular-nums` is on `body` and inherited by form
  controls, so every figure lines up. Vault no longer sets amounts in mono. Mono
  (`.fc-code`) is for machine text only: IBANs, tickers, raw bank lines, file names.
- **Type.** `--fs-hero 56 / display 48 / h1 28 / h2 20 / h3 16 / body 15 / label 14 /
  small 13 / caption 12 / micro 11`, `--fw-*`. Headings wrap with `text-wrap: balance`,
  paragraphs with `pretty`. Small uppercase labels use `.fc-eyebrow`. `.fc-pill` is
  sentence case. No italics for emphasis.
- **Spacing.** `--sp-1..16` (4..64, now including `--sp-5` 20). Page sections 24 apart,
  sibling cards 16.
- **Radii.** A rounded element nested inside another uses the outer radius minus the
  padding between them: `--r-card-in-4 / -in-12 / -in-16`, `--r-btn-in-4`.
- **Accent.** One accent per style, for the screen's primary action and the current
  selection. Not for decoration, avatars or scrollbars.
- **Buttons.** One `.fc-btn-primary` per screen region. `:disabled` and
  `[aria-busy="true"]` dim and block the button; a pressed button scales to 0.98.
- **Loading and feedback.** `Spinner`, `Skeleton`, `EmptyState`, `Toasts`, `.fc-flash`,
  `.fc-rise`. All animation stops under `prefers-reduced-motion`.
- **Rows.** Account and category are secondary text with a 6px `.fc-dot` in the type
  colour, not filled badges.

## Screens

Each screen is a function component on `window.FC.<Name>Screen`. They all accept
roughly the same shape:

```js
function HomeScreen({ blurred, density, displayFont, data, onNav }) { ... }
```

| Screen | File | Master-spec ref |
|---|---|---|
| `HomeScreen` | `home-screen.jsx` | §18.2 |
| `AccountsScreen` | `secondary-screens.jsx` | §18.3 |
| `TransactionsScreen` | `transactions-screen.jsx` | §18.4 |
| `ImportScreen` | `extra-screens.jsx`, overridden by `desktop/import-flow.jsx` | §18.5 |
| `RecurringScreen` | `secondary-screens.jsx` | §18.6 |
| `BudgetsScreen` | `secondary-screens.jsx` | §18.7 |
| `GoalsScreen` | `goals-screen.jsx` | §18.8 |
| `ForecastScreen` | `forecast-screen.jsx` | §18.9 |
| `InvestmentsScreen` | `secondary-screens.jsx` | §18.10 |
| `NetWorthScreen` | `secondary-screens.jsx` | §18.11 |
| `IncomeScreen` | `components/income-screen.jsx` | Latest payslip waterfall (gross -> contributions -> taxable -> tax -> net paid) with the one-line comparison to the usual payslip and whether the bank saw it; twelve-month table; a `YearBlock` per calendar year (also rendered on Insights as "What you earned"); `PayslipForm` for manual entry. `data-testid`: `payslip-waterfall`, `payslip-compare`, `payslip-table`, `payslip-form`, `income-year-YYYY` |
| `SettingsScreen` | `desktop/settings-screen.jsx` | §18.12, plus Savings target and Live market charts sections. Appearance has a **Style** picker (Glass / Vault / Mono) that sets `data-style` on `<html>` and persists as `profile.style`; both shells' `loadOpts` restore it (glass when absent) |
| `OnboardingScreen` | `extra-screens.jsx`, overridden by `desktop/onboarding-flow.jsx` | §18.1 |
| `CardsScreen` | `extra-screens.jsx` | §18.3 (cards subsection) |
| `SimulatorScreen` | `extra-screens.jsx` | §18.9 ("Can I afford this?") |
| `RentBuyScreen` | `rentbuy-screen.jsx` | post-v1 (rent vs. buy simulation) |
| `InsightsScreen` | `insights-screen.jsx` | post-v1 (spending retrospective) |
| `ProfilePickerScreen` | `extra-screens.jsx` | §5 (deferred UX) |

### The "override" pattern

Some screens were stubbed in the original `extra-screens.jsx`. Functional implementations
land via files in `webapp/desktop/`:

- `onboarding-flow.jsx` overrides `FC.OnboardingScreen` to wire the 4 steps (base currency, active currencies, savings target + optional monthly income and payday, first account) to `FCAuth`
  and `FCStore`. An income typed on step 3 becomes a monthly `direction: 'in'` recurring rule on the new account at Finish.
- `import-flow.jsx` overrides `FC.ImportScreen` to implement the real CSV and PDF pipeline.
  A PDF that reads as a payslip (bulletin de paie, net à payer) is parsed by `FCPayroll`
  and saved to `payslips` instead of staging; a second copy of the same period and net
  is refused.
  A PDF statement is read with pdf.js (loaded on `import.html` only) and parsed by
  `FCAnnotate` into date / description / amount rows that skip the column map. Every
  staging row passes through the remembered annotations (`importRules`) first; the review
  step has a **Remember** checkbox per row (ticked by itself when the user edits a row no
  rule covers), rule-filled rows carry a marker, and the source step lists the rules with
  a Forget button.
  The parser auto-detects the field separator (`,` / `;` / `\t` / `|`) and whether the
  first row is a header (heuristic: a row is a header iff none of its cells parses as a
  date — toggle exposed in step 2). Step 2 uses content-based field inference for
  headerless files; mapping two columns to *Description* concatenates them so a French
  bank's split debit/credit labels merge into one. Step 3 renders a spreadsheet view of
  the parsed rows. Behavior:
  - **A row that matches an existing transaction renames it, never duplicates it.**
    `buildStaging` keys the ledger on date + exact amount only — not wording — because a
    transaction added by hand ahead of the statement rarely carries the bank's title.
    A match is flagged (warning row tint, `DUP` badge, `matchedTxId` on the staging row)
    and selected by default; on commit it becomes
    `FCStore.update(matchedTxId, {description, merchant, descriptionOriginal})` and no
    create, so the amount is neither doubled nor removed and category, account, date and
    tags stay exactly as filed. Untick the row, or **Exclude duplicates**, to leave the
    existing transaction alone entirely.
  - **Balance rows are skipped.** `detectSkipRows` flags rows whose column count is < 70%
    of the modal — typically the opening / closing balance summary lines bank exports
    bookend their CSV with. The captured open/close numbers surface in a banner above
    the table so the user still sees them; they are *not* imported as transactions.
  - **Ignored columns are hidden.** Columns mapped to `ignore` in step 2 are dropped from
    the table by default ("Show N ignored cols" toggle in the action bar restores them).
    Each visible header shows the column name + its mapped purpose underneath in accent.
  - **Two description columns side by side**: a read-only **Description** column shows
    the bank's original (concatenated from every CSV column mapped to *description*),
    and an editable **Custom description** column carries the value that actually gets
    persisted. Each staging row stores both `description` (editable, defaults to the
    original) and `descriptionOriginal` (read-only reference). When the two diverge a
    small ↺ button appears next to the input to restore the original.
  - **Per-row editing** in accent-bordered columns: **Custom description** (text input),
    **Category** (single-value dropdown — kept as a select because it's the field budgets
    aggregate by), and **Tags** (multi-value chip input via the `TagInput` component —
    Enter or comma commits, Backspace on empty input removes the last chip). A shared
    `<datalist>` provides type-ahead autocomplete from existing transactions' tags +
    the `tags` table; new tags are written into `tags` on commit so they show up next time.
  - **Default account picker.** A required select at the top of step 3 — every committed
    row writes both `accountId` (FK) and `account` (display name resolved from
    `accounts[].name`) so the Transactions screen's name-based filter recognizes
    imported rows. Initialized from any row that already carries an `accountId` (CSV
    column mapped to *Account*), otherwise the first non-archived account. Per-row
    overrides are intentionally not exposed here — uncommon need, and the existing
    Edit Transaction modal handles single-row reassignment after commit.
  - **Inflow / outflow / net banner.** Above the bulk-action bar, a card shows the
    period (start-of-month of the earliest date → latest date seen, including the
    skipped balance rows) plus live **Inflow** / **Outflow** / **Net** totals computed
    across the staging rows. The Transfer category is excluded — internal account moves
    aren't real income or expense — and a counter on the right shows how many transfer
    rows were dropped from the sum. The totals recompute as the user re-categorizes
    rows, so flagging a row as Transfer immediately removes it from the totals.
  - **Category auto-suggestion.** `buildCategoryIndex(existingTx)` builds two maps from
    already-categorized transactions: `byDesc` (normalized description stem → most-common
    `categoryId`) and `byTag` (tag → most-common `categoryId`). The `descKey` helper
    normalizes a description by stripping the bank's `CB` prefix, embedded dates,
    `*` separators, and extra whitespace, so `CB MP*CARREFOUR 22/04/26` and
    `CB MP*CARREFOUR 30/04/26` both reduce to `mp carrefour`. `buildStaging` looks the
    new row's stem up and prefills `categoryId` when it matches; the dropdown gets an
    accent border and a ✨ glyph next to it. The `TagInput` `onChange` does the same
    lookup against `byTag` whenever the user adds a tag — if the row still carries a
    suggestion (or is uncategorized), the dropdown updates. Manually picking a category
    or running the bulk *Categorize selected* clears the suggestion flag.
  - **Bulk-tag selected** input next to the bulk-categorize selector — type a tag and
    press Enter to add it to every selected row.
  - The raw CSV row is carried on each staging entry as `_raw` so the spreadsheet always
    reflects the original file.

The override is just `FC.X = function ...` evaluated **after** the original. Order of
script tags in the HTML matters.

### `LiveChartCard` (Investments, opt-in)

Defined in `secondary-screens.jsx`, rendered under the benchmark card only when
`data.profile.liveCharts` is true (Settings -> Live market charts, default off). It is the
single sanctioned network exception: it injects `https://s3.tradingview.com/tv.js` on
mount and builds a `TradingView.widget` for the symbol in its search bar. The first
holding seeds the symbol through `FC.toTvSymbol` (`VWCE.DE` -> `XETR:VWCE`, `XAU` ->
`TVC:GOLD`). With the flag off it returns `null` and no script tag exists. A load failure
shows an inline "did not load" note rather than an error; the rest of the screen does
not depend on it.

## Modals — `webapp/desktop/`

| Modal | Trigger event | File |
|---|---|---|
| `AddTransactionModal` | `fc:add-transaction` (with optional `{detail:{id}}`) | `add-transaction.jsx` |
| `AccountFormModal` | `fc:edit-account` | `crud-modals.jsx` |
| `CardFormModal` | `fc:edit-card` | `crud-modals.jsx` |
| `GoalFormModal` | `fc:edit-goal` | `crud-modals.jsx` |
| `BudgetFormModal` | `fc:edit-budget` | `crud-modals.jsx` |
| `RecurringFormModal` | `fc:edit-recurring` | `crud-modals.jsx` |
| `HoldingFormModal` | `fc:edit-holding` | `holding-form.jsx` |
| `BulkDeleteTxModal` | `fc:bulk-delete-tx` | `bulk-delete-tx.jsx` |

All eight are mounted globally in `desktop/page.js` so they're available from any page.
They listen for their event, prefill on edit (when `detail.id` is set), and dispatch a
matching `fc:<table>-saved` event on submit so `page.js` can refresh `liveData`.

### `BulkDeleteTxModal`

Triggered from the Transactions header "Delete by filter" button. Filters available:
date from / date to, account, category, currency, tag-contains, min/max amount, and
type chips (expense / income / transfer / pending). Live preview shows the matched
count and first 5 example rows before commit. Deleting all transactions or running with
no filters set requires a two-click confirm.

The Card / Goal / Budget / Recurring modals re-read `accounts` and `categories` from
`FCStore` each time they open (in a `useEffect` keyed on `ev.open`) — so creating an
account and immediately opening the Card modal shows the new account in the dropdown
without a page reload.

### `AddTransactionModal` — layout (design handoff, phase 2)

560px dialog. Row 1 is a −/+ segmented control (`aria-pressed`, expense in text,
income in `--positive`), the amount at 48px in the display face, and a native currency
`<select>` of the profile's active currencies. Then a two-column grid: Date, Account,
Merchant, Card (Card only when the account has cards; Merchant spans both columns
otherwise). Category chips: Recent first, then all; a selected chip takes the category's
own colour as a soft wash plus ink (`catChipStyle`), the accent only when a category has
no colour. The similar-seller checkbox is an `--accent-soft` banner. Transfer and
Repeats are real checkboxes whose whole label is the hit target. Footer: **Delete** at
the left when editing (confirm; a transfer takes its paired leg), Cancel, Save.

### `AddTransactionModal` — apply to similar transactions

Editing an existing row (not a new one) captures its bank text once, at open
(`descriptionOriginal` -> `merchant` -> `description`, never the form fields, which the
user may go on to change). If a category is picked and `FCAnnotate.similarTransactions`
finds other ledger rows sharing that merchant's two-word stem, a checkbox appears —
"Also apply this category to N other transactions from the same seller" — live-counted
as the category or the row changes. Ticking it and saving updates every match's
`categoryId`/`category`/`cat_icon` only; amount, date, account and tags are untouched,
and nothing is created. The stem match is deliberately precision-first: it misses a
merchant a bank truncates inconsistently ("PAYPAL *CARREFOUR" vs "*CARREFOU") but never
merges two different merchants, which matters more once the action is a bulk write.

### `HoldingFormModal`

Triggered from the Investments page (header "Add holding" or click any ticker row to
edit). Fields: ticker / name / currency / quantity / avg cost / current price / linked
account. Current price is what the holding is valued at; blank means "at cost" (0 P/L).
When the ticker resolves through `FCMarket.commodity()` (XAU, GOLD, BRENT...) the price,
currency and name are prefilled into empty fields only, the source is shown as the hint,
and `priceAsOf` is stamped on save. The
Delete button works for both id-based rows and legacy seed rows missing an `id` —
the latter fall back to ticker matching, so existing demo profiles can delete
holdings without re-seeding.

### `HomeScreen`

Since the 2026-11 design pass the `SavingsPlanCard` is the single hero: first and full
width. Under it a KPI strip (`data-testid="home-kpis"`) holds two equal tiles, **Net
worth** and **Lowest point · 30-day forecast**, each an `.fc-eyebrow`, an h2
`MoneyDisplay` and one plain line. With fewer than two history points the net-worth tile
says "No history yet" and draws no delta, sparkline or date axis. The `ScreenNudge`
follows the strip. No hero gradient, no live clock. Page gap 24, card gap 16, no row
dividers in the short lists. Then a three-card row (`repeat(auto-fit, minmax(280px, 1fr))`) of
**Upcoming bills · Next 30 days** (`FC.upcomingBills`), **Recent transactions · Latest N**
(newest first; rows that only carry ids show their category and account names) and
**Goals & budgets** (`GoalRow`: tile, name, `current of target`, 72px progress bar colored
by status, `StatusPill`; then up to three `BudgetStrip`s: name, `spent / cap`, 6px bar,
negative when over, click goes to Budgets), then the Accounts row. Rows are 13/500
names over 12px captions, 30px tiles with the control radius. Section titles and
"View all" actions are unchanged. The handoff's two heatmaps and bar chart are not
built yet; see the roadmap.

### `TransactionsScreen`

Reads `data.transactions` and `data.accounts` and applies a read-side **account
normalization** before filtering or rendering. Three historical write formats coexist:

| Origin | `accountId` | `account` |
|---|---|---|
| Modal-created | id | name |
| Modern import (post-fix) | id | name |
| Legacy import (pre-fix) | *missing* | id (string that happens to look like an account id) |

The screen builds a single `accountByAny` map keyed by **both** `id` and `name`, then
resolves each row in priority order:

```js
const acct = (t.accountId && accountByAny[t.accountId])
          || (t.account   && accountByAny[t.account]);
if (acct?.name && t.account !== acct.name) override t.account = acct.name;
```

So the `Account` filter (which compares `t.account === filterAccount` against names from
`data.accounts.map(a => a.name)`) and the row footer (`{tx.account}`) work for all three
shapes — including the legacy-import case where neither field originally held the name.
No data is rewritten on disk; this is purely a defensive normalization on each render.

The same normalization pass attaches `accountType` (checking/savings/brokerage) to each
row. Since the 2026-11 design pass the row carries no badges: account and category are
caption-size secondary text, each behind a 6px `.fc-dot`, and the account type colours
only the dot (info / positive / warning, accent for any other type). There is no
Transfer pill; a transfer's category text reads "Transfer". Category emoji stay (user
data).

Design handoff, phase 2: the search field is 36px tall and capped at 360px; accounts
filter as pills (`All accounts` + one per account, `--accent-soft` when on) while
Category, Date and Currency stay dropdown chips; the selection bar is an `--accent-soft`
wash with a hairline, not an accent border; day headers are 8×16 on the sunken surface;
the row grid gives the date 84px; amounts are 13/600, coloured only when they are
income (spend stays in text-1; the sign carries the meaning), with the original
currency underneath on converted rows.

The screen has no Add button of its own (the shell header's "Add transaction" is the one
entry point). **Export CSV** and **Delete by filter** live in a ghost "More actions" menu
(`Icon "more"`), portaled to `document.body` like `FilterChip` and closed by Escape or an
outside click; a menu action runs after the menu closes, because a download link clicked
inside the still-running portal click never downloads. Export file names use
`FCStore.ymdLocal`, not `toISOString()`, so a night export carries the right date.

**Export CSV** downloads the currently filtered rows
(`txs`, after search/account/category/currency/date filters) as a CSV — date,
description, category, account, amount, currency, tags — for use in a spreadsheet or
another finance app. Mirrors `exportHoldings()` in `secondary-screens.jsx`, including its
formula-injection guard on cell values. This is the generic-interchange direction;
Settings -> Backup's JSON export/restore remains the Finch-to-Finch round trip, and CSV
import (above) is the reverse of this, for bringing data in from another app.

### Other screens after the 2026-11 design pass

Each screen leads with the one figure it is about; `tests/ui-*.spec.mjs` pin these.

- **Budgets.** The big figure is "X remaining" for the month (or "over budget"), with
  "Y per day for N days" (N counts today). One primary **Add budget** (`fc:edit-budget`)
  replaces "Edit budgets". "Hard cap" is a neutral `pending` pill. An empty month is an
  `EmptyState` with an action.
- **Forecast.** Chart and rail split 2:1 and wrap when narrow; **Lowest point** is the
  first and widest tile, at display size. The horizon picker is `Segmented`. Copy says
  "Projection" and "Likely range", not "Layer 1/2". The primary is a link,
  **Simulate a purchase** -> `simulator.html`; the old inline toggle is a secondary
  **Preview on chart**.
- **Goals.** Status shows once (the ring plus one pill); bar and pace box are neutral.
  Headlines are specific ("3 months late at €100/month"). Empty state: **New goal**.
- **Insights.** One hero figure, the top discretionary overspend, with a
  **Cap {category} at X this month** button that writes the month's budget the same way
  `SavingsPlanCard`'s Cap it does (`fc:budget-saved`).
- **Investments.** `AllocationBar` (in `secondary-screens.jsx`): a share bar built from
  the holdings with a tabular legend; tickers in `.fc-code`. It replaces the drawn chart
  and the disabled "Choose benchmark" card. `FakeChart` stays for Net Worth only.
- **Income.** The latest payslip's net paid is the hero figure, the waterfall below.
  Delete asks inline ("Delete payslip" / "Keep it"), never through `window.confirm`.
- **Rent vs. buy.** The gap between the two paths is the hero; the two net worths sit
  smaller. The preset tabs are `Segmented`.
- **Settings.** One primary button. Style, Theme, Accent and Density are `Segmented`; the
  accent picker is hidden under Vault and Mono (fixed accents). Categories' button reads
  **Add category**. The save line shows nothing until a change, then "Saved at HH:MM".
- **Import.** A PDF is read once with a spinner and "Reading page N of M"; Commit goes
  busy and commits once; raw bank lines and file names use `.fc-code`.
- **Modals.** Saves disable their button with `aria-busy` while working, so a double
  click saves once; an X close icon, `aria-label` titles, eyebrows and inks; save events
  carry `detail.message` (e.g. "Transaction added") for `FC.Toasts`. A write the
  store refuses (storage full) releases the button and says `FC.SAVE_FAILED`: the
  CRUD modals run their writes through `ev.write(fn)`, which does both.
- **Login / sign-up.** Buttons go busy ("Signing in…", "Creating account…"). The
  storage claim and the password `minlength` come from `FCAuth.copy`, so the offline and
  online builds each say what is true for them.

## Per-row controls on list screens

| Screen | Inline action |
|---|---|
| `TransactionsScreen` | "Select all (N)" button in the filter bar; selection bar Delete now actually removes via `FCStore.remove` and dispatches `fc:tx-saved`. |
| `BudgetsScreen` | Per-row "Reset" button. Confirms, then sets `_resetSpent: true` via `update`; recompute snaps `spentBaseline` to current `rawSpend` so the bar drops to 0. Click is `e.stopPropagation()`'d so the row's edit-modal doesn't also open. Disabled when `b.spent === 0`. |
| `InvestmentsScreen` | Click any ticker row → opens `HoldingFormModal` with Delete. |

### Opening a modal

From any screen:

```js
// New
window.dispatchEvent(new CustomEvent('fc:edit-goal'));

// Edit
window.dispatchEvent(new CustomEvent('fc:edit-goal', { detail: { id: goal.id } }));
```

## Desktop shell — `webapp/components/desktop-shell.jsx`

The header bell is a working notifications popover (no longer a static red dot).
Items are derived from the store on every render of the shell:

| Source | Item |
|---|---|
| `recurring.nextDate` ≤ 7 days from today | "{name} due — {date} · {amount}" |
| `budget.spent > budget.amount` | "{cat} over cap — {spent}/{cap}" |
| `goal.status` ∈ {`off-track`, `slipping`} | "{title} — Off track / Slipping" |
| Any tx with `pending: true` | "N pending transactions" |
| `account.balance < 0` (non-archived) | "{name} overdrawn — {balance}" |

Each item is clickable and navigates to its source page (`onNav('budgets')`, etc.).
The red dot only renders when `notifications.length > 0`. The popover and its
`position: fixed; inset: 0` click-outside backdrop are portaled to `document.body` and
positioned from the bell, so no filtered ancestor can trap them.

Since the 2026-11 design pass the header has no backdrop blur, "Add transaction" is a
secondary button (the accent belongs to each screen's own primary), the icon-only
buttons carry `aria-label`s, nav icons are 16px, and the brand block no longer prints a
hard-coded "Personal · EUR". `desktop/page.js` mounts `<FC.Toasts />` once per page. The
header search box is not wired to any screen yet (see the roadmap).

Every desktop page loads `auth.js` in `<head>`, so `FCAuth` sets `data-theme`,
`data-style` and `data-accent` on `<html>` before the first paint (no hard-coded
`data-theme` in the HTML any more). Each page also carries a plain-HTML boot skeleton,
`.fc-boot`, as a sibling *after* `#root`, hidden by `#root:not(:empty)~.fc-boot` in the
page's inline `<style>`. It is a sibling, not a child, because about 30 specs treat
"`#root` has children" as "React rendered".

`buildNotifications()` is colocated at the bottom of the same file — adding a new
notification source is a single `items.push(...)` call.

## Mobile shell — `webapp/mobile/page.js`

Self-contained — does not pull `desktop/page.js`. Renders:

- A top bar with title + privacy-blur eye + theme toggle.
- The active mobile screen (uses the inner `Mobile*` components from
  `mobile-screens.jsx`, **without** the demo phone frame).
- A bottom tab bar pinned with `position: fixed` (Home / Activity / Forecast /
  Goals / More) at `zIndex: 40`. Each `Mobile*` screen reserves a 96 px bottom
  safe area on its outer container so list items don't disappear underneath.
- A FAB bottom-right with `position: fixed` and `zIndex: 50` so it sits above
  the tab bar; it links to `add.html`. Its shadow is `var(--shadow-fab)`.
- `<FC.Toasts />`, mounted once; the five tabbed pages lift `.fc-toasts` above the tab
  bar with a page-level `<style>` rule.
- `auth.js` in `<head>` (theme before first paint) and a plain-HTML boot skeleton
  inside `#root` (five elements, so smoke-verify's >20-node check still means real
  content). With no saved theme, `page.js` defaults by style: Glass light, Vault and
  Mono dark.
- The `add` route renders only `MobileAddForm` — no top bar, no tab bar, no FAB —
  so the full-page form has the viewport to itself.

Cross-page nav uses real URLs (`home.html`, `transactions.html`, ...) so back/forward
work and the auth guard re-runs on each navigation.

## What's missing from §19

The audit (`tests/`) flagged these as not yet extracted into shared atoms:

- `CategoryChip` — category labels are inlined as plain text in some screens.
- ~~`SegmentedControl`~~ — done as `FC.Segmented` (2026-11); horizon pickers, the
  account filter, Settings appearance and the mobile Expense/Income switch use it.
- ~~`EmptyState`~~ — done as `FC.EmptyState` (2026-11); list screens use it with an action.
- `KeyValueGrid` — detail screens hand-roll `display: grid` rows.
- `Sheet` — for filters / multi-select; not yet implemented.
- A shared `Modal` / `BottomSheet` — each modal redefines its own backdrop wrapper.

These are tracked in `plans/roadmap.md`.
