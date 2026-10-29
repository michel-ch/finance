// FCAnnotate - annotation memory for bank statements, plus the PDF line parser.
//
// The import flow lets the user annotate a statement row (category, custom
// description, tags). This module is what makes that annotation reusable: a
// rule keyed on a merchant stem ("carrefour", "netflix") that is applied to
// every later statement, CSV or PDF, before anything else gets a say. The
// same stem match also powers "apply to similar transactions" in the Edit
// Transaction modal, for rows already in the ledger.
//
// Everything here is pure and synchronous so it runs under the node:vm unit
// harness. Rules live in the `importRules` table (store.js); this file never
// touches storage. Loaded by desktop/import.html, and by every other desktop
// page for the Edit Transaction modal's "apply to similar" button.
(function () {
  'use strict';

  // Tokens banks prepend that say nothing about the merchant.
  var NOISE = /\b(cb|carte|paiement|achat|prlv|prelevement|sepa|vir|virement|fact|facture|ref|du|le|de|la|www|com|fr|net|eur|usd)\b/g;

  /** Lowercase, strip dates / long numbers / bank boilerplate, collapse spaces. */
  function normalize(s) {
    if (!s) return '';
    return String(s)
      .toLowerCase()
      .replace(/\d{1,2}[\/.\-]\d{1,2}([\/.\-]\d{2,4})?/g, ' ')  // dates
      .replace(/\d{4,}/g, ' ')                                   // card / reference numbers
      .replace(/[^a-z0-9À-ɏ]+/g, ' ')                  // punctuation
      .replace(NOISE, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  /**
   * The merchant stem: the first two meaningful words of the normalised
   * description. "CB CARREFOUR MARKET PARIS 12/09" -> "carrefour market";
   * "PRLV SEPA NETFLIX.COM" -> "netflix". Short tokens (<3 chars) are skipped.
   */
  function stem(desc) {
    var words = normalize(desc).split(' ').filter(function (w) { return w.length >= 3; });
    return words.slice(0, 2).join(' ');
  }

  /** Longest rule whose `match` is contained in the normalised description, else null. */
  function findRule(rules, desc) {
    var n = normalize(desc);
    if (!n) return null;
    var best = null;
    (rules || []).forEach(function (r) {
      if (!r || !r.match) return;
      var m = normalize(r.match);
      if (!m) return;
      if (n.indexOf(m) === -1) return;
      if (!best || m.length > normalize(best.match).length) best = r;
    });
    return best;
  }

  /**
   * Other transactions whose merchant stem matches `desc`'s — the candidates
   * an "apply to similar transactions" action would retro-categorize. Reads
   * a row's bank text off `descriptionOriginal`, falling back to `merchant`
   * then `description` (manually-added rows carry neither of the first two).
   * Excludes the row being edited (`excludeId`) and, when `categoryId` is
   * given, any row already filed under it (nothing to change there).
   * Two words is a precision-first match: it misses same-merchant rows that
   * a bank truncates differently ("PAYPAL *CARREFOUR" vs "*CARREFOU"), but
   * never merges two different merchants, which matters more for a bulk
   * write than catching every variant.
   */
  function similarTransactions(desc, rows, excludeId, categoryId) {
    var target = stem(desc);
    if (!target) return [];
    return (rows || []).filter(function (r) {
      if (!r || r.id === excludeId) return false;
      if (categoryId != null && r.categoryId === categoryId) return false;
      var rdesc = r.descriptionOriginal || r.merchant || r.description;
      return stem(rdesc) === target;
    });
  }

  /**
   * Patch staging rows from the rules. A matched row gets the rule's category,
   * custom description (when the rule has one) and the union of tags, plus
   * `_rule` so the UI can show where the annotation came from. Rows the user
   * already categorised explicitly (CSV category column) are left alone.
   */
  function applyRules(rows, rules) {
    if (!rules || !rules.length) return rows || [];
    return (rows || []).map(function (row) {
      if (!row) return row;
      if (row.categoryId && !row._suggestedCategory) return row;
      var r = findRule(rules, row.descriptionOriginal || row.description);
      if (!r) return row;
      var next = Object.assign({}, row, { _rule: r.id, _suggestedCategory: false });
      if (r.categoryId) next.categoryId = r.categoryId;
      if (r.description) next.description = r.description;
      if (r.tags && r.tags.length) {
        var set = (row.tags || []).slice();
        r.tags.forEach(function (t) { if (t && set.indexOf(t) === -1) set.push(t); });
        next.tags = set;
      }
      return next;
    });
  }

  /** Build the rule a reviewed row implies. Returns null when there is nothing to remember. */
  function ruleFromRow(row) {
    if (!row) return null;
    var original = row.descriptionOriginal || row.description || '';
    var match = stem(original);
    if (!match) return null;
    var customDesc = row.description && row.description !== row.descriptionOriginal ? row.description : '';
    var tags = (row.tags || []).map(function (t) { return String(t).trim(); }).filter(Boolean);
    if (!row.categoryId && !customDesc && !tags.length) return null;
    return { match: match, categoryId: row.categoryId || null, description: customDesc, tags: tags };
  }

  // ── PDF statements ─────────────────────────────────────────────
  //
  // pdf.js hands back positioned text items; a statement is a table, so rows
  // are items sharing a baseline. Grouping by y and sorting by x rebuilds the
  // lines without knowing anything about the bank's layout.

  function linesFromTextItems(items) {
    var cells = [];
    (items || []).forEach(function (it) {
      if (!it || !it.str || !it.str.trim()) return;
      var tr = it.transform || [1, 0, 0, 1, 0, 0];
      cells.push({ x: tr[4], y: tr[5], str: it.str.trim() });
    });
    cells.sort(function (a, b) { return (b.y - a.y) || (a.x - b.x); });
    var lines = [];
    cells.forEach(function (c) {
      var last = lines[lines.length - 1];
      if (last && Math.abs(last.y - c.y) <= 2) last.cells.push(c);
      else lines.push({ y: c.y, cells: [c] });
    });
    lines.forEach(function (l) {
      l.cells.sort(function (a, b) { return a.x - b.x; });
      l.text = l.cells.map(function (c) { return c.str; }).join(' ');
    });
    return lines;
  }

  var DATE_RE = /^(\d{1,2})[\/.\-](\d{1,2})(?:[\/.\-](\d{2,4}))?$|^(\d{4})-(\d{2})-(\d{2})$/;
  var AMOUNT_RE = /^[-+]?\d{1,3}(?:[ .\u00a0\u202f']\d{3})*(?:[.,]\d{2})?[-+]?$|^[-+]?\d+[.,]\d{2}[-+]?$/;

  function parseAmountToken(tok) {
    var s = String(tok).replace(/[ \u00a0\u202f']/g, '');
    var neg = /^-|-$/.test(s);
    s = s.replace(/[-+]/g, '');
    // 1.234,56 -> 1234.56 ; 1,234.56 -> 1234.56 ; 12,50 -> 12.50
    if (/,\d{2}$/.test(s)) s = s.replace(/\./g, '').replace(',', '.');
    else if (/^\d{1,3}(?:[.,]\d{3})+$/.test(s)) s = s.replace(/[.,]/g, '');   // grouped whole number
    else s = s.replace(/,/g, '');
    var v = parseFloat(s);
    if (isNaN(v)) return NaN;
    return neg ? -v : v;
  }

  function parseDateToken(tok, year) {
    var m = DATE_RE.exec(tok);
    if (!m) return null;
    if (m[4]) return m[4] + '-' + m[5] + '-' + m[6];
    var d = parseInt(m[1], 10), mo = parseInt(m[2], 10), y = m[3] ? parseInt(m[3], 10) : year;
    if (y < 100) y += 2000;
    if (!(d >= 1 && d <= 31 && mo >= 1 && mo <= 12)) return null;
    return y + '-' + String(mo).padStart(2, '0') + '-' + String(d).padStart(2, '0');
  }

  var CREDIT_WORDS = /\b(salaire|salary|virement recu|vir recu|remboursement|refund|credit|payroll|interets?)\b/i;

  /**
   * Turn statement lines into { date, description, amount } rows.
   *
   * A line is a transaction when its first cell is a date and at least one
   * trailing cell is an amount. When a line ends with two amounts the last is
   * the running balance and is dropped. Sign: an explicit sign wins; otherwise,
   * if the amounts across the statement sit in two x columns, the left column
   * is debit and the right is credit (the usual French layout); otherwise
   * everything is a debit unless the description says it is income.
   */
  function parseStatementLines(lines, opts) {
    opts = opts || {};
    var year = opts.year || new Date().getFullYear();
    var cand = [];
    (lines || []).forEach(function (l) {
      var cells = l.cells && l.cells.length ? l.cells : l.text.split(/\s{2,}| /).map(function (s, i) { return { x: i, str: s }; });
      if (!cells.length) return;
      var date = parseDateToken(cells[0].str, year);
      if (!date) return;
      // Some banks put a second (value) date right after the first.
      var start = 1;
      if (cells[1] && parseDateToken(cells[1].str, year)) start = 2;
      var amounts = [];
      var end = cells.length;
      while (end > start && AMOUNT_RE.test(cells[end - 1].str) && !isNaN(parseAmountToken(cells[end - 1].str))) {
        amounts.unshift(cells[end - 1]);
        end--;
      }
      if (!amounts.length) return;
      var desc = cells.slice(start, end).map(function (c) { return c.str; }).join(' ').trim();
      if (!desc) return;
      var amtCell = amounts.length >= 2 ? amounts[amounts.length - 2] : amounts[0];
      cand.push({ date: date, description: desc, raw: amtCell.str, x: amtCell.x, value: parseAmountToken(amtCell.str),
        count: amounts.length, lastX: amounts[amounts.length - 1].x });
    });
    if (!cand.length) return [];

    // Balance lines ("SOLDE PRECEDENT", "NOUVEAU SOLDE") carry a single amount
    // sitting in the running-balance column. Drop them, and anything that
    // calls itself a balance or a total.
    var balanceXs = cand.filter(function (c) { return c.count >= 2; }).map(function (c) { return c.lastX; });
    cand = cand.filter(function (c) {
      if (/(solde|balance|total)/i.test(c.description)) return false;
      if (c.count === 1 && balanceXs.some(function (x) { return Math.abs(x - c.x) <= 15; })) return false;
      return true;
    });
    if (!cand.length) return [];

    // Two amount columns? Split on the largest gap in x when it is wide.
    var xs = cand.map(function (c) { return c.x; }).sort(function (a, b) { return a - b; });
    var split = null, gap = 0;
    for (var i = 1; i < xs.length; i++) {
      if (xs[i] - xs[i - 1] > gap) { gap = xs[i] - xs[i - 1]; split = (xs[i] + xs[i - 1]) / 2; }
    }
    var twoColumns = xs.length >= 2 && gap > 40;

    return cand.map(function (c) {
      var v = c.value;
      var explicit = /^[-+]|[-+]$/.test(c.raw);
      if (!explicit) {
        var credit = twoColumns ? c.x > split : CREDIT_WORDS.test(c.description);
        v = credit ? Math.abs(v) : -Math.abs(v);
      }
      return { date: c.date, description: c.description, amount: Math.round(v * 100) / 100 };
    });
  }

  window.FCAnnotate = {
    normalize: normalize,
    stem: stem,
    findRule: findRule,
    similarTransactions: similarTransactions,
    applyRules: applyRules,
    ruleFromRow: ruleFromRow,
    linesFromTextItems: linesFromTextItems,
    parseStatementLines: parseStatementLines,
    parseAmountToken: parseAmountToken,
  };
})();
