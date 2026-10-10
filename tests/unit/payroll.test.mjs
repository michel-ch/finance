// Unit tests for FCPayroll (webapp/payroll.js): payslip completion, waterfall,
// usual/compare, ledger matching, the yearly block, and the payslip parser.
// Run from C:\Users\mtx\desktop\Finance\tests:  npm run test:unit

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadEngine, approx } from './harness.mjs';

const P = loadEngine(['payroll.js'], { now: '2026-10-11T12:00:00' }).FCPayroll;
const plain = (v) => JSON.parse(JSON.stringify(v));

const slip = (ym, over) => Object.assign({
  id: 'ps_' + ym, employer: 'Electricite de France', periodYm: ym, paidOn: ym + '-28', currency: 'EUR',
  gross: 2400, employeeContrib: 540, netTaxable: 1860, tax: 48, netPaid: 1812,
}, over || {});

test('complete derives the missing field from the others and never overwrites a given one', () => {
  const c = P.complete({ gross: 2400, employeeContrib: 540, tax: 48 });
  assert.equal(c.netTaxable, 1860);
  assert.equal(c.netPaid, 1812);
  const d = P.complete({ gross: 2400, netTaxable: 1860, netPaid: 1800 });
  assert.equal(d.employeeContrib, 540);
  assert.equal(d.tax, 60);
  assert.equal(P.complete({ gross: 2400, netPaid: 1812, netTaxable: 1860, tax: 999 }).tax, 999);
});

test('waterfall goes gross -> contributions -> taxable -> tax -> net, with shares of gross', () => {
  const w = P.waterfall(slip('2026-09'));
  assert.deepEqual(plain(w.map(r => r.key)), ['gross', 'employeeContrib', 'netTaxable', 'tax', 'netPaid']);
  assert.equal(w[1].amount, -540);
  assert.ok(approx(w[4].shareOfGross, 1812 / 2400, 1e-9));
  assert.equal(P.waterfall({}).length, 0);
});

test('usual is the median of the prior payslips; compare explains the gap', () => {
  const hist = [slip('2026-06'), slip('2026-07', { gross: 2500, netTaxable: 1960, netPaid: 1912 }), slip('2026-08')];
  const u = P.usual(hist, '2026-09');
  assert.equal(u.count, 3);
  assert.equal(u.netPaid, 1812);
  assert.equal(P.usual([slip('2026-08')], '2026-09'), null, 'one payslip is not a usual');

  const normal = P.compare(slip('2026-09'), hist);
  assert.equal(normal.tone, 'good');
  assert.match(normal.title, /normal payslip/);

  const low = P.compare(slip('2026-09', { employeeContrib: 640, netTaxable: 1760, netPaid: 1712 }), hist);
  assert.equal(low.tone, 'warn');
  assert.match(low.title, /Net is 100 under your usual/);
  assert.match(low.detail, /contributions rose by 100/);
  assert.equal(low.deltas.gross, 0);
});

test('match finds the ledger credit by amount and date, else by employer stem', () => {
  const txs = [
    { id: 't1', date: '2026-09-29', amountOriginal: 1812, merchant: 'VIREMENT ELECTRICITE DE FRANCE' },
    { id: 't2', date: '2026-09-29', amountOriginal: 1812, merchant: 'VIREMENT M MICHEL CHEN', transfer: true },
    { id: 't3', date: '2026-09-02', amountOriginal: 102.66, merchant: 'VIREMENT CAF' },
  ];
  assert.equal(P.match(slip('2026-09'), txs).id, 't1');
  // different net (bonus month): still the employer's credit within 10 days
  const byStem = P.match(slip('2026-09', { netPaid: 2300 }), [{ id: 't9', date: '2026-10-03', amountOriginal: 2290.5, merchant: 'VIREMENT ELECTRICITE DE FRANCE' }]);
  assert.equal(byStem.id, 't9');
  assert.equal(P.match(slip('2026-09'), [{ id: 'tx', date: '2026-07-01', amountOriginal: 1812, merchant: 'ELECTRICITE' }]), null, 'too far in time');
});

test('year totals the payslips and reads what the ledger saved in those months', () => {
  const slips = [slip('2026-07'), slip('2026-08'), slip('2026-09')];
  const txs = [
    { date: '2026-07-29', amountBase: 1812 }, { date: '2026-07-05', amountBase: -1200 },
    { date: '2026-08-29', amountBase: 1812 }, { date: '2026-08-05', amountBase: -1500 },
    { date: '2026-09-29', amountBase: 1812 }, { date: '2026-09-05', amountBase: -1000 },
    { date: '2026-09-06', amountBase: -800, transfer: true },            // moved to savings, not spend
    { date: '2025-12-29', amountBase: 1812 },                            // last year
  ];
  const y = P.year(slips, txs, 2026);
  assert.equal(y.months, 3);
  assert.equal(y.gross, 7200);
  assert.equal(y.netPaid, 5436);
  assert.ok(approx(y.keptShare, 5436 / 7200, 1e-9));
  assert.equal(y.ledgerIncome, 5436);
  assert.equal(y.ledgerSpend, 3700);
  assert.equal(y.saved, 1736);
  assert.equal(P.year(slips, txs, 2024), null);
});

test('parsePayslip reads the labelled totals and the period from a French bulletin', () => {
  const lines = [
    'BULLETIN DE PAIE',
    'Employeur : ELECTRICITE DE FRANCE SA',
    'Période du 01/09/2026 au 30/09/2026',
    'Salaire de base 151,67 h 2 300,00',
    'Prime 100,00',
    'SALAIRE BRUT 2 400,00',
    'TOTAL DES COTISATIONS ET CONTRIBUTIONS SALARIALES 540,00',
    'TOTAL COTISATIONS PATRONALES 1 020,33',
    'NET IMPOSABLE 1 860,00',
    'PRELEVEMENT A LA SOURCE 2,00 % 48,00',
    'NET A PAYER AVANT IMPOT SUR LE REVENU 1 860,00',
    'NET A PAYER 1 812,00',
  ];
  const r = P.parsePayslip(lines);
  assert.equal(r.periodYm, '2026-09');
  assert.equal(r.employer, 'ELECTRICITE DE FRANCE SA');
  assert.deepEqual(plain(r.found).sort(), ['employeeContrib', 'gross', 'netPaid', 'netTaxable', 'tax']);
  assert.equal(r.fields.gross, 2400);
  assert.equal(r.fields.employeeContrib, 540);
  assert.equal(r.fields.netTaxable, 1860);
  assert.equal(r.fields.tax, 48);
  assert.equal(r.fields.netPaid, 1812, '"NET A PAYER AVANT IMPOT" is not the net paid');
  assert.equal(r.fields.employerContrib, 1020.33);
  assert.equal(r.complete, true);
  assert.equal(P.parsePayslip(['nothing here']).complete, false);
});

test('complete treats blank form fields as missing, so a hand-entered payslip still derives', () => {
  const c = P.complete({ gross: '2400', employeeContrib: '540', netTaxable: '', tax: '48', netPaid: '', employerContrib: '' });
  assert.equal(c.netTaxable, 1860);
  assert.equal(c.netPaid, 1812);
  assert.equal('employerContrib' in c, false);
});
