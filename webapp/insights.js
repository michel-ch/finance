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
      var due = new Date(goal.targetDate);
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
    var isCurrentMonth = ym === currentYm();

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

  /** What the recurring rules cost as a block, and what that compounds to. */
  function recurringCost(rows, opts) {
    var list = rows || [];
    var o = opts || {};
    var perMonth = 0;
    var biggest = null;
    list.forEach(function (r) {
      if (!r || r.direction === 'in') return;
      var amount = Math.abs(r.amount || 0);
      if (!amount) return;
      var monthly = r.freq === 'yearly' ? amount / 12
        : r.freq === 'weekly' ? amount * 52 / 12
        : r.freq === 'daily' ? amount * 365 / 12
        : amount;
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
      case 'home': {
        var m = savingsMomentum(opts);
        if (!m) return null;
        var pctNow = Math.round(m.current.rate * 100);
        if (m.isBest) {
          return { tone: 'good', title: 'Best month yet at ' + pctNow + '% saved',
            detail: 'Keep this pace and the rest takes care of itself.' };
        }
        if (m.direction === 'down' && m.delta != null) {
          return { tone: 'warn', title: 'Saving ' + pctNow + '% this month, down '
            + Math.abs(Math.round(m.delta * 100)) + ' points',
            detail: 'Check Insights to see which category moved.' , action: 'insights' };
        }
        return { tone: 'good', title: 'Saving ' + pctNow + '% this month',
          detail: m.direction === 'up' ? 'Up on last month. Keep going.' : 'Holding steady.' };
      }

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
        var cash = accounts.reduce(function (s, a) {
          var kind = a.type || a.kind;
          if (kind && /credit|loan|invest/i.test(kind)) return s;
          return s + Math.max(0, a.balance || 0);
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
    netWorthMomentum: netWorthMomentum,
    nudge: nudge,
  };
})();
