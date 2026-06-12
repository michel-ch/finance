// Additional unit tests for the money engine in webapp/store.js.
//
// These cover engine behaviors not already locked in by store-engine.test.mjs:
//   - buildForecast multi-currency conversion (start value + recurring rule via fx)
//   - buildForecast accountIds filtering (start value + rule account pinning)
//   - recompute goal derivations for save / pay-off / net-worth types
//   - recompute legacy openingBalance backfill (visible balance preserved)
//   - recompute scope hint (a self-mutation leaves sibling rows untouched)
//   - tickRecurring rolling for yearly and daily frequencies
//
// Run: node --test tests/unit/store-engine-extra.test.mjs

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeStore, approx } from './harness.mjs';

// ---------------------------------------------------------------------------
// buildForecast — multi-currency: balances and rule amounts convert via fx
// ---------------------------------------------------------------------------

test('buildForecast: start value and recurring amount convert from account/rule currency to base', () => {
  const { FCStore } = makeStore({ now: '2026-06-10T12:00:00' });
  FCStore.set('fxCache', [{ from: 'USD', to: 'EUR', rate: 0.5 }]);
  FCStore.set('accounts', [{ id: 'a1', balance: 100, currency: 'USD' }]);
  FCStore.set('recurring', [
    { id: 'r1', name: 'USDpay', amount: 40, freq: 'monthly', nextDate: '2026-06-20', direction: 'in', currency: 'USD' },
  ]);

  const f = FCStore.buildForecast({ days: 30, baseCurrency: 'EUR' });
  const at = (d) => f.projection.find((p) => p.date === d).v;

  assert.equal(at('2026-06-10'), 50);  // 100 USD * 0.5
  const ev = f.events.find((e) => e.n === 'USDpay');
  assert.equal(ev.a, 20);              // 40 USD * 0.5, signed positive (income)
  assert.equal(at('2026-06-20'), 70);  // 50 + 20
});

// ---------------------------------------------------------------------------
// buildForecast — accountIds filters both the start value and rule inclusion
// ---------------------------------------------------------------------------

test('buildForecast: accountIds excludes other accounts from start and excludes rules pinned to them', () => {
  const { FCStore } = makeStore({ now: '2026-06-10T12:00:00' });
  FCStore.set('accounts', [
    { id: 'a1', balance: 100, currency: 'EUR', name: 'Main' },
    { id: 'a2', balance: 999, currency: 'EUR', name: 'Other' },
  ]);
  FCStore.set('recurring', [
    { id: 'r1', name: 'OtherBill', amount: 50, freq: 'monthly', nextDate: '2026-06-15', direction: 'out', accountId: 'a2' },
  ]);

  const f = FCStore.buildForecast({ days: 30, accountIds: ['a1'], baseCurrency: 'EUR' });

  assert.equal(f.projection[0].v, 100, 'start must include only the selected account');
  assert.ok(!f.events.some((e) => e.n === 'OtherBill'),
    'a rule pinned to an unselected account must not appear');
});

// ---------------------------------------------------------------------------
// recompute — goal derivations for the non-cap-spend goal types
// ---------------------------------------------------------------------------

test('recompute: save / pay-off / net-worth goals derive current from account balances', () => {
  const { FCStore } = makeStore({ now: '2026-06-15T12:00:00' });
  FCStore.set('accounts', [
    { id: 'a1', balance: 0, currency: 'EUR', openingBalance: 1000, _recomputed: true },
    { id: 'a2', balance: 0, currency: 'EUR', openingBalance: -200, _recomputed: true },
  ]);
  FCStore.set('goals', [
    { id: 'gs', type: 'save', linkedAccountId: 'a1', target: 5000 },
    { id: 'gp', type: 'pay-off', linkedAccountId: 'a2', target: 500 },
    { id: 'gn', type: 'net-worth' },
  ]);
  FCStore.recompute();

  assert.equal(FCStore.get('goals', 'gs').current, 1000, 'save goal tracks the linked balance');
  assert.equal(FCStore.get('goals', 'gp').current, 300, 'pay-off goal = target - amount still owed');
  assert.equal(FCStore.get('goals', 'gn').current, 800, 'net-worth goal sums all account balances');
});

// ---------------------------------------------------------------------------
// recompute — legacy backfill keeps a seeded account's visible balance
// ---------------------------------------------------------------------------

test('recompute: legacy account (no _recomputed flag) keeps its visible balance and derives opening', () => {
  const { FCStore } = makeStore({ now: '2026-06-15T12:00:00' });
  // Set transactions before accounts so the first recompute that sees the account
  // also sees its tx, exercising the legacy opening = balance - sum backfill.
  FCStore.set('transactions', [{ id: 't1', accountId: 'a1', date: '2026-06-01', amountOriginal: -50 }]);
  FCStore.set('accounts', [{ id: 'a1', balance: 300, currency: 'EUR' }]);

  const a = FCStore.get('accounts', 'a1');
  assert.equal(a.balance, 300, 'visible balance is preserved');
  assert.equal(a.openingBalance, 350, 'opening is back-derived as balance - sum(tx)');
  assert.equal(a._recomputed, true, 'account is flagged so later recomputes use the stored opening');
});

// ---------------------------------------------------------------------------
// recompute — scope hint: a self-mutation must not move sibling rows
// ---------------------------------------------------------------------------

test('recompute: resetting one budget leaves the other budget untouched', () => {
  const { FCStore } = makeStore({ now: '2026-06-15T12:00:00' });
  FCStore.set('accounts', [{ id: 'a1', balance: 0, currency: 'EUR' }]);
  FCStore.set('budgets', [
    { id: 'b1', categoryId: 'cat_x', month: '2026-06' },
    { id: 'b2', categoryId: 'cat_y', month: '2026-06' },
  ]);
  FCStore.set('transactions', [
    { id: 't1', accountId: 'a1', categoryId: 'cat_x', date: '2026-06-10', amountOriginal: -30 },
    { id: 't2', accountId: 'a1', categoryId: 'cat_y', date: '2026-06-10', amountOriginal: -70 },
  ]);
  assert.equal(FCStore.get('budgets', 'b1').spent, 30);
  assert.equal(FCStore.get('budgets', 'b2').spent, 70);

  // update() recomputes with scope (budgets, b2) -> b1 is preserved as-is.
  FCStore.update('budgets', 'b2', { _resetSpent: true });
  assert.equal(FCStore.get('budgets', 'b1').spent, 30, 'sibling budget must not move');
  assert.equal(FCStore.get('budgets', 'b2').spent, 0, 'reset budget snaps to 0');
});

// ---------------------------------------------------------------------------
// tickRecurring — yearly and daily frequencies roll past-due dates forward
// ---------------------------------------------------------------------------

test('tickRecurring: rolls past-due yearly and daily rules to the next future date', () => {
  const { FCStore } = makeStore({ now: '2026-06-10T12:00:00' });
  FCStore.set('recurring', [
    { id: 'ry', name: 'Yearly', freq: 'yearly', nextDate: '2024-02-29' },
    { id: 'rd', name: 'Daily', freq: 'daily', nextDate: '2026-06-07' },
  ]);

  const changed = FCStore.tickRecurring();
  assert.equal(changed, 2);
  // 2024-02-29 +1yr lands on Mar 1 (setFullYear, no month-clamp), then rolls until future.
  assert.equal(FCStore.get('recurring', 'ry').nextDate, '2027-03-01');
  assert.equal(FCStore.get('recurring', 'rd').nextDate, '2026-06-10');

  assert.equal(FCStore.tickRecurring(), 0, 'second call is a no-op (idempotent)');
});

// ---------------------------------------------------------------------------
// getFxRate — triangulation when only one leg is a non-1 EUR rate
// ---------------------------------------------------------------------------

test('getFxRate: triangulates when the reverse EUR leg must be inverted', () => {
  const { FCStore } = makeStore();
  // Only USD->EUR and EUR->GBP-via-inverse(GBP->EUR) are available.
  FCStore.set('fxCache', [
    { from: 'USD', to: 'EUR', rate: 0.9 },
    { from: 'GBP', to: 'EUR', rate: 1.2 },
  ]);
  // USD->GBP = USD->EUR (0.9) * EUR->GBP (1 / 1.2)
  assert.ok(approx(FCStore.getFxRate('USD', 'GBP'), 0.9 * (1 / 1.2)));
});
