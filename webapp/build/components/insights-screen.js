// Generated from webapp/components/insights-screen.jsx by tests/scripts/build-jsx.mjs. Edit the .jsx, then run `npm run build:jsx` in tests/.
// Insights / spending retrospective — FC.InsightsScreen.
//
// Section order is deliberate: the screen opens blunt (what you overspent),
// quantifies it, ties it to a goal, and closes on progress. Ending on wins is
// what makes it motivating rather than punishing.
//
// Layout is fluid: every grid here uses auto-fit/minmax so the screen reflows
// from a wide desktop down to a 320px phone without a media query, because
// mobile/page.js routes un-ported screens to their desktop page.

var {
  Icon,
  formatMoney,
  ProgressRing,
  EmptyState
} = window.FC;
window.FC.InsightsScreen = function InsightsScreen({
  data,
  blurred,
  displayFont,
  onNav
}) {
  const currency = data && data.profile && data.profile.baseCurrency || 'EUR';

  // Recomputed whenever page.js hands down fresh data after an fc:*-saved event.
  const insights = React.useMemo(() => window.FCInsights.buildInsights({
    baseCurrency: currency
  }), [data, currency]);
  const money = v => formatMoney(Math.round(v), currency, {
    decimals: 0
  });
  const blur = blurred ? {
    filter: 'blur(6px)'
  } : undefined;
  const payslips = data && data.payslips || [];
  const thisYear = String(new Date().getFullYear());
  return /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 24,
      minWidth: 0
    }
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("h1", {
    style: {
      margin: 0,
      fontSize: 'clamp(22px, 4vw, 28px)',
      lineHeight: 1.25,
      fontWeight: 600,
      letterSpacing: '-0.02em'
    }
  }, "Where did I f*** up?"), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 13,
      color: 'var(--text-secondary)',
      marginTop: 4
    }
  }, monthLabel(insights.month), " against your previous three months. Transfers and income excluded.")), insights.monthsOfHistory === 0 ? /*#__PURE__*/React.createElement(EmptyCard, {
    title: "Nothing to look at yet",
    body: "Add or import a few transactions and this screen will start telling you where the money goes.",
    action: {
      label: 'Import a statement',
      onClick: () => goTo(onNav, 'import')
    }
  }) : /*#__PURE__*/React.createElement(React.Fragment, null, insights.hasBaseline && /*#__PURE__*/React.createElement(Headline, {
    insights: insights,
    data: data,
    currency: currency,
    money: money,
    blurred: blurred,
    onNav: onNav
  }), /*#__PURE__*/React.createElement(TopExpenses, {
    insights: insights,
    money: money,
    blur: blur,
    displayFont: displayFont
  }), insights.hasBaseline ? /*#__PURE__*/React.createElement(CategoryLeaks, {
    insights: insights,
    money: money,
    blur: blur
  }) : /*#__PURE__*/React.createElement(EmptyCard, {
    title: "Not enough history to compare yet",
    body: 'Comparisons need about two full months. You have ' + insights.monthsOfHistory + (insights.monthsOfHistory === 1 ? ' month' : ' months') + ' so far - come back in a few weeks.',
    action: {
      label: 'Import older statements',
      onClick: () => goTo(onNav, 'import')
    }
  }), insights.hasBaseline && /*#__PURE__*/React.createElement(LeakCost, {
    insights: insights,
    money: money,
    blur: blur
  }), insights.goalImpact && /*#__PURE__*/React.createElement(GoalImpact, {
    insights: insights,
    money: money,
    blur: blur
  }), payslips.length > 0 && window.FC.IncomeYearBlock && /*#__PURE__*/React.createElement(Section, {
    title: "What you earned",
    hint: "gross to net, from your payslips"
  }, /*#__PURE__*/React.createElement(window.FC.IncomeYearBlock, {
    year: thisYear,
    payslips: payslips,
    txs: data.transactions || [],
    money: v => blurred ? '•••' : money(v),
    blur: blur
  })), /*#__PURE__*/React.createElement(Wins, {
    insights: insights,
    blur: blur
  })));
};

// ────────────────────────────────────────────────────────────

function monthLabel(ym) {
  if (!ym) return 'This month';
  const [y, m] = ym.split('-');
  const d = new Date(parseInt(y, 10), parseInt(m, 10) - 1, 1);
  return d.toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric'
  });
}
function goTo(onNav, id) {
  if (onNav) onNav(id);else location.href = id + '.html';
}
function Section({
  title,
  hint,
  children
}) {
  return /*#__PURE__*/React.createElement("div", {
    className: "fc-card",
    style: {
      padding: 'clamp(16px, 3vw, 24px)',
      minWidth: 0
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'baseline',
      gap: 12,
      flexWrap: 'wrap'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 14,
      fontWeight: 600
    }
  }, title), hint && /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 12,
      color: 'var(--text-tertiary)'
    }
  }, hint)), /*#__PURE__*/React.createElement("div", {
    style: {
      marginTop: 16,
      minWidth: 0
    }
  }, children));
}
function EmptyCard({
  title,
  body,
  action
}) {
  return /*#__PURE__*/React.createElement("div", {
    className: "fc-card"
  }, /*#__PURE__*/React.createElement(EmptyState, {
    icon: "chart",
    title: title,
    detail: body,
    action: action
  }));
}

// The one figure the screen is about: the discretionary category furthest
// over its usual this month, and a button that turns it into this month's
// budget - the same write FC.SavingsPlanCard's "Cap it" makes. When the
// savings plan is behind it already names the category to cut (and the cap
// that lands on target); otherwise the cap holds the rest of the month to the
// category's usual pace, so the budget is never over the moment it exists.
function Headline({
  insights,
  data,
  currency,
  money,
  blurred,
  onNav
}) {
  const d = data || {};
  const target = d.profile && typeof d.profile.savingsTarget === 'number' ? d.profile.savingsTarget : 0.2;
  const plan = React.useMemo(function () {
    if (!window.FCInsights || !window.FCInsights.savingsPlan) return null;
    return window.FCInsights.savingsPlan({
      baseCurrency: currency,
      target,
      bills: d.bills
    });
  }, [data, currency, target]);
  const rx = plan && plan.prescription && plan.prescription.fixable ? plan.prescription : null;
  const over = insights.categoryLeaks.filter(l => l.deltaAbs > 0 && l.categoryId && l.categoryId !== '__uncategorized');
  const leak = rx && over.find(l => l.categoryId === rx.categoryId) || over[0] || null;
  const [capped, setCapped] = React.useState(false);
  React.useEffect(function () {
    setCapped(false);
  }, [insights.month, leak && leak.categoryId]);
  if (!leak) return null;
  const now = new Date();
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const daysLeft = Math.max(0, daysInMonth - now.getDate());
  const cap = Math.round(rx && rx.categoryId === leak.categoryId ? rx.monthCap : leak.current + leak.baseline * daysLeft / daysInMonth);
  function capIt() {
    if (!window.FCStore) return;
    const cat = (d.categories || []).find(c => c.id === leak.categoryId) || {};
    const existing = (window.FCStore.list('budgets') || []).find(b => b.categoryId === leak.categoryId && (b.month || '').slice(0, 7) === insights.month);
    // An existing budget keeps its own settings (hard, rollover): only the cap moves.
    if (existing) window.FCStore.update('budgets', existing.id, {
      amount: cap,
      budget: cap
    });else window.FCStore.create('budgets', {
      categoryId: leak.categoryId,
      month: insights.month,
      amount: cap,
      currency: currency,
      isHard: false,
      rollover: false,
      cat: cat.name || leak.name,
      icon: cat.icon || '◯',
      budget: cap,
      spent: 0,
      hard: false,
      source: 'insights'
    });
    window.dispatchEvent(new CustomEvent('fc:budget-saved'));
    setCapped(true);
  }
  const pct = leak.deltaPct == null ? null : Math.round(leak.deltaPct * 100);
  return /*#__PURE__*/React.createElement("div", {
    className: "fc-card",
    "data-testid": "insights-headline",
    style: {
      padding: 'clamp(16px, 3vw, 24px)',
      display: 'flex',
      flexDirection: 'column',
      gap: 12,
      minWidth: 0
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "fc-eyebrow"
  }, "Biggest lever this month"), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'flex-end',
      gap: 20,
      flexWrap: 'wrap'
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "display-font",
    "data-testid": "insights-headline-figure",
    style: {
      fontSize: 'clamp(36px, 10vw, var(--fs-hero))',
      lineHeight: 'var(--lh-hero)',
      flex: 'none'
    }
  }, blurred ? '•••' : money(leak.deltaAbs)), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: '1 1 240px',
      minWidth: 0,
      display: 'flex',
      flexDirection: 'column',
      gap: 4,
      paddingBottom: 6
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 'var(--fs-body)',
      lineHeight: 'var(--lh-body)',
      fontWeight: 600
    }
  }, leak.icon ? leak.icon + ' ' : '', leak.name, " is over its usual", pct != null ? ' by ' + pct + '%' : '', "."), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 'var(--fs-small)',
      lineHeight: 'var(--lh-small)',
      color: 'var(--text-secondary)'
    }
  }, blurred ? 'Amounts hidden.' : money(leak.current) + ' this month against ' + money(leak.baseline) + ' on a usual month.'))), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      gap: 8,
      alignItems: 'center',
      flexWrap: 'wrap'
    }
  }, capped ? /*#__PURE__*/React.createElement("span", {
    "data-testid": "capped",
    className: "fc-rise",
    style: {
      fontSize: 'var(--fs-caption)',
      color: 'var(--positive-ink)',
      fontWeight: 600
    }
  }, "Capped. ", /*#__PURE__*/React.createElement("a", {
    href: "budgets.html",
    onClick: e => {
      e.preventDefault();
      goTo(onNav, 'budgets');
    },
    style: {
      color: 'inherit'
    }
  }, "See budgets")) : /*#__PURE__*/React.createElement("button", {
    className: "fc-btn fc-btn-primary",
    style: {
      height: 32,
      fontSize: 'var(--fs-small)',
      padding: '0 14px'
    },
    onClick: capIt
  }, "Cap ", leak.name, " at ", blurred ? '•••' : money(cap), " this month")));
}
function TopExpenses({
  insights,
  money,
  blur,
  displayFont
}) {
  const rows = insights.topExpenses;
  if (!rows.length) {
    return /*#__PURE__*/React.createElement(Section, {
      title: "Biggest hits this month"
    }, /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: 13,
        color: 'var(--text-secondary)'
      }
    }, "No spending recorded this month yet."));
  }
  const biggest = rows[0].amount;
  return /*#__PURE__*/React.createElement(Section, {
    title: "Biggest hits this month",
    hint: rows.length + ' largest single transactions'
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 10,
      ...blur
    }
  }, rows.map(t => /*#__PURE__*/React.createElement("div", {
    key: t.id,
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 12,
      minWidth: 0
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      width: 34,
      height: 34,
      borderRadius: 'var(--r-btn)',
      flex: 'none',
      background: 'var(--surface-sunken)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      fontSize: 15
    }
  }, t.icon || '•'), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1,
      minWidth: 0
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 13,
      fontWeight: 600,
      overflow: 'hidden',
      textOverflow: 'ellipsis',
      whiteSpace: 'nowrap'
    }
  }, t.merchant || t.categoryName, t.isPending && /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 'var(--fs-micro)',
      color: 'var(--text-tertiary)',
      marginLeft: 6
    }
  }, "pending")), /*#__PURE__*/React.createElement("div", {
    style: {
      height: 4,
      borderRadius: 2,
      background: 'var(--surface-sunken)',
      marginTop: 5,
      overflow: 'hidden'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      width: (biggest ? t.amount / biggest * 100 : 0) + '%',
      height: '100%',
      background: 'var(--negative)',
      opacity: 0.75
    }
  }))), /*#__PURE__*/React.createElement("div", {
    className: "tabular",
    style: {
      fontSize: 14,
      fontWeight: 600,
      flex: 'none',
      fontFamily: displayFont ? 'var(--font-display)' : undefined
    }
  }, money(t.amount))))));
}
function CategoryLeaks({
  insights,
  money,
  blur
}) {
  const over = insights.categoryLeaks.filter(l => l.deltaAbs > 0).slice(0, 6);
  const under = insights.categoryLeaks.filter(l => l.deltaAbs < 0).slice(-3).reverse();
  if (!over.length) {
    return /*#__PURE__*/React.createElement(Section, {
      title: "Against your usual"
    }, /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: 13,
        color: 'var(--positive-ink)'
      }
    }, "Nothing is running hot this month. Every category is at or below its three-month average."));
  }
  return /*#__PURE__*/React.createElement(Section, {
    title: "Against your usual",
    hint: "this month vs your 3-month average"
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 12,
      ...blur
    }
  }, over.map(l => /*#__PURE__*/React.createElement(LeakRow, {
    key: l.categoryId,
    leak: l,
    money: money,
    tone: "var(--negative-ink)"
  })), under.length > 0 && /*#__PURE__*/React.createElement("div", {
    style: {
      borderTop: '1px solid var(--border)',
      paddingTop: 12,
      display: 'flex',
      flexDirection: 'column',
      gap: 12
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "fc-eyebrow"
  }, "Down on last months"), under.map(l => /*#__PURE__*/React.createElement(LeakRow, {
    key: l.categoryId,
    leak: l,
    money: money,
    tone: "var(--positive-ink)"
  })))));
}
function LeakRow({
  leak,
  money,
  tone
}) {
  const pct = leak.deltaPct;
  const pctLabel = pct == null ? 'new' : (pct > 0 ? '+' : '') + Math.round(pct * 100) + '%';
  return /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 12,
      minWidth: 0,
      flexWrap: 'wrap'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      flex: '1 1 160px',
      minWidth: 0
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 13,
      fontWeight: 600,
      overflow: 'hidden',
      textOverflow: 'ellipsis',
      whiteSpace: 'nowrap'
    }
  }, leak.icon ? leak.icon + ' ' : '', leak.name), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      color: 'var(--text-tertiary)',
      marginTop: 2
    }
  }, money(leak.current), " vs ", money(leak.baseline), " usual")), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'baseline',
      gap: 8,
      flex: 'none'
    }
  }, /*#__PURE__*/React.createElement("span", {
    className: "tabular",
    style: {
      fontSize: 14,
      fontWeight: 700,
      color: tone
    }
  }, leak.deltaAbs > 0 ? '+' : '−', money(Math.abs(leak.deltaAbs))), /*#__PURE__*/React.createElement("span", {
    className: "tabular",
    style: {
      fontSize: 11,
      color: 'var(--text-tertiary)'
    }
  }, pctLabel)));
}
function LeakCost({
  insights,
  money,
  blur
}) {
  const rows = insights.leakProjection.slice(0, 3);
  if (!rows.length) return null;
  return /*#__PURE__*/React.createElement(Section, {
    title: "What that habit actually costs",
    hint: 'if it sticks, invested at ' + Math.round(rows[0].rate * 100) + '%'
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'grid',
      gap: 12,
      gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
      ...blur
    }
  }, rows.map(p => /*#__PURE__*/React.createElement("div", {
    key: p.categoryId,
    style: {
      background: 'var(--surface-sunken)',
      borderRadius: 'var(--r-card-in-12)',
      padding: 16,
      minWidth: 0
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 12,
      color: 'var(--text-secondary)',
      overflow: 'hidden',
      textOverflow: 'ellipsis',
      whiteSpace: 'nowrap'
    }
  }, p.name), /*#__PURE__*/React.createElement("div", {
    className: "tabular",
    style: {
      fontSize: 'clamp(18px, 3.5vw, 22px)',
      fontWeight: 700,
      letterSpacing: '-0.02em',
      marginTop: 4
    }
  }, money(p.futureValue5y)), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      color: 'var(--text-tertiary)',
      marginTop: 4,
      lineHeight: '16px'
    }
  }, money(p.perMonth), "/mo \xB7 ", money(p.perYear), "/yr \xB7 ", p.years, " years compounded")))));
}
function GoalImpact({
  insights,
  money,
  blur
}) {
  const g = insights.goalImpact;
  const saved = g.monthsSaved;
  const savedLabel = saved == null ? null : !isFinite(saved) ? 'reach it at all' : Math.round(saved) + (Math.round(saved) === 1 ? ' month' : ' months') + ' sooner';
  return /*#__PURE__*/React.createElement(Section, {
    title: "What it would buy you instead"
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 16,
      flexWrap: 'wrap',
      ...blur
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      flex: '1 1 240px',
      minWidth: 0
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 14,
      lineHeight: '22px'
    }
  }, "Redirect half your ", /*#__PURE__*/React.createElement("strong", null, g.leakName), " overspend \u2014 ", money(g.redirectPerMonth), " a month \u2014", savedLabel ? /*#__PURE__*/React.createElement(React.Fragment, null, " and you hit ", /*#__PURE__*/React.createElement("strong", null, g.name), " ", savedLabel, ".") : /*#__PURE__*/React.createElement(React.Fragment, null, " and ", /*#__PURE__*/React.createElement("strong", null, g.name), " starts moving again.")), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      color: 'var(--text-tertiary)',
      marginTop: 6
    }
  }, money(g.remaining), " still to go.")), g.monthsNow != null && g.monthsAfter != null && /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      gap: 20,
      flex: 'none'
    }
  }, /*#__PURE__*/React.createElement(Stat, {
    label: "Now",
    value: Math.round(g.monthsNow) + ' mo'
  }), /*#__PURE__*/React.createElement(Stat, {
    label: "After",
    value: Math.round(g.monthsAfter) + ' mo',
    tone: "var(--positive-ink)"
  }))));
}
function Wins({
  insights,
  blur
}) {
  const rate = insights.savingsRate.filter(m => m.rate != null);
  const latest = rate.length ? rate[rate.length - 1] : null;
  const streak = insights.underBudgetStreak;
  return /*#__PURE__*/React.createElement(Section, {
    title: "Wins",
    hint: "the part worth keeping"
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'grid',
      gap: 12,
      gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
      ...blur
    }
  }, /*#__PURE__*/React.createElement(Tile, {
    label: "Savings rate",
    value: latest ? Math.round(latest.rate * 100) + '%' : '—',
    sub: latest ? monthLabel(latest.ym) : 'needs a month with income'
  }), /*#__PURE__*/React.createElement(Tile, {
    label: "No-spend days",
    value: String(insights.noSpendDays),
    sub: "so far this month"
  }), /*#__PURE__*/React.createElement(Tile, {
    label: "Under budget",
    value: streak ? streak.months + (streak.months === 1 ? ' month' : ' months') : '—',
    sub: !streak ? 'no budget history yet' : streak.eligible ? 'in a row' : 'too short to call a streak'
  })), rate.length > 1 && /*#__PURE__*/React.createElement("div", {
    style: {
      marginTop: 16
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "fc-eyebrow",
    style: {
      marginBottom: 8
    }
  }, "Savings rate trend"), /*#__PURE__*/React.createElement(SavingsBars, {
    rows: rate
  })));
}
function Stat({
  label,
  value,
  tone
}) {
  return /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    className: "fc-eyebrow"
  }, label), /*#__PURE__*/React.createElement("div", {
    className: "tabular",
    style: {
      fontSize: 20,
      fontWeight: 700,
      color: tone
    }
  }, value));
}
function Tile({
  label,
  value,
  sub
}) {
  return /*#__PURE__*/React.createElement("div", {
    style: {
      background: 'var(--surface-sunken)',
      borderRadius: 'var(--r-card-in-12)',
      padding: 16,
      minWidth: 0
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "fc-eyebrow"
  }, label), /*#__PURE__*/React.createElement("div", {
    className: "tabular",
    style: {
      fontSize: 'clamp(18px, 3.5vw, 22px)',
      fontWeight: 700,
      marginTop: 4,
      letterSpacing: '-0.02em'
    }
  }, value), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      color: 'var(--text-tertiary)',
      marginTop: 2
    }
  }, sub));
}

/** Savings rate per month. Bars, not a line: the months are discrete buckets. */
function SavingsBars({
  rows
}) {
  const shown = rows.slice(-12);
  const max = Math.max(0.01, ...shown.map(m => Math.abs(m.rate)));
  return /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'flex-end',
      justifyContent: 'flex-start',
      gap: 6,
      height: 72,
      overflowX: 'auto'
    }
  }, shown.map(m => {
    const h = Math.max(3, Math.abs(m.rate) / max * 56);
    const negative = m.rate < 0;
    return (
      /*#__PURE__*/
      // Capped width: with only a few months the bars would otherwise
      // stretch into slabs and stop reading as a chart.
      React.createElement("div", {
        key: m.ym,
        style: {
          flex: '1 1 18px',
          minWidth: 18,
          maxWidth: 56,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 4
        }
      }, /*#__PURE__*/React.createElement("div", {
        title: m.ym + ': ' + Math.round(m.rate * 100) + '%',
        style: {
          width: '100%',
          height: h,
          borderRadius: 4,
          background: negative ? 'var(--negative)' : 'var(--accent)',
          opacity: negative ? 0.8 : 0.9
        }
      }), /*#__PURE__*/React.createElement("div", {
        style: {
          fontSize: 'var(--fs-micro)',
          color: 'var(--text-tertiary)'
        }
      }, m.ym.slice(5)))
    );
  }));
}
