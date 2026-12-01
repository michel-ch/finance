// Generated from webapp/components/secondary-screens.jsx by tests/scripts/build-jsx.mjs. Edit the .jsx, then run `npm run build:jsx` in tests/.
// Lighter screens for the rest: Accounts, Budgets, Recurring, Investments, Net Worth.
// Each is full-fidelity but we don't repeat the deep complexity of Forecast/Goals.

var {
  MoneyDisplay,
  Sparkline,
  StatusPill,
  Icon,
  formatMoney,
  ScreenNudge,
  EmptyState,
  Segmented
} = window.FC;

// ──────────────────────────────────────────────────────────
// Accounts

window.FC.AccountsScreen = function AccountsScreen({
  blurred,
  data
}) {
  const [filter, setFilter] = React.useState('all');
  const baseCurrency = data.profile && data.profile.baseCurrency || 'EUR';
  const accounts = data.accounts.filter(a => {
    if (filter === 'archived') return !!a.archived;
    if (filter === 'all') return !a.archived;
    return !a.archived && a.type === filter;
  });
  const visibleNonArchived = data.accounts.filter(a => !a.archived);
  const total = visibleNonArchived.reduce((s, a) => {
    return s + a.balance * window.FCStore.getFxRate(a.currency, baseCurrency);
  }, 0);
  return /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 24
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'flex-end',
      gap: 24
    }
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("h1", {
    style: {
      margin: 0,
      fontSize: 28,
      lineHeight: '36px',
      fontWeight: 600,
      letterSpacing: '-0.02em'
    }
  }, "Accounts"), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 13,
      color: 'var(--text-secondary)',
      marginTop: 4
    }
  }, visibleNonArchived.length, " account", visibleNonArchived.length === 1 ? '' : 's', " \xB7 ", blurred ? '••••' : formatMoney(total, baseCurrency), " total in ", baseCurrency)), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1
    }
  }), /*#__PURE__*/React.createElement(Segmented, {
    label: "Account type",
    value: filter,
    onChange: setFilter,
    options: ['all', 'checking', 'savings', 'brokerage', 'archived'].map(t => ({
      value: t,
      label: t[0].toUpperCase() + t.slice(1)
    }))
  }), /*#__PURE__*/React.createElement("button", {
    className: "fc-btn fc-btn-primary",
    style: {
      height: 34
    },
    onClick: () => window.dispatchEvent(new CustomEvent('fc:edit-account'))
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "plus",
    size: 14
  }), " Add account")), /*#__PURE__*/React.createElement(ScreenNudge, {
    id: "accounts",
    data: data
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'grid',
      gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
      gap: 16
    }
  }, accounts.map(acc => {
    const trend = acc.spark && acc.spark.length ? acc.spark[acc.spark.length - 1] - acc.spark[0] : 0;
    const positive = trend >= 0;
    return /*#__PURE__*/React.createElement("div", {
      key: acc.id,
      className: "fc-card",
      style: {
        padding: 'var(--sp-4)',
        display: 'flex',
        flexDirection: 'column',
        gap: 'var(--sp-3)',
        cursor: 'pointer'
      },
      onClick: () => window.dispatchEvent(new CustomEvent('fc:edit-account', {
        detail: {
          id: acc.id
        }
      }))
    }, /*#__PURE__*/React.createElement("div", {
      style: {
        display: 'flex',
        alignItems: 'flex-start',
        gap: 12
      }
    }, /*#__PURE__*/React.createElement("div", {
      "data-testid": "account-icon",
      style: {
        width: 40,
        height: 40,
        borderRadius: 'var(--r-card-in-16)',
        background: 'var(--surface-sunken)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        color: 'var(--text-secondary)'
      }
    }, /*#__PURE__*/React.createElement(Icon, {
      name: acc.type === 'savings' ? 'coins' : acc.type === 'brokerage' ? 'chart' : 'wallet',
      size: 20
    })), /*#__PURE__*/React.createElement("div", {
      style: {
        flex: 1,
        minWidth: 0
      }
    }, /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: 15,
        fontWeight: 600,
        letterSpacing: '-0.005em'
      }
    }, acc.name), /*#__PURE__*/React.createElement("div", {
      className: "fc-eyebrow"
    }, acc.type, " \xB7 ", acc.currency)), /*#__PURE__*/React.createElement("button", {
      className: "fc-btn fc-btn-ghost",
      style: {
        width: 28,
        height: 28,
        padding: 0
      }
    }, /*#__PURE__*/React.createElement(Icon, {
      name: "chevron",
      size: 14
    }))), /*#__PURE__*/React.createElement(MoneyDisplay, {
      amount: acc.balance,
      currency: acc.currency,
      size: "h1",
      blurred: blurred
    }), /*#__PURE__*/React.createElement("div", {
      style: {
        display: 'flex',
        alignItems: 'center',
        gap: 12
      }
    }, /*#__PURE__*/React.createElement("span", {
      "data-testid": "account-trend",
      style: {
        display: 'inline-flex',
        alignItems: 'center',
        gap: 4,
        color: positive ? 'var(--positive-ink)' : 'var(--negative-ink)',
        fontSize: 12,
        fontWeight: 600
      }
    }, /*#__PURE__*/React.createElement(Icon, {
      name: positive ? 'arrow-up' : 'arrow-down',
      size: 12
    }), /*#__PURE__*/React.createElement("span", null, blurred ? '••••' : `${positive ? '+' : '−'}${formatMoney(Math.abs(trend), acc.currency)}`)), /*#__PURE__*/React.createElement("span", {
      style: {
        fontSize: 11,
        color: 'var(--text-tertiary)'
      }
    }, "30d"), /*#__PURE__*/React.createElement("span", {
      style: {
        flex: 1
      }
    }), /*#__PURE__*/React.createElement(Sparkline, {
      values: acc.spark,
      width: 140,
      height: 28,
      blurred: blurred
    })));
  })));
};

// ──────────────────────────────────────────────────────────
// Budgets — monthly envelopes

window.FC.BudgetsScreen = function BudgetsScreen({
  blurred,
  data
}) {
  const [monthOffset, setMonthOffset] = React.useState(0);
  const now = new Date();
  const viewMonth = new Date(now.getFullYear(), now.getMonth() + monthOffset, 1);
  const viewMonthStr = `${viewMonth.getFullYear()}-${String(viewMonth.getMonth() + 1).padStart(2, '0')}`;
  const monthLabel = viewMonth.toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric'
  });
  const daysInMonth = new Date(viewMonth.getFullYear(), viewMonth.getMonth() + 1, 0).getDate();
  // Days still to spend in, today included: the per-day figure divides by these.
  const daysRemaining = monthOffset === 0 ? Math.max(1, daysInMonth - now.getDate() + 1) : monthOffset > 0 ? daysInMonth : 0;
  const remainingLabel = monthOffset === 0 ? `${monthLabel} · ${daysRemaining} day${daysRemaining === 1 ? '' : 's'} left` : monthOffset > 0 ? `${monthLabel} · upcoming` : `${monthLabel} · closed`;

  // Show budgets tagged for this month, plus untagged legacy budgets (which act as
  // "every month" envelopes). If no budget has a month at all, fall back to showing
  // everything so the screen isn't empty for users who never set the field.
  const anyTagged = data.budgets.some(b => b.month);
  const monthlyBudgets = anyTagged ? data.budgets.filter(b => !b.month || b.month === viewMonthStr) : data.budgets;
  const totalSpent = monthlyBudgets.reduce((s, b) => s + b.spent, 0);
  const totalBudget = monthlyBudgets.reduce((s, b) => s + b.budget, 0);
  const overall = totalBudget ? totalSpent / totalBudget : 0;
  const remaining = totalBudget - totalSpent;
  // A closed month has no days left to spread the remainder over.
  const perDay = daysRemaining > 0 && remaining > 0 ? remaining / daysRemaining : null;
  const openNewBudget = () => window.dispatchEvent(new CustomEvent('fc:edit-budget'));
  return /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 24
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'flex-end',
      gap: 24
    }
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("h1", {
    style: {
      margin: 0,
      fontSize: 28,
      lineHeight: '36px',
      fontWeight: 600,
      letterSpacing: '-0.02em'
    }
  }, "Budgets"), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 13,
      color: 'var(--text-secondary)',
      marginTop: 4
    }
  }, remainingLabel)), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1
    }
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 8
    }
  }, /*#__PURE__*/React.createElement("button", {
    className: "fc-btn fc-btn-ghost",
    style: {
      width: 32,
      height: 32,
      padding: 0
    },
    onClick: () => setMonthOffset(o => o - 1),
    "aria-label": "Previous month"
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "chevron",
    size: 14,
    color: "var(--text-tertiary)",
    style: {
      transform: 'rotate(180deg)'
    }
  })), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 14,
      fontWeight: 600,
      minWidth: 120,
      textAlign: 'center'
    }
  }, monthLabel), /*#__PURE__*/React.createElement("button", {
    className: "fc-btn fc-btn-ghost",
    style: {
      width: 32,
      height: 32,
      padding: 0
    },
    onClick: () => setMonthOffset(o => o + 1),
    "aria-label": "Next month"
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "chevron",
    size: 14
  }))), /*#__PURE__*/React.createElement("button", {
    className: "fc-btn fc-btn-primary",
    style: {
      height: 34
    },
    onClick: () => openNewBudget()
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "plus",
    size: 14
  }), " Add budget")), /*#__PURE__*/React.createElement(ScreenNudge, {
    id: "budgets",
    data: data
  }), /*#__PURE__*/React.createElement("div", {
    className: "fc-card",
    style: {
      padding: 24,
      display: 'flex',
      flexDirection: 'column',
      gap: 14
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'flex-end',
      justifyContent: 'space-between',
      gap: 16,
      flexWrap: 'wrap'
    }
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    className: "fc-eyebrow"
  }, monthLabel), /*#__PURE__*/React.createElement("div", {
    "data-testid": "budget-remaining",
    style: {
      display: 'flex',
      alignItems: 'baseline',
      gap: 10,
      marginTop: 4
    }
  }, /*#__PURE__*/React.createElement(MoneyDisplay, {
    amount: Math.abs(remaining),
    currency: "EUR",
    size: "display",
    blurred: blurred
  }), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 'var(--fs-h3)',
      fontWeight: 500,
      color: remaining < 0 ? 'var(--negative-ink)' : 'var(--text-secondary)'
    }
  }, remaining < 0 ? 'over budget' : 'remaining')), perDay != null && /*#__PURE__*/React.createElement("div", {
    "data-testid": "budget-per-day",
    style: {
      fontSize: 'var(--fs-small)',
      color: 'var(--text-secondary)',
      marginTop: 4
    }
  }, blurred ? '••••' : formatMoney(perDay, 'EUR'), " per day for ", daysRemaining, " day", daysRemaining === 1 ? '' : 's')), /*#__PURE__*/React.createElement("div", {
    style: {
      textAlign: 'right',
      fontSize: 'var(--fs-small)',
      color: 'var(--text-secondary)'
    }
  }, blurred ? '••••' : formatMoney(totalSpent, 'EUR'), " spent of ", blurred ? '••••' : formatMoney(totalBudget, 'EUR'))), /*#__PURE__*/React.createElement("div", {
    style: {
      height: 10,
      background: 'var(--surface-sunken)',
      borderRadius: 5,
      overflow: 'hidden'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      height: '100%',
      width: `${Math.min(100, overall * 100)}%`,
      background: overall > 1 ? 'var(--negative)' : overall > 0.85 ? 'var(--warning)' : 'var(--accent)',
      borderRadius: 5,
      transition: 'width 600ms var(--ease)'
    }
  }))), /*#__PURE__*/React.createElement("div", {
    className: "fc-card",
    style: {
      padding: 0,
      overflow: 'hidden'
    }
  }, monthlyBudgets.length === 0 && /*#__PURE__*/React.createElement(EmptyState, {
    icon: "wallet",
    title: `No budgets for ${monthLabel}`,
    detail: "A budget caps one category for the month, and the bar shows how much of it is gone.",
    action: {
      label: 'Create your first budget',
      onClick: openNewBudget
    }
  }), monthlyBudgets.map((b, i) => {
    const pct = b.budget ? b.spent / b.budget : 0;
    const over = b.budget > 0 && b.spent > b.budget;
    return /*#__PURE__*/React.createElement("div", {
      key: b.id,
      style: {
        padding: '14px 20px',
        display: 'grid',
        gridTemplateColumns: '32px 1fr 280px 140px 80px',
        alignItems: 'center',
        gap: 16,
        borderBottom: i === monthlyBudgets.length - 1 ? 'none' : '1px solid var(--border)',
        cursor: 'pointer'
      },
      onClick: () => window.dispatchEvent(new CustomEvent('fc:edit-budget', {
        detail: {
          id: b.id
        }
      }))
    }, /*#__PURE__*/React.createElement("div", {
      style: {
        width: 32,
        height: 32,
        borderRadius: 'var(--r-card-in-12)',
        background: 'var(--surface-sunken)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontSize: 14
      }
    }, b.icon), /*#__PURE__*/React.createElement("div", {
      style: {
        display: 'flex',
        alignItems: 'center',
        gap: 8
      }
    }, /*#__PURE__*/React.createElement("span", {
      style: {
        fontSize: 14,
        fontWeight: 500
      }
    }, b.cat), b.hard && /*#__PURE__*/React.createElement(StatusPill, {
      status: "pending",
      label: "Hard cap"
    })), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
      style: {
        height: 8,
        background: 'var(--surface-sunken)',
        borderRadius: 4,
        overflow: 'hidden',
        position: 'relative'
      }
    }, /*#__PURE__*/React.createElement("div", {
      style: {
        height: '100%',
        width: `${Math.min(100, pct * 100)}%`,
        background: over ? 'var(--negative)' : pct > 0.85 ? 'var(--warning)' : 'var(--accent)',
        transition: 'width 600ms var(--ease)'
      }
    }))), /*#__PURE__*/React.createElement("div", {
      style: {
        textAlign: 'right'
      }
    }, /*#__PURE__*/React.createElement(MoneyDisplay, {
      amount: b.spent,
      currency: "EUR",
      size: "body",
      blurred: blurred,
      colorize: over
    }), /*#__PURE__*/React.createElement("div", {
      className: "tabular",
      style: {
        fontSize: 11,
        color: 'var(--text-tertiary)'
      }
    }, "/ ", blurred ? '••••' : formatMoney(b.budget, 'EUR'))), /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "fc-btn fc-btn-ghost",
      onClick: e => {
        e.stopPropagation();
        if (b.spent === 0) return;
        if (!confirm('Reset progress for ' + (b.cat || 'this budget') + '? Transactions are kept; the bar restarts at 0.')) return;
        window.FCStore.update('budgets', b.id, {
          _resetSpent: true
        });
        window.dispatchEvent(new CustomEvent('fc:budget-saved'));
      },
      disabled: b.spent === 0,
      title: b.spent === 0 ? 'Already at 0' : 'Reset progress to 0 (transactions kept)',
      style: {
        height: 28,
        padding: '0 10px',
        fontSize: 11,
        fontWeight: 600,
        letterSpacing: '0.3px',
        textTransform: 'uppercase',
        color: b.spent === 0 ? 'var(--text-tertiary)' : 'var(--text-secondary)',
        border: '1px solid var(--border)',
        justifySelf: 'end',
        cursor: b.spent === 0 ? 'not-allowed' : 'pointer'
      }
    }, "Reset"));
  })));
};

// ──────────────────────────────────────────────────────────
// Recurring — list grouped by frequency, with annualized totals.

window.FC.RecurringScreen = function RecurringScreen({
  blurred,
  data
}) {
  const baseCurrency = data.profile && data.profile.baseCurrency || 'EUR';
  // Read live recurring rules from the store, falling back to whatever buildLiveData
  // passed in via data.bills (kept for backwards compat with the home-screen "Upcoming bills").
  const stored = (window.FCStore ? window.FCStore.list('recurring') : []) || [];
  const recurring = (stored.length ? stored : data.bills || []).map(r => Object.assign({
    freq: 'monthly'
  }, r));
  if (!recurring.length) {
    return /*#__PURE__*/React.createElement("div", {
      style: {
        display: 'flex',
        flexDirection: 'column',
        gap: 24
      }
    }, /*#__PURE__*/React.createElement("div", {
      style: {
        display: 'flex',
        alignItems: 'flex-end',
        gap: 24
      }
    }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("h1", {
      style: {
        margin: 0,
        fontSize: 28,
        lineHeight: '36px',
        fontWeight: 600,
        letterSpacing: '-0.02em'
      }
    }, "Recurring"), /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: 13,
        color: 'var(--text-secondary)',
        marginTop: 4
      }
    }, "0 active rules")), /*#__PURE__*/React.createElement("div", {
      style: {
        flex: 1
      }
    }), /*#__PURE__*/React.createElement("button", {
      className: "fc-btn fc-btn-primary",
      style: {
        height: 34
      },
      onClick: () => window.dispatchEvent(new CustomEvent('fc:edit-recurring'))
    }, /*#__PURE__*/React.createElement(Icon, {
      name: "plus",
      size: 14
    }), " Add rule")), /*#__PURE__*/React.createElement("div", {
      className: "fc-card"
    }, /*#__PURE__*/React.createElement(EmptyState, {
      icon: "repeat",
      title: "No recurring rules yet",
      detail: "Add subscriptions and fixed expenses so the forecast can plan around them.",
      action: {
        label: 'Add your first rule',
        onClick: () => window.dispatchEvent(new CustomEvent('fc:edit-recurring'))
      }
    })));
  }
  const annualized = recurring.reduce((s, r) => {
    const mult = r.freq === 'daily' ? 365 : r.freq === 'weekly' ? 52 : r.freq === 'yearly' ? 1 : 12; // monthly + custom + anything else
    const fx = window.FCStore ? window.FCStore.getFxRate(r.currency || baseCurrency, baseCurrency) : 1;
    return s + (r.direction === 'in' ? -1 : 1) * (r.amount || 0) * mult * fx;
  }, 0);

  // Group by frequency; anything we don't have a dedicated bucket for
  // (daily, custom, unknown) lands in "other" so it stays visible.
  const groups = {
    monthly: recurring.filter(r => r.freq === 'monthly'),
    yearly: recurring.filter(r => r.freq === 'yearly'),
    weekly: recurring.filter(r => r.freq === 'weekly'),
    daily: recurring.filter(r => r.freq === 'daily'),
    other: recurring.filter(r => ['monthly', 'yearly', 'weekly', 'daily'].indexOf(r.freq) === -1)
  };
  return /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 24
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'flex-end',
      gap: 24
    }
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("h1", {
    style: {
      margin: 0,
      fontSize: 28,
      lineHeight: '36px',
      fontWeight: 600,
      letterSpacing: '-0.02em'
    }
  }, "Recurring"), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 13,
      color: 'var(--text-secondary)',
      marginTop: 4
    }
  }, recurring.length, " active rule", recurring.length === 1 ? '' : 's', " \xB7 \u2248\xA0", blurred ? '••••' : formatMoney(annualized, baseCurrency), "/year")), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1
    }
  }), /*#__PURE__*/React.createElement("button", {
    className: "fc-btn fc-btn-primary",
    style: {
      height: 34
    },
    onClick: () => window.dispatchEvent(new CustomEvent('fc:edit-recurring'))
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "plus",
    size: 14
  }), " Add rule")), /*#__PURE__*/React.createElement(ScreenNudge, {
    id: "recurring",
    data: data
  }), Object.entries(groups).filter(([, rules]) => rules.length > 0).map(([freq, rules]) => /*#__PURE__*/React.createElement("div", {
    key: freq
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'baseline',
      gap: 12,
      marginBottom: 8
    }
  }, /*#__PURE__*/React.createElement("h2", {
    style: {
      margin: 0,
      fontSize: 16,
      fontWeight: 600,
      textTransform: 'capitalize'
    }
  }, freq), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 12,
      color: 'var(--text-tertiary)'
    }
  }, rules.length, " rule", rules.length === 1 ? '' : 's')), /*#__PURE__*/React.createElement("div", {
    className: "fc-card",
    style: {
      padding: 0,
      overflow: 'hidden'
    }
  }, rules.map((r, i) => {
    const fx = window.FCStore ? window.FCStore.getFxRate(r.currency || baseCurrency, baseCurrency) : 1;
    const annMult = r.freq === 'daily' ? 365 : r.freq === 'weekly' ? 52 : r.freq === 'yearly' ? 1 : 12;
    const annual = r.amount * annMult * fx;
    const nextDate = r.nextDate || r.date;
    return /*#__PURE__*/React.createElement("div", {
      key: r.id,
      style: {
        padding: '12px 16px',
        display: 'grid',
        gridTemplateColumns: '32px 1fr 160px 120px 120px',
        alignItems: 'center',
        gap: 12,
        borderBottom: i === rules.length - 1 ? 'none' : '1px solid var(--border)',
        cursor: 'pointer'
      },
      onClick: () => window.dispatchEvent(new CustomEvent('fc:edit-recurring', {
        detail: {
          id: r.id
        }
      }))
    }, /*#__PURE__*/React.createElement("div", {
      style: {
        width: 32,
        height: 32,
        borderRadius: 'var(--r-card-in-12)',
        background: 'var(--surface-sunken)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontSize: 14
      }
    }, r.icon), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: 14,
        fontWeight: 500
      }
    }, r.name), /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: 11,
        color: 'var(--text-tertiary)'
      }
    }, r.account)), /*#__PURE__*/React.createElement("span", {
      style: {
        fontSize: 12,
        color: 'var(--text-secondary)'
      }
    }, "Next ", nextDate ? window.FC.localDate(nextDate).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric'
    }) : 'not scheduled'), /*#__PURE__*/React.createElement("span", {
      style: {
        fontSize: 12,
        color: 'var(--text-secondary)'
      }
    }, "\u2248 ", blurred ? '••••' : formatMoney(annual, baseCurrency), "/yr"), /*#__PURE__*/React.createElement("div", {
      style: {
        textAlign: 'right'
      }
    }, /*#__PURE__*/React.createElement(MoneyDisplay, {
      amount: (r.direction === 'in' ? 1 : -1) * r.amount,
      currency: r.currency,
      size: "body",
      colorize: true,
      blurred: blurred
    })));
  })))));
};

// ── Live chart (opt-in) ─────────────────────────────────────
//
// The one sanctioned network exception, and only when the profile says so.
// Finch is offline by contract; a TradingView widget is a third-party iframe
// that streams live data and phones home on every view. So it renders nothing
// - not even the script tag - unless profile.liveCharts is on (Settings ->
// Live market charts). The default is off, and the docs record the exception.
function LiveChartCard({
  enabled,
  holdings
}) {
  const first = holdings && holdings[0] && holdings[0].ticker || 'VWCE';
  const [symbol, setSymbol] = React.useState(toTvSymbol(first));
  const [draft, setDraft] = React.useState(symbol);
  const [status, setStatus] = React.useState('idle'); // idle | loading | ready | blocked
  const hostRef = React.useRef(null);
  React.useEffect(function () {
    if (!enabled) return;
    let cancelled = false;
    setStatus('loading');
    loadTradingView().then(function () {
      if (cancelled || !hostRef.current) return;
      hostRef.current.innerHTML = '';
      const id = 'tv_' + Math.random().toString(36).slice(2, 8);
      const div = document.createElement('div');
      div.id = id;
      div.style.height = '420px';
      hostRef.current.appendChild(div);
      const dark = (document.documentElement.getAttribute('data-theme') || '') === 'dark';
      new window.TradingView.widget({
        container_id: id,
        symbol: symbol,
        autosize: true,
        interval: 'D',
        theme: dark ? 'dark' : 'light',
        style: '1',
        locale: 'en',
        hide_side_toolbar: true,
        allow_symbol_change: true,
        save_image: false
      });
      setStatus('ready');
    }).catch(function () {
      if (!cancelled) setStatus('blocked');
    });
    return function () {
      cancelled = true;
    };
  }, [enabled, symbol]);
  if (!enabled) return null;
  return /*#__PURE__*/React.createElement("div", {
    className: "fc-card",
    "data-testid": "live-chart",
    style: {
      padding: 24,
      display: 'flex',
      flexDirection: 'column',
      gap: 12,
      gridColumn: '1 / -1'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 12,
      flexWrap: 'wrap'
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "fc-eyebrow",
    style: {
      flex: 1
    }
  }, "Live chart \xB7 TradingView"), /*#__PURE__*/React.createElement("form", {
    onSubmit: e => {
      e.preventDefault();
      setSymbol(toTvSymbol(draft));
    },
    style: {
      display: 'flex',
      gap: 8
    }
  }, /*#__PURE__*/React.createElement("input", {
    "aria-label": "Chart ticker",
    className: "fc-input",
    value: draft,
    onChange: e => setDraft(e.target.value),
    placeholder: "NASDAQ:AAPL, XETR:VWCE, TVC:GOLD",
    style: {
      height: 32,
      width: 240,
      fontFamily: 'var(--font-mono)'
    }
  }), /*#__PURE__*/React.createElement("button", {
    type: "submit",
    className: "fc-btn fc-btn-secondary",
    style: {
      height: 32
    }
  }, "Show"))), /*#__PURE__*/React.createElement("div", {
    ref: hostRef,
    style: {
      minHeight: status === 'ready' ? 420 : 0
    }
  }), status === 'loading' && /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 12,
      color: 'var(--text-tertiary)'
    }
  }, "Loading TradingView\u2026"), status === 'blocked' && /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 12,
      color: 'var(--text-secondary)'
    }
  }, "TradingView did not load. You are offline, or the network is blocked - the rest of Finch does not need it."), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      color: 'var(--text-tertiary)'
    }
  }, "This card is the only thing in Finch that talks to the internet. Turn it off in Settings \u2192 Live market charts."));
}

// "VWCE.DE" -> "XETR:VWCE"; "CSPX.L" -> "LSE:CSPX"; "XAU" -> "TVC:GOLD"; qualified symbols pass through.
function toTvSymbol(raw) {
  const t = String(raw || '').trim().toUpperCase();
  if (!t) return 'NASDAQ:AAPL';
  if (t.indexOf(':') !== -1) return t;
  const commodity = {
    XAU: 'TVC:GOLD',
    GOLD: 'TVC:GOLD',
    XAG: 'TVC:SILVER',
    SILVER: 'TVC:SILVER',
    BRENT: 'TVC:UKOIL',
    WTI: 'TVC:USOIL',
    OIL: 'TVC:UKOIL',
    BTC: 'BITSTAMP:BTCUSD'
  };
  if (commodity[t]) return commodity[t];
  const suffix = {
    '.DE': 'XETR',
    '.L': 'LSE',
    '.PA': 'EURONEXT',
    '.AS': 'EURONEXT',
    '.MI': 'MIL',
    '.SW': 'SIX',
    '.TO': 'TSX'
  };
  for (const k in suffix) if (t.endsWith(k)) return suffix[k] + ':' + t.slice(0, -k.length);
  return t;
}
window.FC.toTvSymbol = toTvSymbol;
let tvPromise = null;
function loadTradingView() {
  if (window.TradingView && window.TradingView.widget) return Promise.resolve();
  if (tvPromise) return tvPromise;
  tvPromise = new Promise(function (resolve, reject) {
    const s = document.createElement('script');
    s.src = 'https://s3.tradingview.com/tv.js';
    s.async = true;
    s.onload = function () {
      window.TradingView ? resolve() : reject(new Error('tv.js loaded without TradingView'));
    };
    s.onerror = function () {
      tvPromise = null;
      reject(new Error('tv.js failed to load'));
    };
    document.head.appendChild(s);
  });
  return tvPromise;
}

// ──────────────────────────────────────────────────────────
// Investments

window.FC.InvestmentsScreen = function InvestmentsScreen({
  blurred,
  data,
  displayFont
}) {
  // Refresh on save/delete from HoldingFormModal.
  const [, setTick] = React.useState(0);
  React.useEffect(function () {
    function onChg() {
      setTick(t => t + 1);
    }
    window.addEventListener('fc:holdings-changed', onChg);
    return function () {
      window.removeEventListener('fc:holdings-changed', onChg);
    };
  }, []);
  const stored = (window.FCStore ? window.FCStore.list('holdings') : []) || [];
  const baseCurrency = data.profile && data.profile.baseCurrency || 'EUR';
  if (!stored.length) {
    return /*#__PURE__*/React.createElement("div", {
      style: {
        display: 'flex',
        flexDirection: 'column',
        gap: 24
      }
    }, /*#__PURE__*/React.createElement("div", {
      style: {
        display: 'flex',
        alignItems: 'flex-end',
        gap: 24
      }
    }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("h1", {
      style: {
        margin: 0,
        fontSize: 28,
        lineHeight: '36px',
        fontWeight: 600,
        letterSpacing: '-0.02em'
      }
    }, "Investments"), /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: 13,
        color: 'var(--text-secondary)',
        marginTop: 4
      }
    }, "0 holdings")), /*#__PURE__*/React.createElement("div", {
      style: {
        flex: 1
      }
    }), /*#__PURE__*/React.createElement("button", {
      className: "fc-btn fc-btn-primary",
      style: {
        height: 34
      },
      onClick: () => window.dispatchEvent(new CustomEvent('fc:edit-holding'))
    }, /*#__PURE__*/React.createElement(Icon, {
      name: "plus",
      size: 14
    }), " Add holding")), /*#__PURE__*/React.createElement("div", {
      className: "fc-card"
    }, /*#__PURE__*/React.createElement(EmptyState, {
      icon: "chart",
      title: "Track your first holding",
      detail: "Add a ticker, quantity, and cost basis. We'll show value, P/L, and how the portfolio is split.",
      action: {
        label: 'Add your first holding',
        onClick: () => window.dispatchEvent(new CustomEvent('fc:edit-holding'))
      }
    })));
  }
  const holdings = stored.map((h, i) => ({
    id: h.id,
    ticker: h.ticker,
    name: h.name || h.ticker,
    qty: h.qty != null ? h.qty : h.quantity || 0,
    price: h.price != null ? h.price : h.avgCost || h.basis || 0,
    basis: h.basis != null ? h.basis : h.avgCost || 0,
    currency: h.currency || baseCurrency,
    _raw: h.id ? h : Object.assign({}, h, {
      _legacyIndex: i
    })
  }));
  const totalValue = holdings.reduce((s, h) => {
    return s + h.qty * h.price * window.FCStore.getFxRate(h.currency, baseCurrency);
  }, 0);
  const totalBasis = holdings.reduce((s, h) => {
    return s + h.qty * h.basis * window.FCStore.getFxRate(h.currency, baseCurrency);
  }, 0);
  const pl = totalValue - totalBasis;
  const plPct = pl / totalBasis;
  return /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 24
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'flex-end',
      gap: 24
    }
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("h1", {
    style: {
      margin: 0,
      fontSize: 28,
      lineHeight: '36px',
      fontWeight: 600,
      letterSpacing: '-0.02em'
    }
  }, "Investments"), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 13,
      color: 'var(--text-secondary)',
      marginTop: 4
    }
  }, holdings.length, " holding", holdings.length === 1 ? '' : 's')), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1
    }
  }), /*#__PURE__*/React.createElement("button", {
    className: "fc-btn fc-btn-secondary",
    style: {
      height: 34
    },
    onClick: () => exportHoldings(holdings, baseCurrency),
    title: "Download your holdings as CSV"
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "upload",
    size: 14
  }), " Export CSV"), /*#__PURE__*/React.createElement("button", {
    className: "fc-btn fc-btn-primary",
    style: {
      height: 34
    },
    onClick: () => window.dispatchEvent(new CustomEvent('fc:edit-holding'))
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "plus",
    size: 14
  }), " Add holding")), /*#__PURE__*/React.createElement(ScreenNudge, {
    id: "investments",
    data: data
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'grid',
      gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
      gap: 'var(--sp-4)'
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "fc-card",
    style: {
      padding: 24,
      display: 'flex',
      flexDirection: 'column',
      gap: 12
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "fc-eyebrow"
  }, "Portfolio value \xB7 in ", baseCurrency), /*#__PURE__*/React.createElement(MoneyDisplay, {
    amount: totalValue,
    currency: baseCurrency,
    size: "display",
    display: displayFont,
    blurred: blurred
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 12
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      display: 'inline-flex',
      alignItems: 'center',
      gap: 4,
      color: pl >= 0 ? 'var(--positive-ink)' : 'var(--negative-ink)',
      fontSize: 13,
      fontWeight: 600
    }
  }, /*#__PURE__*/React.createElement(Icon, {
    name: pl >= 0 ? 'arrow-up' : 'arrow-down',
    size: 12
  }), /*#__PURE__*/React.createElement("span", null, blurred ? '••••' : formatMoney(Math.abs(pl), baseCurrency)), /*#__PURE__*/React.createElement("span", null, "\xB7 ", totalBasis ? (plPct * 100).toFixed(1) : '0.0', "%")), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 13,
      color: 'var(--text-secondary)'
    }
  }, "unrealized")), /*#__PURE__*/React.createElement(AllocationBar, {
    holdings: holdings,
    baseCurrency: baseCurrency,
    total: totalValue,
    blurred: blurred
  })), /*#__PURE__*/React.createElement(LiveChartCard, {
    enabled: !!(data.profile && data.profile.liveCharts),
    holdings: holdings
  })), /*#__PURE__*/React.createElement("div", {
    className: "fc-card",
    style: {
      padding: 0,
      overflow: 'hidden'
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "fc-eyebrow",
    style: {
      padding: '12px 20px',
      borderBottom: '1px solid var(--border)',
      display: 'grid',
      gridTemplateColumns: '80px 1fr 80px 120px 120px 130px 110px',
      gap: 12
    }
  }, /*#__PURE__*/React.createElement("span", null, "Ticker"), /*#__PURE__*/React.createElement("span", null, "Holding"), /*#__PURE__*/React.createElement("span", {
    style: {
      textAlign: 'right'
    }
  }, "Qty"), /*#__PURE__*/React.createElement("span", {
    style: {
      textAlign: 'right'
    }
  }, "Avg buy"), /*#__PURE__*/React.createElement("span", {
    style: {
      textAlign: 'right'
    }
  }, "Price"), /*#__PURE__*/React.createElement("span", {
    style: {
      textAlign: 'right'
    }
  }, "Value"), /*#__PURE__*/React.createElement("span", {
    style: {
      textAlign: 'right'
    }
  }, "P/L")), holdings.map((h, i) => {
    const fx = window.FCStore.getFxRate(h.currency, baseCurrency);
    const value = h.qty * h.price * fx;
    const pl = h.qty * (h.price - h.basis) * fx;
    const priceChangePct = h.basis ? (h.price - h.basis) / h.basis : 0;
    return /*#__PURE__*/React.createElement("div", {
      key: h.id || h.ticker,
      onClick: () => h._raw && window.dispatchEvent(new CustomEvent('fc:edit-holding', {
        detail: h._raw
      })),
      style: {
        padding: '14px 20px',
        display: 'grid',
        gridTemplateColumns: '80px 1fr 80px 120px 120px 130px 110px',
        gap: 12,
        alignItems: 'center',
        fontSize: 13,
        borderBottom: i === holdings.length - 1 ? 'none' : '1px solid var(--border)',
        cursor: h._raw ? 'pointer' : 'default'
      }
    }, /*#__PURE__*/React.createElement("span", {
      className: "fc-code",
      style: {
        fontWeight: 600,
        justifySelf: 'start'
      }
    }, h.ticker), /*#__PURE__*/React.createElement("span", null, h.name), /*#__PURE__*/React.createElement("span", {
      className: "tabular",
      style: {
        textAlign: 'right'
      }
    }, blurred ? '\u2022\u2022\u2022' : h.qty), /*#__PURE__*/React.createElement("span", {
      className: "tabular",
      style: {
        textAlign: 'right',
        color: 'var(--text-secondary)'
      }
    }, blurred ? '\u2022\u2022\u2022' : h.basis ? formatMoney(h.basis, h.currency) : '—'), /*#__PURE__*/React.createElement("span", {
      className: "tabular",
      style: {
        textAlign: 'right',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'flex-end'
      }
    }, /*#__PURE__*/React.createElement("span", {
      style: {
        color: 'var(--text-secondary)'
      }
    }, blurred ? '\u2022\u2022\u2022' : formatMoney(h.price, h.currency)), h.basis ? /*#__PURE__*/React.createElement("span", {
      style: {
        fontSize: 11,
        color: priceChangePct >= 0 ? 'var(--positive-ink)' : 'var(--negative-ink)',
        fontWeight: 600
      }
    }, (priceChangePct >= 0 ? '+' : '') + (priceChangePct * 100).toFixed(1) + '%') : null), /*#__PURE__*/React.createElement("span", {
      style: {
        textAlign: 'right'
      }
    }, /*#__PURE__*/React.createElement(MoneyDisplay, {
      amount: value,
      currency: baseCurrency,
      size: "body",
      blurred: blurred
    })), /*#__PURE__*/React.createElement("span", {
      style: {
        textAlign: 'right'
      }
    }, /*#__PURE__*/React.createElement(MoneyDisplay, {
      amount: pl,
      currency: baseCurrency,
      size: "body",
      colorize: true,
      signed: true,
      blurred: blurred
    })));
  })));
};

// Where the money sits: each holding's share of the portfolio's value, widest
// first, as one bar. Five slices at most, the rest folded into "Other". Shades
// of the text colour, not a rainbow: status colours would read as gain/loss
// and the accent is kept for the screen's one action.
const ALLOC_SHADES = [88, 64, 46, 32, 22, 14];
function AllocationBar({
  holdings,
  baseCurrency,
  total,
  blurred
}) {
  if (!(total > 0)) return null;
  const rows = holdings.map(h => ({
    key: h.id || h.ticker,
    ticker: h.ticker,
    name: h.name,
    value: h.qty * h.price * window.FCStore.getFxRate(h.currency, baseCurrency)
  })).filter(r => r.value > 0).sort((a, b) => b.value - a.value);
  const shown = rows.length > 6 ? rows.slice(0, 5) : rows;
  if (rows.length > 6) {
    shown.push({
      key: '_other',
      ticker: null,
      name: rows.length - 5 + ' others',
      value: rows.slice(5).reduce((s, r) => s + r.value, 0)
    });
  }
  const share = v => Math.round(v / total * 1000) / 10;
  const shade = i => 'color-mix(in srgb, var(--text-primary) ' + ALLOC_SHADES[i] + '%, transparent)';
  return /*#__PURE__*/React.createElement("div", {
    "data-testid": "allocation",
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 12,
      marginTop: 4
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "fc-eyebrow"
  }, "Allocation"), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      gap: 2,
      height: 12,
      borderRadius: 'var(--r-xs)',
      overflow: 'hidden'
    }
  }, shown.map((r, i) => /*#__PURE__*/React.createElement("div", {
    key: r.key,
    "data-testid": "allocation-segment",
    title: (r.ticker || r.name) + ': ' + share(r.value).toFixed(1) + '%',
    style: {
      width: share(r.value) + '%',
      background: shade(i),
      transition: 'width 300ms var(--ease)'
    }
  }))), /*#__PURE__*/React.createElement("div", {
    "data-testid": "allocation-legend",
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 6
    }
  }, shown.map((r, i) => /*#__PURE__*/React.createElement("div", {
    key: r.key,
    style: {
      display: 'grid',
      gridTemplateColumns: '6px 72px 1fr auto auto',
      alignItems: 'center',
      gap: 8,
      fontSize: 13
    }
  }, /*#__PURE__*/React.createElement("span", {
    className: "fc-dot",
    style: {
      background: shade(i)
    }
  }), /*#__PURE__*/React.createElement("div", {
    className: "fc-code",
    style: {
      color: 'var(--text-secondary)',
      overflow: 'hidden',
      textOverflow: 'ellipsis',
      whiteSpace: 'nowrap'
    }
  }, r.ticker || ''), /*#__PURE__*/React.createElement("div", {
    style: {
      overflow: 'hidden',
      textOverflow: 'ellipsis',
      whiteSpace: 'nowrap',
      color: 'var(--text-secondary)'
    }
  }, r.name), /*#__PURE__*/React.createElement("div", {
    className: "tabular",
    style: {
      textAlign: 'right',
      color: 'var(--text-tertiary)'
    }
  }, blurred ? '\u2022\u2022\u2022' : formatMoney(r.value, baseCurrency, {
    decimals: 0
  })), /*#__PURE__*/React.createElement("div", {
    className: "tabular",
    style: {
      textAlign: 'right',
      fontWeight: 600,
      minWidth: 48
    }
  }, share(r.value).toFixed(1), "%")))));
}
function exportHoldings(holdings, baseCurrency) {
  if (!holdings || !holdings.length) return;
  const headers = ['Ticker', 'Name', 'Quantity', 'Currency', 'Average buy price', 'Current price', 'Cost basis', 'Current value', 'Unrealized P/L', 'P/L %'];
  function csvCell(v) {
    if (v == null) return '';
    let s = String(v);
    // A cell starting with = + - @ (or a tab/CR) is a formula to Excel and
    // Sheets. A ticker or name from an import could carry one; neutralise it.
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    if (/[",\n']/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
    return s;
  }
  const rows = holdings.map(h => {
    const fx = window.FCStore.getFxRate(h.currency, baseCurrency);
    const costBasis = h.qty * h.basis * fx;
    const value = h.qty * h.price * fx;
    const pl = value - costBasis;
    const plPct = costBasis ? pl / costBasis * 100 : 0;
    return [h.ticker || '', h.name || '', h.qty, h.currency || baseCurrency, h.basis, h.price, costBasis.toFixed(2), value.toFixed(2), pl.toFixed(2), plPct.toFixed(2)].map(csvCell).join(',');
  });
  const csv = [headers.join(',')].concat(rows).join('\n') + '\n';
  const blob = new Blob([csv], {
    type: 'text/csv;charset=utf-8'
  });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'finch-holdings-' + window.FCStore.ymdLocal(new Date()) + '.csv';
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    URL.revokeObjectURL(a.href);
    a.remove();
  }, 0);
}
function FakeChart({
  blurred,
  compare,
  exportId
}) {
  const w = 480,
    h = 140;
  const a = [],
    b = [];
  for (let i = 0; i < 60; i++) {
    a.push(50 + Math.sin(i * 0.18) * 30 + i * 0.6);
    b.push(50 + Math.sin(i * 0.25 + 1) * 20 + i * 0.5);
  }
  const min = Math.min(...a, ...b),
    max = Math.max(...a, ...b);
  const range = max - min;
  const path = vals => vals.map((v, i) => `${i === 0 ? 'M' : 'L'}${i / (vals.length - 1) * w} ${h - (v - min) / range * (h - 8) - 4}`).join(' ');
  // There is no stored price history yet, so this curve is a shape, not data.
  // It says so rather than passing for the user's own numbers.
  return /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("svg", {
    width: "100%",
    viewBox: `0 0 ${w} ${h}`,
    preserveAspectRatio: "none",
    "data-export-id": exportId || undefined,
    style: {
      filter: blurred ? 'blur(6px)' : undefined,
      opacity: 0.55
    }
  }, /*#__PURE__*/React.createElement("path", {
    d: path(a),
    fill: "none",
    stroke: "var(--accent)",
    strokeWidth: "2",
    strokeLinecap: "round"
  }), compare && /*#__PURE__*/React.createElement("path", {
    d: path(b),
    fill: "none",
    stroke: "var(--text-tertiary)",
    strokeWidth: "2",
    strokeDasharray: "3 3",
    strokeLinecap: "round"
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      color: 'var(--text-tertiary)',
      marginTop: 4
    }
  }, "Illustrative curve. Finch keeps no price history yet, so this is not your data."));
}

// ──────────────────────────────────────────────────────────
// Net Worth

window.FC.NetWorthScreen = function NetWorthScreen({
  blurred,
  data,
  displayFont
}) {
  const accounts = data.accounts || [];
  const cards = data.cards || [];
  const holdings = data.holdings || [];
  const baseCurrency = data.profile && data.profile.baseCurrency || 'EUR';
  const holdingAssets = holdings.map(h => {
    const qty = h.qty != null ? h.qty : h.quantity || 0;
    const price = h.price != null ? h.price : h.avgCost || h.basis || 0;
    const currency = h.currency || baseCurrency;
    return {
      id: h.id || h.ticker,
      name: h.name || h.ticker || 'Holding',
      balance: qty * price,
      currency
    };
  });
  const allocationAssets = accounts.concat(holdingAssets);

  // Liabilities: credit-card cycle balances. Loans not yet modeled.
  const cycleSpend = cards.filter(c => c.kind === 'credit').reduce((s, c) => s + (c.cycleSpend || 0), 0);
  const liabilities = -cycleSpend;
  if (!allocationAssets.length) {
    return /*#__PURE__*/React.createElement("div", {
      style: {
        display: 'flex',
        flexDirection: 'column',
        gap: 24
      }
    }, /*#__PURE__*/React.createElement("h1", {
      style: {
        margin: 0,
        fontSize: 28,
        lineHeight: '36px',
        fontWeight: 600,
        letterSpacing: '-0.02em'
      }
    }, "Net worth"), /*#__PURE__*/React.createElement("div", {
      className: "fc-card",
      style: {
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        paddingBottom: 'var(--sp-8)'
      }
    }, /*#__PURE__*/React.createElement(EmptyState, {
      icon: "wallet",
      title: "Add an account to see your net worth",
      detail: "Net worth is auto-derived from account balances and holdings.",
      style: {
        paddingBottom: 'var(--sp-3)'
      }
    }), /*#__PURE__*/React.createElement("a", {
      href: "accounts.html",
      className: "fc-btn fc-btn-primary",
      style: {
        textDecoration: 'none'
      }
    }, /*#__PURE__*/React.createElement(Icon, {
      name: "plus",
      size: 14
    }), " Add account")));
  }
  return /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 24
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'flex-end',
      gap: 24
    }
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("h1", {
    style: {
      margin: 0,
      fontSize: 28,
      lineHeight: '36px',
      fontWeight: 600,
      letterSpacing: '-0.02em'
    }
  }, "Net worth"), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 13,
      color: 'var(--text-secondary)',
      marginTop: 4
    }
  }, accounts.length, " account", accounts.length === 1 ? '' : 's', holdingAssets.length ? ` and ${holdingAssets.length} holding${holdingAssets.length === 1 ? '' : 's'}` : '', liabilities ? ', less credit-card balances' : '')), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1
    }
  }), /*#__PURE__*/React.createElement("button", {
    className: "fc-btn fc-btn-secondary",
    style: {
      height: 34
    },
    onClick: () => exportNetWorthPng()
  }, "Export PNG")), /*#__PURE__*/React.createElement(ScreenNudge, {
    id: "networth",
    data: data
  }), /*#__PURE__*/React.createElement("div", {
    className: "fc-card",
    style: {
      padding: 24,
      display: 'flex',
      flexDirection: 'column',
      gap: 16
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'baseline',
      gap: 12
    }
  }, /*#__PURE__*/React.createElement(MoneyDisplay, {
    amount: data.netWorthBase,
    currency: baseCurrency,
    size: "display",
    display: displayFont,
    blurred: blurred
  }), data.netWorthDelta !== 0 && /*#__PURE__*/React.createElement("span", {
    style: {
      display: 'inline-flex',
      alignItems: 'center',
      gap: 4,
      color: data.netWorthDelta > 0 ? 'var(--positive-ink)' : 'var(--negative-ink)',
      fontSize: 14,
      fontWeight: 600
    }
  }, /*#__PURE__*/React.createElement(Icon, {
    name: data.netWorthDelta > 0 ? 'arrow-up' : 'arrow-down',
    size: 12
  }), /*#__PURE__*/React.createElement("span", null, blurred ? '••••' : formatMoney(Math.abs(data.netWorthDelta), baseCurrency)))), /*#__PURE__*/React.createElement(FakeChart, {
    blurred: blurred,
    exportId: "networth-chart"
  })), /*#__PURE__*/React.createElement("div", {
    "data-testid": "networth-grid",
    style: {
      display: 'grid',
      gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
      gap: 'var(--sp-4)'
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "fc-card",
    style: {
      padding: 20
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "fc-eyebrow",
    style: {
      marginBottom: 12
    }
  }, "Allocation"), /*#__PURE__*/React.createElement(Treemap, {
    accounts: allocationAssets,
    baseCurrency: baseCurrency,
    blurred: blurred
  })), /*#__PURE__*/React.createElement("div", {
    className: "fc-card",
    style: {
      padding: 20
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "fc-eyebrow",
    style: {
      marginBottom: 12
    }
  }, "Liabilities"), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 10,
      marginBottom: 'var(--sp-5)'
    }
  }, cards.filter(c => c.kind === 'credit' && c.cycleSpend > 0).map(c => /*#__PURE__*/React.createElement(LiabRow, {
    key: c.id,
    label: (c.name || 'Credit card') + ' — current cycle',
    amount: -(c.cycleSpend || 0),
    currency: baseCurrency,
    blurred: blurred
  })), !cards.some(c => c.kind === 'credit' && c.cycleSpend > 0) && /*#__PURE__*/React.createElement(LiabRow, {
    label: "No active credit-card balance",
    amount: 0,
    currency: baseCurrency,
    blurred: blurred,
    dim: true
  }), /*#__PURE__*/React.createElement(LiabRow, {
    label: "Loans",
    amount: 0,
    currency: baseCurrency,
    blurred: blurred,
    dim: true
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'baseline'
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 13,
      color: 'var(--text-secondary)',
      fontWeight: 600
    }
  }, "Total"), /*#__PURE__*/React.createElement(MoneyDisplay, {
    amount: liabilities,
    currency: baseCurrency,
    size: "h2",
    colorize: true,
    blurred: blurred
  })))));
};
function exportNetWorthPng() {
  const svg = document.querySelector('main svg[data-export-id="networth-chart"]') || document.querySelector('main svg');
  if (!svg) return;
  // Resolve var(--…) colors from computed style on the SVG so the rasterized
  // PNG carries the actual theme colors instead of the literal "var(--accent)".
  const cloned = svg.cloneNode(true);
  const cs = getComputedStyle(svg);
  cloned.querySelectorAll('*').forEach(el => {
    ['fill', 'stroke'].forEach(attr => {
      const v = el.getAttribute(attr);
      if (v && /^var\(/.test(v)) {
        const name = v.replace(/^var\(|\)$/g, '').trim();
        const resolved = cs.getPropertyValue(name) || cs.getPropertyValue(name.split(',')[0].trim());
        if (resolved) el.setAttribute(attr, resolved.trim());
      }
    });
  });
  const rect = svg.getBoundingClientRect();
  const w = Math.max(640, Math.ceil(rect.width));
  const h = Math.max(240, Math.ceil(rect.height));
  cloned.setAttribute('width', w);
  cloned.setAttribute('height', h);
  const xml = new XMLSerializer().serializeToString(cloned);
  const svgBlob = new Blob(['<?xml version="1.0"?>\n', xml], {
    type: 'image/svg+xml;charset=utf-8'
  });
  const url = URL.createObjectURL(svgBlob);
  const img = new Image();
  img.onload = function () {
    const canvas = document.createElement('canvas');
    canvas.width = w * 2;
    canvas.height = h * 2; // 2x for retina
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = getComputedStyle(document.body).backgroundColor || '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    URL.revokeObjectURL(url);
    canvas.toBlob(function (blob) {
      if (!blob) return;
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'finch-networth-' + window.FCStore.ymdLocal(new Date()) + '.png';
      document.body.appendChild(a);
      a.click();
      setTimeout(() => {
        URL.revokeObjectURL(a.href);
        a.remove();
      }, 0);
    }, 'image/png');
  };
  img.onerror = function () {
    URL.revokeObjectURL(url);
  };
  img.src = url;
}
function LiabRow({
  label,
  amount,
  currency,
  blurred,
  dim
}) {
  return /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      opacity: dim ? 0.5 : 1
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 13,
      color: 'var(--text-secondary)'
    }
  }, label), /*#__PURE__*/React.createElement(MoneyDisplay, {
    amount: amount,
    currency: currency || 'EUR',
    size: "body",
    colorize: !dim,
    blurred: blurred
  }));
}
function Treemap({
  accounts,
  baseCurrency,
  blurred
}) {
  // Sort by balance desc, take top 5; group the rest as "Other".
  const palette = ['var(--info)', 'var(--accent)', 'var(--positive)', 'var(--warning)', 'var(--negative)'];
  const sorted = (accounts || []).map(a => {
    const fx = window.FCStore ? window.FCStore.getFxRate(a.currency || baseCurrency, baseCurrency) : 1;
    return Object.assign({}, a, {
      balanceBase: (a.balance || 0) * fx
    });
  }).sort((a, b) => (b.balanceBase || 0) - (a.balanceBase || 0));
  const top = sorted.slice(0, 5);
  const total = sorted.reduce((s, a) => s + (a.balanceBase || 0), 0) || 1;
  if (!top.length) {
    return /*#__PURE__*/React.createElement("div", {
      style: {
        height: 200,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        color: 'var(--text-tertiary)',
        fontSize: 13
      }
    }, "No accounts");
  }
  return /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 6,
      filter: blurred ? 'blur(6px)' : undefined
    }
  }, top.map((a, i) => {
    const pct = (a.balanceBase || 0) / total * 100;
    return /*#__PURE__*/React.createElement("div", {
      key: a.id,
      style: {
        background: palette[i % palette.length],
        color: '#fff',
        padding: '10px 12px',
        borderRadius: 'var(--r-card-in-16)',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        minHeight: 28 + Math.min(40, pct * 0.6)
      }
    }, /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: 12,
        fontWeight: 600,
        opacity: 0.85
      }
    }, a.name, " \xB7 ", pct.toFixed(0), "%"), /*#__PURE__*/React.createElement("div", {
      className: "tabular",
      style: {
        fontSize: 14,
        fontWeight: 600
      }
    }, window.FC.formatMoney(a.balanceBase || 0, baseCurrency)));
  }));
}
