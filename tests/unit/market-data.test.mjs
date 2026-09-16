// Unit tests for window.FCMarket (webapp/market.js) and its two consumers.
//
// The point of market.js is that the numbers driving every projection are in
// one dated, sourced place. Two failure modes are worth pinning:
//
//   1. A figure gets edited into nonsense (a percentage written as 6 not 0.06).
//   2. The literal fallbacks inside rentbuy.js and insights.js drift away from
//      market.js, so the app silently projects two different worlds depending
//      on whether market.js happened to load.
//
// Run from C:\Users\mtx\desktop\Finance\tests:  npm run test:unit

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadEngine, approx } from './harness.mjs';

const { FCMarket } = loadEngine('market.js');

// ---------------------------------------------------------------------------
// The data itself
// ---------------------------------------------------------------------------

test('every series carries a value, a kind, a date and a source', () => {
  const kinds = new Set(['spot', 'outlook', 'observed']);
  for (const key of FCMarket.keys()) {
    const s = FCMarket.series(key);
    assert.equal(typeof s.value, 'number', key + ' value');
    assert.ok(isFinite(s.value), key + ' value is finite');
    assert.ok(kinds.has(s.kind), key + ' kind was ' + s.kind);
    assert.ok(s.date && s.label && s.source, key + ' is missing provenance');
  }
});

test('rates are stored as fractions, not percentages', () => {
  // The whole file is rates. A 6.76 that should have been 0.0676 would inflate
  // every projection a hundredfold and still render as a plausible-looking page.
  for (const key of FCMarket.keys()) {
    const v = FCMarket.series(key).value;
    assert.ok(v > -0.5 && v < 0.5, key + ' looks like a percentage: ' + v);
  }
});

test('rate() falls back for an unknown key rather than throwing', () => {
  assert.equal(FCMarket.rate('no-such-series', 0.042), 0.042);
  assert.equal(FCMarket.rate('equityGlobal', 0.042), FCMarket.series('equityGlobal').value);
});

test('ageMonths counts whole months from asOf and never goes negative', () => {
  const [y, m, d] = FCMarket.asOf.split('-').map(Number);
  assert.equal(FCMarket.ageMonths(new Date(y, m - 1, d)), 0);
  assert.equal(FCMarket.ageMonths(new Date(y, m - 1 + 7, d)), 7);
  // One day short of the anniversary is still the previous month.
  assert.equal(FCMarket.ageMonths(new Date(y, m - 1 + 7, d - 1)), 6);
  assert.equal(FCMarket.ageMonths(new Date(y - 2, m - 1, d)), 0, 'a past date clamps to 0');
});

test('isStale trips exactly at the declared threshold', () => {
  const [y, m, d] = FCMarket.asOf.split('-').map(Number);
  const n = FCMarket.staleAfterMonths;
  assert.equal(FCMarket.isStale(new Date(y, m - 1 + n - 1, d)), false);
  assert.equal(FCMarket.isStale(new Date(y, m - 1 + n, d)), true);
});

// ---------------------------------------------------------------------------
// Anti-drift: the consumers and their fallbacks
// ---------------------------------------------------------------------------

test('rent-vs-buy presets read their rates from FCMarket', () => {
  const { FCRentBuy } = loadEngine(['market.js', 'rentbuy.js']);
  assert.equal(FCRentBuy.PRESETS.generic.rate, FCMarket.rate('mortgageUS30'));
  assert.equal(FCRentBuy.PRESETS.france.rate, FCMarket.rate('mortgageFR25'));
  assert.equal(FCRentBuy.PRESETS.generic.investReturn, FCMarket.rate('equityGlobal'));
  assert.equal(FCRentBuy.PRESETS.france.investReturn, FCMarket.rate('equityGlobal'));
});

test('rentbuy.js without market.js falls back to the same numbers', () => {
  // rentbuy.js promises to be pure math with no dependencies. It keeps that
  // promise via literal fallbacks -- which are only safe while they agree.
  const alone = loadEngine('rentbuy.js').FCRentBuy;
  const wired = loadEngine(['market.js', 'rentbuy.js']).FCRentBuy;
  for (const preset of ['generic', 'france']) {
    assert.equal(alone.PRESETS[preset].rate, wired.PRESETS[preset].rate,
      preset + ' rate fallback has drifted from market.js');
    assert.equal(alone.PRESETS[preset].investReturn, wired.PRESETS[preset].investReturn,
      preset + ' investReturn fallback has drifted from market.js');
  }
});

test('insights projects at the balanced rate, not the equity outlook', () => {
  // Five years is too short a horizon to promise anyone an all-equity return,
  // so the nudges deliberately use the lower of the two published figures.
  const eng = loadEngine(['market.js', 'rentbuy.js', 'insights.js'], {
    FCStore: { list: () => [], getFxRate: () => 1 },
  }).FCInsights;

  const cost = eng.recurringCost([{ name: 'Netflix', amount: -100, freq: 'monthly' }],
    { baseCurrency: 'EUR' });
  const balanced = eng.futureValue(100, FCMarket.rate('balanced6040'), 5);
  const equity = eng.futureValue(100, FCMarket.rate('equityGlobal'), 5);

  assert.ok(approx(cost.futureValue5y, balanced, 1e-6),
    'expected ' + balanced + ', got ' + cost.futureValue5y);
  assert.ok(balanced < equity, 'the balanced anchor must be the more conservative one');
});

// ---------------------------------------------------------------------------
// Raw materials
// ---------------------------------------------------------------------------

test('commodity(): resolves tickers and aliases case-insensitively, null otherwise', () => {
  assert.equal(FCMarket.commodity('xau').ticker, 'XAU');
  assert.equal(FCMarket.commodity('Gold').ticker, 'XAU');
  assert.equal(FCMarket.commodity('GC=F').ticker, 'XAU');
  assert.equal(FCMarket.commodity('brent').name, 'Brent crude');
  assert.equal(FCMarket.commodity('VWCE.DE'), null);
  assert.equal(FCMarket.commodity(''), null);
  assert.equal(FCMarket.commodity(undefined), null);
});

test('every commodity carries a positive USD price, a unit, a date and a source', () => {
  for (const key of FCMarket.commodities()) {
    const c = FCMarket.commodity(key);
    assert.ok(c.price > 0, key + ' price');
    assert.equal(c.currency, 'USD', key + ' is quoted in USD');
    assert.ok(c.unit && c.date && c.source, key + ' provenance');
  }
});
