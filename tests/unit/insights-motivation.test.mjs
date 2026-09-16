// Unit tests for the motivational layer helpers in webapp/insights.js.
//
// The rule every one of these helpers shares: return null rather than a guess
// when the inputs cannot support an honest answer. A confident wrong number on
// a money screen is worse than an empty slot, so "returns null" is asserted as
// hard as the happy paths.
//
// Run: node --test tests/unit/insights-motivation.test.mjs

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadEngine, approx } from './harness.mjs';

const NOW = '2026-06-10T12:00:00';   // pinned: June 2026, day 10 of 30

const CATEGORIES = [
  { id: 'cat_dining', name: 'Dining', icon: 'D' },
  { id: 'cat_groceries', name: 'Groceries', icon: 'G' },
];

function makeInsights(tables) {
  const store = {
    list: (t) => (tables[t] || []).slice(),
    getFxRate: (from, to) => (!from || !to || from === to ? 1 : 1),
  };
  return loadEngine(['market.js', 'rentbuy.js', 'insights.js'], { FCStore: store, now: NOW }).FCInsights;
}

/** Two steady months: income 2000, spend 1000, so the surplus is 1000/month. */
const STEADY = [
  { id: 'i1', date: '2026-05-01', category: 'Income', amount: 2000, currency: 'EUR' },
  { id: 'e1', date: '2026-05-05', categoryId: 'cat_dining', amountOriginal: -1000, currency: 'EUR' },
  { id: 'i2', date: '2026-04-01', category: 'Income', amount: 2000, currency: 'EUR' },
  { id: 'e2', date: '2026-04-05', categoryId: 'cat_dining', amountOriginal: -1000, currency: 'EUR' },
];

// ---------------------------------------------------------------------------
// futureValue
//
// Lives in insights.js rather than rentbuy.js: every page loads this module for
// the nudges, while rentbuy.js is mortgage math only the Rent vs. buy page needs.
// ---------------------------------------------------------------------------

test('futureValue: zero rate is a plain sum of contributions', () => {
  const eng = makeInsights({ categories: CATEGORIES, transactions: [] });
  assert.ok(approx(eng.futureValue(100, 0, 5), 6000, 1e-9));
});

test('futureValue: a positive rate beats the plain sum', () => {
  const eng = makeInsights({ categories: CATEGORIES, transactions: [] });
  assert.ok(eng.futureValue(240, 0.06, 5) > 240 * 60);
});

test('futureValue: uses exact-annual conversion, not a nominal r/12', () => {
  // r/12 compounds to more than r over a year, which would overstate every
  // "what this habit costs you" figure on the Insights screen.
  const eng = makeInsights({ categories: CATEGORIES, transactions: [] });
  const exact = eng.futureValue(100, 0.12, 1);
  const nominal = 100 * ((Math.pow(1 + 0.12 / 12, 12) - 1) / (0.12 / 12));
  assert.ok(exact < nominal, 'exact-annual must be below the nominal form');
});

// ---------------------------------------------------------------------------
// goalPace
// ---------------------------------------------------------------------------

test('goalPace: ETA follows the measured monthly surplus', () => {
  const eng = makeInsights({ categories: CATEGORIES, transactions: STEADY });
  const p = eng.goalPace({ id: 'g', name: 'Fund', target: 6000, current: 1000 }, { baseCurrency: 'EUR' });
  assert.ok(approx(p.perMonth, 1000, 1e-9), 'pace was ' + p.perMonth);
  assert.ok(approx(p.monthsLeft, 5, 1e-9), 'months was ' + p.monthsLeft);
  assert.equal(p.etaLabel, '5 months');
});

test('goalPace: a funded goal returns null', () => {
  const eng = makeInsights({ categories: CATEGORIES, transactions: STEADY });
  assert.equal(eng.goalPace({ target: 1000, current: 1000 }, { baseCurrency: 'EUR' }), null);
});

test('goalPace: zero surplus reports no ETA instead of Infinity months', () => {
  const broke = [
    { id: 'i', date: '2026-05-01', category: 'Income', amount: 2000, currency: 'EUR' },
    { id: 'e', date: '2026-05-05', categoryId: 'cat_dining', amountOriginal: -2000, currency: 'EUR' },
  ];
  const eng = makeInsights({ categories: CATEGORIES, transactions: broke });
  const p = eng.goalPace({ target: 5000, current: 0 }, { baseCurrency: 'EUR' });
  assert.equal(p.monthsLeft, null);
  assert.equal(p.etaLabel, null);
  assert.equal(p.onTrack, false);
});

test('goalPace: an explicit perMonth overrides the measured pace', () => {
  const eng = makeInsights({ categories: CATEGORIES, transactions: [] });
  const p = eng.goalPace({ target: 1200, current: 0 }, { baseCurrency: 'EUR', perMonth: 100 });
  assert.ok(approx(p.monthsLeft, 12, 1e-9));
});

// ---------------------------------------------------------------------------
// budgetPace
// ---------------------------------------------------------------------------

test('budgetPace: projects the whole month from the pace so far', () => {
  // Day 10 of 30: 200 spent projects to 600 against a 300 cap.
  const eng = makeInsights({ categories: CATEGORIES, transactions: [] });
  const p = eng.budgetPace({ categoryId: 'cat_dining', month: '2026-06', amount: 300, spent: 200 },
    { baseCurrency: 'EUR' });
  assert.equal(p.dayOfMonth, 10);
  assert.equal(p.daysInMonth, 30);
  assert.ok(approx(p.expected, 100, 1e-9), 'expected was ' + p.expected);
  assert.ok(approx(p.projected, 600, 1e-9), 'projected was ' + p.projected);
  assert.equal(p.verdict, 'over');
  assert.ok(approx(p.overBy, 300, 1e-9));
});

test('budgetPace: spending under the calendar pace reads as ahead', () => {
  const eng = makeInsights({ categories: CATEGORIES, transactions: [] });
  const p = eng.budgetPace({ month: '2026-06', amount: 300, spent: 20 }, { baseCurrency: 'EUR' });
  assert.equal(p.verdict, 'ahead');
});

test('budgetPace: a reset budget is flagged so callers can discount it', () => {
  const eng = makeInsights({ categories: CATEGORIES, transactions: [] });
  const p = eng.budgetPace({ month: '2026-06', amount: 300, spent: 0, spentBaseline: 400 },
    { baseCurrency: 'EUR' });
  assert.equal(p.wasReset, true);
});

test('budgetPace: a budget with no cap returns null', () => {
  const eng = makeInsights({ categories: CATEGORIES, transactions: [] });
  assert.equal(eng.budgetPace({ month: '2026-06' }, { baseCurrency: 'EUR' }), null);
});

test('budgetPace: the legacy `budget` mirror is accepted as the cap', () => {
  const eng = makeInsights({ categories: CATEGORIES, transactions: [] });
  const p = eng.budgetPace({ month: '2026-06', budget: 300, spent: 200 }, { baseCurrency: 'EUR' });
  assert.equal(p.cap, 300);
});

// ---------------------------------------------------------------------------
// recurringCost
// ---------------------------------------------------------------------------

test('recurringCost: normalizes weekly and yearly rules to a monthly figure', () => {
  const eng = makeInsights({ categories: CATEGORIES, transactions: [] });
  const c = eng.recurringCost([
    { name: 'Netflix', amount: -18, freq: 'monthly' },
    { name: 'Insurance', amount: -1200, freq: 'yearly' },              // 100/mo
    { name: 'Coffee club', amount: -12, freq: 'weekly' },              // 52/mo
    { name: 'Salary', amount: 3000, freq: 'monthly', direction: 'in' } // ignored
  ], { baseCurrency: 'EUR' });
  assert.ok(approx(c.perMonth, 18 + 100 + 52, 1e-9), 'perMonth was ' + c.perMonth);
  assert.ok(approx(c.perYear, c.perMonth * 12, 1e-9));
  assert.equal(c.biggest.name, 'Insurance');
  assert.ok(c.futureValue5y > c.perYear * 5, 'compounding must beat the plain sum');
});

test('recurringCost: no outflow rules returns null', () => {
  const eng = makeInsights({ categories: CATEGORIES, transactions: [] });
  assert.equal(eng.recurringCost([{ name: 'Salary', amount: 3000, direction: 'in' }],
    { baseCurrency: 'EUR' }), null);
});

// ---------------------------------------------------------------------------
// savingsMomentum
// ---------------------------------------------------------------------------

test('savingsMomentum: reports direction against the previous month', () => {
  const rows = [
    { id: 'i1', date: '2026-04-01', category: 'Income', amount: 1000, currency: 'EUR' },
    { id: 'e1', date: '2026-04-05', categoryId: 'cat_dining', amountOriginal: -500, currency: 'EUR' },
    { id: 'i2', date: '2026-05-01', category: 'Income', amount: 1000, currency: 'EUR' },
    { id: 'e2', date: '2026-05-05', categoryId: 'cat_dining', amountOriginal: -250, currency: 'EUR' },
  ];
  const m = makeInsights({ categories: CATEGORIES, transactions: rows })
    .savingsMomentum({ baseCurrency: 'EUR' });
  assert.equal(m.direction, 'up');
  assert.ok(approx(m.current.rate, 0.75, 1e-9));
  assert.ok(approx(m.previous.rate, 0.5, 1e-9));
  assert.equal(m.isBest, true);
});

test('savingsMomentum: months without income are skipped, not scored as 0%', () => {
  const rows = [
    { id: 'e', date: '2026-04-05', categoryId: 'cat_dining', amountOriginal: -500, currency: 'EUR' },
    { id: 'i', date: '2026-05-01', category: 'Income', amount: 1000, currency: 'EUR' },
  ];
  const m = makeInsights({ categories: CATEGORIES, transactions: rows })
    .savingsMomentum({ baseCurrency: 'EUR' });
  assert.equal(m.months, 1);
  assert.equal(m.previous, null);
});

test('savingsMomentum: no data returns null', () => {
  assert.equal(makeInsights({ categories: CATEGORIES, transactions: [] })
    .savingsMomentum({ baseCurrency: 'EUR' }), null);
});

// ---------------------------------------------------------------------------
// netWorthMomentum
// ---------------------------------------------------------------------------

test('netWorthMomentum: counts consecutive positive-flow months from the latest', () => {
  const rows = [
    { id: 'a', date: '2026-03-01', category: 'Income', amount: 1000, currency: 'EUR' },
    { id: 'b', date: '2026-03-05', categoryId: 'cat_dining', amountOriginal: -1500, currency: 'EUR' },
    { id: 'c', date: '2026-04-01', category: 'Income', amount: 1000, currency: 'EUR' },
    { id: 'd', date: '2026-04-05', categoryId: 'cat_dining', amountOriginal: -400, currency: 'EUR' },
    { id: 'e', date: '2026-05-01', category: 'Income', amount: 1000, currency: 'EUR' },
    { id: 'f', date: '2026-05-05', categoryId: 'cat_dining', amountOriginal: -200, currency: 'EUR' },
  ];
  const m = makeInsights({ categories: CATEGORIES, transactions: rows })
    .netWorthMomentum({ baseCurrency: 'EUR' });
  assert.equal(m.upMonths, 2, 'March was negative and must break the streak');
  assert.equal(m.bestMonth.ym, '2026-05');
});

// ---------------------------------------------------------------------------
// nudge
// ---------------------------------------------------------------------------

test('nudge: a screen with nothing to say returns null rather than filler', () => {
  const eng = makeInsights({ categories: CATEGORIES, transactions: STEADY });
  assert.equal(eng.nudge('settings', { baseCurrency: 'EUR' }), null);
});

test('nudge home: stays silent - the savings story belongs to the plan card', () => {
  // Home renders FC.SavingsPlanCard (savingsPlan) above the nudge slot. Saying
  // the savings rate a second time here would be the same fact twice.
  const eng = makeInsights({ categories: CATEGORIES, transactions: STEADY });
  assert.equal(eng.nudge('home', { baseCurrency: 'EUR' }), null);
  assert.ok(eng.savingsPlan({ baseCurrency: 'EUR' }), 'the plan still has the data');
});

test('nudge goals: flags goals that are not moving at all', () => {
  const broke = [
    { id: 'i', date: '2026-05-01', category: 'Income', amount: 2000, currency: 'EUR' },
    { id: 'e', date: '2026-05-05', categoryId: 'cat_dining', amountOriginal: -2000, currency: 'EUR' },
  ];
  const eng = makeInsights({ categories: CATEGORIES, transactions: broke });
  const n = eng.nudge('goals', {
    baseCurrency: 'EUR',
    goals: [{ id: 'g', name: 'Fund', target: 5000, current: 0 }],
  });
  assert.equal(n.tone, 'bad');
  assert.ok(/not moving/.test(n.title), n.title);
});

test('nudge goals: with no open goals there is nothing to say', () => {
  const eng = makeInsights({ categories: CATEGORIES, transactions: STEADY });
  assert.equal(eng.nudge('goals', { baseCurrency: 'EUR', goals: [] }), null);
});

test('nudge budgets: warns from pace, before the cap is actually breached', () => {
  const eng = makeInsights({ categories: CATEGORIES, transactions: [] });
  const n = eng.nudge('budgets', {
    baseCurrency: 'EUR',
    budgets: [{ id: 'b', cat: 'Dining', month: '2026-06', amount: 300, spent: 200 }],
  });
  assert.equal(n.tone, 'bad');
  assert.ok(/Dining/.test(n.title), n.title);
  assert.ok(/Day 10 of 30/.test(n.detail), n.detail);
});

test('nudge budgets: reset budgets are excluded from the verdict', () => {
  const eng = makeInsights({ categories: CATEGORIES, transactions: [] });
  const n = eng.nudge('budgets', {
    baseCurrency: 'EUR',
    budgets: [{ id: 'b', cat: 'Dining', month: '2026-06', amount: 300, spent: 200, spentBaseline: 500 }],
  });
  assert.equal(n, null, 'the only budget was reset, so there is no honest verdict');
});

test('nudge recurring: totals the subscription load and compounds it', () => {
  const eng = makeInsights({ categories: CATEGORIES, transactions: [] });
  const n = eng.nudge('recurring', {
    baseCurrency: 'EUR',
    bills: [{ name: 'Netflix', amount: -20, freq: 'monthly' }],
  });
  assert.ok(/20 EUR a month/.test(n.title), n.title);
  assert.ok(/240 EUR a year/.test(n.detail), n.detail);
});

test('nudge transactions: counts only rows no category resolves for', () => {
  const rows = [
    { id: 'a', date: '2026-06-01', amount: -10, currency: 'EUR' },                       // uncategorized
    { id: 'b', date: '2026-06-02', category: 'Dining', amount: -10, currency: 'EUR' },   // resolves by name
    { id: 'c', date: '2026-06-03', categoryId: 'cat_dining', amountOriginal: -10, currency: 'EUR' },
    { id: 'd', date: '2026-06-04', amount: -10, currency: 'EUR', transfer: true },       // transfers exempt
  ];
  const eng = makeInsights({ categories: CATEGORIES, transactions: rows });
  const n = eng.nudge('transactions', { baseCurrency: 'EUR', transactions: rows });
  assert.ok(/^1 transaction still uncategorized/.test(n.title), n.title);
});

test('nudge accounts: silent when cash is inside the emergency buffer', () => {
  // 1000/mo average spend gives a 3000 buffer, so 2000 of cash is not idle.
  const eng = makeInsights({ categories: CATEGORIES, transactions: STEADY });
  const n = eng.nudge('accounts', {
    baseCurrency: 'EUR',
    accounts: [{ id: 'a', type: 'checking', balance: 2000 }],
  });
  assert.equal(n, null);
});

test('nudge accounts: flags cash beyond the buffer with what it could earn', () => {
  const eng = makeInsights({ categories: CATEGORIES, transactions: STEADY });
  const n = eng.nudge('accounts', {
    baseCurrency: 'EUR',
    accounts: [{ id: 'a', type: 'checking', balance: 10000 }],
  });
  assert.ok(n && /sitting idle/.test(n.title), n && n.title);
  assert.ok(/7000/.test(n.title), n.title);
});

test('nudge cards: only credit cards count as borrowed money', () => {
  const eng = makeInsights({ categories: CATEGORIES, transactions: STEADY });
  assert.equal(eng.nudge('cards', {
    baseCurrency: 'EUR',
    cards: [{ id: 'c', kind: 'debit', cycleSpend: 400 }],
  }), null);
  const n = eng.nudge('cards', {
    baseCurrency: 'EUR',
    cards: [{ id: 'c', kind: 'credit', cycleSpend: 400 }],
  });
  assert.ok(/400 EUR on credit/.test(n.title), n.title);
});
