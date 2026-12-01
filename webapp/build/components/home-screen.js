// Generated from webapp/components/home-screen.jsx by tests/scripts/build-jsx.mjs. Edit the .jsx, then run `npm run build:jsx` in tests/.
// Home / Dashboard — desktop.
// The savings plan is the hero; net worth and the forecast low sit under it as
// a KPI strip, then bills, recent transactions, goals and budgets, accounts.

var {
  MoneyDisplay,
  Sparkline,
  StatusPill,
  Icon,
  Avatar,
  formatMoney,
  ScreenNudge,
  SavingsPlanCard,
  EmptyState
} = window.FC;
window.FC.HomeScreen = function HomeScreen({
  blurred,
  density,
  data,
  onNav
}) {
  const compact = density === 'compact';
  const base = data.profile.baseCurrency || 'EUR';
  // Newest first by date: the store keeps creation order, imports append.
  const latest = data.transactions.slice().sort((a, b) => String(b.date || '').localeCompare(String(a.date || ''))).slice(0, 5);
  const attention = data.goals.filter(g => g.status === 'slipping' || g.status === 'off-track').length;
  const accountCurrencies = new Set(data.accounts.map(a => a.currency || base)).size;
  const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many);
  const viewAll = id => /*#__PURE__*/React.createElement("button", {
    className: "fc-btn fc-btn-ghost",
    onClick: () => onNav(id),
    style: {
      height: 28,
      padding: '0 var(--sp-2)',
      fontSize: 'var(--fs-small)'
    }
  }, "View all ", /*#__PURE__*/React.createElement(Icon, {
    name: "chevron",
    size: 14
  }));
  return /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: compact ? 'var(--sp-4)' : 'var(--sp-6)'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'baseline',
      gap: 'var(--sp-3)',
      flexWrap: 'wrap'
    }
  }, /*#__PURE__*/React.createElement("h1", {
    style: {
      margin: 0,
      fontSize: 'var(--fs-h1)',
      lineHeight: 'var(--lh-h1)',
      fontWeight: 'var(--fw-semibold)',
      letterSpacing: 'var(--track-tight)'
    }
  }, (() => {
    const h = new Date().getHours();
    const greet = h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
    return greet + ', ' + (data.profile.name || 'there').split(' ')[0];
  })()), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 'var(--fs-label)',
      color: 'var(--text-tertiary)'
    }
  }, new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric'
  }))), /*#__PURE__*/React.createElement(SavingsPlanCard, {
    data: data,
    blurred: blurred,
    onNav: onNav
  }), /*#__PURE__*/React.createElement("div", {
    "data-testid": "home-kpis",
    style: {
      display: 'grid',
      gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
      gap: 'var(--sp-4)'
    }
  }, /*#__PURE__*/React.createElement(NetWorthTile, {
    data: data,
    blurred: blurred
  }), /*#__PURE__*/React.createElement(ForecastLowTile, {
    data: data,
    blurred: blurred,
    onNav: onNav
  })), /*#__PURE__*/React.createElement(ScreenNudge, {
    id: "home",
    data: data,
    onNav: onNav
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'grid',
      gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
      gap: 'var(--sp-4)',
      alignItems: 'start'
    }
  }, /*#__PURE__*/React.createElement(Section, {
    title: "Upcoming bills",
    subtitle: "Next 30 days",
    action: viewAll('recurring')
  }, /*#__PURE__*/React.createElement("div", {
    className: "fc-card",
    style: {
      padding: 'var(--sp-1)'
    }
  }, (() => {
    const upcoming = window.FC.upcomingBills(data.bills, 5, 30);
    if (!upcoming.length) return /*#__PURE__*/React.createElement(EmptyLine, null, "Nothing due in the next 30 days.");
    return upcoming.map(bill => /*#__PURE__*/React.createElement(BillRow, {
      key: bill.id,
      bill: bill,
      blurred: blurred
    }));
  })())), /*#__PURE__*/React.createElement(Section, {
    title: "Recent transactions",
    subtitle: latest.length ? 'Latest ' + latest.length : null,
    action: viewAll('transactions')
  }, /*#__PURE__*/React.createElement("div", {
    className: "fc-card",
    style: {
      padding: 'var(--sp-1)'
    }
  }, latest.length === 0 && /*#__PURE__*/React.createElement(EmptyState, {
    icon: "list",
    title: "No transactions yet",
    detail: "Add one by hand or import a bank statement.",
    action: {
      label: 'Add transaction',
      onClick: () => window.dispatchEvent(new CustomEvent('fc:add-transaction'))
    },
    style: {
      padding: 'var(--sp-6) var(--sp-4)'
    }
  }), latest.map(tx => /*#__PURE__*/React.createElement(TxRowCompact, {
    key: tx.id,
    tx: tx,
    data: data,
    blurred: blurred
  })))), /*#__PURE__*/React.createElement(Section, {
    title: "Goals & budgets",
    subtitle: plural(data.goals.length, 'goal', 'goals') + (attention ? ' · ' + attention + (attention === 1 ? ' needs' : ' need') + ' attention' : ''),
    action: viewAll('goals')
  }, /*#__PURE__*/React.createElement("div", {
    className: "fc-card",
    style: {
      padding: 'var(--sp-1)'
    }
  }, data.goals.length === 0 && (data.budgets || []).length === 0 && /*#__PURE__*/React.createElement(EmptyLine, null, "No goals or budgets yet."), data.goals.slice(0, 3).map(g => /*#__PURE__*/React.createElement(GoalRow, {
    key: g.id,
    goal: g,
    blurred: blurred
  })), (data.budgets || []).slice(0, 3).map((b, i) => /*#__PURE__*/React.createElement(BudgetStrip, {
    key: b.id || i,
    budget: b,
    blurred: blurred,
    onNav: onNav
  }))))), /*#__PURE__*/React.createElement(Section, {
    title: "Accounts",
    subtitle: data.accounts.length ? plural(data.accounts.length, 'account', 'accounts') + ' · ' + plural(accountCurrencies, 'currency', 'currencies') : null,
    action: viewAll('accounts')
  }, data.accounts.length === 0 ? /*#__PURE__*/React.createElement("div", {
    className: "fc-card"
  }, /*#__PURE__*/React.createElement(EmptyLine, null, "No accounts yet.")) : /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'grid',
      gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
      gap: 'var(--sp-4)'
    }
  }, data.accounts.map(acc => /*#__PURE__*/React.createElement(AccountCard, {
    key: acc.id,
    account: acc,
    blurred: blurred,
    onNav: onNav
  })))));
};

// ── Section header ──────────────────────────
function Section({
  title,
  subtitle,
  action,
  children
}) {
  return /*#__PURE__*/React.createElement("section", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 'var(--sp-3)'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'baseline',
      gap: 'var(--sp-3)'
    }
  }, /*#__PURE__*/React.createElement("h2", {
    style: {
      margin: 0,
      fontSize: 'var(--fs-h3)',
      lineHeight: 'var(--lh-h3)',
      fontWeight: 'var(--fw-semibold)'
    }
  }, title), subtitle && /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 'var(--fs-caption)',
      color: 'var(--text-tertiary)'
    }
  }, subtitle), /*#__PURE__*/React.createElement("span", {
    style: {
      flex: 1
    }
  }), action), children);
}
function EmptyLine({
  children
}) {
  return /*#__PURE__*/React.createElement("div", {
    style: {
      padding: 'var(--sp-4)',
      textAlign: 'center',
      fontSize: 'var(--fs-small)',
      color: 'var(--text-tertiary)'
    }
  }, children);
}

// ── KPI tiles: eyebrow, one h2 figure, one plain line ──
const tileStyle = {
  padding: 'var(--sp-5)',
  display: 'flex',
  flexDirection: 'column',
  gap: 'var(--sp-1)',
  textAlign: 'left',
  minWidth: 0,
  color: 'inherit'
};
const tileMeta = {
  fontSize: 'var(--fs-small)',
  lineHeight: 'var(--lh-small)',
  color: 'var(--text-secondary)',
  marginTop: 'var(--sp-1)'
};
function NetWorthTile({
  data,
  blurred
}) {
  const base = data.profile.baseCurrency || 'EUR';
  // A delta needs at least two real points of history; without them there is
  // nothing to compare against, so say so instead of printing "0.00 vs last month".
  const hasHistory = (data.netWorthSpark || []).length > 1;
  const delta = data.netWorthDelta || 0;
  return /*#__PURE__*/React.createElement("div", {
    className: "fc-card",
    "data-testid": "kpi-networth",
    style: tileStyle
  }, /*#__PURE__*/React.createElement("div", {
    className: "fc-eyebrow"
  }, "Net worth"), /*#__PURE__*/React.createElement(MoneyDisplay, {
    amount: data.netWorthBase,
    currency: base,
    size: "h2",
    blurred: blurred
  }), hasHistory ? /*#__PURE__*/React.createElement("div", {
    style: tileMeta
  }, /*#__PURE__*/React.createElement("span", {
    className: "tabular",
    style: {
      color: delta >= 0 ? 'var(--positive-ink)' : 'var(--negative-ink)',
      fontWeight: 'var(--fw-semibold)'
    }
  }, blurred ? '••••' : formatMoney(delta, base, {
    signed: true
  })), " vs last month") : /*#__PURE__*/React.createElement("div", {
    style: tileMeta
  }, "No history yet"));
}
function ForecastLowTile({
  data,
  blurred,
  onNav
}) {
  const base = data.profile.baseCurrency || 'EUR';
  const projection = data.forecast && data.forecast.projection || [];
  const low = projection.length ? projection.reduce((min, p) => p.v < min.v ? p : min, projection[0]) : null;
  let meta = 'Add a recurring bill or income to project your balance.';
  let tone = null;
  if (low) {
    const lowDate = new Date(data.today);
    lowDate.setDate(lowDate.getDate() + low.d);
    meta = 'On ' + lowDate.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric'
    });
    tone = low.v < 0 ? 'var(--negative)' : low.v < 1500 ? 'var(--warning)' : 'var(--positive)';
  }
  return /*#__PURE__*/React.createElement("button", {
    className: "fc-card",
    "data-testid": "kpi-forecast",
    onClick: () => onNav('forecast'),
    style: Object.assign({}, tileStyle, {
      cursor: 'pointer',
      transition: 'box-shadow var(--t-fast) var(--ease)'
    }),
    onMouseEnter: e => {
      e.currentTarget.style.boxShadow = 'var(--shadow-raised)';
    },
    onMouseLeave: e => {
      e.currentTarget.style.boxShadow = 'var(--shadow-card)';
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 'var(--sp-2)'
    }
  }, tone && /*#__PURE__*/React.createElement("span", {
    className: "fc-dot",
    style: {
      background: tone
    }
  }), /*#__PURE__*/React.createElement("span", {
    className: "fc-eyebrow"
  }, "Lowest point \xB7 30-day forecast")), low ? /*#__PURE__*/React.createElement(MoneyDisplay, {
    amount: low.v,
    currency: base,
    size: "h2",
    blurred: blurred
  }) : /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 'var(--fs-h2)',
      lineHeight: 'var(--lh-h2)',
      fontWeight: 'var(--fw-semibold)'
    }
  }, "No forecast yet"), /*#__PURE__*/React.createElement("div", {
    style: {
      ...tileMeta,
      display: 'flex',
      alignItems: 'center',
      gap: 'var(--sp-1)'
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      flex: 1,
      minWidth: 0
    }
  }, meta), /*#__PURE__*/React.createElement(Icon, {
    name: "chevron",
    size: 14,
    color: "var(--text-tertiary)"
  })));
}

// Account type as a 6px key, the same colours as the ledger's account column.
const ACCOUNT_TYPE_DOT = {
  checking: 'var(--info)',
  savings: 'var(--positive)',
  brokerage: 'var(--warning)'
};
const typeLabel = t => t ? t.charAt(0).toUpperCase() + t.slice(1) : '';

// Rows in a short list (at most five) are separated by spacing, not rules.
const rowStyle = {
  padding: 'var(--sp-2) var(--sp-3)',
  display: 'flex',
  alignItems: 'center',
  gap: 'var(--sp-3)',
  minWidth: 0
};
const rowIcon = {
  width: 32,
  height: 32,
  borderRadius: 'var(--r-sm)',
  background: 'var(--surface-sunken)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  fontSize: 'var(--fs-label)',
  flex: 'none'
};
const rowTitle = {
  fontSize: 'var(--fs-small)',
  fontWeight: 'var(--fw-medium)',
  whiteSpace: 'nowrap',
  overflow: 'hidden',
  textOverflow: 'ellipsis'
};
const rowMeta = {
  fontSize: 'var(--fs-caption)',
  color: 'var(--text-tertiary)',
  whiteSpace: 'nowrap',
  overflow: 'hidden',
  textOverflow: 'ellipsis'
};

// ── Account card ────────────────────────────
function AccountCard({
  account,
  blurred,
  onNav
}) {
  const typeIcons = {
    checking: 'wallet',
    savings: 'coins',
    brokerage: 'chart'
  };
  return /*#__PURE__*/React.createElement("div", {
    className: "fc-card",
    style: {
      padding: 'var(--sp-4)',
      display: 'flex',
      flexDirection: 'column',
      gap: 'var(--sp-3)',
      transition: 'border-color var(--t-fast) var(--ease)',
      cursor: 'pointer',
      minWidth: 0
    },
    onClick: () => {
      if (onNav) onNav('accounts');else location.href = 'accounts.html';
    },
    onMouseEnter: e => {
      e.currentTarget.style.borderColor = 'var(--border-strong)';
    },
    onMouseLeave: e => {
      e.currentTarget.style.borderColor = 'var(--border)';
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 'var(--sp-2)'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      width: 28,
      height: 28,
      borderRadius: 'var(--r-sm)',
      background: 'var(--surface-sunken)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      color: 'var(--text-secondary)',
      flex: 'none'
    }
  }, /*#__PURE__*/React.createElement(Icon, {
    name: typeIcons[account.type] || 'wallet',
    size: 14
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1,
      minWidth: 0
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      ...rowTitle,
      fontWeight: 'var(--fw-semibold)'
    }
  }, account.name), account.type && /*#__PURE__*/React.createElement("div", {
    style: {
      ...rowMeta,
      display: 'flex',
      alignItems: 'center',
      gap: 'var(--sp-1)'
    }
  }, /*#__PURE__*/React.createElement("span", {
    className: "fc-dot",
    style: {
      background: ACCOUNT_TYPE_DOT[account.type] || 'var(--text-tertiary)'
    }
  }), typeLabel(account.type)))), /*#__PURE__*/React.createElement(MoneyDisplay, {
    amount: account.balance,
    currency: account.currency,
    size: "h2",
    blurred: blurred
  }), /*#__PURE__*/React.createElement(Sparkline, {
    values: account.spark,
    width: 180,
    height: 20,
    blurred: blurred
  }));
}

// ── Goal row (handoff: name, progress bar, status pill) ──
function GoalRow({
  goal,
  blurred
}) {
  const progress = goal.target ? Math.min(1, (goal.current || 0) / goal.target) : 0;
  const barColor = goal.status === 'off-track' ? 'var(--negative)' : goal.status === 'slipping' ? 'var(--warning)' : 'var(--positive)';
  return /*#__PURE__*/React.createElement("div", {
    style: rowStyle
  }, /*#__PURE__*/React.createElement("div", {
    style: rowIcon
  }, goal.icon), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1,
      minWidth: 0
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: rowTitle
  }, goal.title || goal.name || 'Goal'), /*#__PURE__*/React.createElement("div", {
    className: "tabular",
    style: rowMeta
  }, blurred ? '••••' : formatMoney(goal.current || 0, 'EUR', {
    decimals: 0
  }), " of ", blurred ? '••••' : formatMoney(goal.target || 0, 'EUR', {
    decimals: 0
  }))), /*#__PURE__*/React.createElement("div", {
    title: Math.round(progress * 100) + '%',
    style: {
      width: 72,
      height: 6,
      borderRadius: 'var(--r-pill)',
      background: 'var(--surface-sunken)',
      flex: 'none'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      width: progress * 100 + '%',
      height: '100%',
      borderRadius: 'inherit',
      background: barColor
    }
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 'none',
      whiteSpace: 'nowrap'
    }
  }, /*#__PURE__*/React.createElement(StatusPill, {
    status: goal.status
  })));
}

// ── Budget strip (handoff: up to three under the goals) ──
function BudgetStrip({
  budget,
  blurred,
  onNav
}) {
  const cap = budget.amount != null ? budget.amount : budget.budget || 0;
  const spent = budget.spent || 0;
  const share = cap ? Math.min(1, spent / cap) : 0;
  const over = cap && spent > cap;
  return /*#__PURE__*/React.createElement("div", {
    onClick: () => onNav && onNav('budgets'),
    style: {
      ...rowStyle,
      cursor: onNav ? 'pointer' : 'default'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: rowIcon
  }, budget.icon || '◯'), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1,
      minWidth: 0
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      justifyContent: 'space-between',
      gap: 'var(--sp-2)',
      fontSize: 'var(--fs-small)'
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: rowTitle
  }, budget.cat || budget.name), /*#__PURE__*/React.createElement("span", {
    className: "tabular",
    style: {
      color: over ? 'var(--negative-ink)' : 'var(--text-secondary)',
      flex: 'none'
    }
  }, blurred ? '•••' : formatMoney(spent, 'EUR', {
    decimals: 0
  }), " / ", blurred ? '•••' : formatMoney(cap, 'EUR', {
    decimals: 0
  }))), /*#__PURE__*/React.createElement("div", {
    style: {
      height: 6,
      borderRadius: 'var(--r-pill)',
      background: 'var(--surface-sunken)',
      marginTop: 'var(--sp-2)'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      width: share * 100 + '%',
      height: '100%',
      borderRadius: 'inherit',
      background: over ? 'var(--negative)' : 'var(--accent)'
    }
  }))));
}

// ── Bill row ────────────────────────────────
function BillRow({
  bill,
  blurred
}) {
  const date = window.FC.localDate(bill.nextDate || bill.date);
  const today = window.FC.localDate(window.FC.todayIso());
  const days = Math.round((date - today) / 86400000);
  const signed = bill.direction === 'in' ? Math.abs(bill.amount) : -Math.abs(bill.amount);
  const when = days === 0 ? 'today' : days === 1 ? 'tomorrow' : 'in ' + days + ' days';
  return /*#__PURE__*/React.createElement("div", {
    style: rowStyle
  }, /*#__PURE__*/React.createElement("div", {
    style: rowIcon
  }, bill.icon), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1,
      minWidth: 0
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: rowTitle
  }, bill.name), /*#__PURE__*/React.createElement("div", {
    style: rowMeta
  }, date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric'
  }), " \xB7 ", when)), /*#__PURE__*/React.createElement(MoneyDisplay, {
    amount: signed,
    currency: bill.currency,
    size: "small",
    colorize: true,
    signed: true,
    blurred: blurred
  }));
}

// ── Compact transaction row ─────────────────
// Seed rows carry names (category, account); rows from the modals and the
// importer may carry only ids, so resolve those against the live tables.
function TxRowCompact({
  tx,
  data,
  blurred
}) {
  const isTransfer = tx.transfer;
  const cat = tx.categoryId ? (data.categories || []).find(c => c.id === tx.categoryId) : null;
  const acc = (data.accounts || []).find(a => tx.accountId && a.id === tx.accountId || !tx.accountId && a.name === tx.account);
  const category = tx.category || cat && cat.name;
  const account = tx.account || acc && acc.name;
  return /*#__PURE__*/React.createElement("div", {
    "data-testid": "home-tx-row",
    style: {
      ...rowStyle,
      opacity: tx.pending ? 0.7 : 1
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: rowIcon
  }, tx.cat_icon || cat && cat.icon), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1,
      minWidth: 0
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 'var(--sp-2)',
      minWidth: 0
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: rowTitle
  }, tx.merchant || tx.description), tx.pending && /*#__PURE__*/React.createElement(StatusPill, {
    status: "pending",
    label: "Pending"
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      ...rowMeta,
      display: 'flex',
      alignItems: 'center',
      gap: 'var(--sp-1)'
    }
  }, acc && /*#__PURE__*/React.createElement("span", {
    className: "fc-dot",
    style: {
      background: ACCOUNT_TYPE_DOT[acc.type] || 'var(--text-tertiary)'
    }
  }), /*#__PURE__*/React.createElement("span", {
    style: {
      overflow: 'hidden',
      textOverflow: 'ellipsis'
    }
  }, [category, account].filter(Boolean).join(' · ')))), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'flex-end',
      flex: 'none'
    }
  }, /*#__PURE__*/React.createElement(MoneyDisplay, {
    amount: tx.amount,
    currency: tx.currency,
    size: "small",
    colorize: !isTransfer,
    signed: true,
    blurred: blurred
  }), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 'var(--fs-caption)',
      color: 'var(--text-tertiary)'
    }
  }, window.FC.localDate(tx.date).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric'
  }))));
}
