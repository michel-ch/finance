# Data model

The schema follows master-spec §9. Every per-profile row lives in `localStorage` under
`fc.data.<profileId>.<table>`, JSON-encoded. The store API is `window.FCStore`.

## Tables

| Table | Purpose | Master-spec ref |
|---|---|---|
| `accounts` | Bank accounts, savings, brokerage, cash, crypto wallets | §3, §9 |
| `cards` | Debit/credit cards tied to an account | §3, §9 |
| `transactions` | All ledger entries; transfers are pairs linked by `transferPairId` | §3, §9 |
| `categories` | User's category list (seeded with 12 defaults) | §9 |
| `tags` | Free-form tags | §9 |
| `recurring` | Subscriptions and fixed expenses | §3, §9 |
| `goals` | Savings / pay-off / cap-spend / net-worth goals | §3, §9 |
| `budgets` | Monthly category envelopes | §3, §9 |
| `holdings` | Investment holdings with cost basis | §3, §9 |
| `dcaPlans` | Recurring DCA contribution plans | §3, §9 |
| `importStaging` | CSV rows pending review | §6, §9 |
| `importTemplates` | Saved bank parser column maps | §9 |
| `payslips` | One row per pay period: `{ employer, periodYm, paidOn, currency, gross, employeeContrib, netTaxable, tax, netPaid, employerContrib?, transactionId?, source: 'manual' | 'pdf' }`. Read by `FCPayroll` | — |
| `importRules` | Remembered statement annotations: `{ match, categoryId, description, tags[], hits, lastUsed }`, `match` is a merchant stem from `FCAnnotate.stem` | — |
| `priceCache` | Symbol prices keyed by `(ticker, date, provider)` | §7 |
| `fxCache` | FX rate cache | §4 |

`priceCache` and `fxCache` are scoped install-wide in the spec; the v1 store keeps them
under the profile id for simplicity. Promote them when implementing `PriceProvider`.

## Profile shape

```js
{
  id: 'p_<timestamp>',
  name: 'Alex Doe',
  email: 'alex@example.com',
  passwordHash: '<hash>',
  initials: 'AD',
  baseCurrency: 'EUR',
  activeCurrencies: ['EUR', 'USD', 'GBP'],
  createdAt: '2026-05-07T19:30:00.000Z',
  pin: null | '<hash>',
  theme: 'light' | 'dark',
  style: 'glass' | 'vault' | 'mono',   // visual style (tokens.css data-style); absent = glass
  accent: 'teal' | 'indigo' | 'amber', // Glass only; Vault and Mono carry their own accent
  density: 'comfortable' | 'compact',
  privacyDefault: false,
  idleLockMinutes: 0,
  savingsTarget: 0.2,          // share of income to keep; Home holds the user to it. Absent = 0.2
  liveCharts: false,           // opt-in TradingView chart on Investments; the only network call
  startBlurred: false,
  householdId: 'h_<timestamp>',
  onboarded: true,
}
```

## Profile: `incomeProfile`

`{ employer, grossMonthly, netMonthly, taxRate, updatedAt }`, the "usual" figures.
Written by the payslip form from the median of the last three payslips, and by
onboarding step 3 when a gross is typed. Read by the Home card ("net of a 2,400 gross")
and by nothing that changes the savings rate.

## Transaction shape

The most important shape — see master-spec §4 (multi-currency) and §9 (data model).

```js
{
  id: 't_<random>',
  profileId, householdId,
  accountId,                  // FK → accounts.id
  cardId: null | string,      // FK → cards.id
  date: '2026-05-06',
  amountOriginal: -28.40,
  currencyOriginal: 'EUR',
  amountBase: -28.40,         // converted to profile baseCurrency at txn date
  fxRateSnapshot: 1,
  categoryId: 'cat_dining',
  tags: ['paris'],
  description: 'Le Petit Cambodge',
  recurringId: null | string,
  transferPairId: null | string,
  // Legacy/display fields kept for the existing screen renderers:
  merchant, category, cat_icon, account, card, currency, currencyConverted, amount, transfer, pending,
  createdAt, updatedAt,
}
```

`transfer: true` is set by the transaction modal (both legs) and by the import commit
for rows in the Transfer category. `recompute()` and `insights.readTx` also treat
`categoryId === 'cat_transfer'` as a transfer. A `pending` row dated after today (the
simulator's planned purchase) is excluded from today's balance and consumption.

```js
```

The "legacy" fields exist because the screen components were written against the mock
data shape. They are populated by the AddTransactionModal and the seed loader, kept in
sync with the canonical fields. A future cleanup can drop them once the screen
renderers are updated.

The `account` legacy field deserves a specific note. Three write formats coexist on
disk: modal-created and post-fix imports store the account **name** in `account` and
the FK in `accountId`; pre-fix imports stored the **account id** in `account` and
omitted `accountId` entirely. `TransactionsScreen` defends against this by building
an `accountByAny` lookup keyed by both `id` and `name` and overriding `t.account` on
read so the name-based filter and row footer work uniformly. No write-time migration
is performed — only the rendered values are normalized.

Note: `account.balance`, `goal.current`, `budget.spent`, and `card.cycleSpend` are now
cache fields owned by `recompute()` (see below) — they should not be edited by hand.
Mutating them via `update(...)` works for one render cycle; the next call to recompute
will overwrite them from the source-of-truth tables.

## Public API — `FCStore`

```ts
window.FCStore = {
  profileId(): string | null,
  list(table): Row[],
  set(table, rows): void,
  get(table, id): Row | null,
  create(table, row): Row,                          // assigns id + createdAt if missing
  update(table, id, patch): Row,                    // shallow-merges, sets updatedAt
  remove(table, id): void,
  recompute(table?, id?): void,                     // re-derive cached money fields; see below
  snapshot(): { profile, exportedAt, tables },      // for Settings → Backup → Export
  restore(blob): void,
  seedDefaultCategoriesIfEmpty(): void,             // production: just the 12 categories
  seedDemoData(): void,                             // demo: full mock seed
  seedIfEmpty(): void,                              // legacy alias → seedDefaultCategoriesIfEmpty
  seedFxIfEmpty(): void,                            // seeds a 6-currency starter rate table
  getFxRate(from, to): number,                      // direct lookup → inverse → triangulate via EUR → fallback 1
  tickRecurring(): number,                          // bumps past-due nextDate forward; returns rows changed
  buildForecast({ days, accountIds, baseCurrency }): { history, projection, events }
}
```

`seedFxIfEmpty`, `tickRecurring`, and `buildForecast` are all called once per app
boot from `desktop/page.js` and `mobile/page.js`. They are idempotent and safe to
call again at any time.

## Cached fields and `recompute()`

Several rows store derived money values that look like cache entries. `recompute()` is
the single source of truth that re-derives them from the authoritative tables
(transactions + opening balances). It runs **automatically** after every mutation
on `accounts`, `transactions`, `cards`, `goals`, `budgets` — including raw `set()`
writes — and on `restore()` and `seedDemoData()`. Idempotent.

| Row.field | Derived from | Notes |
|---|---|---|
| `account.balance` | `openingBalance + Σ(t.amountOriginal)` for txs on this account | Currency stays in the account's currency |
| `goal.current` | depends on `goal.type` | save → linked account balance · pay-off → `target − owed` · cap-spend → current-month spend in linked category · net-worth → sum of all balances |
| `budget.spent` | `max(0, rawSpend − spentBaseline)` for txs in `b.month` matching `b.categoryId` | See "Budget reset" below |
| `card.cycleSpend` | `Σ |t.amountOriginal|` for current-month expenses on this card | Matches by `t.cardId` or display string |

### Scoped recompute

`recompute(changedTable?, changedId?)` accepts an optional scope hint. When the
trigger is a **self-mutation** on a single row (e.g. the user clicks Reset on one
budget, or edits one account), only that row gets re-derived; siblings keep their
existing cached values. When the trigger is a **transaction** mutation (or any call
without scope, including raw `set()` for bulk delete), the recompute fans out across
every dependent row. This is what stops "Reset Groceries" from silently shifting all
the other budget bars to their tx-derived values at the same time.

### Legacy backfill (`_recomputed` flag)

Accounts seeded with `openingBalance: balance` (which would inflate the balance on
first recompute) are detected on first run by the absence of a `_recomputed` flag and
backfilled: `openingBalance = balance − sum_of_existing_txs`, so the visible balance
is preserved. After that the flag sticks and recompute trusts `openingBalance` as
the source of truth.

### Budget reset (`spentBaseline`, `_resetSpent`)

The Budgets screen has a per-row "Reset" button. Clicking it calls
`update('budgets', id, { _resetSpent: true })`; recompute snaps that budget's
`spentBaseline` to the current `rawSpend` and clears the sentinel. The progress bar
jumps to 0, **no transactions are deleted**, and future txs in the same month/category
fill the bar back up from zero. Other budgets are unaffected because of the scoped
recompute described above.

## FCData seed

`webapp/data.js` is design-time mock data. The store exposes two seed functions, and
each build picks one:

| Function | What it seeds | Used by |
|---|---|---|
| `seedDefaultCategoriesIfEmpty()` | The 12 default categories only | **Production** build |
| `seedDemoData()` | Categories + 5 accounts + 4 cards + 13 transactions + 4 goals + 7 budgets + 5 recurring bill rules + 4 holdings; DCA plans are seeded only if `FCData.dcaPlans` exists | **Demo** build |

The legacy `seedIfEmpty()` is kept as a backwards-compatible alias to
`seedDefaultCategoriesIfEmpty()` so any caller that doesn't know about the split
gets the safe (production) behavior.

The production build's `buildLiveData` (in `desktop/page.js`) does **not** fall back
to `window.FCData` for user-data tables. The demo build's `buildLiveData` keeps the
fallback so the design preview stays populated even if the seed hasn't run yet.

You can re-seed (or wipe) per-profile data via:

- `Settings → Backup → Clear all data` (recommended) — wipes accounts/transactions/etc.,
  keeps categories and credentials.
- `Settings → User → Delete profile` — wipes everything including credentials.
- DevTools — delete `fc.data.<profileId>.*` keys directly.

## Backup / restore

`Settings → Backup → Export as JSON` calls `FCStore.snapshot()` and downloads
`finch-backup-YYYY-MM-DD.json`. The file is the entire profile + all tables, no compression,
human-readable.

`Restore from JSON` calls `FCStore.restore(blob)`, which overwrites every table for the
active profile. A page reload immediately follows so the screens pick up the new data.

There is no merge mode — restore is destructive. Guards: `restore` validates that every
table in the file is a list of objects before writing anything; Settings confirms (and
names the other profile) when the file's `profileId` is not the active one, and
downloads a copy of the current data before overwriting. The exported `profile` carries
no `passwordHash` or `pin`.

## FX rate cache (`fxCache`)

`fxCache` is a flat list of `{ from, to, rate }` entries where `rate` means
"one unit of FROM = rate units of TO". `seedFxIfEmpty()` plants six starter
rates (USD, GBP, CHF, JPY, CAD, AUD → EUR) on first boot; everything else
triangulates through EUR or inverts a reverse entry.

`getFxRate(from, to)` is the only place screens should convert currencies:

```js
const fx = window.FCStore.getFxRate(account.currency, profile.baseCurrency);
const inBase = account.balance * fx;
```

There is no `FxProvider` yet — rates are user-editable via DevTools today, and a
Settings panel for editing them is on the roadmap. Per-transaction snapshots
(`fxRateSnapshot`) come from `getFxRate` at write time in `add-transaction.jsx`.

## Forecast engine

`buildForecast({ days, accountIds, baseCurrency })` returns
`{ history: [], projection: [{ d, date, v }], events: [{ date, t, n, a }] }`.

- `projection[i]` has `d` (day offset 0..N), `date` (`YYYY-MM-DD`), `v` (running
  total in base currency).
- `events[i]` is one occurrence of a recurring rule in the window: `date`, `t`
  (`'in'` / `'out'`), `n` (rule name), `a` (signed amount in base currency).
- Start value = sum of selected accounts' balances at FX into base currency.
- Recurring rules store a positive amount plus a `direction` (`in` for income,
  otherwise an outflow). The engine signs each occurrence accordingly; rules
  with no `direction` default to an outflow.
- `history` is empty until balance snapshots exist; consumers (`ForecastChart`)
  fall back to `projection[0].v` for the band anchor and TODAY dot.
- Per-account toggles in `ForecastScreen` rebuild via `useMemo` keyed on
  `[horizon, selectedIds, baseCurrency]` — no more uniform scalar scaling.

## Recurring `tickRecurring()`

Called at boot, walks the `recurring` table and rolls each rule's `nextDate`
forward until it is in the future (daily / weekly / monthly / yearly).
`custom` and undated rules are left alone. A monthly rule keeps the day it was set on
in `dayOfMonth` (written on the first roll) so Jan 31 -> Feb 28 -> Mar 31 instead of
drifting to the 28th. Rolling stops at `endDate`; forecast and insights skip ended
rules. Rule amounts are converted to base before they become expected income or cost. Does **not** create transactions —
recurring rules in v1 are reminders + forecast inputs, not auto-postings.

## What's not implemented

- **`fxRateSnapshot` is now sourced from `getFxRate`.** That gets it off the
  hardcoded `1` constant, but the rate table itself is a manual cache, not a
  live provider. Add `FxProvider` per master-spec §4 (`frankfurter.app`) to
  refresh rates on a schedule.
- **`priceCache` is empty.** No `PriceProvider` yet. Yahoo + Stooq fallback per §7.
- **Credit-card settlement.** Cards are stored and `cycleSpend` deducts from
  net worth, but the forecast engine doesn't yet apply credit-purchase →
  settlement-date timing per master-spec §3 / §8.
- **Categorization rules.** `Settings → Recurring rules` is a placeholder. The
  rule-engine ships with bank import.
- **Recurring auto-posting.** Recurring rules are forecast inputs and reminders
  only; `tickRecurring` rolls dates forward but does not create transactions.
  Posting them to the ledger on their due date is future work.
