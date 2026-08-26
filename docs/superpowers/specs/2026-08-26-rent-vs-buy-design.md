# Rent vs Buy - design (Increment A)

Date: 2026-08-26
Source spec: `rent-vs-buy-simulation-spec.md` v1.0 (generic model + Annex A, France 2026)
Status: approved, ready to implement

## Goal

A desktop screen that compares "buy with a mortgage" against "rent and invest the
difference" over a chosen horizon, with a France preset carrying real 2026 fees and
taxes. Pure what-if: it reads a few values from the user's Finch data to prefill, and
writes back only when the user asks for a goal.

## Non-goals

- Mobile screens (a link from mobile More only; real mobile pages are deferred).
- Feeding the buy scenario into `buildForecast`. Out of scope for A.
- Any of the Annex A.8 exclusions (PTZ, DMTO rebates, IFI, courtier, mainlevee).

## Files

| File | Purpose |
|---|---|
| `webapp/rentbuy.js` | `window.FCRentBuy` - pure math, no localStorage, no React |
| `webapp/components/rentbuy-screen.jsx` | `FC.RentBuyScreen` |
| `webapp/desktop/rentbuy.html` | route shell, `window.FC_ACTIVE='rentbuy'` |
| `tests/unit/rentbuy-engine.test.mjs` | unit tests (spec section 11 is the oracle) |

`rentbuy.js` is a separate file rather than an addition to `store.js` because
`store.js` is already 534 lines and is loaded by every page, while this math is needed
by exactly two screens.

## Engine API

```
FCRentBuy.simulate(inputs) -> {
  monthlyPayment,          // annuity M
  buy:  [{ year, netWorth }],
  rent: [{ year, netWorth }],
  delta,                   // buy - rent at horizon
  verdict,                 // 'buy' | 'rent' | 'even'
  band,                    // the "roughly even" half-width actually used
  upfront,                 // buyer cash at t=0 (seeds the renter portfolio)
  breakdown                // named cost lines for the UI
}

FCRentBuy.futureValue(monthlyContribution, annualRate, years) -> number
FCRentBuy.PRESETS = { generic, france }
```

`futureValue` lives here (not in `insights.js`) so the compounding math has exactly one
implementation; Increment B consumes it.

## Model

Implements spec sections 3-6 as written: annuity payment with the `r = 0` branch,
geometric monthly factors `(1+g)^(1/12)` for home value and rent, monthly loop, yearly
snapshots, buy net worth = liquidation value.

Three deliberate deviations from the spec, each commented in the source:

1. **Investment compounding.** Default to the exact-annual form
   `r_m = (1 + r_i)^(1/12) - 1` (spec section 7's alternative) rather than `r_i / 12`,
   which overstates the effective annual return. `inputs.nominalMonthly = true`
   restores the spec's widget behaviour. Section 11 does not pin this, so both pass.

2. **Mortgage payment stops on payoff.** Spec section 9 uses
   `payNow = (k <= N) ? M : 0` and flags it as a widget simplification. We gate on
   `balance > 0`, which is what section 11 check 3 actually asserts.

3. **Verdict band scales.** Spec section 6 hardcodes +/-5,000 currency units, which was
   chosen against a 350,000 price. At a 90,000 price that band is a 6% swing reported as
   "even". We use `BAND = max(EVEN_BAND_ABS, EVEN_BAND_PCT * max(|buyNW|, |rentNW|))`
   with `EVEN_BAND_ABS = 5000` and `EVEN_BAND_PCT = 0.02`. Setting `EVEN_BAND_PCT = 0`
   reverts to the literal spec. The band is drawn on the chart so the verdict is legible.

## France preset (Annex A)

Not a second engine - extra cost lines inside the same loop, enabled by
`preset: 'france'`:

- Financed base: `loan = (price + notaire + agency) * (1 - apport)`;
  upfront cash = `apport + garantie + dossier`.
- Monthly owner adds: ADI on initial loan while `balance > 0`, `(taxeFonciere + copro)/12`,
  `homeValue * maintenance / 12`, owner MRH 25 flat.
- Monthly renter adds: renter MRH 18 flat.
- Yearly: `taxeFonciere *= 1.03`, `copro *= 1.02`.
- Exit: `buyNW = homeValue - balance - 500` (diagnostics; no CGT on a residence
  principale). `rentNW = portfolio - max(portfolio - contributions, 0) * taxRate`.
- Wrapper tax rates: CTO 31.4%, assurance-vie >8y 24.7%, PEA >5y 17.2%.

**`contributions` is seeded with the upfront cash**, not zero. Section A.5 defines the
taxable gain as `portfolio - contributions`, and the apport is a contribution, not a
gain. Seeding zero taxes the entire down payment as profit - a five-figure error at the
horizon. This gets its own regression test.

## Screen

Two-column layout matching `SimulatorScreen`: inputs left, results right.

Prefill on mount only (sliders own state afterwards):

- initial rent <- largest monthly `recurring` outflow in a Housing/Rent category,
  else the preset default
- apport <- `data.netWorthBase`, clamped into slider range
- currency <- `profile.baseCurrency`, rendered through `FC.formatMoney`

One write path: "Turn the down payment into a goal" creates a `goals` row targeting
`upfront` via `FCStore.create`, then dispatches `fc:goal-saved` so `page.js` refreshes.

Every Annex A.8 exclusion renders as a collapsible "not modeled" list, per spec section 8's
instruction to document simplifications to users.

## Test plan

`tests/unit/rentbuy-engine.test.mjs`, driven by a generalized `harness.mjs`
(`loadEngine(relPath, extras)` - the current harness hardcodes `store.js`).

Acceptance = spec section 11:

1. `L=280000, i=3.5%, T=25` -> `M ~= 1401.66`
2. `i = 0` -> `M = L / N` exactly
3. after `N` months `balance ~= 0`
4. `g_h = 0, c = 0` -> buy net worth = `P - balance`
5. year-1 values move continuously as inputs change (no jumps)
6. raising `r_i` weakly raises rent net worth; raising `g_h` weakly raises buy net worth

Plus France-preset tests: contributions seeding, wrapper-tax monotonicity (higher tax
rate weakly lowers rent net worth), and ADI stopping at payoff.

Render coverage: `rentbuy` added to `PAGES` in `smoke-verify.spec.mjs`.

## Risks

- The demo twin renders mock-shaped data; this screen reads almost nothing from the
  store, so exposure is limited to the rent prefill. It must tolerate a missing or
  name-shaped `recurring` row and fall back to the preset default.
- `width-check` only fill-tests `transactions.html` on desktop, so no change needed
  there, but the two-column grid should still collapse sanely under 1100px.
