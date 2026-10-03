// Unit tests for the money engine in webapp/store.js.
//
// These lock in the recent engine fixes as non-regression guards (FX chain, signed
// forecast occurrences, the <= horizon boundary, month-end clamping, transfer
// exclusion from derived spend, recurring date rolling) and pin two defects the
// audit surfaced (#6 fxRateSnapshot divide-by-zero, #5 UTC-vs-local "this month").
//
// Run: node --test tests/unit/store-engine.test.mjs

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeStore, approx } from './harness.mjs';

const FX = [
  { from: 'USD', to: 'EUR', rate: 0.92 },
  { from: 'GBP', to: 'EUR', rate: 1.17 },
];

// ---------------------------------------------------------------------------
// getFxRate — direct / inverse / EUR triangulation / 1:1 fallback (+warn)
// ---------------------------------------------------------------------------

test('getFxRate: same currency and empty/missing args are 1', () => {
  const { FCStore } = makeStore();
  assert.equal(FCStore.getFxRate('EUR', 'EUR'), 1);
  assert.equal(FCStore.getFxRate('USD', 'USD'), 1);
  assert.equal(FCStore.getFxRate('', 'EUR'), 1);
  assert.equal(FCStore.getFxRate('EUR', null), 1);
});

test('getFxRate: direct lookup', () => {
  const { FCStore } = makeStore();
  FCStore.set('fxCache', FX);
  assert.equal(FCStore.getFxRate('USD', 'EUR'), 0.92);
});

test('getFxRate: inverse of a reverse entry', () => {
  const { FCStore } = makeStore();
  FCStore.set('fxCache', FX);
  assert.ok(approx(FCStore.getFxRate('EUR', 'USD'), 1 / 0.92));
});

test('getFxRate: triangulates USD->GBP through EUR', () => {
  const { FCStore } = makeStore();
  FCStore.set('fxCache', FX);
  // USD->EUR (0.92) * EUR->GBP (1/1.17)
  assert.ok(approx(FCStore.getFxRate('USD', 'GBP'), 0.92 * (1 / 1.17)));
});

test('getFxRate: missing rate degrades to 1:1 and warns', () => {
  const { FCStore, warnings } = makeStore();
  FCStore.set('fxCache', FX);
  assert.equal(FCStore.getFxRate('XYZ', 'EUR'), 1);
  assert.ok(warnings.some((w) => w.includes('XYZ') && w.includes('EUR')),
    'expected a console.warn naming the missing pair');
});

// ---------------------------------------------------------------------------
// buildForecast — signed occurrences, <= horizon boundary, projection shape
// ---------------------------------------------------------------------------

test('buildForecast: income adds, outflow subtracts, signs are correct', () => {
  const { FCStore } = makeStore({ now: '2026-06-10T12:00:00' });
  FCStore.set('accounts', [{ id: 'a1', balance: 1000, currency: 'EUR' }]);
  FCStore.set('recurring', [
    { id: 'r1', name: 'Salary', amount: 2000, freq: 'monthly', nextDate: '2026-06-20', direction: 'in' },
    { id: 'r2', name: 'Rent', amount: 800, freq: 'monthly', nextDate: '2026-06-25', direction: 'out' },
  ]);
  const f = FCStore.buildForecast({ days: 30, baseCurrency: 'EUR' });

  const salary = f.events.find((e) => e.n === 'Salary');
  const rent = f.events.find((e) => e.n === 'Rent');
  assert.equal(salary.t, 'in');
  assert.equal(salary.a, 2000);
  assert.equal(rent.t, 'out');
  assert.equal(rent.a, -800);

  const at = (d) => f.projection.find((p) => p.date === d).v;
  assert.equal(at('2026-06-10'), 1000);          // start, no event on day 0
  assert.equal(at('2026-06-20'), 3000);          // + salary
  assert.equal(at('2026-06-25'), 2200);          // - rent
  assert.equal(f.projection[f.projection.length - 1].v, 2200);
});

test('buildForecast: rule landing exactly on today+days is included (<= horizon)', () => {
  const { FCStore } = makeStore({ now: '2026-06-10T12:00:00' });
  FCStore.set('accounts', [{ id: 'a1', balance: 500, currency: 'EUR' }]);
  FCStore.set('recurring', [
    { id: 'r1', name: 'X', amount: 100, freq: 'monthly', nextDate: '2026-06-20', direction: 'out' },
  ]);
  const f = FCStore.buildForecast({ days: 10 }); // horizon = 2026-06-20 exactly

  assert.ok(f.events.some((e) => e.date === '2026-06-20'), 'boundary event must be included');
  assert.equal(f.projection.length, 11);          // days + 1 rows
  const last = f.projection[10];
  assert.equal(last.date, '2026-06-20');
  assert.equal(last.v, 400);                       // 500 - 100; would be 500 if boundary dropped
});

test('buildForecast: rules with no direction default to an outflow', () => {
  const { FCStore } = makeStore({ now: '2026-06-10T12:00:00' });
  FCStore.set('accounts', [{ id: 'a1', balance: 100, currency: 'EUR' }]);
  FCStore.set('recurring', [
    { id: 'r1', name: 'Legacy', amount: 30, freq: 'monthly', nextDate: '2026-06-15' },
  ]);
  const f = FCStore.buildForecast({ days: 30 });
  const ev = f.events.find((e) => e.n === 'Legacy');
  assert.equal(ev.t, 'out');
  assert.equal(ev.a, -30);
});

// ---------------------------------------------------------------------------
// addMonths month-end clamp (exercised through forecast occurrence dates)
// ---------------------------------------------------------------------------

test('addMonths: Aug 31 + 1mo clamps to Sep 30 (not Oct 1)', () => {
  const { FCStore } = makeStore({ now: '2026-06-10T12:00:00' });
  FCStore.set('accounts', [{ id: 'a1', balance: 0, currency: 'EUR' }]);
  FCStore.set('recurring', [
    { id: 'r1', name: 'M', amount: 10, freq: 'monthly', nextDate: '2026-07-31', direction: 'out' },
  ]);
  const dates = new Set(FCStore.buildForecast({ days: 120 }).events.map((e) => e.date));
  assert.ok(dates.has('2026-07-31'));
  assert.ok(dates.has('2026-09-30'), 'Aug 31 + 1mo must clamp to Sep 30');
  assert.ok(!dates.has('2026-10-01'), 'must not overflow into October');
});

test('addMonths: Jan 31 + 1mo clamps to Feb 29 in a leap year', () => {
  const { FCStore } = makeStore({ now: '2024-01-15T12:00:00' });
  FCStore.set('accounts', [{ id: 'a1', balance: 0, currency: 'EUR' }]);
  FCStore.set('recurring', [
    { id: 'r1', name: 'L', amount: 10, freq: 'monthly', nextDate: '2024-01-31', direction: 'out' },
  ]);
  const dates = new Set(FCStore.buildForecast({ days: 45 }).events.map((e) => e.date));
  assert.ok(dates.has('2024-02-29'), 'leap-year clamp must land on Feb 29');
  assert.ok(!dates.has('2024-03-01'));
});

// ---------------------------------------------------------------------------
// recompute — transfers must NOT inflate budget / cap-spend goal / card cycle
// ---------------------------------------------------------------------------

test('recompute: transfer rows are excluded from budget, cap-spend goal, and card cycle', () => {
  const { FCStore } = makeStore({ now: '2026-06-15T12:00:00' });
  FCStore.set('accounts', [{ id: 'a1', balance: 0, currency: 'EUR' }]);
  FCStore.set('cards', [{ id: 'c1', name: 'Visa', kind: 'credit' }]);
  FCStore.set('budgets', [{ id: 'b1', categoryId: 'cat_x', month: '2026-06' }]);
  FCStore.set('goals', [{ id: 'g1', type: 'cap-spend', linkedCategoryId: 'cat_x' }]);
  FCStore.set('transactions', [
    { id: 't1', accountId: 'a1', cardId: 'c1', categoryId: 'cat_x', date: '2026-06-10', amountOriginal: -50 },
    { id: 't2', accountId: 'a1', cardId: 'c1', categoryId: 'cat_x', date: '2026-06-11', amountOriginal: -100, transfer: true },
  ]);

  assert.equal(FCStore.get('budgets', 'b1').spent, 50, 'budget must ignore the transfer leg');
  assert.equal(FCStore.get('goals', 'g1').current, 50, 'cap-spend goal must ignore the transfer leg');
  assert.equal(FCStore.get('cards', 'c1').cycleSpend, 50, 'card cycle must ignore the transfer leg');
});

// Guards defect #5: "this month" must be the LOCAL month so current-month txns count.
test('recompute: current local-month spend is counted for cards and cap-spend goals', () => {
  const { FCStore } = makeStore({ now: '2026-06-15T12:00:00' });
  FCStore.set('accounts', [{ id: 'a1', balance: 0, currency: 'EUR' }]);
  FCStore.set('cards', [{ id: 'c1', name: 'Visa', kind: 'credit' }]);
  FCStore.set('goals', [{ id: 'g1', type: 'cap-spend', linkedCategoryId: 'cat_x' }]);
  FCStore.set('transactions', [
    { id: 't1', accountId: 'a1', cardId: 'c1', categoryId: 'cat_x', date: '2026-06-01', amountOriginal: -40 },
  ]);
  assert.equal(FCStore.get('cards', 'c1').cycleSpend, 40);
  assert.equal(FCStore.get('goals', 'g1').current, 40);
});

// ---------------------------------------------------------------------------
// tickRecurring — roll past-due dates forward, clamp, skip custom/undated, idempotent
// ---------------------------------------------------------------------------

test('tickRecurring: rolls past-due monthly/weekly forward, skips custom & undated', () => {
  const { FCStore } = makeStore({ now: '2026-06-10T12:00:00' });
  FCStore.set('recurring', [
    { id: 'r1', name: 'Monthly', freq: 'monthly', nextDate: '2026-01-31' },
    { id: 'r2', name: 'Custom', freq: 'custom', nextDate: '2020-01-01' },
    { id: 'r3', name: 'Undated', freq: 'monthly' },
    { id: 'r4', name: 'Weekly', freq: 'weekly', nextDate: '2026-06-09' },
  ]);

  const changed = FCStore.tickRecurring();
  assert.equal(changed, 2, 'only the two past-due dated rules roll');
  assert.equal(FCStore.get('recurring', 'r1').nextDate, '2026-06-30'); // clamps per month, anchored on the 31st
  assert.equal(FCStore.get('recurring', 'r4').nextDate, '2026-06-16');
  assert.equal(FCStore.get('recurring', 'r2').nextDate, '2020-01-01'); // custom untouched
  assert.equal(FCStore.get('recurring', 'r3').nextDate, undefined);    // undated untouched

  assert.equal(FCStore.tickRecurring(), 0, 'second call is a no-op (idempotent)');
});

// ---------------------------------------------------------------------------
// Defect #6 — seedDemoData must not persist Infinity for a zero-amount converted row
// ---------------------------------------------------------------------------

test('seedDemoData: zero-amount converted row gets a finite fxRateSnapshot (no divide-by-zero)', () => {
  const { FCStore } = makeStore({
    fcData: {
      accounts: [{ id: 'a1', name: 'A', balance: 0, currency: 'EUR' }],
      transactions: [
        { id: 't1', account: 'A', category: 'Dining', amount: 0, currency: 'USD', currencyConverted: 5 },
      ],
    },
  });
  FCStore.seedDemoData();
  const tx = FCStore.get('transactions', 't1');
  assert.ok(Number.isFinite(tx.fxRateSnapshot), 'fxRateSnapshot must be finite, not Infinity/NaN');
  assert.equal(tx.fxRateSnapshot, 1);
});
