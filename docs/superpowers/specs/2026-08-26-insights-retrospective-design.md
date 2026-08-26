# Insights / spending retrospective - design (Increment B)

Date: 2026-08-26
Status: approved, ready to implement
Depends on: Increment A (`FCRentBuy.futureValue`)

## Goal

A desktop screen that answers "where did I mess up this month?" bluntly, quantifies what
the leak costs over time, ties it to a real goal, and closes on progress so it motivates
rather than punishes.

## Data-model facts (verified against code, 2026-08-26)

The README `erDiagram` is wrong in three places. Code wins (AGENTS.md); README gets fixed
in the same change.

| README says | Code actually uses | Evidence |
|---|---|---|
| `transactions.transferId` | **`t.transfer`** (boolean) | `store.js` recompute, `data.js` t7/t8 |
| `budgets.cap` | **`amount`** (legacy mirror `budget`) | `crud-modals.jsx` BudgetFormModal |
| `goals.saved` | **`current`** | `store.js` recompute goal progress |

**Transactions are dual-shape and this is deliberate.** Seed/demo rows carry `category`
(a name), `account` (a name), `amount`, and a precomputed `currencyConverted`. Rows from
the CRUD modals carry `categoryId`, `accountId`, `amountOriginal`. `crud-modals.jsx`
writes both and comments them "legacy mirrors for screens using old shape". `store.js`
absorbs this with `txAccountAmount` / `txMatchesAccount`.

Consequence: grouping by `categoryId` alone - which is what `recompute` does for budgets -
returns **zero rows for demo data**. Any insights code that ignores this renders an empty
screen on the demo twin.

## Normalization contract

One private helper in `insights.js`, applied at the single point of entry:

```
readTx(t, ctx) -> { ym, amountBase, categoryId, isTransfer, isPending }

  ym         : t.date.slice(0,7)                    (local string, no UTC parse)
  amountBase : t.currencyConverted if present (already base),
               else txAmount(t) * FCStore.getFxRate(t.currency || base, base)
  txAmount   : t.amountOriginal ?? t.amount ?? 0    (mirrors store.js txAccountAmount)
  categoryId : t.categoryId
               ?? id of the categories row whose name === t.category
               ?? '__uncategorized'
  isTransfer : !!t.transfer
  isPending  : !!t.pending
```

Kept private rather than extracted to a shared `normalize.js`: exporting it would mean
refactoring `store.js`, the one file every page loads, for no benefit to this feature.
The duplication is noted in a comment on both sides.

Decisions: transfers excluded everywhere. Inflows (`amountBase > 0`) excluded from spend
aggregates. Pending transactions **included** (they are real money already committed),
flagged in the UI.

## Engine API

```
FCInsights.buildInsights({ baseCurrency, months = 3, tables }) -> {
  monthsOfHistory,     // drives the empty state
  topExpenses,         // top 5 single outflows this month
  categoryLeaks,       // [{ categoryId, name, current, baseline, deltaAbs, deltaPct }]
  leakProjection,      // [{ categoryId, perYear, futureValue5y }]
  goalImpact,          // { goalId, name, monthsSaved } | null
  savingsRate,         // [{ ym, rate }] trailing series
  underBudgetStreak,   // { months, eligible } | null
  noSpendDays
}
```

`tables` is an optional injection point defaulting to `FCStore.list`, so the `node:vm`
harness can drive the engine from fixtures without standing up a store. One line, large
testability win.

Baseline = trailing `months` full months, **current month excluded**, so a partial month
never drags the average down.

## Screen sections (fixed order)

1. **"Where did I f*** up?"** - top 5 single outflows, then category spend vs baseline
   sorted by absolute overspend, each row showing delta in money and percent.
2. **What it actually costs you** - each leak's monthly delta through
   `FCRentBuy.futureValue`: per-year and 5-year-at-6% figures.
3. **Goal impact** - nearest off-track goal, recomputed ETA if half the top leak is
   redirected.
4. **Streaks and wins** - savings-rate trend, under-budget streak, no-spend days.

Section 4 is last on purpose: the screen opens blunt and closes on progress.

Blunt copy is intentional and confirmed by the user; this is a single-user local app.

## Streak caveat (why savings rate is primary)

Budgets are per-month rows, so an under-budget streak only spans months that have budget
rows - for most users, one. Worse, `spentBaseline` / `_resetSpent` let the user zero a
budget without deleting transactions, so "under budget" can mean "hit Reset".

Therefore: **savings rate by month is the primary streak** (computable from transactions
alone for any user with history). The under-budget streak is secondary, shown only when
3+ consecutive months have budget rows, with reset months excluded rather than counted
as wins.

## Empty states

Below two full months of history, sections 1-3's comparison content is replaced by a
"come back after a few weeks" card. Showing deltas against a one-week baseline produces
garbage percentages and would discredit the screen on first run.

## Files

| File | Purpose |
|---|---|
| `webapp/insights.js` | `window.FCInsights` |
| `webapp/components/insights-screen.jsx` | `FC.InsightsScreen` |
| `webapp/desktop/insights.html` | route shell |
| `tests/unit/insights-engine.test.mjs` | fixtures for BOTH tx shapes |

Nav entry uses the existing `zap` icon (no new icon needed; `atoms.jsx` already has
`zap`, `sliders`, `sparkles`, `alert`).

## Test plan

Unit fixtures must cover, at minimum:

- a legacy row (`category: 'Dining'`, `amount`, `currencyConverted`) and a modern row
  (`categoryId`, `amountOriginal`) landing in the **same** category bucket
- `transfer: true` rows excluded (regression: the original design filtered `transferId`,
  which matches nothing, so a 500 transfer would have topped "biggest expenses")
- FX conversion when `currencyConverted` is absent
- baseline excludes the current month
- `monthsOfHistory < 2` returns the empty-state shape
- a reset budget month not counting toward the streak

Render coverage: `insights` added to `PAGES` in `smoke-verify.spec.mjs`, plus a
`insights-rentbuy` Playwright project.
