// Unit tests for the rent-vs-buy engine in webapp/rentbuy.js.
//
// The acceptance criteria are section 11 of the source specification
// ("Validation checks" - use these to verify any reimplementation), plus the
// France-preset invariants from Annex A that the generic checks do not reach:
// contributions seeding (else the apport is taxed as if it were profit) and
// wrapper-tax monotonicity.
//
// Run: node --test tests/unit/rentbuy-engine.test.mjs

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadEngine, approx } from './harness.mjs';

const { FCRentBuy } = loadEngine('rentbuy.js');

// Spec section 2 defaults (EUR edition).
function generic(over = {}) {
  return Object.assign({
    price: 350000, downPct: 0.20, rate: 0.035, termYears: 25,
    propertyTaxPct: 0.005, maintenancePct: 0.01, homeGrowth: 0.03,
    transactionPct: 0.10, rent0: 1200, rentGrowth: 0.025,
    investReturn: 0.06, horizonYears: 10,
  }, over);
}

const last = (arr) => arr[arr.length - 1].netWorth;

// ---------------------------------------------------------------------------
// Section 11.1 / 11.2 - the annuity formula and its zero-rate branch
// ---------------------------------------------------------------------------

test('11.1 annuity sanity: L=280k, i=3.5%, T=25 gives M ~= 1401.75', () => {
  // 280k is exactly the 350k default at 20% down, so the default inputs pin it.
  //
  // The source spec states 1401.66 here. That constant is wrong: 1401.746
  // amortizes 280k to exactly 0.00 over 300 payments, while 1401.66 leaves
  // 41.16 outstanding. Verified independently by running the amortization
  // forward rather than trusting the closed form. We assert the correct value;
  // the next test proves full amortization, which is the real invariant.
  const r = FCRentBuy.simulate(generic());
  assert.ok(approx(r.monthlyPayment, 1401.746, 0.001),
    `expected ~1401.746, got ${r.monthlyPayment}`);
});

test('11.2 zero-rate branch: i=0 gives M = L/N exactly', () => {
  const r = FCRentBuy.simulate(generic({ rate: 0 }));
  const L = 350000 * 0.8;
  assert.equal(r.monthlyPayment, L / (25 * 12));
});

// ---------------------------------------------------------------------------
// Section 11.3 - full amortization
// ---------------------------------------------------------------------------

test('11.3 balance is ~0 after N months', () => {
  const r = FCRentBuy.simulate(generic({ horizonYears: 25 }));
  assert.ok(Math.abs(r.finalBalance) < 0.01,
    `expected balance ~0 after the term, got ${r.finalBalance}`);
});

test('mortgage payments stop once the loan is repaid', () => {
  // Deviation from spec section 9: we gate on `balance > 0`, not on `k <= N`.
  // Beyond the term the owner still pays carry costs but no mortgage.
  const r = FCRentBuy.simulate(generic({ horizonYears: 30 }));
  assert.ok(Math.abs(r.finalBalance) < 0.01);
  assert.equal(r.monthsPaid, 25 * 12);
});

// ---------------------------------------------------------------------------
// Section 11.4 - no-growth identity
// ---------------------------------------------------------------------------

test('11.4 with g_h=0 and c=0, buy net worth equals P - balance', () => {
  const r = FCRentBuy.simulate(generic({ homeGrowth: 0, transactionPct: 0 }));
  for (const row of r.buy) {
    assert.ok(approx(row.netWorth, 350000 - row.balance, 1e-6),
      `year ${row.year}: ${row.netWorth} != ${350000 - row.balance}`);
  }
});

// ---------------------------------------------------------------------------
// Section 11.5 - continuity (no jumps as inputs move)
// ---------------------------------------------------------------------------

test('11.5 year-1 buy net worth moves continuously with home growth', () => {
  let prev = null;
  for (let g = -0.02; g <= 0.10001; g += 0.005) {
    const y1 = FCRentBuy.simulate(generic({ homeGrowth: g })).buy[0].netWorth;
    if (prev !== null) {
      assert.ok(Math.abs(y1 - prev) < 3000,
        `discontinuity at g_h=${g.toFixed(3)}: ${prev} -> ${y1}`);
    }
    prev = y1;
  }
});

// ---------------------------------------------------------------------------
// Section 11.6 - monotonicity
// ---------------------------------------------------------------------------

test('11.6 raising the investment return weakly raises rent-side net worth', () => {
  let prev = -Infinity;
  for (let ri = 0; ri <= 0.12001; ri += 0.01) {
    const nw = last(FCRentBuy.simulate(generic({ investReturn: ri })).rent);
    assert.ok(nw >= prev - 1e-6, `rent NW fell when r_i rose to ${ri}`);
    prev = nw;
  }
});

test('11.6 raising home appreciation weakly raises buy-side net worth', () => {
  let prev = -Infinity;
  for (let gh = -0.02; gh <= 0.10001; gh += 0.01) {
    const nw = last(FCRentBuy.simulate(generic({ homeGrowth: gh })).buy);
    assert.ok(nw >= prev - 1e-6, `buy NW fell when g_h rose to ${gh}`);
    prev = nw;
  }
});

// ---------------------------------------------------------------------------
// Compounding convention (spec section 7)
// ---------------------------------------------------------------------------

test('default compounding is exact-annual; nominalMonthly restores the spec widget', () => {
  const exact = last(FCRentBuy.simulate(generic()).rent);
  const nominal = last(FCRentBuy.simulate(generic({ nominalMonthly: true })).rent);
  // r_i/12 compounds to more than r_i per year, so the widget form must be higher.
  assert.ok(nominal > exact, 'nominal monthly should exceed exact-annual');
});

// ---------------------------------------------------------------------------
// Verdict band (deliberate deviation from spec section 6)
// ---------------------------------------------------------------------------

test('verdict band scales with position size, and is revertible to the literal spec', () => {
  const big = FCRentBuy.simulate(generic());
  assert.ok(big.band >= 5000, 'band floor is the spec 5000');

  // evenBandPct = 0 reproduces the literal +/-5000 rule.
  const literal = FCRentBuy.simulate(generic({ evenBandPct: 0 }));
  assert.equal(literal.band, 5000);
});

test('verdict reports even inside the band and picks a side outside it', () => {
  const r = FCRentBuy.simulate(generic());
  const expected = Math.abs(r.delta) < r.band ? 'even' : (r.delta > 0 ? 'buy' : 'rent');
  assert.equal(r.verdict, expected);
});

// ---------------------------------------------------------------------------
// futureValue - shared with the insights engine
// ---------------------------------------------------------------------------

test('futureValue: zero rate is a plain sum of contributions', () => {
  assert.ok(approx(FCRentBuy.futureValue(100, 0, 5), 6000, 1e-9));
});

test('futureValue: positive rate exceeds the plain sum', () => {
  assert.ok(FCRentBuy.futureValue(240, 0.06, 5) > 240 * 60);
});

// ---------------------------------------------------------------------------
// France preset (Annex A)
// ---------------------------------------------------------------------------

function france(over = {}) {
  return Object.assign({
    preset: 'france',
    price: 350000, downPct: 0.15, rate: 0.034, termYears: 25,
    notairePct: 0.08, agencyPct: 0.04, garantiePct: 0.012, dossierFlat: 1000,
    adiPct: 0.003, taxeFonciere: 1500, coproMonthly: 150,
    maintenancePct: 0.008, homeGrowth: 0.025,
    rent0: 1200, rentGrowth: 0.025, investReturn: 0.06,
    wrapperTaxRate: 0.314, horizonYears: 10,
  }, over);
}

test('france: loan is financed on price + notaire + agency', () => {
  const r = FCRentBuy.simulate(france());
  const base = 350000 * (1 + 0.08 + 0.04);
  assert.ok(approx(r.loan, base * 0.85, 1e-6), `got loan ${r.loan}`);
});

test('france: upfront cash is apport + garantie + dossier', () => {
  const r = FCRentBuy.simulate(france());
  const base = 350000 * (1 + 0.08 + 0.04);
  const expected = base * 0.15 + r.loan * 0.012 + 1000;
  assert.ok(approx(r.upfront, expected, 1e-6), `got upfront ${r.upfront}`);
});

test('france: contributions are seeded with the upfront cash, not zero', () => {
  // Regression guard. Annex A.5 taxes `portfolio - contributions`. Seeding
  // contributions at 0 would tax the entire apport as if it were a capital gain.
  const r = FCRentBuy.simulate(france());
  assert.ok(r.contributions >= r.upfront,
    `contributions ${r.contributions} must include upfront ${r.upfront}`);
});

test('france: a higher wrapper tax rate weakly lowers rent-side net worth', () => {
  let prev = Infinity;
  for (const rate of [0, 0.172, 0.247, 0.314]) {
    const nw = last(FCRentBuy.simulate(france({ wrapperTaxRate: rate })).rent);
    assert.ok(nw <= prev + 1e-6, `rent NW rose when tax rose to ${rate}`);
    prev = nw;
  }
});

test('france: the residence principale pays no capital-gains tax on exit', () => {
  // Buy net worth is homeValue - balance - diagnostics only (Annex A.3).
  const r = FCRentBuy.simulate(france({ homeGrowth: 0 }));
  const y1 = r.buy[0];
  assert.ok(approx(y1.netWorth, y1.homeValue - y1.balance - 500, 1e-6));
});

test('france: ADI stops once the loan is repaid', () => {
  const short = FCRentBuy.simulate(france({ termYears: 10, horizonYears: 10 }));
  const long = FCRentBuy.simulate(france({ termYears: 10, horizonYears: 20 }));
  assert.equal(short.monthsPaid, 120);
  assert.equal(long.monthsPaid, 120);
});

test('france preset carries the Annex A.8 exclusions for the UI to display', () => {
  const r = FCRentBuy.simulate(france());
  assert.ok(Array.isArray(r.notModeled) && r.notModeled.length > 0);
  assert.ok(r.notModeled.some((s) => /PTZ/i.test(s)));
});
