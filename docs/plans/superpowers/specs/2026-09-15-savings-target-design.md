# Savings target: hold the user to a number

**Goal.** The app exists to make the user save. The behaviour it changes is one
thing: hit a savings rate every month. Everything else on Home is context.

**Intervention.** Confront, then prescribe. Mid-month, behind pace, the card
says the rate, the target, the gap in currency, and one concrete cut with a
computed cap. No feelings, no levels, no confetti.

## Decisions

| Question | Decision | Why |
|---|---|---|
| Where the target comes from | `profile.savingsTarget`, set once (onboarding step 3, Settings). Default 20% when absent. | Explicit and stable; the app can hold them to it. A derived target moves under the user and is easy to argue with. |
| Placement | First card on Home, desktop and mobile. | First thing seen every open. Insights keeps the deep retrospective. |
| What to cut | App picks the biggest discretionary category over its own trailing pace. | Zero setup. Housing/bills by name regex and any category tied to a recurring rule are never prescribed. |
| Rate vs allowance | Framed as a spend allowance, not a rate-so-far. | Before payday the rate is undefined; the allowance is not. |

## Engine: `FCInsights.savingsPlan({ target, now, bills })`

- **Expected income** = recurring `direction:'in'` rules, monthly-normalized;
  else median of the last 3 months with income; else `null` (card shows
  "Nothing to measure yet"). If the ledger already shows more income this
  month than expected, the ledger wins.
- **Allowance** = income x (1 - target). **Pace allowance** = allowance x
  day / daysInMonth. **Status** = spend vs pace allowance with a 2% tolerance:
  `ahead | onPace | behind`.
- **Prescription** (only when behind): rank discretionary categories by
  `current - baseline x day/daysInMonth`; pick the top. `cap` = what it would
  still spend at its current pace minus the projected month-end overshoot.
  `cap < 0` means one cut cannot fix it: report `shortBy` and name the second
  category instead of inventing a cap.
- **Scoreboard**: consecutive past months at or above target, or last month's
  miss in points. One line.

## UI

`FC.SavingsPlanCard` (atoms.jsx). Insights voice:
"Saving 9% this month. You said 20%. 310 EUR behind pace with 16 days left.
Hold Dining under 45 EUR for the rest of the month and you make it."
Spend bar with a pace tick. Button: "See where it went" (Insights) when
behind, else "Change target" (Settings). `nudge('home')` returns null so the
savings fact is said once.

## Tests

Unit (`savings-plan.test.mjs`, pinned clock): income fallback order, pace at
day 1 / 10 / last, on-pace and ahead, prescription pick and cap, fixed-category
exclusion by regex and by rule, unfixable gap, streak and break. E2E: card copy
when behind and unfixable, target persists from Settings to Home, onboarding
writes the default, empty profile gets the empty state.
