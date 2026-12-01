// Regression tests for the 2026-10-04 audit (docs/plans/superpowers/plans/2026-10-04-audit-fixes.md).
// Each test was written red against the defect it names.
// Run from C:\Users\mtx\desktop\Finance\tests:  npm run test:unit

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeStore, loadEngine, approx } from './harness.mjs';

const NOW = '2026-06-10T12:00:00';
const plain = (v) => JSON.parse(JSON.stringify(v));

// ---------------------------------------------------------------------------
// store.js
// ---------------------------------------------------------------------------

test('addMonths keeps the anchor day: a bill on the 31st comes back to the 31st after February', () => {
  const { FCStore } = makeStore({ now: '2026-06-10T12:00:00' });
  FCStore.set('recurring', [{ id: 'r1', name: 'Rent', amount: 1000, freq: 'monthly', nextDate: '2026-01-31' }]);
  FCStore.tickRecurring();
  assert.equal(FCStore.list('recurring')[0].nextDate, '2026-06-30');
  const f = FCStore.buildForecast({ days: 100, baseCurrency: 'EUR' });
  const dates = f.events.map(e => e.date);
  assert.ok(dates.includes('2026-07-31'), 'July posts on the 31st, got ' + dates.join(','));
  assert.ok(dates.includes('2026-08-31'), 'August posts on the 31st');
});

test('recurring rules stop at endDate in the forecast, in tickRecurring and in insights', () => {
  const { FCStore } = makeStore({ now: NOW });
  FCStore.set('recurring', [
    { id: 'r1', name: 'Gym', amount: 30, freq: 'monthly', nextDate: '2026-06-15', endDate: '2026-06-20', direction: 'out' },
    { id: 'r2', name: 'Old salary', amount: 2000, freq: 'monthly', nextDate: '2026-03-01', endDate: '2026-04-30', direction: 'in' },
  ]);
  const f = FCStore.buildForecast({ days: 90, baseCurrency: 'EUR' });
  assert.deepEqual(plain(f.events.filter(e => e.n === 'Gym').map(e => e.date)), ['2026-06-15']);
  assert.equal(f.events.filter(e => e.n === 'Old salary').length, 0);
  FCStore.tickRecurring();
  assert.equal(FCStore.list('recurring')[1].nextDate, '2026-04-01', 'rolling stops at the last date before endDate');

  const eng = loadEngine(['market.js', 'rentbuy.js', 'insights.js'], { FCStore, now: NOW }).FCInsights;
  assert.equal(eng.recurringCost(FCStore.list('recurring')).perMonth, 30, 'the gym still runs until the 20th');
  assert.equal(eng.recurringCost([{ name: 'Old gym', amount: 30, freq: 'monthly', endDate: '2026-05-31', direction: 'out' }]), null, 'an ended rule costs nothing');
  const plan = eng.savingsPlan({ baseCurrency: 'EUR', target: 0.2, txs: [], bills: FCStore.list('recurring') });
  assert.equal(plan, null, 'an ended income rule is not expected income');
});

test('getFxRate: partial EUR triangulation falls back to 1:1 with the right warning', () => {
  const { FCStore, warnings } = makeStore();
  FCStore.set('fxCache', [{ from: 'USD', to: 'EUR', rate: 0.92 }]);
  assert.equal(FCStore.getFxRate('USD', 'XYZ'), 1);
  assert.ok(warnings.some(w => w.includes('USD -> XYZ')), warnings.join('\n'));
});

test('recompute: budgets, cap-spend goals and cards consume in their own currency, not the raw number', () => {
  const { FCStore } = makeStore({ now: NOW });
  FCStore.set('fxCache', [{ from: 'USD', to: 'EUR', rate: 0.92 }]);
  FCStore.set('accounts', [
    { id: 'a1', name: 'EUR', currency: 'EUR', balance: 1000, openingBalance: 1000, _recomputed: true },
    { id: 'a2', name: 'USD', currency: 'USD', balance: 1000, openingBalance: 1000, _recomputed: true },
  ]);
  FCStore.set('budgets', [{ id: 'b1', categoryId: 'cat_dining', month: '2026-06', amount: 200, currency: 'EUR' }]);
  FCStore.set('goals', [{ id: 'g1', type: 'cap-spend', linkedCategoryId: 'cat_dining', target: 300, currency: 'EUR' }]);
  FCStore.set('transactions', [
    { id: 't1', date: '2026-06-02', categoryId: 'cat_dining', accountId: 'a1', amountOriginal: -10, currencyOriginal: 'EUR', currency: 'EUR' },
    { id: 't2', date: '2026-06-03', categoryId: 'cat_dining', accountId: 'a2', amountOriginal: -100, currencyOriginal: 'USD', currency: 'USD' },
  ]);
  FCStore.recompute();
  assert.ok(approx(FCStore.list('budgets')[0].spent, 102, 1e-6), 'budget spent was ' + FCStore.list('budgets')[0].spent);
  assert.ok(approx(FCStore.list('goals')[0].current, 102, 1e-6));
  assert.equal(FCStore.list('accounts')[1].balance, 900, 'USD account moves in USD');
});

test('recompute: account balance converts a foreign-currency transaction into the account currency', () => {
  const { FCStore } = makeStore({ now: NOW });
  FCStore.set('fxCache', [{ from: 'USD', to: 'EUR', rate: 0.92 }]);
  FCStore.set('accounts', [{ id: 'a1', name: 'EUR', currency: 'EUR', balance: 1000, openingBalance: 1000, _recomputed: true }]);
  FCStore.set('transactions', [
    { id: 't1', date: '2026-06-02', categoryId: 'cat_dining', accountId: 'a1', amountOriginal: -100, currencyOriginal: 'USD', currency: 'USD' },
  ]);
  FCStore.recompute();
  assert.equal(FCStore.list('accounts')[0].balance, 908);
});

test('recompute: net-worth goal converts every account into base', () => {
  const { FCStore } = makeStore({ now: NOW });
  FCStore.set('fxCache', [{ from: 'USD', to: 'EUR', rate: 0.5 }]);
  FCStore.set('accounts', [
    { id: 'a1', name: 'EUR', currency: 'EUR', balance: 1000, openingBalance: 1000, _recomputed: true },
    { id: 'a2', name: 'USD', currency: 'USD', balance: 1000, openingBalance: 1000, _recomputed: true },
  ]);
  FCStore.set('goals', [{ id: 'g1', type: 'net-worth', target: 5000, currency: 'EUR' }]);
  FCStore.recompute();
  assert.equal(FCStore.list('goals')[0].current, 1500);
});

test('recompute: rows in the Transfer category never count as spend, even without the flag', () => {
  const { FCStore } = makeStore({ now: NOW });
  FCStore.set('accounts', [{ id: 'a1', name: 'EUR', currency: 'EUR', balance: 0, openingBalance: 0, _recomputed: true }]);
  FCStore.set('budgets', [{ id: 'b1', categoryId: 'cat_transfer', month: '2026-06', amount: 200, currency: 'EUR' }]);
  FCStore.set('cards', [{ id: 'c1', name: 'Visa' }]);
  FCStore.set('transactions', [
    { id: 't1', date: '2026-06-02', categoryId: 'cat_transfer', category: 'Transfer', accountId: 'a1', cardId: 'c1', amountOriginal: -500, currency: 'EUR' },
  ]);
  FCStore.recompute();
  assert.equal(FCStore.list('budgets')[0].spent, 0);
  assert.equal(FCStore.list('cards')[0].cycleSpend, 0);
  assert.equal(FCStore.list('accounts')[0].balance, -500, 'the money still left the account');
});

test('recompute: pending rows dated in the future do not hit today\'s balance', () => {
  const { FCStore } = makeStore({ now: NOW });
  FCStore.set('accounts', [{ id: 'a1', name: 'EUR', currency: 'EUR', balance: 1000, openingBalance: 1000, _recomputed: true }]);
  FCStore.set('transactions', [
    { id: 't1', date: '2026-06-24', pending: true, categoryId: null, accountId: 'a1', amountOriginal: -1200, currency: 'EUR' },
  ]);
  FCStore.recompute();
  assert.equal(FCStore.list('accounts')[0].balance, 1000);
});

test('create(accounts) with an openingBalance but no balance mirror keeps the opening balance', () => {
  const { FCStore } = makeStore({ now: NOW });
  const row = FCStore.create('accounts', { name: 'New', currency: 'EUR', openingBalance: 500 });
  const stored = FCStore.list('accounts').find(a => a.id === row.id);
  assert.equal(stored.openingBalance, 500);
  assert.equal(stored.balance, 500);
});

test('snapshot strips the password and PIN hashes; restore rejects non-array tables', () => {
  const { FCStore } = makeStore({ now: NOW, profile: { id: 'p_test', baseCurrency: 'EUR', passwordHash: 'abc', pin: 'def', name: 'T' } });
  const blob = FCStore.snapshot();
  assert.equal(blob.profile.passwordHash, undefined);
  assert.equal(blob.profile.pin, undefined);
  assert.equal(blob.profile.name, 'T');
  assert.throws(() => FCStore.restore({ tables: { accounts: 'x' } }), /accounts/);
  assert.throws(() => FCStore.restore({ tables: { transactions: [{ id: 't1' }, 42] } }), /transactions/);
});

// ---------------------------------------------------------------------------
// insights.js
// ---------------------------------------------------------------------------

const CATEGORIES = [
  { id: 'cat_dining', name: 'Dining' },
  { id: 'cat_groceries', name: 'Groceries' },
  { id: 'cat_rent', name: 'Rent' },
  { id: 'cat_income', name: 'Income' },
  { id: 'cat_transfer', name: 'Transfer' },
  { id: 'cat_shopping', name: 'Shopping' },
];

function engine(tables, rates) {
  const store = {
    list: (t) => (tables[t] || []).slice(),
    getFxRate: (from, to) => (from === to ? 1 : (rates && rates[from + '>' + to]) || 1),
  };
  return loadEngine(['market.js', 'rentbuy.js', 'insights.js'], { FCStore: store, now: NOW }).FCInsights;
}
let seq = 0;
const tx = (date, categoryId, amount, extra) => Object.assign({
  id: 't' + (++seq), date, categoryId, amountOriginal: amount, currency: 'EUR',
}, extra || {});
function history() {
  const rows = [];
  for (const m of ['2026-03', '2026-04', '2026-05']) {
    rows.push(tx(m + '-01', 'cat_income', 3000));
    rows.push(tx(m + '-05', 'cat_dining', -300));
    rows.push(tx(m + '-06', 'cat_groceries', -400));
  }
  return rows;
}

test('a Transfer-category row without the flag is neither spend nor income', () => {
  const rows = history().concat([
    tx('2026-06-01', 'cat_income', 3000),
    tx('2026-06-02', 'cat_transfer', -1500),
    tx('2026-06-03', 'cat_transfer', 1500),
  ]);
  const p = engine({ categories: CATEGORIES, transactions: rows }).savingsPlan({ target: 0.2 });
  assert.equal(p.spend, 0);
  assert.equal(p.incomeBase, 3000);
});

test('recurring rules are converted to base before they become expected income or cost', () => {
  const eng = engine({ categories: CATEGORIES, transactions: history() }, { 'USD>EUR': 0.5 });
  const plan = eng.savingsPlan({ baseCurrency: 'EUR', target: 0.2, bills: [{ name: 'Salary', amount: 4000, currency: 'USD', freq: 'monthly', direction: 'in' }] });
  assert.equal(plan.incomeBase, 2000, 'a 4000 USD rule is 2000 EUR, not 4000');
  assert.equal(plan.incomeSource, 'rules');
  const cost = eng.recurringCost([{ name: 'Adobe', amount: 60, currency: 'USD', freq: 'monthly' }, { name: 'Gym', amount: 10, currency: 'EUR', freq: 'monthly' }], { baseCurrency: 'EUR' });
  assert.equal(cost.perMonth, 40);
});

test('fixed costs are counted, not projected: rent on day 1 does not declare the month lost', () => {
  const rows = history().concat([
    tx('2026-06-01', 'cat_income', 3000),
    tx('2026-06-01', 'cat_rent', -1200),
    tx('2026-06-03', 'cat_dining', -60),
  ]);
  const p = engine({ categories: CATEGORIES, transactions: rows }).savingsPlan({ target: 0.2, now: new Date(2026, 5, 3) });
  // Projection: rent stays 1200, dining 60 over 3 days projects to 600 -> 1800 of a 2400 allowance.
  assert.ok(approx(p.projectedSpend, 1800, 1e-6), 'projected ' + p.projectedSpend);
  assert.equal(p.status, 'ahead');
  assert.ok(p.projectedRate > 0.2);
});

test('Uncategorized is never the prescription; the plan reports how much is unsorted instead', () => {
  const rows = history().concat([
    tx('2026-06-01', 'cat_income', 3000),
    tx('2026-06-02', null, -1500),
    tx('2026-06-03', 'cat_dining', -400),
  ]);
  const p = engine({ categories: CATEGORIES, transactions: rows }).savingsPlan({ target: 0.2 });
  assert.equal(p.status, 'behind');
  assert.equal(p.prescription.name, 'Dining');
  assert.equal(p.uncategorized.spend, 1500);
  assert.equal(p.uncategorized.count, 1);
});

test('the prescription carries a whole-month cap for the budget, and a cap under 1 is not fixable', () => {
  const rows = history().concat([tx('2026-06-03', 'cat_dining', -900), tx('2026-06-05', 'cat_groceries', -130)]);
  const p = engine({ categories: CATEGORIES, transactions: rows }).savingsPlan({ target: 0.2 });
  assert.equal(p.prescription.name, 'Dining');
  assert.ok(approx(p.prescription.monthCap, 900 + p.prescription.cap, 1e-6));
  const edge = engine({ categories: CATEGORIES, transactions: history().concat([tx('2026-06-03', 'cat_dining', -2399.8)]) }).savingsPlan({ target: 0.2 });
  assert.equal(edge.prescription.fixable, false, 'a 20 cent cap is not a plan');
});

test('a refund in a spending category nets against spend instead of inflating income', () => {
  const rows = history().concat([
    tx('2026-06-01', 'cat_income', 3000),
    tx('2026-06-02', 'cat_shopping', -1000),
    tx('2026-06-04', 'cat_shopping', 800),   // returned the laptop
  ]);
  const p = engine({ categories: CATEGORIES, transactions: rows }).savingsPlan({ target: 0.2 });
  assert.equal(p.incomeBase, 3000);
  assert.equal(p.spend, 200);
});

test('goalPace reads targetDate as a local date', () => {
  const eng = engine({ categories: CATEGORIES, transactions: history() });
  // 3000 in, 700 out each month -> 2300 surplus. 2300 remaining, due next month.
  const pace = eng.goalPace({ target: 4600, current: 2300, targetDate: '2026-07-01' }, { baseCurrency: 'EUR' });
  assert.equal(pace.onTrack, true);
});

// ---------------------------------------------------------------------------
// annotate.js
// ---------------------------------------------------------------------------

test('parseAmountToken reads dot or space grouped whole numbers as thousands', () => {
  const A = loadEngine(['annotate.js']).FCAnnotate;
  assert.equal(A.parseAmountToken('1.234'), 1234);
  assert.equal(A.parseAmountToken('-1.500'), -1500);
  assert.equal(A.parseAmountToken('1 234'), 1234);
  assert.equal(A.parseAmountToken('1\u202f234,50'), 1234.5);
  assert.equal(A.parseAmountToken('12.50'), 12.5, 'two decimals is still a decimal');
});

test('a debit filed under an income category is never the prescription', () => {
  // Real-statement case: an outgoing transfer labelled like the employer landed in Income.
  const rows = history().concat([
    tx('2026-06-01', 'cat_income', 3000),
    tx('2026-06-02', 'cat_income', -1800),
    tx('2026-06-03', 'cat_dining', -500),
  ]);
  const p = engine({ categories: CATEGORIES, transactions: rows }).savingsPlan({ target: 0.2 });
  assert.equal(p.status, 'behind');
  assert.equal(p.prescription.name, 'Dining');
});
