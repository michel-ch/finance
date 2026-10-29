// Unit tests for FCAnnotate (webapp/annotate.js): annotation rules and the
// PDF statement line parser. Pure functions; no store, no DOM.
// Run from C:\Users\mtx\desktop\Finance\tests:  npm run test:unit

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadEngine } from './harness.mjs';

const A = loadEngine(['annotate.js'], { now: '2026-10-04T12:00:00' }).FCAnnotate;
// Values come out of a vm realm; strip prototypes before deep-equal.
const plain = (v) => JSON.parse(JSON.stringify(v));

// ---------------------------------------------------------------------------
// Stems and matching
// ---------------------------------------------------------------------------

test('stem strips bank boilerplate, dates and reference numbers', () => {
  assert.equal(A.stem('CB CARREFOUR MARKET PARIS 12/09'), 'carrefour market');
  assert.equal(A.stem('PRLV SEPA NETFLIX.COM REF 000123456'), 'netflix');
  assert.equal(A.stem('PAIEMENT CB 1409 AMAZON EU SARL'), 'amazon sarl');
  assert.equal(A.stem(''), '');
});

test('findRule picks the longest contained match, case and punctuation aside', () => {
  const rules = [
    { id: 'r1', match: 'carrefour', categoryId: 'cat_groceries' },
    { id: 'r2', match: 'carrefour drive', categoryId: 'cat_online' },
  ];
  assert.equal(A.findRule(rules, 'CB CARREFOUR MARKET').id, 'r1');
  assert.equal(A.findRule(rules, 'Carrefour-Drive 3 Lyon').id, 'r2');
  assert.equal(A.findRule(rules, 'LECLERC'), null);
  assert.equal(A.findRule([], 'CARREFOUR'), null);
});

// ---------------------------------------------------------------------------
// Applying rules to staging rows
// ---------------------------------------------------------------------------

const rules = [
  { id: 'r1', match: 'carrefour', categoryId: 'cat_groceries', description: 'Groceries', tags: ['food'] },
  { id: 'r2', match: 'netflix', categoryId: 'cat_fun', description: '', tags: [] },
];

test('applyRules fills category, custom description and merges tags, and marks the rule', () => {
  const rows = [
    { id: 'a', descriptionOriginal: 'CB CARREFOUR 12/09', description: 'CB CARREFOUR 12/09', categoryId: null, tags: ['week'] },
    { id: 'b', descriptionOriginal: 'PRLV NETFLIX', description: 'PRLV NETFLIX', categoryId: null, tags: [] },
    { id: 'c', descriptionOriginal: 'LECLERC', description: 'LECLERC', categoryId: null, tags: [] },
  ];
  const out = A.applyRules(rows, rules);
  assert.equal(out[0].categoryId, 'cat_groceries');
  assert.equal(out[0].description, 'Groceries');
  assert.deepEqual(plain(out[0].tags), ['week', 'food']);
  assert.equal(out[0]._rule, 'r1');
  assert.equal(out[1].categoryId, 'cat_fun');
  assert.equal(out[1].description, 'PRLV NETFLIX', 'a rule with no custom description leaves the bank text');
  assert.equal(out[2]._rule, undefined);
  assert.equal(out[2].categoryId, null);
});

test('a rule beats a history suggestion but never an explicit CSV category', () => {
  const rows = [
    { id: 'a', descriptionOriginal: 'CARREFOUR', description: 'CARREFOUR', categoryId: 'cat_history', _suggestedCategory: true, tags: [] },
    { id: 'b', descriptionOriginal: 'CARREFOUR', description: 'CARREFOUR', categoryId: 'cat_from_csv', _suggestedCategory: false, tags: [] },
  ];
  const out = A.applyRules(rows, rules);
  assert.equal(out[0].categoryId, 'cat_groceries');
  assert.equal(out[0]._suggestedCategory, false);
  assert.equal(out[1].categoryId, 'cat_from_csv');
  assert.equal(out[1]._rule, undefined);
});

test('ruleFromRow keys on the bank text and only remembers what the user changed', () => {
  const r = A.ruleFromRow({ descriptionOriginal: 'CB CARREFOUR MARKET 12/09', description: 'Weekly shop', categoryId: 'cat_groceries', tags: [' food ', ''] });
  assert.deepEqual(plain(r), { match: 'carrefour market', categoryId: 'cat_groceries', description: 'Weekly shop', tags: ['food'] });
  const untouched = A.ruleFromRow({ descriptionOriginal: 'CB CARREFOUR', description: 'CB CARREFOUR', categoryId: null, tags: [] });
  assert.equal(untouched, null, 'nothing annotated, nothing to remember');
  const sameDesc = A.ruleFromRow({ descriptionOriginal: 'CB CARREFOUR', description: 'CB CARREFOUR', categoryId: 'cat_x', tags: [] });
  assert.equal(sameDesc.description, '', 'an unchanged description is not a custom one');
});

// ---------------------------------------------------------------------------
// PDF: lines from positioned text, rows from lines
// ---------------------------------------------------------------------------

function item(str, x, y) { return { str, transform: [1, 0, 0, 1, x, y] }; }

test('linesFromTextItems groups by baseline and orders by x', () => {
  const items = [
    item('45,20', 400, 700), item('CARREFOUR', 120, 700.4), item('03/09', 40, 700),
    item('NETFLIX', 120, 680), item('17,99', 400, 680), item('03/09', 40, 679.6),
  ];
  const lines = A.linesFromTextItems(items);
  assert.equal(lines.length, 2);
  assert.equal(lines[0].text, '03/09 CARREFOUR 45,20');
  assert.equal(lines[1].text, '03/09 NETFLIX 17,99');
});

test('parseStatementLines: debit/credit columns by x, running balance dropped, French numbers', () => {
  const lines = A.linesFromTextItems([
    item('01/09/2026', 40, 720), item('SOLDE PRECEDENT', 120, 720), item('2 310,00', 500, 720),
    item('03/09/2026', 40, 700), item('CB CARREFOUR MARKET', 120, 700), item('45,20', 400, 700), item('2 264,80', 500, 700),
    item('05/09/2026', 40, 680), item('VIR SEPA EMPLOYEUR SALAIRE', 120, 680), item('3 200,00', 460, 680), item('5 464,80', 500, 680),
    item('07/09/2026', 40, 660), item('PRLV NETFLIX.COM', 120, 660), item('17,99', 400, 660), item('5 446,81', 500, 660),
    item('Page 1/1', 40, 600),
  ]);
  const rows = A.parseStatementLines(lines, { year: 2026 });
  assert.deepEqual(plain(rows.map(r => [r.date, r.description, r.amount])), [
    ['2026-09-03', 'CB CARREFOUR MARKET', -45.2],
    ['2026-09-05', 'VIR SEPA EMPLOYEUR SALAIRE', 3200],
    ['2026-09-07', 'PRLV NETFLIX.COM', -17.99],
  ]);
});

test('parseStatementLines: single amount column with explicit signs and a second value date', () => {
  const lines = A.linesFromTextItems([
    item('03/09', 40, 700), item('04/09', 80, 700), item('AMAZON EU', 120, 700), item('-32.50', 400, 700),
    item('05/09', 40, 680), item('05/09', 80, 680), item('REFUND AMAZON', 120, 680), item('+12.00', 400, 680),
  ]);
  const rows = A.parseStatementLines(lines, { year: 2026 });
  assert.deepEqual(plain(rows.map(r => [r.date, r.description, r.amount])), [
    ['2026-09-03', 'AMAZON EU', -32.5],
    ['2026-09-05', 'REFUND AMAZON', 12],
  ]);
});

test('parseStatementLines: one column, no signs, income recognised by words, else debit', () => {
  const lines = A.linesFromTextItems([
    item('03/09', 40, 700), item('CB LECLERC', 120, 700), item('60,00', 400, 700),
    item('28/09', 40, 680), item('VIR RECU SALAIRE SEPT', 120, 680), item('2 500,00', 400, 680),
  ]);
  const rows = A.parseStatementLines(lines, { year: 2026 });
  assert.equal(rows[0].amount, -60);
  assert.equal(rows[1].amount, 2500);
});

test('parseAmountToken handles the common formats', () => {
  assert.equal(A.parseAmountToken('1 234,56'), 1234.56);
  assert.equal(A.parseAmountToken('1,234.56'), 1234.56);
  assert.equal(A.parseAmountToken('1.234,56'), 1234.56);
  assert.equal(A.parseAmountToken('12,50-'), -12.5);
  assert.equal(A.parseAmountToken('-7.00'), -7);
});

// ---------------------------------------------------------------------------
// similarTransactions — "apply to similar transactions" in the Edit modal
// ---------------------------------------------------------------------------

test('similarTransactions groups rows sharing a merchant stem, excludes the edited row', () => {
  const rows = [
    { id: 't1', descriptionOriginal: 'CB PAYPAL *PMNTSBVE 26/10/26', categoryId: null },
    { id: 't2', descriptionOriginal: 'CB PAYPAL *PMNTSBVE 23/10/26', categoryId: null },
    { id: 't3', descriptionOriginal: 'CB PAYPAL *CARREFOUR 29/10/26', categoryId: null },
  ];
  const matches = A.similarTransactions('CB PAYPAL *PMNTSBVE 22/10/26', rows, 't1', null);
  assert.deepEqual(matches.map((r) => r.id), ['t2']);
});

test('similarTransactions never merges two different merchants (precision over recall)', () => {
  const rows = [
    { id: 't1', descriptionOriginal: 'CB PAYPAL *CARREFOUR 29/10/26' },
    // Same real merchant, truncated differently by the bank — a known miss,
    // not a bug: a false merge on a bulk-write action is worse than this.
    { id: 't2', descriptionOriginal: 'CB PAYPAL *CARREFOU 04/10/26' },
  ];
  assert.deepEqual(A.similarTransactions('CB PAYPAL *CARREFOUR 29/10/26', rows, 't1', null), []);
});

test('similarTransactions excludes rows already filed under the target category', () => {
  const rows = [
    { id: 't1', merchant: 'Amazon EU Sarl', categoryId: 'cat_shopping' },
    { id: 't2', merchant: 'Amazon EU Sarl', categoryId: 'cat_tech' },
  ];
  const matches = A.similarTransactions('Amazon EU Sarl', rows, 'editing-this-one', 'cat_shopping');
  assert.deepEqual(matches.map((r) => r.id), ['t2']);
});

test('similarTransactions falls back from descriptionOriginal to merchant to description', () => {
  const rows = [{ id: 't1', description: 'Netflix' }];
  assert.deepEqual(A.similarTransactions('Netflix', rows, null, null).map((r) => r.id), ['t1']);
});

test('similarTransactions returns nothing for an empty or stem-less description', () => {
  assert.equal(A.similarTransactions('', [{ id: 't1', merchant: 'Netflix' }], null, null).length, 0);
});
