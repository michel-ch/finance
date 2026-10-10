// FCPayroll - the income model: what a payslip says versus what the bank saw.
//
// The savings rate stays on net-received income (the ledger). Everything here
// is context on top of it: gross, employee contributions, taxable net, tax at
// source, net paid, and how this month's payslip compares with the usual one.
// Pure functions; no storage. Rows live in the `payslips` table:
//
//   { id, employer, periodYm, paidOn, currency, gross, employeeContrib,
//     netTaxable, tax, netPaid, employerContrib?, transactionId?, source }
//
// Loaded on every page after insights.js. Also holds the payslip PDF parser
// used by the import page (French bulletin de paie vocabulary; other countries
// map onto the same five fields).
(function () {
  'use strict';

  var FIELDS = ['gross', 'employeeContrib', 'netTaxable', 'tax', 'netPaid'];

  function num(v) { var n = typeof v === 'number' ? v : parseFloat(v); return isFinite(n) ? n : 0; }

  /** Fill the fields a payslip can imply from the others. Never overwrites a given value. */
  function complete(p) {
    var o = Object.assign({}, p);
    FIELDS.concat(['employerContrib']).forEach(function (k) {
      if (o[k] === '' || o[k] === undefined) { delete o[k]; return; }   // a blank form field is a missing value
      if (o[k] != null) o[k] = num(o[k]);
    });
    if (o.netTaxable == null && o.gross != null && o.employeeContrib != null) o.netTaxable = round2(o.gross - o.employeeContrib);
    if (o.netPaid == null && o.netTaxable != null && o.tax != null) o.netPaid = round2(o.netTaxable - o.tax);
    if (o.tax == null && o.netTaxable != null && o.netPaid != null) o.tax = round2(o.netTaxable - o.netPaid);
    if (o.employeeContrib == null && o.gross != null && o.netTaxable != null) o.employeeContrib = round2(o.gross - o.netTaxable);
    return o;
  }

  function round2(v) { return Math.round(v * 100) / 100; }

  /** The waterfall from gross to net paid, as rows the screen can draw. */
  function waterfall(p) {
    var c = complete(p || {});
    if (!(c.gross > 0)) return [];
    var rows = [
      { key: 'gross', label: 'Gross', amount: c.gross, kind: 'total' },
      { key: 'employeeContrib', label: 'Employee contributions', amount: -(c.employeeContrib || 0), kind: 'minus' },
      { key: 'netTaxable', label: 'Taxable net', amount: c.netTaxable, kind: 'subtotal' },
      { key: 'tax', label: 'Tax at source', amount: -(c.tax || 0), kind: 'minus' },
      { key: 'netPaid', label: 'Net paid', amount: c.netPaid, kind: 'total' },
    ];
    rows.forEach(function (r) { r.shareOfGross = c.gross ? Math.abs(r.amount) / c.gross : 0; });
    return rows;
  }

  /**
   * The usual payslip: median of each field over the last `n` payslips before
   * `ym` (default 3). Null with fewer than two to compare against.
   */
  function usual(payslips, ym, n) {
    var prior = (payslips || []).filter(function (p) { return p && p.periodYm && (!ym || p.periodYm < ym) && p.gross > 0; })
      .sort(function (a, b) { return a.periodYm < b.periodYm ? 1 : -1; }).slice(0, n || 3).map(complete);
    if (prior.length < 2) return null;
    var out = { count: prior.length };
    FIELDS.forEach(function (k) {
      var v = prior.map(function (p) { return p[k] || 0; }).sort(function (a, b) { return a - b; });
      var m = Math.floor(v.length / 2);
      out[k] = v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
    });
    return out;
  }

  /**
   * One sentence on this payslip against the usual one, in the Insights voice.
   * Null when there is nothing to compare or nothing to say.
   */
  function compare(payslip, payslips) {
    var p = complete(payslip || {});
    var u = usual(payslips, p.periodYm);
    if (!u || !(p.netPaid > 0)) return null;
    var dNet = round2(p.netPaid - u.netPaid);
    var dGross = round2(p.gross - u.gross);
    var dContrib = round2((p.employeeContrib || 0) - (u.employeeContrib || 0));
    var dTax = round2((p.tax || 0) - (u.tax || 0));
    var tol = Math.max(5, u.netPaid * 0.01);
    if (Math.abs(dNet) <= tol) return { tone: 'good', title: 'A normal payslip.', detail: 'Net within ' + Math.round(tol) + ' of your usual ' + Math.round(u.netPaid) + '.' };
    var why = [];
    if (Math.abs(dGross) > tol) why.push('gross ' + (dGross > 0 ? 'rose' : 'fell') + ' by ' + Math.round(Math.abs(dGross)));
    if (Math.abs(dContrib) > tol / 2) why.push('contributions ' + (dContrib > 0 ? 'rose' : 'fell') + ' by ' + Math.round(Math.abs(dContrib)));
    if (Math.abs(dTax) > tol / 2) why.push('tax at source ' + (dTax > 0 ? 'rose' : 'fell') + ' by ' + Math.round(Math.abs(dTax)));
    return {
      tone: dNet < 0 ? 'warn' : 'good',
      title: 'Net is ' + Math.round(Math.abs(dNet)) + (dNet < 0 ? ' under' : ' over') + ' your usual.',
      detail: why.length ? why.join('; ') + '.' : 'Gross, contributions and tax all look usual; check the detail lines.',
      deltas: { netPaid: dNet, gross: dGross, employeeContrib: dContrib, tax: dTax },
    };
  }

  /**
   * Find the ledger row a payslip landed as: an income credit of the same
   * amount (within 1 unit) paid within 5 days; else the nearest credit from the
   * employer's stem within 10 days. Null when the bank has not seen it.
   */
  function match(payslip, txs) {
    var p = complete(payslip || {});
    if (!(p.netPaid > 0) || !p.paidOn) return null;
    var paid = new Date(String(p.paidOn).slice(0, 10) + 'T00:00:00').getTime();
    var stem = String(p.employer || '').toLowerCase().split(/\s+/).filter(function (w) { return w.length >= 4; })[0] || null;
    var best = null, bestScore = Infinity;
    (txs || []).forEach(function (t) {
      var amt = typeof t.amountOriginal === 'number' ? t.amountOriginal : (typeof t.amount === 'number' ? t.amount : 0);
      if (!(amt > 0) || t.transfer) return;
      var d = new Date(String(t.date || '').slice(0, 10) + 'T00:00:00').getTime();
      if (isNaN(d)) return;
      var days = Math.abs(d - paid) / 86400000;
      var label = String(t.merchant || t.description || '').toLowerCase();
      var sameAmount = Math.abs(amt - p.netPaid) <= 1;
      var fromEmployer = stem && label.indexOf(stem) !== -1;
      var score;
      if (sameAmount && days <= 5) score = days;
      else if (fromEmployer && days <= 10) score = 20 + days + Math.abs(amt - p.netPaid) / 100;
      else return;
      if (score < bestScore) { bestScore = score; best = t; }
    });
    return best;
  }

  /** A calendar year of income: gross earned, net kept, and what the ledger says was saved. */
  function year(payslips, txs, y, opts) {
    var ys = String(y);
    var rows = (payslips || []).filter(function (p) { return p && String(p.periodYm || '').slice(0, 4) === ys; }).map(complete);
    if (!rows.length) return null;
    var sum = function (k) { return round2(rows.reduce(function (s, p) { return s + (p[k] || 0); }, 0)); };
    var out = { year: y, months: rows.length, gross: sum('gross'), employeeContrib: sum('employeeContrib'), netTaxable: sum('netTaxable'), tax: sum('tax'), netPaid: sum('netPaid'), employerContrib: sum('employerContrib') };
    out.keptShare = out.gross ? out.netPaid / out.gross : 0;
    // What the ledger says: income minus spend for the same months.
    var income = 0, spend = 0;
    var monthsIn = {};
    rows.forEach(function (p) { monthsIn[p.periodYm] = true; });
    (txs || []).forEach(function (t) {
      if (t.transfer || t.categoryId === 'cat_transfer') return;
      var ym = String(t.date || '').slice(0, 7);
      if (!monthsIn[ym]) return;
      var amt = typeof t.amountBase === 'number' ? t.amountBase : (typeof t.amountOriginal === 'number' ? t.amountOriginal : (t.amount || 0));
      if (amt > 0) income += amt; else spend += -amt;
    });
    out.ledgerIncome = round2(income);
    out.ledgerSpend = round2(spend);
    out.saved = round2(income - spend);
    out.savedShareOfNet = out.netPaid ? out.saved / out.netPaid : 0;
    return out;
  }

  // ── Payslip PDF parsing ────────────────────────────────────────
  //
  // Works from lines (FCAnnotate.linesFromTextItems output or plain strings).
  // Looks for the labelled totals of a French bulletin de paie; the last amount
  // on a matching line is the value. Returns the fields it found and the
  // period, so a half-recognised layout still prefills a form.
  var LABELS = [
    ['gross', /\b(salaire|total)\s+brut\b|\bbrut\s+total\b|\bgross\b/i],
    ['employeeContrib', /total\s+(des\s+)?(cotisations|retenues)(\s+(salariales|et\s+contributions))?|\bcotisations\s+salari|employee\s+contrib/i],
    ['netTaxable', /net\s+imposable|net\s+fiscal|taxable\s+net|net\s+taxable/i],
    ['tax', /pr[ée]l[èe]vement\s+[àa]\s+la\s+source|imp[ôo]t\s+sur\s+le\s+revenu|\bPAS\b|income\s+tax|tax\s+at\s+source/i],
    ['netPaid', /net\s+[àa]\s+payer|net\s+pay[ée]|net\s+vers[ée]|montant\s+net|net\s+pay\b|take[- ]home/i],
    ['employerContrib', /cotisations?\s+patronales?|total\s+(des\s+)?charges\s+patronales|employer\s+contrib|co[ûu]t\s+(total\s+)?employeur/i],
  ];
  var PERIOD = /(janvier|f[ée]vrier|mars|avril|mai|juin|juillet|ao[ûu]t|septembre|octobre|novembre|d[ée]cembre|january|february|march|april|may|june|july|august|september|october|november|december)\s+(\d{4})|p[ée]riode\s*(?:du)?\s*\d{1,2}[\/.]\d{1,2}[\/.](\d{4})|(\d{2})[\/.](\d{4})/i;
  var MONTHS = { janvier: 1, fevrier: 2, février: 2, mars: 3, avril: 4, mai: 5, juin: 6, juillet: 7, aout: 8, août: 8, septembre: 9, octobre: 10, novembre: 11, decembre: 12, décembre: 12,
    january: 1, february: 2, march: 3, april: 4, may: 5, june: 6, july: 7, august: 8, september: 9, october: 10, november: 11, december: 12 };
  var AMOUNT = /-?\d{1,3}(?:[ .  ']\d{3})*(?:[.,]\d{2})|-?\d+[.,]\d{2}/g;

  function parseAmount(s) {
    var t = String(s).replace(/[   ']/g, '');
    if (/,\d{2}$/.test(t)) t = t.replace(/\./g, '').replace(',', '.');
    return parseFloat(t);
  }

  function parsePayslip(lines) {
    var found = {}, period = null, employer = null;
    (lines || []).forEach(function (l) {
      var text = typeof l === 'string' ? l : (l && l.text) || '';
      if (!period) {
        var m = PERIOD.exec(text);
        if (m) {
          if (m[1] && m[2]) { var mo = MONTHS[m[1].toLowerCase()]; if (mo) period = m[2] + '-' + (mo < 10 ? '0' : '') + mo; }
          else if (m[3]) { var mm = /(\d{1,2})[\/.](\d{1,2})[\/.]\d{4}/.exec(text); if (mm) period = m[3] + '-' + (mm[2].length < 2 ? '0' : '') + mm[2]; }
          else if (m[4] && m[5]) period = m[5] + '-' + m[4];
        }
      }
      if (!employer) { var e = /(employeur|soci[ée]t[ée]|raison sociale|employer)\s*:?\s*(.+)$/i.exec(text); if (e && e[2].trim().length > 2) employer = e[2].trim(); }
      var amounts = text.match(AMOUNT);
      if (!amounts) return;
      LABELS.forEach(function (pair) {
        if (found[pair[0]] != null || !pair[1].test(text)) return;
        // "NET A PAYER AVANT IMPOT (SUR LE REVENU)" is the taxable net: not what
        // is paid, and not the tax either.
        if ((pair[0] === 'netPaid' || pair[0] === 'tax') && /avant\s+imp/i.test(text)) return;
        var v = parseAmount(amounts[amounts.length - 1]);
        if (isFinite(v)) found[pair[0]] = Math.abs(v);
      });
    });
    var c = complete(found);
    var have = FIELDS.filter(function (k) { return found[k] != null; });
    return { fields: c, found: have, periodYm: period, employer: employer, complete: have.length >= 3 && c.netPaid > 0 };
  }

  window.FCPayroll = {
    FIELDS: FIELDS,
    complete: complete,
    waterfall: waterfall,
    usual: usual,
    compare: compare,
    match: match,
    year: year,
    parsePayslip: parsePayslip,
  };
})();
