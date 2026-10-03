// Unit tests for FCInsights.savingsPlan (webapp/insights.js).
//
// The plan is framed as a spend allowance rather than a rate-so-far, so most
// of these pin the pace arithmetic at a fixed day of the month and check the
// one place the engine has to make a judgement: which category to prescribe,
// and whether cutting it can actually close the gap.
//
// Clock is pinned to 2026-06-10 (day 10 of 30) unless a test passes `now`.
// Run from C:\Users\mtx\desktop\Finance\tests:  npm run test:unit

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadEngine, approx } from './harness.mjs';

const NOW = '2026-06-10T12:00:00';

const CATEGORIES = [
  { id: 'cat_dining', name: 'Dining', icon: 'D' },
  { id: 'cat_groceries', name: 'Groceries', icon: 'G' },
  { id: 'cat_rent', name: 'Rent', icon: 'R' },
  { id: 'cat_gym', name: 'Gym', icon: 'Y' },
];

function makeEngine(tables) {
  const store = {
    list: (t) => (tables[t] || []).slice(),
    getFxRate: () => 1,
  };
  return loadEngine(['market.js', 'rentbuy.js', 'insights.js'], { FCStore: store, now: NOW }).FCInsights;
}

let seq = 0;
const tx = (date, categoryId, amount, extra) => Object.assign({
  id: 't' + (++seq), date, categoryId, amountOriginal: amount, currency: 'EUR',
}, extra || {});

/** Three prior months: 3000 in, dining 300 + groceries 400 out (rate 77%). */
function history() {
  const rows = [];
  for (const m of ['2026-03', '2026-04', '2026-05']) {
    rows.push(tx(m + '-01', 'cat_income', 3000));
    rows.push(tx(m + '-05', 'cat_dining', -300));
    rows.push(tx(m + '-06', 'cat_groceries', -400));
  }
  return rows;
}

// ---------------------------------------------------------------------------
// Income base
// ---------------------------------------------------------------------------

test('returns null when there is no income anywhere to measure against', () => {
  const eng = makeEngine({ categories: CATEGORIES, transactions: [tx('2026-06-03', 'cat_dining', -50)] });
  assert.equal(eng.savingsPlan({ baseCurrency: 'EUR' }), null);
});

test('before payday, income comes from the trailing median, not zero', () => {
  const eng = makeEngine({ categories: CATEGORIES, transactions: history() });
  const p = eng.savingsPlan({ baseCurrency: 'EUR', target: 0.2 });
  assert.ok(p, 'expected a plan from history alone');
  assert.equal(p.incomeBase, 3000);
  assert.equal(p.incomeSource, 'history');
  assert.ok(approx(p.allowance, 2400, 1e-9));
  assert.ok(approx(p.paceAllowance, 800, 1e-9), 'day 10 of 30 -> a third of the allowance');
});

test('a recurring income rule beats history, and the ledger beats both when higher', () => {
  const rows = history();
  const eng = makeEngine({ categories: CATEGORIES, transactions: rows });
  const fromRule = eng.savingsPlan({ baseCurrency: 'EUR', bills: [{ name: 'Salary', amount: 3500, freq: 'monthly', direction: 'in' }] });
  assert.equal(fromRule.incomeBase, 3500);
  assert.equal(fromRule.incomeSource, 'rules');

  rows.push(tx('2026-06-01', 'cat_income', 4200)); // bonus month
  const fromLedger = makeEngine({ categories: CATEGORIES, transactions: rows })
    .savingsPlan({ baseCurrency: 'EUR', bills: [{ name: 'Salary', amount: 3500, freq: 'monthly', direction: 'in' }] });
  assert.equal(fromLedger.incomeBase, 4200);
  assert.equal(fromLedger.incomeSource, 'ledger');
});

test('an invalid target falls back to the 20% default', () => {
  const eng = makeEngine({ categories: CATEGORIES, transactions: history() });
  assert.equal(eng.savingsPlan({ target: 0 }).target, 0.2);
  assert.equal(eng.savingsPlan({ target: 1.5 }).target, 0.2);
  assert.equal(eng.savingsPlan({ target: '20' }).target, 0.2);
  assert.equal(eng.savingsPlan({ target: 0.35 }).target, 0.35);
});

// ---------------------------------------------------------------------------
// Pace
// ---------------------------------------------------------------------------

test('spend exactly on the pace line is onPace with no prescription', () => {
  const rows = history().concat([tx('2026-06-04', 'cat_dining', -800)]);
  const p = makeEngine({ categories: CATEGORIES, transactions: rows }).savingsPlan({ target: 0.2 });
  assert.equal(p.status, 'onPace');
  assert.equal(p.prescription, null);
  assert.ok(approx(p.projectedRate, 0.2, 1e-9), 'on pace projects exactly the target');
});

test('under the pace line is ahead and reports the room left', () => {
  const rows = history().concat([tx('2026-06-04', 'cat_dining', -300)]);
  const p = makeEngine({ categories: CATEGORIES, transactions: rows }).savingsPlan({ target: 0.2 });
  assert.equal(p.status, 'ahead');
  assert.ok(approx(p.remainingAllowance, 2100, 1e-9));
  assert.ok(p.projectedRate > 0.2);
});

test('pace maths hold at the edges of the month', () => {
  const rows = history().concat([tx('2026-06-01', 'cat_dining', -100)]);
  const eng = makeEngine({ categories: CATEGORIES, transactions: rows });
  const day1 = eng.savingsPlan({ target: 0.2, now: new Date(2026, 5, 1) });
  assert.ok(approx(day1.paceAllowance, 80, 1e-9));
  assert.ok(approx(day1.projectedSpend, 3000, 1e-9), '100 on day 1 projects to 3000');
  const day30 = eng.savingsPlan({ target: 0.2, now: new Date(2026, 5, 30) });
  assert.ok(approx(day30.paceAllowance, day30.allowance, 1e-9), 'last day: pace line is the whole allowance');
  assert.equal(day30.daysLeft, 0);
});

// ---------------------------------------------------------------------------
// Prescription
// ---------------------------------------------------------------------------

test('behind: prescribes the category most over its own pace, with a cap that closes the gap', () => {
  // Dining usually 300/mo (pace at day 10 = 100); this month it is already 900.
  // Groceries are on their usual pace. Dining must be the pick.
  const rows = history().concat([
    tx('2026-06-03', 'cat_dining', -900),
    tx('2026-06-05', 'cat_groceries', -130),
  ]);
  const p = makeEngine({ categories: CATEGORIES, transactions: rows }).savingsPlan({ target: 0.2 });
  assert.equal(p.status, 'behind');
  assert.ok(approx(p.gap, 230, 1e-9));
  assert.equal(p.prescription.name, 'Dining');
  assert.equal(p.prescription.fixable, true);
  // Projected spend 3090 vs allowance 2400 -> 690 to cut. Dining would spend
  // another 1800 at this pace, so holding it under 1110 lands exactly on target.
  assert.ok(approx(p.prescription.cap, 1110, 1e-6), 'cap was ' + p.prescription.cap);
  assert.equal(p.prescription.second, 'Groceries');
});

test('fixed categories are never prescribed: housing by name, bills by recurring rule', () => {
  // Rent and gym are fixed, so they are counted, not paced. What is left for
  // everything else is 2400 - 1600 = 800; 400 on dining by day 10 is well
  // over a third of that.
  const rows = history().concat([
    tx('2026-06-01', 'cat_rent', -1200),   // matches the housing regex
    tx('2026-06-02', 'cat_gym', -400),     // tied to a recurring rule below
    tx('2026-06-03', 'cat_dining', -400),
  ]);
  const p = makeEngine({ categories: CATEGORIES, transactions: rows }).savingsPlan({
    target: 0.2,
    bills: [{ name: 'Gym', amount: -40, freq: 'monthly', direction: 'out', categoryId: 'cat_gym' }],
  });
  assert.equal(p.status, 'behind');
  assert.equal(p.prescription.name, 'Dining', 'rent and gym are fixed; dining is the only lever');
});

test('when no single cut can close the gap, it says so instead of inventing a cap', () => {
  // Rent takes 2000 of the 2400 allowance; dining at 500 by day 10 projects
  // to 1500. Even zero dining from here leaves 2500 > 2400.
  const rows = history().concat([
    tx('2026-06-01', 'cat_rent', -2000),
    tx('2026-06-03', 'cat_dining', -500),
  ]);
  const p = makeEngine({ categories: CATEGORIES, transactions: rows }).savingsPlan({ target: 0.2 });
  assert.equal(p.status, 'behind');
  assert.equal(p.prescription.name, 'Dining');
  assert.equal(p.prescription.fixable, false);
  assert.equal(p.prescription.cap, 0);
  assert.ok(p.prescription.shortBy > 0, 'must report how far short even zero dining leaves you');
});

// ---------------------------------------------------------------------------
// Scoreboard
// ---------------------------------------------------------------------------

test('streak counts consecutive past months at or above target; a miss reports the points', () => {
  const eng = makeEngine({ categories: CATEGORIES, transactions: history() });
  const easy = eng.savingsPlan({ target: 0.2 });
  assert.equal(easy.streak, 3);
  assert.equal(easy.lastMiss, null);

  const hard = eng.savingsPlan({ target: 0.8 });   // history saved 76.7%
  assert.equal(hard.streak, 0);
  assert.equal(hard.lastMiss.ym, '2026-05');
  assert.equal(hard.lastMiss.points, 3);
});

test('the streak breaks at the first miss, not the worst one', () => {
  const rows = history().concat([
    tx('2026-02-01', 'cat_income', 3000),
    tx('2026-02-05', 'cat_dining', -2900),   // February missed badly
  ]);
  const p = makeEngine({ categories: CATEGORIES, transactions: rows }).savingsPlan({ target: 0.2 });
  assert.equal(p.streak, 3, 'Mar-May count; Feb is behind the break');
  assert.equal(p.monthsOfHistory, 4);
});

test('lastMonth reports the month that just closed, hit or miss', () => {
  const eng = makeEngine({ categories: CATEGORIES, transactions: history() });
  const easy = eng.savingsPlan({ target: 0.2 });
  assert.equal(easy.lastMonth.ym, '2026-05');
  assert.ok(approx(easy.lastMonth.rate, 2300 / 3000, 1e-9));
  assert.equal(easy.lastMonth.saved, 2300);
  assert.equal(easy.lastMonth.hit, true);
  assert.equal(eng.savingsPlan({ target: 0.8 }).lastMonth.hit, false);
  const noHistory = makeEngine({ categories: CATEGORIES, transactions: [tx('2026-06-01', 'cat_income', 3000)] });
  assert.equal(noHistory.savingsPlan({ target: 0.2 }).lastMonth, null);
});
