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
  // Deliberately below the equity outlook the rent-vs-buy screen uses. These
  // nudges project five years, and five years is too short to promise anyone an
  // all-equity return - a diversified 60/40 is the honest anchor. Dated source
  // in market.js; the literal is only a fallback if that file did not load.
  var PROJECTION_RATE = (window.FCMarket && window.FCMarket.rate)
    ? window.FCMarket.rate('balanced6040', 0.054)
    : 0.054;
  var MIN_STREAK_MONTHS = 3;    // below this, an under-budget "streak" is noise

  /**
   * Future value of a level monthly contribution, compounded monthly.
   *
   * Lives here rather than in rentbuy.js because this module is loaded on every
   * page (the nudges need it) while rentbuy.js is mortgage math that only the
   * Rent vs. buy screen needs. Exact-annual conversion: a nominal r/12 would
   * quietly compound to more than r over a year.
   */
  function futureValue(monthlyContribution, annualRate, years) {
    var months = Math.round(years * 12);
    if (!months) return 0;
    if (!annualRate) return monthlyContribution * months;
    var rm = Math.pow(1 + annualRate, 1 / 12) - 1;
    return monthlyContribution * (Math.pow(1 + rm, months) - 1) / rm;
  }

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
      // Imported rows carry the Transfer category, not the flag.
      isTransfer: !!t.transfer || categoryId === 'cat_transfer',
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

      leakProjection = categoryLeaks
        .filter(function (l) { return l.deltaAbs > 0; })
        .map(function (l) {
          return {
            categoryId: l.categoryId,
            name: l.name,
            perMonth: l.deltaAbs,
            perYear: l.deltaAbs * 12,
            futureValue5y: futureValue(l.deltaAbs, PROJECTION_RATE, PROJECTION_YEARS),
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

  // ══════════════════════════════════════════════════════════════
  // Motivational layer.
  //
  // Helpers the other screens use so pace/ETA/compounding math lives in one
  // tested place instead of a dozen JSX files. Every one of these returns null
  // rather than a guess when the inputs cannot support an honest answer — a
  // confident wrong number is worse than saying nothing.

  var EMERGENCY_BUFFER_MONTHS = 3;  // cash beyond this is "idle" on Accounts

  /** Shared reader so the helpers see the same normalized rows buildInsights does. */
  function readAll(read, base, store) {
    var categories = read('categories') || [];
    var byName = {};
    categories.forEach(function (c) { if (c && c.name) byName[c.name] = c.id; });
    var ctx = {
      base: base,
      byName: byName,
      rate: function (from, to) { return store.getFxRate ? store.getFxRate(from, to) : 1; },
    };
    return (read('transactions') || [])
      .map(function (t) { return readTx(t, ctx); })
      .filter(function (t) { return t.ym && !t.isTransfer; });
  }

  function resolve(o) {
    var store = window.FCStore || {};
    var read = typeof (o && o.tables) === 'function'
      ? o.tables
      : function (name) { return (store.list ? store.list(name) : []) || []; };
    return { store: store, read: read, base: (o && o.baseCurrency) || 'EUR' };
  }

  /** Average monthly surplus across months that had income. Null when unknowable. */
  function monthlySurplus(txs) {
    var byMonth = {};
    txs.forEach(function (t) {
      if (!byMonth[t.ym]) byMonth[t.ym] = { income: 0, spend: 0 };
      if (t.amountBase > 0) byMonth[t.ym].income += t.amountBase;
      else byMonth[t.ym].spend += Math.abs(t.amountBase);
    });
    var months = Object.keys(byMonth).filter(function (m) { return byMonth[m].income > 0; });
    if (!months.length) return null;
    var total = 0;
    months.forEach(function (m) { total += byMonth[m].income - byMonth[m].spend; });
    return total / months.length;
  }

  function monthsLabel(n) {
    if (n == null || !isFinite(n)) return null;
    var r = Math.max(1, Math.round(n));
    if (r < 12) return r + (r === 1 ? ' month' : ' months');
    var years = r / 12;
    return (years >= 10 ? Math.round(years) : Math.round(years * 10) / 10) + ' years';
  }

  /**
   * How fast a savings goal is actually moving, and when it lands.
   * Returns null for funded goals and for goals with no measurable pace.
   */
  function goalPace(goal, opts) {
    if (!goal || !(goal.target > 0)) return null;
    var remaining = goal.target - (goal.current || 0);
    if (remaining <= 0) return null;

    var o = opts || {};
    var r = resolve(o);
    var txs = o.txs || readAll(r.read, r.base, r.store);
    var pace = o.perMonth != null ? o.perMonth : monthlySurplus(txs);
    if (pace == null || pace <= 0) {
      return {
        remaining: remaining, perMonth: pace || 0,
        monthsLeft: null, etaLabel: null, onTrack: false,
        pct: goal.target ? (goal.current || 0) / goal.target : 0,
      };
    }

    var monthsLeft = remaining / pace;
    // A goal with a deadline is off track when the pace will not make it.
    var onTrack = true;
    if (goal.targetDate) {
      var due = new Date(String(goal.targetDate).slice(0, 10) + 'T00:00:00');
      if (!isNaN(due.getTime())) {
        var monthsAvailable = (due.getFullYear() - new Date().getFullYear()) * 12
          + (due.getMonth() - new Date().getMonth());
        onTrack = monthsLeft <= monthsAvailable;
      }
    }

    return {
      remaining: remaining,
      perMonth: pace,
      monthsLeft: monthsLeft,
      etaLabel: monthsLabel(monthsLeft),
      onTrack: onTrack,
      pct: goal.target ? (goal.current || 0) / goal.target : 0,
    };
  }

  /**
   * Where a budget stands against the calendar, not just against its cap.
   * Being at 60% on day 5 is the useful signal; being at 60% on day 25 is not.
   */
  function budgetPace(budget, opts) {
    if (!budget) return null;
    var cap = budget.amount != null ? budget.amount : budget.budget;
    if (!(cap > 0)) return null;

    var o = opts || {};
    var now = o.now ? new Date(o.now) : new Date();
    var ym = String(budget.month || '').slice(0, 7);
    var isCurrentMonth = ym === ymOfDate(now);   // same clock as `day`, not the wall clock

    var daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    var day = isCurrentMonth ? now.getDate() : daysInMonth;
    var elapsed = day / daysInMonth;

    var actual = budget.spent || 0;
    var expected = cap * elapsed;
    var projected = elapsed > 0 ? actual / elapsed : actual;

    var verdict = 'on-track';
    if (projected > cap * 1.05) verdict = 'over';
    else if (projected < cap * 0.85) verdict = 'ahead';

    return {
      cap: cap,
      actual: actual,
      expected: expected,
      dayOfMonth: day,
      daysInMonth: daysInMonth,
      burnRate: elapsed > 0 ? actual / elapsed / daysInMonth : 0,
      projected: projected,
      overBy: Math.max(0, projected - cap),
      verdict: verdict,
      // A reset budget is not a clean read: the user zeroed it without
      // deleting transactions, so `spent` understates reality.
      wasReset: !!budget.spentBaseline,
    };
  }

  /** Rules keep going until their endDate, if they have one. */
  function ruleActive(r, now) {
    if (!r || !r.endDate) return true;
    var d = now instanceof Date ? now : new Date();
    var m = d.getMonth() + 1, day = d.getDate();
    var today = d.getFullYear() + '-' + (m < 10 ? '0' : '') + m + '-' + (day < 10 ? '0' : '') + day;
    return String(r.endDate).slice(0, 10) >= today;
  }

  /**
   * A recurring rule's absolute amount, normalized to a monthly figure in the
   * base currency. `fx` is { rate(from, to), base }; without it the amount is
   * taken as already in base.
   */
  function monthlyOf(r, fx) {
    var amount = Math.abs((r && r.amount) || 0);
    if (!amount) return 0;
    if (fx && fx.rate && r.currency && r.currency !== fx.base) amount *= fx.rate(r.currency, fx.base);
    return r.freq === 'yearly' ? amount / 12
      : r.freq === 'weekly' ? amount * 52 / 12
      : r.freq === 'daily' ? amount * 365 / 12
      : amount;
  }

  function fxOf(o) {
    var r = resolve(o);
    return { base: r.base, rate: function (from, to) { return r.store.getFxRate ? r.store.getFxRate(from, to) : 1; } };
  }

  /** What the recurring rules cost as a block, and what that compounds to. */
  function recurringCost(rows, opts) {
    var list = rows || [];
    var o = opts || {};
    var fx = fxOf(o);
    var perMonth = 0;
    var biggest = null;
    list.forEach(function (r) {
      if (!r || r.direction === 'in' || !ruleActive(r, o.now)) return;
      var monthly = monthlyOf(r, fx);
      if (!monthly) return;
      perMonth += monthly;
      if (!biggest || monthly > biggest.perMonth) {
        biggest = { name: r.name || r.merchant || 'a subscription', perMonth: monthly };
      }
    });
    if (!perMonth) return null;

    return {
      perMonth: perMonth,
      perYear: perMonth * 12,
      futureValue5y: futureValue(perMonth, PROJECTION_RATE, PROJECTION_YEARS),
      years: PROJECTION_YEARS,
      rate: PROJECTION_RATE,
      biggest: biggest,
      count: list.length,
    };
  }

  /** Savings-rate direction: this month against the one before it. */
  function savingsMomentum(opts) {
    var o = opts || {};
    var r = resolve(o);
    var txs = o.txs || readAll(r.read, r.base, r.store);

    var byMonth = {};
    txs.forEach(function (t) {
      if (!byMonth[t.ym]) byMonth[t.ym] = { income: 0, spend: 0 };
      if (t.amountBase > 0) byMonth[t.ym].income += t.amountBase;
      else byMonth[t.ym].spend += Math.abs(t.amountBase);
    });
    var rates = Object.keys(byMonth).sort().filter(function (m) {
      return byMonth[m].income > 0;
    }).map(function (m) {
      return { ym: m, rate: (byMonth[m].income - byMonth[m].spend) / byMonth[m].income };
    });
    if (!rates.length) return null;

    var current = rates[rates.length - 1];
    var previous = rates.length > 1 ? rates[rates.length - 2] : null;
    var best = rates.reduce(function (a, b) { return b.rate > a.rate ? b : a; });

    return {
      current: current,
      previous: previous,
      delta: previous ? current.rate - previous.rate : null,
      direction: !previous ? 'flat' : (current.rate > previous.rate ? 'up'
        : current.rate < previous.rate ? 'down' : 'flat'),
      best: best,
      isBest: current.ym === best.ym && rates.length > 1,
      months: rates.length,
    };
  }

  /**
   * Net-worth momentum from the monthly surplus series. This is a flow proxy,
   * not a balance history — Finch stores no net-worth snapshots, so claiming a
   * real "up months" streak from balances would be inventing data.
   */
  function netWorthMomentum(opts) {
    var o = opts || {};
    var r = resolve(o);
    var txs = o.txs || readAll(r.read, r.base, r.store);

    var byMonth = {};
    txs.forEach(function (t) {
      if (!byMonth[t.ym]) byMonth[t.ym] = 0;
      byMonth[t.ym] += t.amountBase;
    });
    var months = Object.keys(byMonth).sort();
    if (!months.length) return null;

    var streak = 0;
    for (var i = months.length - 1; i >= 0; i--) {
      if (byMonth[months[i]] > 0) streak++;
      else break;
    }
    var best = months.reduce(function (a, m) { return byMonth[m] > byMonth[a] ? m : a; }, months[0]);

    return {
      upMonths: streak,
      bestMonth: { ym: best, net: byMonth[best] },
      changeThisMonth: byMonth[currentYm()] != null ? byMonth[currentYm()] : null,
      months: months.length,
    };
  }

  // ── Savings plan ──────────────────────────────────────────────────────
  //
  // The one number the app holds the user to: the share of income they said
  // they would keep. Everything here is framed as a spend allowance, not a
  // rate-so-far, because early in the month (before payday) the rate is
  // undefined while the allowance is not.

  var DEFAULT_SAVINGS_TARGET = 0.20;
  var INCOME_LOOKBACK_MONTHS = 3;
  var PACE_TOLERANCE = 0.02;   // within 2% of the allowance counts as on pace
  // Categories a prescription must never target: you cannot "hold rent under".
  var FIXED_CATEGORY = /\brent\b|loyer|mortgage|pr[e\u00ea]t|\bloan|cr[e\u00e9]dit|utilit|electric|\bgas\b|\bwater\b|\beau\b|internet|\bphone\b|t[e\u00e9]l[e\u00e9]|insurance|assurance|\btax(es)?\b|imp[o\u00f4]t|housing|logement|charges|childcare|cr[e\u00e8]che|school|tuition|medical|health|sant[e\u00e9]|pharma/i;
  // A positive row in one of these is income; in any other category it is a
  // refund and nets against spend instead of inflating the allowance.
  var INCOME_CATEGORY = /income|salary|salaire|revenu|paie|payroll|pension|dividend|interest|int[e\u00e9]r[e\u00ea]t|freelance|bonus|allocation|caf\b/i;

  function ymOfDate(d) {
    var m = d.getMonth() + 1;
    return d.getFullYear() + '-' + (m < 10 ? '0' : '') + m;
  }

  function median(values) {
    var v = values.slice().sort(function (a, b) { return a - b; });
    var mid = Math.floor(v.length / 2);
    return v.length % 2 ? v[mid] : (v[mid - 1] + v[mid]) / 2;
  }

  /**
   * What this month's income should be. Recurring "in" rules first (the
   * payslip is the most reliable thing in the data), then the median of the
   * last three months that had income. Null when neither exists - there is no
   * honest allowance without an income to take it from.
   */
  function expectedIncome(bills, byMonth, ym, fx, now) {
    var fromRules = 0;
    (bills || []).forEach(function (r) {
      if (r && r.direction === 'in' && ruleActive(r, now)) fromRules += monthlyOf(r, fx);
    });
    if (fromRules > 0) return { amount: fromRules, source: 'rules' };

    var past = Object.keys(byMonth).filter(function (m) {
      return m < ym && byMonth[m].income > 0;
    }).sort().slice(-INCOME_LOOKBACK_MONTHS).map(function (m) { return byMonth[m].income; });
    if (past.length) return { amount: median(past), source: 'history' };
    return null;
  }

  /**
   * Where the month stands against the savings target, and the one cut that
   * gets it back on track.
   *
   * opts: { target, now, bills, baseCurrency, tables }
   * Returns null when there is no income to measure against.
   */
  function savingsPlan(opts) {
    var o = opts || {};
    var r = resolve(o);
    var txs = o.txs || readAll(r.read, r.base, r.store);
    var bills = o.bills || r.read('recurring') || [];
    var categories = r.read('categories') || [];
    var target = (typeof o.target === 'number' && o.target > 0 && o.target < 1)
      ? o.target : DEFAULT_SAVINGS_TARGET;
    var now = o.now instanceof Date ? o.now : new Date();
    var ym = ymOfDate(now);
    var day = now.getDate();
    var daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();

    var nameOf = {};
    categories.forEach(function (c) { if (c && c.id) nameOf[c.id] = c.name || c.id; });
    function isIncomeRow(t) {
      if (t.categoryId === UNCATEGORIZED) return true;          // bank-imported salary is usually untagged
      var name = nameOf[t.categoryId] || t.categoryId || '';
      return INCOME_CATEGORY.test(name);
    }
    // Fixed = categories a recurring rule pays, or that read as housing/utilities.
    // They are counted at what they cost, never projected from a few days.
    var fixedIds = {};
    bills.forEach(function (b) {
      if (!b || b.direction === 'in') return;
      if (b.categoryId) fixedIds[b.categoryId] = true;
      var byName = b.cat || b.category;
      if (byName) categories.forEach(function (c) { if (c && c.name === byName) fixedIds[c.id] = true; });
    });
    function isFixedCat(id) {
      var name = nameOf[id] || (id === UNCATEGORIZED ? 'Uncategorized' : id);
      return !!fixedIds[id] || FIXED_CATEGORY.test(name);
    }

    var byMonth = {};
    var fx = fxOf(o);
    txs.forEach(function (t) {
      if (!byMonth[t.ym]) byMonth[t.ym] = { income: 0, spend: 0, fixed: 0, disc: 0, uncat: 0, uncatCount: 0 };
      var m = byMonth[t.ym];
      if (t.amountBase > 0) {
        if (isIncomeRow(t)) m.income += t.amountBase;
        else m.spend -= t.amountBase;                            // a refund
        return;
      }
      var a = Math.abs(t.amountBase);
      m.spend += a;
      if (isFixedCat(t.categoryId)) m.fixed += a; else m.disc += a;
      if (t.categoryId === UNCATEGORIZED) { m.uncat += a; m.uncatCount++; }
    });
    Object.keys(byMonth).forEach(function (k) { byMonth[k].spend = Math.max(0, byMonth[k].spend); });
    var cur = byMonth[ym] || { income: 0, spend: 0, fixed: 0, disc: 0, uncat: 0, uncatCount: 0 };

    var expected = expectedIncome(bills, byMonth, ym, fx, now);
    // If more has already landed than the rules predict, believe the ledger.
    var incomeBase = Math.max(expected ? expected.amount : 0, cur.income);
    if (!(incomeBase > 0)) return null;

    // What the fixed block will cost this month: the rules say so, or what has
    // already been paid if that is more.
    var rulesFixed = 0;
    bills.forEach(function (b) { if (b && b.direction !== 'in' && ruleActive(b, now)) rulesFixed += monthlyOf(b, fx); });
    var expectedFixed = Math.max(cur.fixed, rulesFixed);

    var allowance = incomeBase * (1 - target);
    var discAllowance = Math.max(0, allowance - expectedFixed);
    // Where you should be today: fixed bills already paid plus a day-paced
    // share of what is left for everything else.
    var paceAllowance = Math.min(allowance, cur.fixed + discAllowance * day / daysInMonth);
    var projectedSpend = expectedFixed + cur.disc * daysInMonth / day;
    var gap = cur.spend - paceAllowance;
    var tolerance = allowance * PACE_TOLERANCE;
    var status = gap > tolerance ? 'behind' : gap < -tolerance ? 'ahead' : 'onPace';

    // -- Prescription: the biggest discretionary category over its pace --
    var prescription = null;
    if (status === 'behind') {

      var priorMonths = monthsBefore(ym, DEFAULT_BASELINE_MONTHS);
      var perCat = {};
      txs.forEach(function (t) {
        if (t.amountBase >= 0) return;
        // Uncategorized is not a lever: a budget on it matches nothing. Nor is
        // an income category: a debit filed there is a reversal, not a habit.
        if (t.categoryId === UNCATEGORIZED || isFixedCat(t.categoryId)) return;
        var name = nameOf[t.categoryId] || t.categoryId;
        if (INCOME_CATEGORY.test(name)) return;
        if (!perCat[t.categoryId]) perCat[t.categoryId] = { categoryId: t.categoryId, name: name, current: 0, baseline: 0 };
        var a = Math.abs(t.amountBase);
        if (t.ym === ym) perCat[t.categoryId].current += a;
        else if (priorMonths.indexOf(t.ym) !== -1) perCat[t.categoryId].baseline += a / priorMonths.length;
      });

      var ranked = Object.keys(perCat).map(function (k) {
        var c = perCat[k];
        c.overPace = c.current - c.baseline * day / daysInMonth;
        return c;
      }).filter(function (c) { return c.current > 0; }).sort(function (a, b) {
        // Most over its own pace first; ties and no-baseline cases fall back to size.
        return (b.overPace - a.overPace) || (b.current - a.current);
      });

      if (ranked.length) {
        var pick = ranked[0];
        var needCut = projectedSpend - allowance;                          // month-end overshoot
        var restAtPace = pick.current * daysInMonth / day - pick.current;  // what it would still cost
        var cap = restAtPace - needCut;
        prescription = {
          categoryId: pick.categoryId,
          name: pick.name,
          currentSpend: pick.current,
          baselinePace: pick.baseline * day / daysInMonth,
          cap: Math.max(0, cap),                        // what may still be spent on it this month
          monthCap: pick.current + Math.max(0, cap),    // the whole-month figure a budget needs
          fixable: cap >= 1,
          shortBy: cap < 0 ? -cap : 0,
          second: ranked[1] ? ranked[1].name : null,
        };
      }
    }

    // -- Scoreboard: consecutive past months at or above target --
    var pastMonths = Object.keys(byMonth).filter(function (m) {
      return m < ym && byMonth[m].income > 0;
    }).sort().reverse();
    var streak = 0;
    for (var i = 0; i < pastMonths.length; i++) {
      var pm = byMonth[pastMonths[i]];
      if ((pm.income - pm.spend) / pm.income >= target) streak++; else break;
    }
    var lastMiss = null;
    if (pastMonths.length && streak === 0) {
      var lm = byMonth[pastMonths[0]];
      lastMiss = { ym: pastMonths[0], points: Math.round((target - (lm.income - lm.spend) / lm.income) * 100) };
    }
    // The month that just closed, hit or miss, so the first days of a month
    // can open with the result instead of a projection built on two days.
    var lastMonth = null;
    var prevYm = monthsBefore(ym, 1)[0];
    if (byMonth[prevYm] && byMonth[prevYm].income > 0) {
      var pv = byMonth[prevYm];
      var pvRate = (pv.income - pv.spend) / pv.income;
      lastMonth = { ym: prevYm, rate: pvRate, saved: pv.income - pv.spend, hit: pvRate >= target };
    }

    return {
      target: target,
      ym: ym,
      day: day,
      daysInMonth: daysInMonth,
      daysLeft: daysInMonth - day,
      incomeBase: incomeBase,
      incomeSource: cur.income >= (expected ? expected.amount : 0) ? 'ledger' : expected.source,
      incomeSoFar: cur.income,
      spend: cur.spend,
      fixedSpend: cur.fixed,
      expectedFixed: expectedFixed,
      discretionarySpend: cur.disc,
      uncategorized: { spend: cur.uncat, count: cur.uncatCount },
      allowance: allowance,
      paceAllowance: paceAllowance,
      remainingAllowance: allowance - cur.spend,
      projectedSpend: projectedSpend,
      projectedRate: (incomeBase - projectedSpend) / incomeBase,
      gap: gap,
      status: status,
      prescription: prescription,
      streak: streak,
      lastMiss: lastMiss,
      lastMonth: lastMonth,
      monthsOfHistory: pastMonths.length,
    };
  }

  /**
   * The single most actionable thing to say on a screen.
   * Returns null when there is nothing honest to report — screens render
   * nothing rather than filler.
   *
   * ctx carries screen-specific rows the caller already has (accounts, goals,
   * budgets, bills, transactions) so this does not re-read the store.
   */
  function nudge(screenId, ctx) {
    var c = ctx || {};
    var money = c.baseCurrency || 'EUR';
    var opts = { baseCurrency: money, tables: c.tables };

    switch (screenId) {
      case 'home':
        // The savings story on Home belongs to FC.SavingsPlanCard (savingsPlan
        // above), which says it once, with a target and a prescription. A
        // second savings line here would be the same fact twice.
        return null;

      case 'goals': {
        var goals = (c.goals || []).filter(function (g) {
          return g && g.target > 0 && (g.current || 0) < g.target;
        });
        if (!goals.length) return null;
        var paced = goals.map(function (g) { return { goal: g, pace: goalPace(g, opts) }; })
          .filter(function (x) { return x.pace; });
        if (!paced.length) return null;
        var stalled = paced.filter(function (x) { return !x.pace.etaLabel; });
        if (stalled.length) {
          return { tone: 'bad', title: stalled.length + ' goal'
            + (stalled.length === 1 ? ' is' : 's are') + ' not moving',
            detail: 'You are spending everything you earn, so nothing is reaching them.' };
        }
        var soonest = paced.reduce(function (a, b) {
          return b.pace.monthsLeft < a.pace.monthsLeft ? b : a;
        });
        return { tone: 'good',
          title: soonest.goal.name + ' lands in ' + soonest.pace.etaLabel,
          detail: 'At your current pace of ' + Math.round(soonest.pace.perMonth) + ' ' + money + ' a month.' };
      }

      case 'budgets': {
        var rows = (c.budgets || []).filter(function (b) {
          return String(b.month || '').slice(0, 7) === currentYm();
        });
        if (!rows.length) return null;
        var paces = rows.map(function (b) { return { row: b, pace: budgetPace(b, opts) }; })
          .filter(function (x) { return x.pace && !x.pace.wasReset; });
        if (!paces.length) return null;
        var over = paces.filter(function (x) { return x.pace.verdict === 'over'; });
        if (over.length) {
          var worst = over.reduce(function (a, b) { return b.pace.overBy > a.pace.overBy ? b : a; });
          return { tone: 'bad',
            title: 'On pace to blow ' + (worst.row.cat || 'a budget') + ' by '
              + Math.round(worst.pace.overBy) + ' ' + money,
            detail: 'Day ' + worst.pace.dayOfMonth + ' of ' + worst.pace.daysInMonth
              + ' and you have already spent ' + Math.round(worst.pace.actual) + ' of '
              + Math.round(worst.pace.cap) + '.' };
        }
        return { tone: 'good', title: 'Every budget is on pace',
          detail: 'Day ' + paces[0].pace.dayOfMonth + ' and nothing is running hot.' };
      }

      case 'recurring': {
        var cost = recurringCost(c.bills, opts);
        if (!cost) return null;
        return { tone: 'warn',
          title: Math.round(cost.perMonth) + ' ' + money + ' a month on recurring',
          detail: 'That is ' + Math.round(cost.perYear) + ' ' + money + ' a year, or '
            + Math.round(cost.futureValue5y) + ' ' + money + ' over ' + cost.years
            + ' years if you invested it instead.' };
      }

      case 'accounts': {
        var accounts = c.accounts || [];
        if (!accounts.length) return null;
        var r2 = resolve(opts);
        var txs2 = readAll(r2.read, r2.base, r2.store);
        var spendMonths = {};
        txs2.forEach(function (t) {
          if (t.amountBase < 0) spendMonths[t.ym] = (spendMonths[t.ym] || 0) + Math.abs(t.amountBase);
        });
        var keys = Object.keys(spendMonths);
        if (!keys.length) return null;
        var avgSpend = keys.reduce(function (s, k) { return s + spendMonths[k]; }, 0) / keys.length;
        var buffer = avgSpend * EMERGENCY_BUFFER_MONTHS;
        var fxA = fxOf(opts);
        var cash = accounts.reduce(function (s, a) {
          var kind = a.type || a.kind;
          if (kind && /credit|loan|invest/i.test(kind)) return s;
          if (a.archived) return s;
          return s + Math.max(0, a.balance || 0) * fxA.rate(a.currency || fxA.base, fxA.base);
        }, 0);
        var idle = cash - buffer;
        if (idle <= 0) return null;
        var growth = idle * Math.pow(1 + PROJECTION_RATE, PROJECTION_YEARS) - idle;
        return { tone: 'warn',
          title: Math.round(idle) + ' ' + money + ' sitting idle',
          detail: 'Beyond a ' + EMERGENCY_BUFFER_MONTHS + '-month buffer of '
            + Math.round(buffer) + ' ' + money + '. Invested at '
            + Math.round(PROJECTION_RATE * 100) + '% it would earn about '
            + Math.round(growth) + ' ' + money + ' over ' + PROJECTION_YEARS + ' years.' };
      }

      case 'transactions': {
        var all = c.transactions || [];
        if (!all.length) return null;
        var r3 = resolve(opts);
        var cats = r3.read('categories') || [];
        var names = {};
        cats.forEach(function (x) { if (x && x.name) names[x.name] = x.id; });
        var uncategorized = all.filter(function (t) {
          if (t.transfer) return false;
          return !t.categoryId && !(t.category && names[t.category]);
        }).length;
        if (!uncategorized) return null;
        return { tone: 'warn', title: uncategorized + ' transaction'
          + (uncategorized === 1 ? '' : 's') + ' still uncategorized',
          detail: 'Every budget, leak and forecast number is built on these. Tag them and the rest gets honest.' };
      }

      case 'networth': {
        var mom = netWorthMomentum(opts);
        if (!mom || mom.months < 2) return null;
        if (mom.upMonths >= 2) {
          return { tone: 'good', title: mom.upMonths + ' months up in a row',
            detail: 'Best was ' + Math.round(mom.bestMonth.net) + ' ' + money
              + ' in ' + mom.bestMonth.ym + '.' };
        }
        return { tone: 'warn', title: 'Net flow went backwards this month',
          detail: 'You spent more than you brought in. One month is noise; two is a trend.' };
      }

      case 'investments': {
        var surplus = monthlySurplus(readAll(resolve(opts).read, resolve(opts).base, resolve(opts).store));
        if (surplus == null || surplus <= 0) return null;
        return { tone: 'good',
          title: 'Investing your ' + Math.round(surplus) + ' ' + money
            + ' monthly surplus compounds to ' + Math.round(futureValue(surplus, PROJECTION_RATE, PROJECTION_YEARS))
            + ' ' + money,
          detail: 'Over ' + PROJECTION_YEARS + ' years at ' + Math.round(PROJECTION_RATE * 100)
            + '%. Contributions alone would be ' + Math.round(surplus * 12 * PROJECTION_YEARS) + '.' };
      }

      case 'cards': {
        var cards = (c.cards || []).filter(function (x) { return x.kind === 'credit'; });
        if (!cards.length) return null;
        var spend = cards.reduce(function (s, x) { return s + (x.cycleSpend || 0); }, 0);
        if (!spend) return null;
        return { tone: 'warn', title: Math.round(spend) + ' ' + money + ' on credit this cycle',
          detail: 'This is borrowed money until it clears. It is already counted against your net worth.' };
      }

      case 'forecast': {
        var proj = (c.forecast && c.forecast.projection) || [];
        if (proj.length < 2) return null;
        var low = proj.reduce(function (a, b) { return b.v < a.v ? b : a; });
        if (low.v < 0) {
          return { tone: 'bad',
            title: 'Projected to go negative around ' + (low.date || 'day ' + low.d),
            detail: 'Down to ' + Math.round(low.v) + ' ' + money
              + '. Move something, or this becomes an overdraft fee.' };
        }
        var end = proj[proj.length - 1];
        var start = proj[0];
        if (end.v < start.v) {
          return { tone: 'warn', title: 'Trending down over the forecast window',
            detail: 'Lowest point is ' + Math.round(low.v) + ' ' + money
              + ' around ' + (low.date || 'day ' + low.d) + '.' };
        }
        return { tone: 'good', title: 'Nothing scary in the window',
          detail: 'Your lowest projected point is ' + Math.round(low.v) + ' ' + money + '.' };
      }

      default:
        return null;
    }
  }

  window.FCInsights = {
    buildInsights: buildInsights,
    futureValue: futureValue,
    goalPace: goalPace,
    budgetPace: budgetPace,
    recurringCost: recurringCost,
    savingsMomentum: savingsMomentum,
    savingsPlan: savingsPlan,
    netWorthMomentum: netWorthMomentum,
    nudge: nudge,
  };
})();
