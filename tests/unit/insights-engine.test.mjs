// Unit tests for the spending-retrospective engine in webapp/insights.js.
//
// The load-bearing risk here is the dual transaction shape. Seed/demo rows carry
// `category` (a NAME), `account` (a NAME), `amount`, and a precomputed
// `currencyConverted`. Rows written by the CRUD modals carry `categoryId`,
// `accountId`, `amountOriginal`. crud-modals.jsx writes both and calls them
// "legacy mirrors for screens using old shape". Code that groups by categoryId
// alone returns nothing for demo data, so these fixtures always mix both.
//
// Run: node --test tests/unit/insights-engine.test.mjs

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadEngine, approx } from './harness.mjs';

const NOW = '2026-06-10T12:00:00';   // pinned: "this month" is 2026-06

const CATEGORIES = [
  { id: 'cat_dining', name: 'Dining', icon: 'D', color: '#f59e0b' },
  { id: 'cat_groceries', name: 'Groceries', icon: 'G', color: '#16a34a' },
  { id: 'cat_transfer', name: 'Transfer', icon: 'T', color: '#888' },
];

/** Build an engine bound to fixture tables. */
function makeInsights(tables, opts = {}) {
  const store = {
    list: (t) => (tables[t] || []).slice(),
    getFxRate: (from, to) => {
      if (!from || !to || from === to) return 1;
      if (from === 'USD' && to === 'EUR') return 0.92;
      if (from === 'GBP' && to === 'EUR') return 1.17;
      return 1;
    },
  };
  // Both files, in page order: insights.js uses FCRentBuy.futureValue.
  const sandbox = loadEngine(['market.js', 'rentbuy.js', 'insights.js'], { FCStore: store, now: opts.now || NOW });
  return sandbox.FCInsights;
}

const leak = (r, id) => r.categoryLeaks.find((l) => l.categoryId === id);

// ---------------------------------------------------------------------------
// The dual-shape contract
// ---------------------------------------------------------------------------

test('legacy and modern rows land in the same category bucket', () => {
  const tables = {
    categories: CATEGORIES,
    transactions: [
      // modern shape
      { id: 'a', date: '2026-06-02', categoryId: 'cat_dining', amountOriginal: -30, currency: 'EUR' },
      // legacy shape: category NAME, plain amount
      { id: 'b', date: '2026-06-03', category: 'Dining', amount: -20, currency: 'EUR' },
      // baseline months so the comparison is live
      { id: 'c', date: '2026-05-02', category: 'Dining', amount: -10, currency: 'EUR' },
      { id: 'd', date: '2026-04-02', categoryId: 'cat_dining', amountOriginal: -10, currency: 'EUR' },
      { id: 'e', date: '2026-03-02', category: 'Dining', amount: -10, currency: 'EUR' },
    ],
  };
  const r = makeInsights(tables).buildInsights({ baseCurrency: 'EUR' });
  const dining = leak(r, 'cat_dining');
  assert.ok(dining, 'Dining bucket must exist - name-shaped rows were dropped');
  assert.ok(approx(dining.current, 50, 1e-9), `current spend ${dining.current} != 50`);
  assert.ok(approx(dining.baseline, 10, 1e-9), `baseline ${dining.baseline} != 10`);
});

test('rows with no category at all are bucketed, not dropped', () => {
  const tables = {
    categories: CATEGORIES,
    transactions: [
      { id: 'a', date: '2026-06-02', amount: -40, currency: 'EUR' },
      { id: 'b', date: '2026-05-02', amount: -10, currency: 'EUR' },
      { id: 'c', date: '2026-04-02', amount: -10, currency: 'EUR' },
    ],
  };
  const r = makeInsights(tables).buildInsights({ baseCurrency: 'EUR' });
  assert.ok(r.categoryLeaks.length > 0);
  assert.ok(r.categoryLeaks.some((l) => l.categoryId === '__uncategorized'));
});

// ---------------------------------------------------------------------------
// Transfer exclusion — the bug the original design would have shipped
// ---------------------------------------------------------------------------

test('transfers are excluded from spend, keyed on t.transfer not t.transferId', () => {
  // Regression guard: filtering on `transferId` (which the README erDiagram
  // claims exists) matches nothing, so this 500 transfer would top the list.
  const tables = {
    categories: CATEGORIES,
    transactions: [
      { id: 'tr', date: '2026-06-05', category: 'Transfer', amount: -500, currency: 'EUR', transfer: true },
      { id: 'a', date: '2026-06-02', categoryId: 'cat_dining', amountOriginal: -30, currency: 'EUR' },
      { id: 'b', date: '2026-05-02', categoryId: 'cat_dining', amountOriginal: -10, currency: 'EUR' },
      { id: 'c', date: '2026-04-02', categoryId: 'cat_dining', amountOriginal: -10, currency: 'EUR' },
    ],
  };
  const r = makeInsights(tables).buildInsights({ baseCurrency: 'EUR' });
  assert.equal(leak(r, 'cat_transfer'), undefined, 'transfer must not be a leak');
  assert.ok(!r.topExpenses.some((t) => t.id === 'tr'), 'transfer must not be a top expense');
  assert.equal(r.topExpenses[0].id, 'a');
});

test('income is excluded from spend aggregates', () => {
  const tables = {
    categories: CATEGORIES,
    transactions: [
      { id: 'pay', date: '2026-06-01', category: 'Income', amount: 3450, currency: 'EUR' },
      { id: 'a', date: '2026-06-02', categoryId: 'cat_dining', amountOriginal: -30, currency: 'EUR' },
      { id: 'b', date: '2026-05-02', categoryId: 'cat_dining', amountOriginal: -10, currency: 'EUR' },
      { id: 'c', date: '2026-04-02', categoryId: 'cat_dining', amountOriginal: -10, currency: 'EUR' },
    ],
  };
  const r = makeInsights(tables).buildInsights({ baseCurrency: 'EUR' });
  assert.ok(!r.topExpenses.some((t) => t.id === 'pay'));
});

// ---------------------------------------------------------------------------
// FX
// ---------------------------------------------------------------------------

test('currencyConverted is trusted when present; otherwise the row is converted', () => {
  const tables = {
    categories: CATEGORIES,
    transactions: [
      // precomputed: -129 USD already converted to -118.62 EUR
      { id: 'a', date: '2026-06-02', categoryId: 'cat_dining', amount: -129, currency: 'USD', currencyConverted: -118.62 },
      // not precomputed: -100 USD must become -92 EUR via the rate table
      { id: 'b', date: '2026-06-03', categoryId: 'cat_groceries', amount: -100, currency: 'USD' },
      { id: 'c', date: '2026-05-02', categoryId: 'cat_dining', amount: -10, currency: 'EUR' },
      { id: 'd', date: '2026-04-02', categoryId: 'cat_groceries', amount: -10, currency: 'EUR' },
    ],
  };
  const r = makeInsights(tables).buildInsights({ baseCurrency: 'EUR' });
  assert.ok(approx(leak(r, 'cat_dining').current, 118.62, 1e-9));
  assert.ok(approx(leak(r, 'cat_groceries').current, 92, 1e-9));
});

// ---------------------------------------------------------------------------
// Baseline window
// ---------------------------------------------------------------------------

test('the baseline excludes the current month', () => {
  // A partial current month must not drag its own average down.
  const tables = {
    categories: CATEGORIES,
    transactions: [
      { id: 'a', date: '2026-06-02', categoryId: 'cat_dining', amountOriginal: -300, currency: 'EUR' },
      { id: 'b', date: '2026-05-02', categoryId: 'cat_dining', amountOriginal: -60, currency: 'EUR' },
      { id: 'c', date: '2026-04-02', categoryId: 'cat_dining', amountOriginal: -60, currency: 'EUR' },
      { id: 'd', date: '2026-03-02', categoryId: 'cat_dining', amountOriginal: -60, currency: 'EUR' },
    ],
  };
  const r = makeInsights(tables).buildInsights({ baseCurrency: 'EUR', months: 3 });
  const dining = leak(r, 'cat_dining');
  assert.ok(approx(dining.baseline, 60, 1e-9), `baseline ${dining.baseline} != 60`);
  assert.ok(approx(dining.deltaAbs, 240, 1e-9));
  assert.ok(approx(dining.deltaPct, 4, 1e-9), 'a 300 vs 60 month is +400%');
});

test('leaks are sorted by absolute overspend, biggest first', () => {
  const tables = {
    categories: CATEGORIES,
    transactions: [
      { id: 'a', date: '2026-06-02', categoryId: 'cat_dining', amountOriginal: -100, currency: 'EUR' },
      { id: 'b', date: '2026-06-03', categoryId: 'cat_groceries', amountOriginal: -400, currency: 'EUR' },
      { id: 'c', date: '2026-05-02', categoryId: 'cat_dining', amountOriginal: -10, currency: 'EUR' },
      { id: 'd', date: '2026-05-03', categoryId: 'cat_groceries', amountOriginal: -50, currency: 'EUR' },
      { id: 'e', date: '2026-04-02', categoryId: 'cat_dining', amountOriginal: -10, currency: 'EUR' },
      { id: 'f', date: '2026-04-03', categoryId: 'cat_groceries', amountOriginal: -50, currency: 'EUR' },
    ],
  };
  const r = makeInsights(tables).buildInsights({ baseCurrency: 'EUR' });
  assert.equal(r.categoryLeaks[0].categoryId, 'cat_groceries');
});

// ---------------------------------------------------------------------------
// Empty state
// ---------------------------------------------------------------------------

test('under two months of history returns the empty-state shape', () => {
  const tables = {
    categories: CATEGORIES,
    transactions: [
      { id: 'a', date: '2026-06-02', categoryId: 'cat_dining', amountOriginal: -30, currency: 'EUR' },
      { id: 'b', date: '2026-06-05', categoryId: 'cat_dining', amountOriginal: -20, currency: 'EUR' },
    ],
  };
  const r = makeInsights(tables).buildInsights({ baseCurrency: 'EUR' });
  assert.equal(r.monthsOfHistory, 1);
  assert.equal(r.hasBaseline, false);
  assert.equal(r.categoryLeaks.length, 0);
  // Top expenses still work with one month - they need no baseline.
  assert.equal(r.topExpenses.length, 2);
});

test('no transactions at all is handled without throwing', () => {
  const r = makeInsights({ categories: CATEGORIES, transactions: [] }).buildInsights({ baseCurrency: 'EUR' });
  assert.equal(r.monthsOfHistory, 0);
  assert.equal(r.topExpenses.length, 0);
  assert.equal(r.goalImpact, null);
});

// ---------------------------------------------------------------------------
// Top expenses
// ---------------------------------------------------------------------------

test('top expenses are the five largest single outflows this month', () => {
  const txs = [];
  for (let i = 1; i <= 8; i++) {
    txs.push({ id: 'x' + i, date: '2026-06-0' + i, categoryId: 'cat_dining', amountOriginal: -i * 10, currency: 'EUR' });
  }
  txs.push({ id: 'old', date: '2026-05-01', categoryId: 'cat_dining', amountOriginal: -9999, currency: 'EUR' });
  const r = makeInsights({ categories: CATEGORIES, transactions: txs }).buildInsights({ baseCurrency: 'EUR' });
  assert.equal(r.topExpenses.length, 5);
  assert.equal(r.topExpenses[0].id, 'x8');
  assert.ok(!r.topExpenses.some((t) => t.id === 'old'), 'last month must not appear');
});

// ---------------------------------------------------------------------------
// Leak projection (uses the same compounding as the rent-vs-buy engine)
// ---------------------------------------------------------------------------

test('leak projection reports a yearly cost and a compounded 5-year cost', () => {
  const tables = {
    categories: CATEGORIES,
    transactions: [
      { id: 'a', date: '2026-06-02', categoryId: 'cat_dining', amountOriginal: -260, currency: 'EUR' },
      // All three baseline months must be populated: the engine averages over
      // the whole window, so a missing month lowers the baseline on purpose.
      { id: 'b', date: '2026-05-02', categoryId: 'cat_dining', amountOriginal: -20, currency: 'EUR' },
      { id: 'c', date: '2026-04-02', categoryId: 'cat_dining', amountOriginal: -20, currency: 'EUR' },
      { id: 'd', date: '2026-03-02', categoryId: 'cat_dining', amountOriginal: -20, currency: 'EUR' },
    ],
  };
  const r = makeInsights(tables).buildInsights({ baseCurrency: 'EUR' });
  const p = r.leakProjection.find((x) => x.categoryId === 'cat_dining');
  assert.ok(approx(p.perYear, 240 * 12, 1e-9));
  assert.ok(p.futureValue5y > p.perYear * 5, 'compounding must beat the plain sum');
});

// ---------------------------------------------------------------------------
// Streaks
// ---------------------------------------------------------------------------

test('savings rate is computed per month from income and outflow', () => {
  const tables = {
    categories: CATEGORIES,
    transactions: [
      { id: 'i1', date: '2026-05-01', category: 'Income', amount: 1000, currency: 'EUR' },
      { id: 'e1', date: '2026-05-02', categoryId: 'cat_dining', amountOriginal: -250, currency: 'EUR' },
      { id: 'i2', date: '2026-04-01', category: 'Income', amount: 1000, currency: 'EUR' },
      { id: 'e2', date: '2026-04-02', categoryId: 'cat_dining', amountOriginal: -500, currency: 'EUR' },
    ],
  };
  const r = makeInsights(tables).buildInsights({ baseCurrency: 'EUR' });
  const may = r.savingsRate.find((m) => m.ym === '2026-05');
  const apr = r.savingsRate.find((m) => m.ym === '2026-04');
  assert.ok(approx(may.rate, 0.75, 1e-9), `may ${may.rate}`);
  assert.ok(approx(apr.rate, 0.5, 1e-9), `apr ${apr.rate}`);
});

test('a reset budget month does not count toward the under-budget streak', () => {
  // spentBaseline / _resetSpent let the user zero a budget without deleting
  // transactions. Counting that as a win would be a lie.
  const tables = {
    categories: CATEGORIES,
    transactions: [],
    budgets: [
      { id: 'b1', categoryId: 'cat_dining', month: '2026-05', amount: 200, spent: 100, spentBaseline: 0 },
      { id: 'b2', categoryId: 'cat_dining', month: '2026-04', amount: 200, spent: 0, spentBaseline: 380 },
      { id: 'b3', categoryId: 'cat_dining', month: '2026-03', amount: 200, spent: 50, spentBaseline: 0 },
    ],
  };
  const r = makeInsights(tables).buildInsights({ baseCurrency: 'EUR' });
  assert.ok(r.underBudgetStreak === null || r.underBudgetStreak.months <= 1,
    'the reset month must break the streak, not extend it');
});

test('no-spend days counts distinct days this month with no outflow', () => {
  const tables = {
    categories: CATEGORIES,
    transactions: [
      { id: 'a', date: '2026-06-02', categoryId: 'cat_dining', amountOriginal: -30, currency: 'EUR' },
      { id: 'b', date: '2026-06-03', categoryId: 'cat_dining', amountOriginal: -20, currency: 'EUR' },
    ],
  };
  const r = makeInsights(tables).buildInsights({ baseCurrency: 'EUR' });
  // Pinned clock is 2026-06-10, so 10 days elapsed and 2 had spending.
  assert.equal(r.noSpendDays, 8);
});

// ---------------------------------------------------------------------------
// Goal impact
// ---------------------------------------------------------------------------

test('goal impact reports months saved when half the top leak is redirected', () => {
  const tables = {
    categories: CATEGORIES,
    transactions: [
      { id: 'a', date: '2026-06-02', categoryId: 'cat_dining', amountOriginal: -420, currency: 'EUR' },
      { id: 'b', date: '2026-05-02', categoryId: 'cat_dining', amountOriginal: -20, currency: 'EUR' },
      { id: 'c', date: '2026-04-02', categoryId: 'cat_dining', amountOriginal: -20, currency: 'EUR' },
      { id: 'i1', date: '2026-05-01', category: 'Income', amount: 2000, currency: 'EUR' },
      { id: 'i2', date: '2026-04-01', category: 'Income', amount: 2000, currency: 'EUR' },
    ],
    goals: [
      { id: 'g1', name: 'Emergency fund', type: 'save', target: 6000, current: 1000, currency: 'EUR' },
    ],
  };
  const r = makeInsights(tables).buildInsights({ baseCurrency: 'EUR' });
  assert.ok(r.goalImpact, 'expected a goal impact');
  assert.equal(r.goalImpact.goalId, 'g1');
  assert.ok(r.goalImpact.monthsSaved > 0);
});

test('a fully funded goal is not offered as an impact target', () => {
  const tables = {
    categories: CATEGORIES,
    transactions: [
      { id: 'a', date: '2026-06-02', categoryId: 'cat_dining', amountOriginal: -420, currency: 'EUR' },
      { id: 'b', date: '2026-05-02', categoryId: 'cat_dining', amountOriginal: -20, currency: 'EUR' },
      { id: 'c', date: '2026-04-02', categoryId: 'cat_dining', amountOriginal: -20, currency: 'EUR' },
    ],
    goals: [{ id: 'g1', name: 'Done', type: 'save', target: 1000, current: 1000, currency: 'EUR' }],
  };
  const r = makeInsights(tables).buildInsights({ baseCurrency: 'EUR' });
  assert.equal(r.goalImpact, null);
});
