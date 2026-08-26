// Spending retrospective engine — window.FCInsights.
//
// Answers "where did the money actually go this month, and what is that
// habit costing me?" Reads through FCStore (never localStorage directly).
//
// The one thing to understand before editing: transactions come in two shapes.
// Seed and demo rows carry `category` (a NAME), `account` (a NAME), `amount`,
// and a precomputed `currencyConverted`. Rows written by the CRUD modals carry
// `categoryId`, `accountId`, `amountOriginal` — crud-modals.jsx writes both and
// calls the old fields "legacy mirrors for screens using old shape".
// Grouping by categoryId alone silently returns nothing for demo data, so every
// row goes through readTx() below before anything else touches it.
//
// (store.js has its own txAccountAmount/txMatchesAccount for the same reason.
// Deliberately not shared: exporting it would mean refactoring store.js, which
// every page loads, for no benefit here.)

(function () {
  'use strict';

  var UNCATEGORIZED = '__uncategorized';
  var TOP_EXPENSE_COUNT = 5;
  var DEFAULT_BASELINE_MONTHS = 3;
  var MIN_MONTHS_FOR_BASELINE = 2;
  var PROJECTION_YEARS = 5;
  var PROJECTION_RATE = 0.06;   // same default the rent-vs-buy screen uses
  var MIN_STREAK_MONTHS = 3;    // below this, an under-budget "streak" is noise

  function ymOf(dateStr) {
    return typeof dateStr === 'string' ? dateStr.slice(0, 7) : '';
  }

  /** Local-midnight YYYY-MM for "now". toISOString() is UTC and would bucket
   *  the boundary day into the wrong month in non-UTC zones. */
  function currentYm() {
    var d = new Date();
    var m = d.getMonth() + 1;
    return d.getFullYear() + '-' + (m < 10 ? '0' : '') + m;
  }

  function monthsBefore(ym, count) {
    var year = parseInt(ym.slice(0, 4), 10);
    var month = parseInt(ym.slice(5, 7), 10);
    var out = [];
    for (var i = 1; i <= count; i++) {
      var m = month - i;
      var y = year;
      while (m <= 0) { m += 12; y -= 1; }
      out.push(y + '-' + (m < 10 ? '0' : '') + m);
    }
    return out;
  }

  /**
   * Normalize one transaction row. The single point where shape differences,
   * currency, and the transfer flag are resolved.
   */
  function readTx(t, ctx) {
    var raw = typeof t.amountOriginal === 'number' ? t.amountOriginal
      : (typeof t.amount === 'number' ? t.amount : 0);

    // currencyConverted is already expressed in the profile's base currency.
    var amountBase;
    if (typeof t.currencyConverted === 'number') {
      amountBase = t.currencyConverted;
    } else {
      amountBase = raw * ctx.rate(t.currency || ctx.base, ctx.base);
    }

    var categoryId = t.categoryId;
    if (!categoryId && t.category) categoryId = ctx.byName[t.category];
    if (!categoryId) categoryId = UNCATEGORIZED;

    return {
      id: t.id,
      date: t.date || '',
      ym: ymOf(t.date),
      merchant: t.merchant || t.name || '',
      amountBase: amountBase,
      categoryId: categoryId,
      isTransfer: !!t.transfer,
      isPending: !!t.pending,
    };
  }

  function categoryName(categories, id) {
    if (id === UNCATEGORIZED) return 'Uncategorized';
    for (var i = 0; i < categories.length; i++) {
      if (categories[i].id === id) return categories[i].name || id;
    }
    return id;
  }

  function categoryIcon(categories, id) {
    for (var i = 0; i < categories.length; i++) {
      if (categories[i].id === id) return categories[i].icon || '';
    }
    return '';
  }

  /**
   * Build the retrospective.
   *
   * opts.tables — optional injection point (defaults to FCStore.list) so the
   * unit harness can drive the engine from fixtures without a real store.
   */
  function buildInsights(opts) {
    var o = opts || {};
    var store = window.FCStore || {};
    var read = typeof o.tables === 'function'
      ? o.tables
      : function (name) { return (store.list ? store.list(name) : []) || []; };

    var base = o.baseCurrency || 'EUR';
    var baselineMonths = o.months || DEFAULT_BASELINE_MONTHS;

    var categories = read('categories') || [];
    var rawTxs = read('transactions') || [];
    var budgets = read('budgets') || [];
    var goals = read('goals') || [];

    var byName = {};
    categories.forEach(function (c) { if (c && c.name) byName[c.name] = c.id; });

    var ctx = {
      base: base,
      byName: byName,
      rate: function (from, to) {
        return store.getFxRate ? store.getFxRate(from, to) : 1;
      },
    };

    var txs = rawTxs.map(function (t) { return readTx(t, ctx); })
      .filter(function (t) { return t.ym && !t.isTransfer; });

    var thisMonth = currentYm();
    var baselineWindow = monthsBefore(thisMonth, baselineMonths);

    // How many distinct months carry activity, excluding the current one.
    var monthSet = {};
    txs.forEach(function (t) { monthSet[t.ym] = true; });
    var monthsOfHistory = Object.keys(monthSet).length;
    var hasBaseline = baselineWindow.some(function (m) { return monthSet[m]; })
      && monthsOfHistory >= MIN_MONTHS_FOR_BASELINE;

    var outflows = txs.filter(function (t) { return t.amountBase < 0; });

    // ── Top single expenses this month ──────────────────────────────
    var topExpenses = outflows
      .filter(function (t) { return t.ym === thisMonth; })
      .sort(function (a, b) { return a.amountBase - b.amountBase; })
      .slice(0, TOP_EXPENSE_COUNT)
      .map(function (t) {
        return {
          id: t.id,
          date: t.date,
          merchant: t.merchant,
          amount: Math.abs(t.amountBase),
          categoryId: t.categoryId,
          categoryName: categoryName(categories, t.categoryId),
          icon: categoryIcon(categories, t.categoryId),
          isPending: t.isPending,
        };
      });

    // ── Category spend: this month vs the trailing baseline ─────────
    var categoryLeaks = [];
    var leakProjection = [];

    if (hasBaseline) {
      var current = {};
      var past = {};
      outflows.forEach(function (t) {
        var v = Math.abs(t.amountBase);
        if (t.ym === thisMonth) {
          current[t.categoryId] = (current[t.categoryId] || 0) + v;
        } else if (baselineWindow.indexOf(t.ym) >= 0) {
          if (!past[t.categoryId]) past[t.categoryId] = {};
          past[t.categoryId][t.ym] = (past[t.categoryId][t.ym] || 0) + v;
        }
      });

      var ids = {};
      Object.keys(current).forEach(function (k) { ids[k] = true; });
      Object.keys(past).forEach(function (k) { ids[k] = true; });

      categoryLeaks = Object.keys(ids).map(function (id) {
        var cur = current[id] || 0;
        // Average over the whole baseline window, not just months with
        // activity: skipping empty months would understate a new habit.
        var months = past[id] || {};
        var total = 0;
        baselineWindow.forEach(function (m) { total += months[m] || 0; });
        var baseline = total / baselineWindow.length;
        return {
          categoryId: id,
          name: categoryName(categories, id),
          icon: categoryIcon(categories, id),
          current: cur,
          baseline: baseline,
          deltaAbs: cur - baseline,
          deltaPct: baseline > 0 ? (cur - baseline) / baseline : null,
        };
      }).sort(function (a, b) { return b.deltaAbs - a.deltaAbs; });

      var fv = window.FCRentBuy && window.FCRentBuy.futureValue;
      leakProjection = categoryLeaks
        .filter(function (l) { return l.deltaAbs > 0; })
        .map(function (l) {
          return {
            categoryId: l.categoryId,
            name: l.name,
            perMonth: l.deltaAbs,
            perYear: l.deltaAbs * 12,
            futureValue5y: fv ? fv(l.deltaAbs, PROJECTION_RATE, PROJECTION_YEARS)
              : l.deltaAbs * 12 * PROJECTION_YEARS,
            years: PROJECTION_YEARS,
            rate: PROJECTION_RATE,
          };
        });
    }

    // ── Savings rate by month (the primary streak) ──────────────────
    var byMonth = {};
    txs.forEach(function (t) {
      if (!byMonth[t.ym]) byMonth[t.ym] = { income: 0, spend: 0 };
      if (t.amountBase > 0) byMonth[t.ym].income += t.amountBase;
      else byMonth[t.ym].spend += Math.abs(t.amountBase);
    });
    var savingsRate = Object.keys(byMonth).sort().map(function (ym) {
      var m = byMonth[ym];
      return {
        ym: ym,
        income: m.income,
        spend: m.spend,
        rate: m.income > 0 ? (m.income - m.spend) / m.income : null,
      };
    });

    // ── Under-budget streak (secondary, and deliberately conservative) ──
    // Budgets are per-month rows, and spentBaseline/_resetSpent let a user zero
    // a budget without deleting transactions. A reset month is not a win, so it
    // breaks the streak rather than extending it.
    var budgetsByMonth = {};
    budgets.forEach(function (b) {
      if (!b || !b.month) return;
      var m = String(b.month).slice(0, 7);
      if (!budgetsByMonth[m]) budgetsByMonth[m] = [];
      budgetsByMonth[m].push(b);
    });

    var underBudgetStreak = null;
    var streakMonths = monthsBefore(thisMonth, 24);
    var streak = 0;
    for (var i = 0; i < streakMonths.length; i++) {
      var rows = budgetsByMonth[streakMonths[i]];
      if (!rows || !rows.length) break;
      var clean = rows.every(function (b) {
        if (b.spentBaseline) return false;               // reset: not a real win
        var cap = b.amount != null ? b.amount : b.budget;
        if (cap == null) return false;
        return (b.spent || 0) <= cap;
      });
      if (!clean) break;
      streak++;
    }
    if (streak >= MIN_STREAK_MONTHS) {
      underBudgetStreak = { months: streak, eligible: true };
    } else if (streak > 0) {
      underBudgetStreak = { months: streak, eligible: false };
    }

    // ── No-spend days so far this month ─────────────────────────────
    var today = new Date();
    var elapsed = today.getDate();
    var spentDays = {};
    outflows.forEach(function (t) {
      if (t.ym === thisMonth) spentDays[t.date] = true;
    });
    var noSpendDays = Math.max(0, elapsed - Object.keys(spentDays).length);

    // ── Goal impact of halving the top leak ─────────────────────────
    var goalImpact = null;
    var topLeak = categoryLeaks.length && categoryLeaks[0].deltaAbs > 0 ? categoryLeaks[0] : null;
    if (topLeak) {
      var openGoals = goals.filter(function (g) {
        var target = g && g.target;
        return target > 0 && (g.current || 0) < target;
      });
      if (openGoals.length) {
        // Nearest goal = smallest remaining amount.
        openGoals.sort(function (a, b) {
          return ((a.target - (a.current || 0)) - (b.target - (b.current || 0)));
        });
        var goal = openGoals[0];
        var remaining = goal.target - (goal.current || 0);
        var redirect = topLeak.deltaAbs / 2;

        // Current pace: average monthly surplus across months we have data for.
        var rated = savingsRate.filter(function (m) { return m.income > 0; });
        var pace = 0;
        rated.forEach(function (m) { pace += (m.income - m.spend); });
        pace = rated.length ? pace / rated.length : 0;

        var monthsNow = pace > 0 ? remaining / pace : Infinity;
        var monthsAfter = (pace + redirect) > 0 ? remaining / (pace + redirect) : Infinity;
        var saved = isFinite(monthsNow) && isFinite(monthsAfter)
          ? monthsNow - monthsAfter
          : null;

        goalImpact = {
          goalId: goal.id,
          name: goal.name || 'your goal',
          remaining: remaining,
          redirectPerMonth: redirect,
          monthsNow: isFinite(monthsNow) ? monthsNow : null,
          monthsAfter: isFinite(monthsAfter) ? monthsAfter : null,
          monthsSaved: saved != null ? saved : (isFinite(monthsAfter) ? Infinity : null),
          leakName: topLeak.name,
        };
      }
    }

    return {
      month: thisMonth,
      baseCurrency: base,
      monthsOfHistory: monthsOfHistory,
      hasBaseline: hasBaseline,
      topExpenses: topExpenses,
      categoryLeaks: categoryLeaks,
      leakProjection: leakProjection,
      savingsRate: savingsRate,
      underBudgetStreak: underBudgetStreak,
      noSpendDays: noSpendDays,
      goalImpact: goalImpact,
    };
  }

  window.FCInsights = { buildInsights: buildInsights };
})();
