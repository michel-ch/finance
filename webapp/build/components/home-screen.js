// Generated from webapp/components/home-screen.jsx by tests/build-jsx.mjs. Edit the .jsx, then run `npm run build:jsx` in tests/.
// Home / Dashboard — desktop.
// Hero net worth, account row, forecast peek, goals strip, upcoming bills, recent transactions.

var {
  MoneyDisplay,
  Sparkline,
  StatusPill,
  ProgressRing,
  Icon,
  Avatar,
  formatMoney,
  ScreenNudge,
  SavingsPlanCard
} = window.FC;
window.FC.HomeScreen = function HomeScreen({
  blurred,
  density,
  displayFont,
  data,
  onNav
}) {
  const compact = density === 'compact';
  return /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: compact ? 20 : 28
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'flex-end',
      gap: 14,
      marginTop: 6
    }
  }, /*#__PURE__*/React.createElement("h1", {
    style: {
      margin: 0,
      fontSize: 28,
      lineHeight: '36px',
      fontWeight: 600,
      letterSpacing: '-0.02em'
    }
  }, (() => {
    const h = new Date().getHours();
    const greet = h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
    return greet + ', ' + (data.profile.name || 'there').split(' ')[0];
  })()), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 14,
      color: 'var(--text-tertiary)',
      paddingBottom: 6
    }
  }, new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric'
  }), " \xB7 ", new Date().toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit'
  }))), /*#__PURE__*/React.createElement(SavingsPlanCard, {
    data: data,
    blurred: blurred,
    onNav: onNav
  }), /*#__PURE__*/React.createElement(ScreenNudge, {
    id: "home",
    data: data,
    onNav: onNav
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'grid',
      gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
      gap: 20
    }
  }, /*#__PURE__*/React.createElement(HeroBlock, {
    data: data,
    blurred: blurred,
    displayFont: displayFont
  }), /*#__PURE__*/React.createElement(ForecastPeekCard, {
    data: data,
    blurred: blurred,
    onNav: onNav
  })), /*#__PURE__*/React.createElement(Section, {
    title: "Accounts",
    subtitle: `${data.accounts.length} accounts · ${data.profile.activeCurrencies.length} currencies`,
    action: /*#__PURE__*/React.createElement("button", {
      className: "fc-btn fc-btn-ghost",
      onClick: () => onNav('accounts'),
      style: {
        height: 28,
        padding: '0 8px',
        fontSize: 13
      }
    }, "View all ", /*#__PURE__*/React.createElement(Icon, {
      name: "chevron",
      size: 14
    }))
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'grid',
      gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
      gap: 12
    }
  }, data.accounts.map(acc => /*#__PURE__*/React.createElement(AccountCard, {
    key: acc.id,
    account: acc,
    blurred: blurred,
    onNav: onNav
  })))), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'grid',
      gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
      gap: 20
    }
  }, /*#__PURE__*/React.createElement(Section, {
    title: "Goals",
    subtitle: `${data.goals.length} active${data.goals.filter(g => g.status === 'slipping' || g.status === 'off-track').length ? ' · ' + data.goals.filter(g => g.status === 'slipping' || g.status === 'off-track').length + ' needs attention' : ''}`,
    action: /*#__PURE__*/React.createElement("button", {
      className: "fc-btn fc-btn-ghost",
      onClick: () => onNav('goals'),
      style: {
        height: 28,
        padding: '0 8px',
        fontSize: 13
      }
    }, "View all ", /*#__PURE__*/React.createElement(Icon, {
      name: "chevron",
      size: 14
    }))
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'grid',
      gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
      gap: 12
    }
  }, data.goals.slice(0, 3).map(g => /*#__PURE__*/React.createElement(GoalMiniCard, {
    key: g.id,
    goal: g,
    blurred: blurred
  })))), /*#__PURE__*/React.createElement(Section, {
    title: "Upcoming",
    subtitle: "Next 5 bills",
    action: /*#__PURE__*/React.createElement("button", {
      className: "fc-btn fc-btn-ghost",
      onClick: () => onNav('recurring'),
      style: {
        height: 28,
        padding: '0 8px',
        fontSize: 13
      }
    }, "View all ", /*#__PURE__*/React.createElement(Icon, {
      name: "chevron",
      size: 14
    }))
  }, /*#__PURE__*/React.createElement("div", {
    className: "fc-card",
    style: {
      padding: 4
    }
  }, (() => {
    const upcoming = window.FC.upcomingBills(data.bills, 5, 30);
    if (!upcoming.length) return /*#__PURE__*/React.createElement("div", {
      style: {
        padding: 16,
        textAlign: 'center',
        fontSize: 12,
        color: 'var(--text-tertiary)'
      }
    }, "Nothing due in the next 30 days.");
    return upcoming.map((bill, i) => /*#__PURE__*/React.createElement(BillRow, {
      key: bill.id,
      bill: bill,
      blurred: blurred,
      last: i === upcoming.length - 1
    }));
  })()))), /*#__PURE__*/React.createElement(Section, {
    title: "Recent activity",
    subtitle: "Last 7 days",
    action: /*#__PURE__*/React.createElement("button", {
      className: "fc-btn fc-btn-ghost",
      onClick: () => onNav('transactions'),
      style: {
        height: 28,
        padding: '0 8px',
        fontSize: 13
      }
    }, "View all ", /*#__PURE__*/React.createElement(Icon, {
      name: "chevron",
      size: 14
    }))
  }, /*#__PURE__*/React.createElement("div", {
    className: "fc-card",
    style: {
      padding: 0,
      overflow: 'hidden'
    }
  }, data.transactions.slice(0, 6).map((tx, i, arr) => /*#__PURE__*/React.createElement(TxRowCompact, {
    key: tx.id,
    tx: tx,
    blurred: blurred,
    last: i === arr.length - 1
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
      gap: 12
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'baseline',
      gap: 12
    }
  }, /*#__PURE__*/React.createElement("h2", {
    style: {
      margin: 0,
      fontSize: 16,
      lineHeight: '24px',
      fontWeight: 600,
      letterSpacing: '-0.005em'
    }
  }, title), subtitle && /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 12,
      color: 'var(--text-tertiary)'
    }
  }, subtitle), /*#__PURE__*/React.createElement("span", {
    style: {
      flex: 1
    }
  }), action), children);
}

// ── Hero block ──────────────────────────────
function HeroBlock({
  data,
  blurred,
  displayFont
}) {
  const positive = data.netWorthDelta > 0;
  return /*#__PURE__*/React.createElement("div", {
    className: "fc-card",
    style: {
      padding: 28,
      display: 'flex',
      flexDirection: 'column',
      gap: 12,
      position: 'relative',
      overflow: 'hidden',
      background: 'linear-gradient(135deg, var(--surface) 0%, var(--surface) 60%, var(--accent-tint) 100%)'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 8
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      color: 'var(--text-tertiary)',
      fontWeight: 600,
      letterSpacing: '0.6px',
      textTransform: 'uppercase'
    }
  }, "Net worth \xB7 in EUR"), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 11,
      color: 'var(--text-tertiary)'
    }
  }, "\xB7"), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 11,
      color: 'var(--text-tertiary)'
    }
  }, data.accounts.length, " accounts")), /*#__PURE__*/React.createElement(MoneyDisplay, {
    amount: data.netWorthBase,
    currency: "EUR",
    size: "display",
    display: displayFont,
    blurred: blurred
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 14
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      display: 'inline-flex',
      alignItems: 'center',
      gap: 4,
      padding: '4px 8px',
      borderRadius: 6,
      background: positive ? 'var(--positive-soft)' : 'var(--negative-soft)',
      color: positive ? 'var(--positive)' : 'var(--negative)',
      fontSize: 13,
      fontWeight: 600
    }
  }, /*#__PURE__*/React.createElement(Icon, {
    name: positive ? 'arrow-up' : 'arrow-down',
    size: 12
  }), /*#__PURE__*/React.createElement("span", {
    className: "tabular"
  }, blurred ? '••••' : formatMoney(Math.abs(data.netWorthDelta), 'EUR', {
    signed: false
  }))), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 13,
      color: 'var(--text-secondary)'
    }
  }, "vs last month"), /*#__PURE__*/React.createElement("span", {
    style: {
      flex: 1
    }
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      marginTop: 4
    }
  }, /*#__PURE__*/React.createElement(Sparkline, {
    values: data.netWorthSpark,
    width: 460,
    height: 56,
    blurred: blurred,
    color: "var(--accent)"
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      justifyContent: 'space-between',
      marginTop: 6,
      fontSize: 11,
      color: 'var(--text-tertiary)'
    }
  }, (() => {
    const fmt = d => d.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric'
    });
    const now = new Date();
    const at = days => {
      const d = new Date(now);
      d.setDate(d.getDate() - days);
      return d;
    };
    return [90, 60, 30, 0].map(d => /*#__PURE__*/React.createElement("span", {
      key: d
    }, fmt(at(d))));
  })())));
}

// ── Forecast peek card ──────────────────────
function ForecastPeekCard({
  data,
  blurred,
  onNav
}) {
  const projection = data.forecast && data.forecast.projection || [];
  const events = data.forecast && data.forecast.events || [];
  if (!projection.length) {
    return /*#__PURE__*/React.createElement("button", {
      className: "fc-card",
      onClick: () => onNav('forecast'),
      style: {
        padding: 24,
        textAlign: 'left',
        display: 'flex',
        flexDirection: 'column',
        gap: 8,
        cursor: 'pointer'
      }
    }, /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: 11,
        color: 'var(--text-tertiary)',
        fontWeight: 600,
        letterSpacing: '0.6px',
        textTransform: 'uppercase'
      }
    }, "30-day forecast"), /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: 18,
        fontWeight: 600,
        fontFamily: 'var(--font-display)'
      }
    }, "Not enough data yet"), /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: 13,
        color: 'var(--text-secondary)'
      }
    }, "Add at least one recurring expense to unlock forecasting."), /*#__PURE__*/React.createElement("div", {
      style: {
        marginTop: 'auto',
        display: 'flex',
        alignItems: 'center',
        gap: 4,
        fontSize: 12,
        color: 'var(--accent)',
        fontWeight: 600,
        paddingTop: 8
      }
    }, "Open Forecast ", /*#__PURE__*/React.createElement(Icon, {
      name: "chevron",
      size: 14
    })));
  }
  // lowest projected balance
  const low = projection.reduce((min, p) => p.v < min.v ? p : min, projection[0]);
  const lowDate = new Date(data.today);
  lowDate.setDate(lowDate.getDate() + low.d);
  const status = low.v < 0 ? 'off-track' : low.v < 1500 ? 'slipping' : 'on-track';
  const statusColor = status === 'off-track' ? 'var(--negative)' : status === 'slipping' ? 'var(--warning)' : 'var(--positive)';
  return /*#__PURE__*/React.createElement("button", {
    className: "fc-card",
    onClick: () => onNav('forecast'),
    style: {
      padding: 24,
      textAlign: 'left',
      display: 'flex',
      flexDirection: 'column',
      gap: 12,
      cursor: 'pointer',
      position: 'relative',
      overflow: 'hidden',
      transition: 'transform 150ms var(--ease), box-shadow 150ms var(--ease)'
    },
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
      gap: 8
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      width: 6,
      height: 6,
      borderRadius: 3,
      background: statusColor
    }
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      color: 'var(--text-tertiary)',
      fontWeight: 600,
      letterSpacing: '0.6px',
      textTransform: 'uppercase'
    }
  }, "30-day forecast \xB7 lowest point")), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement(MoneyDisplay, {
    amount: low.v,
    currency: "EUR",
    size: "h1",
    blurred: blurred
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 13,
      color: 'var(--text-secondary)',
      marginTop: 4
    }
  }, "On ", /*#__PURE__*/React.createElement("strong", {
    style: {
      color: 'var(--text-primary)'
    }
  }, lowDate.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric'
  })))), /*#__PURE__*/React.createElement("div", {
    style: {
      marginTop: 'auto',
      position: 'relative'
    }
  }, /*#__PURE__*/React.createElement(MiniForecast, {
    data: data,
    blurred: blurred,
    statusColor: statusColor
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingTop: 8,
      borderTop: '1px solid var(--border)'
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 12,
      color: 'var(--text-secondary)'
    }
  }, events.length, " events queued"), /*#__PURE__*/React.createElement("span", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 4,
      fontSize: 12,
      color: 'var(--accent)',
      fontWeight: 600
    }
  }, "Open Forecast ", /*#__PURE__*/React.createElement(Icon, {
    name: "chevron",
    size: 14
  }))));
}
function MiniForecast({
  data,
  blurred,
  statusColor
}) {
  const w = 360,
    h = 64;
  const hist = data.forecast && data.forecast.history || [];
  const proj = data.forecast && data.forecast.projection || [];
  if (!hist.length && !proj.length) return /*#__PURE__*/React.createElement("div", {
    style: {
      height: h
    }
  });
  const all = [...hist.slice(-20), ...proj.slice(0, 30)];
  const split = 20;
  const min = Math.min(...all.map(p => p.v));
  const max = Math.max(...all.map(p => p.v));
  const range = max - min || 1;
  const xStep = w / (all.length - 1);
  const ys = all.map(p => h - (p.v - min) / range * (h - 8) - 4);
  const pastPath = ys.slice(0, split).map((y, i) => `${i === 0 ? 'M' : 'L'}${(i * xStep).toFixed(1)} ${y.toFixed(1)}`).join(' ');
  const futPath = ys.slice(split - 1).map((y, i) => `${i === 0 ? 'M' : 'L'}${((split - 1 + i) * xStep).toFixed(1)} ${y.toFixed(1)}`).join(' ');
  return /*#__PURE__*/React.createElement("svg", {
    width: "100%",
    height: h,
    viewBox: `0 0 ${w} ${h}`,
    preserveAspectRatio: "none",
    style: {
      filter: blurred ? 'blur(4px)' : undefined,
      display: 'block'
    }
  }, /*#__PURE__*/React.createElement("line", {
    x1: (split - 1) * xStep,
    x2: (split - 1) * xStep,
    y1: "0",
    y2: h,
    stroke: "var(--border)",
    strokeWidth: "1",
    strokeDasharray: "2 3"
  }), /*#__PURE__*/React.createElement("path", {
    d: pastPath,
    fill: "none",
    stroke: "var(--accent)",
    strokeWidth: "1.75",
    strokeLinecap: "round"
  }), /*#__PURE__*/React.createElement("path", {
    d: futPath,
    fill: "none",
    stroke: statusColor,
    strokeOpacity: "0.85",
    strokeWidth: "1.75",
    strokeLinecap: "round",
    strokeDasharray: "3 3"
  }), /*#__PURE__*/React.createElement("circle", {
    cx: (split - 1) * xStep,
    cy: ys[split - 1],
    r: "2.5",
    fill: "var(--surface)",
    stroke: "var(--accent)",
    strokeWidth: "1.5"
  }));
}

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
      padding: 16,
      display: 'flex',
      flexDirection: 'column',
      gap: 10,
      transition: 'border-color 150ms var(--ease), transform 150ms var(--ease)',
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
      gap: 8
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      width: 26,
      height: 26,
      borderRadius: 7,
      background: 'var(--surface-sunken)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      color: 'var(--text-secondary)'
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
      fontSize: 12,
      fontWeight: 600,
      whiteSpace: 'nowrap',
      overflow: 'hidden',
      textOverflow: 'ellipsis'
    }
  }, account.name), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 10,
      color: 'var(--text-tertiary)',
      letterSpacing: '0.4px',
      textTransform: 'uppercase',
      fontWeight: 600
    }
  }, account.type))), /*#__PURE__*/React.createElement(MoneyDisplay, {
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

// ── Goal mini card ──────────────────────────
function GoalMiniCard({
  goal,
  blurred
}) {
  const progress = goal.current / goal.target;
  const deadline = window.FC.localDate(goal.deadline);
  return /*#__PURE__*/React.createElement("div", {
    className: "fc-card",
    style: {
      padding: 16,
      display: 'flex',
      flexDirection: 'column',
      gap: 10
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'flex-start',
      gap: 12
    }
  }, /*#__PURE__*/React.createElement(ProgressRing, {
    value: progress,
    size: 48,
    stroke: 5,
    status: goal.status,
    showPercent: false
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1,
      minWidth: 0
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 6,
      marginBottom: 2
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 14
    }
  }, goal.icon), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 13,
      fontWeight: 600,
      whiteSpace: 'nowrap',
      overflow: 'hidden',
      textOverflow: 'ellipsis'
    }
  }, goal.title)), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      color: 'var(--text-tertiary)'
    }
  }, "by ", deadline.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  })))), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'flex-end'
    }
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement(MoneyDisplay, {
    amount: goal.current,
    currency: "EUR",
    size: "body",
    blurred: blurred
  }), /*#__PURE__*/React.createElement("span", {
    className: "tabular",
    style: {
      fontSize: 11,
      color: 'var(--text-tertiary)'
    }
  }, ' / ', formatMoney(goal.target, 'EUR'))), /*#__PURE__*/React.createElement(StatusPill, {
    status: goal.status
  })));
}

// ── Bill row ────────────────────────────────
function BillRow({
  bill,
  blurred,
  last
}) {
  const date = window.FC.localDate(bill.nextDate || bill.date);
  const today = window.FC.localDate(window.FC.todayIso());
  const days = Math.round((date - today) / 86400000);
  const signed = bill.direction === 'in' ? Math.abs(bill.amount) : -Math.abs(bill.amount);
  return /*#__PURE__*/React.createElement("div", {
    style: {
      padding: '10px 12px',
      display: 'flex',
      alignItems: 'center',
      gap: 12,
      borderBottom: last ? 'none' : '1px solid var(--border)'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      width: 30,
      height: 30,
      borderRadius: 8,
      background: 'var(--surface-sunken)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      fontSize: 14
    }
  }, bill.icon), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1,
      minWidth: 0
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 13,
      fontWeight: 500,
      whiteSpace: 'nowrap',
      overflow: 'hidden',
      textOverflow: 'ellipsis'
    }
  }, bill.name), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      color: 'var(--text-tertiary)'
    }
  }, "in ", days, "d \xB7 ", date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric'
  }))), /*#__PURE__*/React.createElement(MoneyDisplay, {
    amount: signed,
    currency: bill.currency,
    size: "small",
    colorize: true,
    signed: true,
    blurred: blurred
  }));
}

// ── Compact transaction row ─────────────────
function TxRowCompact({
  tx,
  blurred,
  last
}) {
  const isTransfer = tx.transfer;
  return /*#__PURE__*/React.createElement("div", {
    style: {
      padding: '10px 14px',
      display: 'grid',
      gridTemplateColumns: '32px 1fr auto auto',
      alignItems: 'center',
      gap: 12,
      borderBottom: last ? 'none' : '1px solid var(--border)',
      opacity: tx.pending ? 0.7 : 1
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      width: 30,
      height: 30,
      borderRadius: 8,
      background: 'var(--surface-sunken)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      fontSize: 14
    }
  }, tx.cat_icon), /*#__PURE__*/React.createElement("div", {
    style: {
      minWidth: 0
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 6
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 13,
      fontWeight: 500,
      whiteSpace: 'nowrap',
      overflow: 'hidden',
      textOverflow: 'ellipsis'
    }
  }, tx.merchant), tx.pending && /*#__PURE__*/React.createElement(StatusPill, {
    status: "pending",
    label: "Pending"
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      color: 'var(--text-tertiary)'
    }
  }, tx.category, " \xB7 ", tx.account)), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 11,
      color: 'var(--text-tertiary)'
    }
  }, window.FC.localDate(tx.date).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric'
  })), /*#__PURE__*/React.createElement(MoneyDisplay, {
    amount: tx.amount,
    currency: tx.currency,
    size: "small",
    colorize: !isTransfer,
    signed: true,
    blurred: blurred
  }));
}
