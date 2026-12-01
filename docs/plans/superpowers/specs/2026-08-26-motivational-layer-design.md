# Motivational layer across all screens - design (Increment C)

Date: 2026-08-26
Status: approved, ready to implement
Depends on: Increment B (`FCInsights`), Increment A (`FCRentBuy.futureValue`)

## Goal

Carry the Insights page's voice and mechanics to the rest of the app: every money
screen should tell the user where they stand, what a behaviour costs or earns over
time, and what would change if they adjusted it. Blunt on bad news, warm on wins,
always with the number attached.

## Approach

All logic lives in `webapp/insights.js` (`window.FCInsights`), extended with per-domain
helpers. Screens call the engine and render; they do not compute money math inline.
This keeps one voice, one set of unit tests, and no duplicated pace/ETA arithmetic
across a dozen JSX files.

One new presentational atom carries the visual language.

## Engine additions (`FCInsights`)

```
goalPace(goal, opts)        -> { perMonth, monthsLeft, etaLabel, onTrack, shortfall }
budgetPace(budget, opts)    -> { dayOfMonth, expected, actual, burnRate, projected,
                                 verdict: 'ahead' | 'on-track' | 'over' }
recurringCost(rows, opts)   -> { perMonth, perYear, futureValue5y, biggest }
netWorthMomentum(opts)      -> { upMonths, bestMonth, changeThisMonth }
savingsMomentum(opts)       -> { current, previous, direction, bestRate }
nudge(screenId, ctx)        -> { tone, title, detail, action } | null
```

`nudge()` is the single prioritized message a screen shows at the top. It picks the
most actionable fact available for that screen and returns null when there is nothing
honest to say - screens must render nothing rather than filler.

Rules the helpers obey (inherited from Increment B, non-negotiable):

- Every transaction goes through `readTx`: dual-shape tolerant, `t.transfer` for
  transfers, `currencyConverted` trusted when present.
- Budget cap is `amount` (legacy mirror `budget`); goal progress is `current`.
- A budget with `spentBaseline` set was reset by the user and is not a win.
- Below two months of history, comparative helpers return null instead of a number
  computed against a one-week baseline.

## UI atom

`FC.Nudge({ tone, title, detail, action })` in `atoms.jsx`.

- tones: `good` (positive border/tint), `warn` (amber), `bad` (negative), `neutral`
- renders nothing when `title` is falsy, so a screen can pass `nudge()` straight through
- fully fluid: wraps at narrow widths, no fixed pixel widths

## Per-screen treatment

| Screen | What gets added |
|---|---|
| Home | Month pulse (savings rate + direction vs last month) and the single top nudge |
| Goals | Pace and ETA per goal, off-track flagged, "what would get you there sooner" |
| Budgets | Pace vs day-of-month, burn-rate projection, hard-cap warning before the breach |
| Net Worth | Up-month streak, best month marker, change this month |
| Investments | Contribution impact over 5 years via `FCRentBuy.futureValue` |
| Accounts | Idle-cash nudge: cash beyond the emergency buffer, and what investing it earns |
| Cards | Cycle spend vs the same day last cycle |
| Recurring | Total subscription load per month/year and compounded over 5 years |
| Transactions | Uncategorized-count nudge (bad data undermines every other number) |
| Forecast | Lowest projected point framed as a risk or an all-clear |
| Import | Post-import summary nudge: how many rows now categorized |
| Rent vs. buy | Already carries its verdict; unchanged |

Deliberately skipped: Settings, Profiles, Onboarding. They are configuration surfaces;
a motivational nudge there is noise, not motivation. Stated here so the omission is a
decision rather than an oversight.

## Testing

- Unit tests per helper in `tests/unit/insights-engine.test.mjs`, fixtures mixing both
  transaction shapes, pinned clock.
- Boundary tests: no history, one month of history, a reset budget, a fully funded
  goal, a goal with zero pace (must not divide by zero or report Infinity months).
- All touched pages stay in `smoke-verify`'s `PAGES`; the suite must stay green.
- Visual check at 1440 and 390 on the changed screens.

## Risks

- This touches nearly every component file. Each screen change must be additive: no
  restructuring of existing layout, no changes to existing data flow.
- `nudge()` returning a wrong-but-confident number is worse than saying nothing. Every
  helper returns null rather than guessing when inputs are insufficient.
