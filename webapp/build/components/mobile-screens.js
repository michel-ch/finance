// Generated from webapp/components/mobile-screens.jsx by tests/build-jsx.mjs. Edit the .jsx, then run `npm run build:jsx` in tests/.
// Mobile screens — Home, Forecast, Transactions, plus a generic phone frame.
// Bottom tab bar, FAB, sheet-style add transaction.

var {
  MoneyDisplay,
  Sparkline,
  StatusPill,
  ProgressRing,
  Icon,
  Avatar,
  formatMoney
} = window.FC;

// ──────────────────────────────────────────────────────────
// Phone frame (custom — not iOS-branded; lets us style chrome)

window.FC.PhoneFrame = function PhoneFrame({
  children,
  label,
  statusBarDark,
  theme
}) {
  const W = 390,
    H = 844;
  return /*#__PURE__*/React.createElement("div", {
    style: {
      width: W,
      height: H,
      position: 'relative',
      borderRadius: 44,
      background: '#0d0d0d',
      padding: 10,
      boxShadow: '0 30px 60px rgba(0,0,0,0.18), 0 0 0 1px rgba(0,0,0,0.4) inset',
      flex: 'none'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      width: '100%',
      height: '100%',
      borderRadius: 36,
      overflow: 'hidden',
      background: 'var(--bg)',
      position: 'relative',
      display: 'flex',
      flexDirection: 'column'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      height: 44,
      padding: '0 24px 0 32px',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      fontSize: 14,
      fontWeight: 600,
      color: 'var(--text-primary)',
      fontVariantNumeric: 'tabular-nums',
      flex: 'none'
    }
  }, /*#__PURE__*/React.createElement("span", null, "9:41"), /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'absolute',
      left: '50%',
      top: 8,
      transform: 'translateX(-50%)',
      width: 110,
      height: 32,
      borderRadius: 18,
      background: '#0d0d0d'
    }
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 5
    }
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "repeat",
    size: 13
  }), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 11
    }
  }, "\u2022\u2022\u2022"), /*#__PURE__*/React.createElement("svg", {
    width: "22",
    height: "11",
    viewBox: "0 0 22 11"
  }, /*#__PURE__*/React.createElement("rect", {
    x: "0.5",
    y: "0.5",
    width: "18",
    height: "10",
    rx: "2",
    stroke: "currentColor",
    fill: "none",
    opacity: "0.5"
  }), /*#__PURE__*/React.createElement("rect", {
    x: "2",
    y: "2",
    width: "14",
    height: "7",
    rx: "1",
    fill: "currentColor"
  }), /*#__PURE__*/React.createElement("rect", {
    x: "20",
    y: "3.5",
    width: "2",
    height: "4",
    rx: "1",
    fill: "currentColor",
    opacity: "0.5"
  })))), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1,
      overflow: 'auto',
      position: 'relative'
    },
    className: "fc-scroll"
  }, children)));
};

// ──────────────────────────────────────────────────────────
// Bottom tab bar

function MobileTabs({
  active,
  onNav
}) {
  const tabs = [{
    id: 'home',
    label: 'Home',
    icon: 'home'
  }, {
    id: 'transactions',
    label: 'Activity',
    icon: 'list'
  }, {
    id: 'forecast',
    label: 'Forecast',
    icon: 'trend'
  }, {
    id: 'goals',
    label: 'Goals',
    icon: 'target'
  }, {
    id: 'more',
    label: 'More',
    icon: 'grid'
  }];
  return /*#__PURE__*/React.createElement("nav", {
    "aria-label": "Mobile navigation",
    style: {
      position: 'absolute',
      left: 0,
      right: 0,
      bottom: 0,
      padding: '8px 12px 24px',
      background: 'color-mix(in srgb, var(--surface) 92%, transparent)',
      backdropFilter: 'blur(20px)',
      borderTop: '1px solid var(--border)',
      display: 'flex',
      justifyContent: 'space-around',
      zIndex: 5
    }
  }, tabs.map(t => {
    const isActive = active === t.id;
    return /*#__PURE__*/React.createElement("button", {
      key: t.id,
      type: "button",
      "aria-label": t.label,
      "aria-current": isActive ? 'page' : undefined,
      onClick: () => onNav(t.id),
      style: {
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 3,
        padding: '6px 0',
        color: isActive ? 'var(--accent)' : 'var(--text-tertiary)'
      }
    }, /*#__PURE__*/React.createElement(Icon, {
      name: t.icon,
      size: 22,
      strokeWidth: isActive ? 2 : 1.75
    }), /*#__PURE__*/React.createElement("span", {
      style: {
        fontSize: 10,
        fontWeight: 600,
        letterSpacing: '0.1px'
      }
    }, t.label));
  }));
}

// ──────────────────────────────────────────────────────────
// Mobile Home

window.FC.MobileHome = function MobileHome({
  blurred,
  data,
  displayFont,
  onNav,
  onTogglePrivacy,
  chrome = true
}) {
  return /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("div", {
    style: {
      padding: '8px 20px 16px',
      display: 'flex',
      alignItems: 'center',
      gap: 12
    }
  }, /*#__PURE__*/React.createElement(Avatar, {
    initials: data.profile.initials,
    size: 36
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      color: 'var(--text-tertiary)',
      fontWeight: 600,
      letterSpacing: '0.4px',
      textTransform: 'uppercase'
    }
  }, new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric'
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 16,
      fontWeight: 600,
      letterSpacing: '-0.01em'
    }
  }, (() => {
    const h = new Date().getHours();
    const greet = h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
    return greet + ', ' + (data.profile.name || 'there').split(' ')[0];
  })())), chrome && /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("button", {
    type: "button",
    "aria-label": blurred ? 'Show amounts' : 'Hide amounts',
    className: "fc-btn fc-btn-ghost",
    onClick: onTogglePrivacy,
    style: {
      width: 36,
      height: 36,
      padding: 0,
      borderRadius: 18
    }
  }, /*#__PURE__*/React.createElement(Icon, {
    name: blurred ? 'eye-off' : 'eye',
    size: 18
  })), /*#__PURE__*/React.createElement("button", {
    type: "button",
    "aria-label": "Notifications",
    className: "fc-btn fc-btn-ghost",
    style: {
      width: 36,
      height: 36,
      padding: 0,
      borderRadius: 18,
      position: 'relative'
    }
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "bell",
    size: 18
  }), /*#__PURE__*/React.createElement("span", {
    style: {
      position: 'absolute',
      top: 8,
      right: 9,
      width: 6,
      height: 6,
      borderRadius: 3,
      background: 'var(--negative)'
    }
  })))), /*#__PURE__*/React.createElement("div", {
    style: {
      padding: '0 20px 96px',
      display: 'flex',
      flexDirection: 'column',
      gap: 20
    }
  }, /*#__PURE__*/React.createElement(window.FC.SavingsPlanCard, {
    data: data,
    blurred: blurred,
    onNav: onNav,
    compact: true
  }), /*#__PURE__*/React.createElement("div", {
    className: "fc-card",
    style: {
      padding: 20,
      borderRadius: 16,
      background: 'linear-gradient(135deg, var(--surface) 0%, var(--surface) 60%, var(--accent-tint) 100%)'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      color: 'var(--text-tertiary)',
      fontWeight: 600,
      letterSpacing: '0.5px',
      textTransform: 'uppercase'
    }
  }, "Net worth \xB7 EUR"), /*#__PURE__*/React.createElement("div", {
    style: {
      marginTop: 6,
      marginBottom: 6
    }
  }, /*#__PURE__*/React.createElement(MoneyDisplay, {
    amount: data.netWorthBase,
    currency: "EUR",
    size: "display",
    display: displayFont,
    blurred: blurred
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 8,
      marginBottom: 12
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      display: 'inline-flex',
      alignItems: 'center',
      gap: 3,
      padding: '2px 7px',
      borderRadius: 5,
      background: 'var(--positive-soft)',
      color: 'var(--positive)',
      fontSize: 12,
      fontWeight: 600
    }
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "arrow-up",
    size: 11
  }), /*#__PURE__*/React.createElement("span", {
    className: "tabular"
  }, blurred ? '••••' : formatMoney(data.netWorthDelta, 'EUR'))), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 12,
      color: 'var(--text-secondary)'
    }
  }, "vs last month")), /*#__PURE__*/React.createElement(Sparkline, {
    values: data.netWorthSpark,
    width: 320,
    height: 42,
    blurred: blurred,
    color: "var(--accent)"
  })), (() => {
    const proj30 = (data.forecast && data.forecast.projection || []).slice(0, 30);
    const low = proj30.length ? proj30.reduce((m, p) => p.v < m.v ? p : m, proj30[0]) : null;
    const lowDate = low ? new Date((data.today || new Date()).getTime() + low.d * 86400000) : null;
    return /*#__PURE__*/React.createElement("button", {
      type: "button",
      "aria-label": "Open forecast",
      onClick: () => onNav('forecast'),
      className: "fc-card",
      style: {
        padding: 16,
        borderRadius: 16,
        textAlign: 'left',
        display: 'flex',
        alignItems: 'center',
        gap: 14
      }
    }, /*#__PURE__*/React.createElement("div", {
      style: {
        width: 44,
        height: 44,
        borderRadius: 12,
        background: 'var(--accent-tint)',
        color: 'var(--accent)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center'
      }
    }, /*#__PURE__*/React.createElement(Icon, {
      name: "trend",
      size: 22
    })), /*#__PURE__*/React.createElement("div", {
      style: {
        flex: 1
      }
    }, /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: 11,
        color: 'var(--text-tertiary)',
        fontWeight: 600,
        letterSpacing: '0.4px',
        textTransform: 'uppercase'
      }
    }, "30-day low"), low ? /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement(MoneyDisplay, {
      amount: low.v,
      currency: "EUR",
      size: "h2",
      blurred: blurred
    }), /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: 11,
        color: 'var(--text-secondary)',
        marginTop: 2
      }
    }, lowDate.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric'
    }))) : /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: 13,
        color: 'var(--text-secondary)',
        marginTop: 4
      }
    }, "Open Forecast to see projections.")), /*#__PURE__*/React.createElement(Icon, {
      name: "chevron",
      size: 16,
      color: "var(--text-tertiary)"
    }));
  })(), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement(SectionHeader, {
    title: "Accounts",
    actionLabel: "All \u2192"
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      gap: 10,
      overflowX: 'auto',
      padding: '0 0 4px',
      margin: '0 -20px',
      paddingLeft: 20,
      paddingRight: 20
    },
    className: "fc-scroll"
  }, data.accounts.length === 0 && /*#__PURE__*/React.createElement("div", {
    className: "fc-card",
    style: {
      padding: 14,
      borderRadius: 16,
      flex: 1,
      textAlign: 'center',
      fontSize: 12,
      color: 'var(--text-tertiary)'
    }
  }, "No accounts yet."), data.accounts.map(acc => /*#__PURE__*/React.createElement("div", {
    key: acc.id,
    className: "fc-card",
    style: {
      padding: 14,
      borderRadius: 16,
      minWidth: 180,
      flex: 'none',
      display: 'flex',
      flexDirection: 'column',
      gap: 8
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 8
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      width: 22,
      height: 22,
      borderRadius: 6,
      background: 'var(--surface-sunken)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center'
    }
  }, /*#__PURE__*/React.createElement(Icon, {
    name: acc.type === 'savings' ? 'coins' : acc.type === 'brokerage' ? 'chart' : 'wallet',
    size: 12
  })), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 11,
      fontWeight: 600,
      whiteSpace: 'nowrap',
      overflow: 'hidden',
      textOverflow: 'ellipsis'
    }
  }, acc.name)), /*#__PURE__*/React.createElement(MoneyDisplay, {
    amount: acc.balance,
    currency: acc.currency,
    size: "body",
    blurred: blurred,
    weight: 600
  }), /*#__PURE__*/React.createElement(Sparkline, {
    values: acc.spark,
    width: 150,
    height: 20,
    blurred: blurred
  }))))), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement(SectionHeader, {
    title: "Goals",
    actionLabel: "All \u2192"
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 8
    }
  }, data.goals.length === 0 && /*#__PURE__*/React.createElement("div", {
    className: "fc-card",
    style: {
      padding: 14,
      borderRadius: 16,
      textAlign: 'center',
      fontSize: 12,
      color: 'var(--text-tertiary)'
    }
  }, "No goals yet."), data.goals.slice(0, 3).map(g => /*#__PURE__*/React.createElement("div", {
    key: g.id,
    className: "fc-card",
    style: {
      padding: 14,
      borderRadius: 16,
      display: 'flex',
      alignItems: 'center',
      gap: 12
    }
  }, /*#__PURE__*/React.createElement(ProgressRing, {
    value: g.current / g.target,
    size: 44,
    stroke: 4,
    status: g.status,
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
      gap: 6
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 14
    }
  }, g.icon), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 13,
      fontWeight: 600
    }
  }, g.title)), /*#__PURE__*/React.createElement("div", {
    className: "tabular",
    style: {
      fontSize: 11,
      color: 'var(--text-tertiary)'
    }
  }, blurred ? '••••' : formatMoney(g.current, 'EUR'), " / ", blurred ? '••••' : formatMoney(g.target, 'EUR'))), /*#__PURE__*/React.createElement(StatusPill, {
    status: g.status
  }))))), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement(SectionHeader, {
    title: "Upcoming",
    subtitle: "Next 5 days",
    actionLabel: "All \u2192"
  }), /*#__PURE__*/React.createElement("div", {
    className: "fc-card",
    style: {
      padding: 4,
      borderRadius: 16
    }
  }, data.bills.length === 0 && /*#__PURE__*/React.createElement("div", {
    style: {
      padding: '16px 12px',
      textAlign: 'center',
      fontSize: 12,
      color: 'var(--text-tertiary)'
    }
  }, "No recurring bills yet."), window.FC.upcomingBills(data.bills, 4, 30).map((b, i) => /*#__PURE__*/React.createElement("div", {
    key: b.id,
    style: {
      padding: '10px 12px',
      display: 'flex',
      alignItems: 'center',
      gap: 12,
      borderBottom: i < 3 ? '1px solid var(--border)' : 'none'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      width: 32,
      height: 32,
      borderRadius: 10,
      background: 'var(--surface-sunken)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      fontSize: 14
    }
  }, b.icon), /*#__PURE__*/React.createElement("div", {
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
  }, b.name), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      color: 'var(--text-tertiary)'
    }
  }, window.FC.localDate(b.nextDate).toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric'
  }))), /*#__PURE__*/React.createElement(MoneyDisplay, {
    amount: b.direction === 'in' ? Math.abs(b.amount) : -Math.abs(b.amount),
    currency: b.currency,
    size: "small",
    colorize: true,
    signed: true,
    blurred: blurred
  })))))), chrome && /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("button", {
    style: {
      position: 'absolute',
      right: 20,
      bottom: 92,
      height: 52,
      padding: '0 18px',
      borderRadius: 999,
      background: 'var(--accent)',
      color: 'var(--accent-fg)',
      display: 'flex',
      alignItems: 'center',
      gap: 8,
      boxShadow: '0 8px 24px rgba(13, 148, 136, 0.35), 0 2px 8px rgba(13, 148, 136, 0.2)',
      fontSize: 14,
      fontWeight: 600,
      zIndex: 4
    }
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "plus",
    size: 18,
    strokeWidth: 2.25
  }), "Add"), /*#__PURE__*/React.createElement(MobileTabs, {
    active: "home",
    onNav: onNav
  })));
};
function SectionHeader({
  title,
  subtitle,
  actionLabel
}) {
  return /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'baseline',
      justifyContent: 'space-between',
      marginBottom: 10,
      padding: '0 2px'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'baseline',
      gap: 8
    }
  }, /*#__PURE__*/React.createElement("h3", {
    style: {
      margin: 0,
      fontSize: 15,
      fontWeight: 600,
      letterSpacing: '-0.01em'
    }
  }, title), subtitle && /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 11,
      color: 'var(--text-tertiary)'
    }
  }, subtitle)), actionLabel && /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 12,
      color: 'var(--accent)',
      fontWeight: 600
    }
  }, actionLabel));
}

// ──────────────────────────────────────────────────────────
// Mobile Forecast (simplified, mini version of the desktop chart)

window.FC.MobileForecast = function MobileForecast({
  blurred,
  data,
  onNav,
  chrome = true
}) {
  const HORIZONS = [30, 60, 90, 365];
  const [horizon, setHorizon] = React.useState(30);
  const projection = (data.forecast && data.forecast.projection || []).slice(0, horizon);
  const lowest = projection.length ? projection.reduce((m, p) => p.v < m.v ? p : m, projection[0]) : null;
  return /*#__PURE__*/React.createElement(React.Fragment, null, chrome && /*#__PURE__*/React.createElement("div", {
    style: {
      padding: '8px 20px 16px',
      display: 'flex',
      alignItems: 'center',
      gap: 12
    }
  }, /*#__PURE__*/React.createElement("button", {
    type: "button",
    "aria-label": "Back to home",
    className: "fc-btn fc-btn-ghost",
    onClick: () => onNav('home'),
    style: {
      width: 36,
      height: 36,
      padding: 0,
      borderRadius: 18
    }
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "chevron",
    size: 18,
    style: {
      transform: 'rotate(180deg)'
    }
  })), /*#__PURE__*/React.createElement("h1", {
    style: {
      margin: 0,
      fontSize: 22,
      fontWeight: 600,
      letterSpacing: '-0.02em',
      flex: 1
    }
  }, "Forecast"), /*#__PURE__*/React.createElement("button", {
    type: "button",
    "aria-label": "Filter forecast",
    className: "fc-btn fc-btn-ghost",
    style: {
      width: 36,
      height: 36,
      padding: 0,
      borderRadius: 18
    }
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "filter",
    size: 18
  }))), /*#__PURE__*/React.createElement("div", {
    style: {
      padding: '16px 20px 100px',
      display: 'flex',
      flexDirection: 'column',
      gap: 16
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      gap: 4,
      padding: 4,
      background: 'var(--surface-sunken)',
      borderRadius: 10
    }
  }, HORIZONS.map(h => {
    const isActive = h === horizon;
    return /*#__PURE__*/React.createElement("button", {
      key: h,
      type: "button",
      "aria-pressed": isActive,
      onClick: () => setHorizon(h),
      style: {
        flex: 1,
        height: 30,
        borderRadius: 8,
        fontSize: 12,
        fontWeight: 600,
        background: isActive ? 'var(--surface)' : 'transparent',
        color: isActive ? 'var(--text-primary)' : 'var(--text-secondary)',
        boxShadow: isActive ? 'var(--shadow-card)' : 'none'
      }
    }, h === 365 ? '1y' : h + 'd');
  })), lowest ? /*#__PURE__*/React.createElement("div", {
    className: "fc-card",
    style: {
      padding: 16,
      borderRadius: 16
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      color: 'var(--text-tertiary)',
      fontWeight: 600,
      letterSpacing: '0.5px',
      textTransform: 'uppercase'
    }
  }, "Lowest projected \xB7 ", new Date(data.today.getTime() + lowest.d * 86400000).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric'
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      marginTop: 4
    }
  }, /*#__PURE__*/React.createElement(MoneyDisplay, {
    amount: lowest.v,
    currency: "EUR",
    size: "h1",
    blurred: blurred,
    colorize: lowest.v < 0
  })), /*#__PURE__*/React.createElement(MobileForecastChart, {
    projection: projection,
    history: data.forecast.history,
    blurred: blurred,
    today: data.today
  })) : /*#__PURE__*/React.createElement("div", {
    className: "fc-card",
    style: {
      padding: 24,
      borderRadius: 16,
      textAlign: 'center'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 13,
      color: 'var(--text-secondary)'
    }
  }, "Forecast comes online once you have accounts and recurring rules.")), /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "fc-card",
    "aria-label": "Simulate a purchase",
    onClick: () => onNav('simulator'),
    style: {
      padding: 14,
      borderRadius: 16,
      textAlign: 'left',
      background: 'var(--accent-tint)',
      borderColor: 'var(--accent)',
      display: 'flex',
      alignItems: 'center',
      gap: 12,
      cursor: 'pointer'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      width: 36,
      height: 36,
      borderRadius: 10,
      background: 'var(--accent)',
      color: 'var(--accent-fg)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      flex: 'none'
    }
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "sparkles",
    size: 18
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 13,
      fontWeight: 600,
      color: 'var(--accent)'
    }
  }, "Simulate a purchase"), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      color: 'var(--text-secondary)',
      marginTop: 1
    }
  }, "See how it changes your forecast")), /*#__PURE__*/React.createElement(Icon, {
    name: "chevron",
    size: 16,
    color: "var(--accent)"
  })), /*#__PURE__*/React.createElement(SectionHeader, {
    title: "Upcoming events",
    subtitle: "next 30 days"
  }), /*#__PURE__*/React.createElement("div", {
    className: "fc-card",
    style: {
      padding: 0,
      borderRadius: 16,
      overflow: 'hidden'
    }
  }, (data.forecast && data.forecast.events || []).slice(0, 6).map((ev, i, arr) => {
    const dt = window.FC.localDate(ev.date);
    const today0 = new Date(data.today);
    today0.setHours(0, 0, 0, 0);
    const daysOut = Math.round((dt - today0) / 86400000);
    const positive = ev.a > 0;
    return /*#__PURE__*/React.createElement("div", {
      key: i,
      style: {
        padding: '12px 14px',
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        borderBottom: i === arr.length - 1 ? 'none' : '1px solid var(--border)'
      }
    }, /*#__PURE__*/React.createElement("div", {
      style: {
        width: 8,
        height: 8,
        borderRadius: 4,
        background: positive ? 'var(--positive)' : 'var(--accent)'
      }
    }), /*#__PURE__*/React.createElement("div", {
      style: {
        flex: 1
      }
    }, /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: 13,
        fontWeight: 500
      }
    }, ev.n), /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: 11,
        color: 'var(--text-tertiary)'
      }
    }, dt.toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric'
    }), " \xB7 in ", daysOut, "d")), /*#__PURE__*/React.createElement(MoneyDisplay, {
      amount: ev.a,
      currency: "EUR",
      size: "small",
      colorize: true,
      signed: true,
      blurred: blurred
    }));
  }))), chrome && /*#__PURE__*/React.createElement(MobileTabs, {
    active: "forecast",
    onNav: onNav
  }));
};
function MobileForecastChart({
  projection,
  history,
  blurred,
  today
}) {
  const w = 320,
    h = 140;
  const padT = 14,
    padB = 18,
    padL = 6,
    padR = 6;
  const innerH = h - padT - padB;
  const all = [...history.slice(-15), ...projection];
  if (all.length < 2) return null;
  const split = Math.min(15, history.length);
  const min = Math.min(...all.map(p => p.v), 0);
  const max = Math.max(...all.map(p => p.v));
  const range = max - min || 1;
  const xStep = (w - padL - padR) / (all.length - 1);
  const Y = v => padT + (1 - (v - min) / range) * innerH;
  const X = i => padL + i * xStep;
  const histPath = all.slice(0, split).map((p, i) => `${i === 0 ? 'M' : 'L'}${X(i).toFixed(1)} ${Y(p.v).toFixed(1)}`).join(' ');
  const projStart = Math.max(0, split - 1);
  const projPath = all.slice(projStart).map((p, i) => `${i === 0 ? 'M' : 'L'}${X(projStart + i).toFixed(1)} ${Y(p.v).toFixed(1)}`).join(' ');
  const histArea = histPath ? histPath + ` L${X(split - 1).toFixed(1)} ${Y(min).toFixed(1)} L${X(0).toFixed(1)} ${Y(min).toFixed(1)} Z` : '';
  const todayPoint = all[projStart];
  return /*#__PURE__*/React.createElement("svg", {
    width: "100%",
    viewBox: `0 0 ${w} ${h}`,
    preserveAspectRatio: "none",
    style: {
      marginTop: 12,
      filter: blurred ? 'blur(6px)' : undefined
    },
    shapeRendering: "geometricPrecision"
  }, /*#__PURE__*/React.createElement("line", {
    x1: X(projStart),
    x2: X(projStart),
    y1: padT,
    y2: h - padB,
    stroke: "var(--border)",
    strokeWidth: "1",
    strokeDasharray: "2 3"
  }), /*#__PURE__*/React.createElement("text", {
    x: X(projStart),
    y: padT + 10,
    fontSize: "9",
    fontWeight: "600",
    fill: "var(--text-tertiary)",
    textAnchor: "middle"
  }, "TODAY"), histArea && /*#__PURE__*/React.createElement("path", {
    d: histArea,
    fill: "var(--accent-tint)"
  }), histPath && /*#__PURE__*/React.createElement("path", {
    d: histPath,
    fill: "none",
    stroke: "var(--accent)",
    strokeWidth: "1.5",
    strokeLinejoin: "miter",
    strokeLinecap: "butt"
  }), /*#__PURE__*/React.createElement("path", {
    d: projPath,
    fill: "none",
    stroke: "var(--accent)",
    strokeWidth: "1.5",
    strokeDasharray: "3 2",
    strokeLinejoin: "miter",
    strokeLinecap: "butt",
    strokeOpacity: "0.95"
  }), todayPoint && /*#__PURE__*/React.createElement("circle", {
    cx: X(projStart),
    cy: Y(todayPoint.v),
    r: "3.5",
    fill: "var(--surface)",
    stroke: "var(--accent)",
    strokeWidth: "1.5"
  }));
}

// ──────────────────────────────────────────────────────────
// Mobile Transactions

window.FC.MobileTransactions = function MobileTransactions({
  blurred,
  data,
  onNav,
  chrome = true
}) {
  const [activeAccount, setActiveAccount] = React.useState('all');
  const accountById = React.useMemo(() => {
    const m = {};
    (data.accounts || []).forEach(a => {
      if (a && a.id) m[a.id] = a;
    });
    return m;
  }, [data.accounts]);
  const filtered = activeAccount === 'all' ? data.transactions : data.transactions.filter(t => {
    if (t.accountId === activeAccount) return true;
    const matched = accountById[activeAccount];
    return matched && t.account === matched.name;
  });
  const groups = {};
  filtered.forEach(t => {
    (groups[t.date] = groups[t.date] || []).push(t);
  });
  const dates = Object.keys(groups).sort((a, b) => b.localeCompare(a));
  return /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("div", {
    style: {
      paddingBottom: 96
    }
  }, chrome && /*#__PURE__*/React.createElement("div", {
    style: {
      padding: '8px 20px 12px',
      display: 'flex',
      alignItems: 'center',
      gap: 12
    }
  }, /*#__PURE__*/React.createElement("h1", {
    style: {
      margin: 0,
      fontSize: 22,
      fontWeight: 600,
      letterSpacing: '-0.02em',
      flex: 1
    }
  }, "Activity"), /*#__PURE__*/React.createElement("button", {
    type: "button",
    "aria-label": "Search transactions",
    className: "fc-btn fc-btn-ghost",
    style: {
      width: 36,
      height: 36,
      padding: 0,
      borderRadius: 18
    }
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "search",
    size: 18
  })), /*#__PURE__*/React.createElement("button", {
    type: "button",
    "aria-label": "Filter transactions",
    className: "fc-btn fc-btn-ghost",
    style: {
      width: 36,
      height: 36,
      padding: 0,
      borderRadius: 18
    }
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "filter",
    size: 18
  }))), /*#__PURE__*/React.createElement("div", {
    style: {
      padding: '12px 20px 12px',
      display: 'flex',
      gap: 8,
      overflowX: 'auto'
    },
    className: "fc-scroll"
  }, [{
    key: 'all',
    label: 'All accounts'
  }].concat((data.accounts || []).map(a => ({
    key: a.id,
    label: a.name
  }))).map(c => {
    const isActive = c.key === activeAccount;
    return /*#__PURE__*/React.createElement("button", {
      key: c.key,
      type: "button",
      "aria-pressed": isActive,
      onClick: () => setActiveAccount(c.key),
      style: {
        padding: '6px 12px',
        borderRadius: 999,
        fontSize: 12,
        fontWeight: 600,
        background: isActive ? 'var(--accent-tint)' : 'var(--surface)',
        color: isActive ? 'var(--accent)' : 'var(--text-secondary)',
        border: '1px solid var(--border)',
        whiteSpace: 'nowrap',
        cursor: 'pointer'
      }
    }, c.label);
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      padding: '0 0 100px'
    }
  }, dates.length === 0 && /*#__PURE__*/React.createElement("div", {
    className: "fc-card",
    style: {
      margin: '8px 20px',
      padding: 24,
      borderRadius: 16,
      textAlign: 'center'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 13,
      color: 'var(--text-secondary)'
    }
  }, "No transactions yet. Tap + to add one.")), dates.map(date => {
    const dt = window.FC.localDate(date);
    return /*#__PURE__*/React.createElement("div", {
      key: date
    }, /*#__PURE__*/React.createElement("div", {
      style: {
        padding: '10px 20px',
        fontSize: 11,
        color: 'var(--text-tertiary)',
        fontWeight: 700,
        letterSpacing: '0.5px',
        textTransform: 'uppercase',
        background: 'var(--bg)',
        position: 'sticky',
        top: 0,
        zIndex: 1
      }
    }, dt.toLocaleDateString('en-US', {
      weekday: 'long',
      month: 'long',
      day: 'numeric'
    })), groups[date].map((tx, i, arr) => /*#__PURE__*/React.createElement("div", {
      key: tx.id,
      style: {
        padding: '10px 20px',
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        borderBottom: i === arr.length - 1 ? 'none' : '1px solid var(--border)',
        opacity: tx.pending ? 0.85 : 1
      }
    }, /*#__PURE__*/React.createElement("div", {
      style: {
        width: 36,
        height: 36,
        borderRadius: 12,
        background: 'var(--surface-sunken)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontSize: 16,
        flex: 'none'
      }
    }, tx.cat_icon), /*#__PURE__*/React.createElement("div", {
      style: {
        flex: 1,
        minWidth: 0
      }
    }, /*#__PURE__*/React.createElement("div", {
      style: {
        display: 'flex',
        alignItems: 'center',
        gap: 5
      }
    }, /*#__PURE__*/React.createElement("span", {
      style: {
        fontSize: 14,
        fontWeight: 500,
        whiteSpace: 'nowrap',
        overflow: 'hidden',
        textOverflow: 'ellipsis'
      }
    }, tx.merchant), tx.pending && /*#__PURE__*/React.createElement("span", {
      style: {
        fontSize: 9,
        fontWeight: 700,
        color: 'var(--text-tertiary)',
        background: 'var(--surface-sunken)',
        padding: '1px 5px',
        borderRadius: 4,
        textTransform: 'uppercase',
        letterSpacing: '0.4px'
      }
    }, "Pending")), /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: 11,
        color: 'var(--text-tertiary)'
      }
    }, tx.category, tx.tags?.length ? ` · #${tx.tags[0]}` : '')), /*#__PURE__*/React.createElement("div", {
      style: {
        textAlign: 'right'
      }
    }, /*#__PURE__*/React.createElement(MoneyDisplay, {
      amount: tx.amount,
      currency: tx.currency,
      size: "small",
      colorize: !tx.transfer,
      signed: true,
      blurred: blurred
    }), tx.currencyConverted && /*#__PURE__*/React.createElement("div", {
      className: "tabular",
      style: {
        fontSize: 10,
        color: 'var(--text-tertiary)'
      }
    }, "\u2248 ", blurred ? '••••' : formatMoney(tx.currencyConverted, 'EUR'))))));
  }))), chrome && /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("button", {
    type: "button",
    "aria-label": "Add transaction",
    style: {
      position: 'absolute',
      right: 20,
      bottom: 92,
      height: 52,
      padding: '0 20px',
      borderRadius: 999,
      background: 'var(--accent)',
      color: 'var(--accent-fg)',
      display: 'flex',
      alignItems: 'center',
      gap: 8,
      boxShadow: '0 8px 24px rgba(13, 148, 136, 0.35), 0 2px 8px rgba(13, 148, 136, 0.2)',
      fontSize: 14,
      fontWeight: 600,
      zIndex: 4
    }
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "plus",
    size: 18,
    strokeWidth: 2.25
  }), "Add transaction"), /*#__PURE__*/React.createElement(MobileTabs, {
    active: "transactions",
    onNav: onNav
  })));
};

// ──────────────────────────────────────────────────────────
// Mobile Add transaction — bottom sheet

window.FC.MobileAddSheet = function MobileAddSheet({
  blurred,
  data,
  onNav
}) {
  return /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'absolute',
      inset: 0,
      background: 'rgba(0,0,0,0.4)',
      backdropFilter: 'blur(4px)',
      zIndex: 5
    }
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'absolute',
      left: 0,
      right: 0,
      bottom: 0,
      background: 'var(--surface)',
      borderTopLeftRadius: 20,
      borderTopRightRadius: 20,
      padding: '8px 20px 32px',
      zIndex: 6,
      boxShadow: '0 -10px 30px rgba(0,0,0,0.2)'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      width: 40,
      height: 4,
      background: 'var(--border-strong)',
      borderRadius: 2,
      margin: '8px auto 16px'
    }
  }), /*#__PURE__*/React.createElement(MobileAddForm, {
    onNav: onNav,
    data: data
  })));
};
function MobileAddForm({
  onNav,
  data
}) {
  const accounts = data.accounts || [];
  const categories = data.categories || [];
  const baseCurrency = data.profile && data.profile.baseCurrency || 'EUR';
  const activeCurrencies = data.profile && data.profile.activeCurrencies || [baseCurrency];
  const [amount, setAmount] = React.useState('');
  const [currency, setCurrency] = React.useState(baseCurrency);
  const [date, setDate] = React.useState(window.FC.todayIso());
  const [sign, setSign] = React.useState('-');
  const [accountId, setAccountId] = React.useState(accounts[0] ? accounts[0].id : '');
  const [categoryId, setCategoryId] = React.useState('');
  const [description, setDescription] = React.useState('');
  const [err, setErr] = React.useState('');
  const inputStyle = {
    width: '100%',
    height: 38,
    padding: '0 12px',
    border: '1px solid var(--border)',
    borderRadius: 8,
    background: 'var(--surface)',
    color: 'var(--text-primary)',
    fontSize: 14,
    outline: 'none'
  };
  function save() {
    setErr('');
    const numeric = parseFloat(amount);
    if (!numeric || isNaN(numeric)) {
      setErr('Enter an amount.');
      return;
    }
    if (!accountId) {
      setErr('Add an account first.');
      return;
    }
    const acc = accounts.find(a => a.id === accountId);
    const isBase = currency === baseCurrency;
    const fxRate = window.FCStore.getFxRate(currency, baseCurrency);
    const signed = sign === '+' ? Math.abs(numeric) : -Math.abs(numeric);
    window.FCStore.create('transactions', {
      accountId,
      account: acc ? acc.name : '',
      categoryId,
      category: (categories.find(c => c.id === categoryId) || {}).name || '',
      cat_icon: (categories.find(c => c.id === categoryId) || {}).icon || '•',
      description,
      merchant: description,
      tags: [],
      date,
      amount: signed,
      amountOriginal: signed,
      currency,
      currencyOriginal: currency,
      amountBase: isBase ? signed : signed * fxRate,
      fxRateSnapshot: fxRate,
      currencyConverted: isBase ? null : signed * fxRate,
      pending: false
    });
    window.dispatchEvent(new Event('fc:tx-saved'));
    onNav('transactions');
  }
  return /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 18
    }
  }, /*#__PURE__*/React.createElement("h2", {
    style: {
      margin: 0,
      fontSize: 18,
      fontWeight: 600,
      letterSpacing: '-0.01em'
    }
  }, "Add transaction"), /*#__PURE__*/React.createElement("button", {
    className: "fc-btn fc-btn-ghost",
    onClick: () => onNav('home'),
    style: {
      fontSize: 14
    }
  }, "Cancel")), /*#__PURE__*/React.createElement("div", {
    style: {
      padding: 20,
      borderRadius: 16,
      background: 'var(--surface-sunken)',
      display: 'flex',
      alignItems: 'center',
      gap: 12,
      marginBottom: 14
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      color: 'var(--text-tertiary)',
      fontWeight: 600,
      letterSpacing: '0.4px',
      textTransform: 'uppercase'
    }
  }, "Amount"), /*#__PURE__*/React.createElement("input", {
    type: "number",
    inputMode: "decimal",
    placeholder: "0.00",
    value: amount,
    onChange: e => setAmount(e.target.value),
    className: "tabular",
    style: {
      fontSize: 36,
      fontWeight: 600,
      letterSpacing: '-0.02em',
      marginTop: 2,
      border: 'none',
      background: 'transparent',
      outline: 'none',
      width: '100%',
      color: 'var(--text-primary)'
    }
  })), /*#__PURE__*/React.createElement("select", {
    value: currency,
    onChange: e => setCurrency(e.target.value),
    style: {
      height: 36,
      padding: '0 12px',
      borderRadius: 8,
      background: 'var(--surface)',
      border: '1px solid var(--border)',
      fontWeight: 700,
      fontSize: 13,
      color: 'var(--text-primary)'
    }
  }, activeCurrencies.map(c => /*#__PURE__*/React.createElement("option", {
    key: c,
    value: c
  }, c)))), /*#__PURE__*/React.createElement("div", {
    role: "group",
    "aria-label": "Direction",
    style: {
      display: 'flex',
      gap: 8,
      marginBottom: 14
    }
  }, [['-', 'Expense'], ['+', 'Income']].map(([v, label]) => /*#__PURE__*/React.createElement("button", {
    key: v,
    type: "button",
    "aria-pressed": sign === v,
    className: 'fc-btn ' + (sign === v ? 'fc-btn-primary' : 'fc-btn-ghost'),
    onClick: () => setSign(v),
    style: {
      flex: 1,
      height: 36
    }
  }, label))), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 10
    }
  }, /*#__PURE__*/React.createElement("label", {
    style: {
      fontSize: 11,
      fontWeight: 600,
      letterSpacing: '0.4px',
      textTransform: 'uppercase',
      color: 'var(--text-tertiary)'
    }
  }, "Date"), /*#__PURE__*/React.createElement("input", {
    type: "date",
    value: date,
    onChange: e => setDate(e.target.value),
    style: inputStyle
  }), /*#__PURE__*/React.createElement("label", {
    style: {
      fontSize: 11,
      fontWeight: 600,
      letterSpacing: '0.4px',
      textTransform: 'uppercase',
      color: 'var(--text-tertiary)'
    }
  }, "Account"), /*#__PURE__*/React.createElement("select", {
    value: accountId,
    onChange: e => setAccountId(e.target.value),
    style: inputStyle
  }, accounts.length === 0 && /*#__PURE__*/React.createElement("option", {
    value: ""
  }, "No accounts \u2014 add one first"), accounts.map(a => /*#__PURE__*/React.createElement("option", {
    key: a.id,
    value: a.id
  }, a.name))), /*#__PURE__*/React.createElement("label", {
    style: {
      fontSize: 11,
      fontWeight: 600,
      letterSpacing: '0.4px',
      textTransform: 'uppercase',
      color: 'var(--text-tertiary)'
    }
  }, "Category"), /*#__PURE__*/React.createElement("select", {
    value: categoryId,
    onChange: e => setCategoryId(e.target.value),
    style: inputStyle
  }, /*#__PURE__*/React.createElement("option", {
    value: ""
  }, categories.length === 0 ? 'No categories' : 'Uncategorized'), categories.map(c => /*#__PURE__*/React.createElement("option", {
    key: c.id,
    value: c.id
  }, (c.icon || '•') + '  ' + c.name))), /*#__PURE__*/React.createElement("label", {
    style: {
      fontSize: 11,
      fontWeight: 600,
      letterSpacing: '0.4px',
      textTransform: 'uppercase',
      color: 'var(--text-tertiary)'
    }
  }, "Description"), /*#__PURE__*/React.createElement("input", {
    type: "text",
    placeholder: "e.g. Lunch with team",
    value: description,
    onChange: e => setDescription(e.target.value),
    style: inputStyle
  })), err && /*#__PURE__*/React.createElement("div", {
    style: {
      color: 'var(--negative)',
      fontSize: 13,
      marginTop: 10
    }
  }, err), /*#__PURE__*/React.createElement("button", {
    className: "fc-btn fc-btn-primary",
    onClick: save,
    style: {
      width: '100%',
      height: 52,
      marginTop: 14,
      fontSize: 15,
      fontWeight: 600
    }
  }, "Save transaction"));
}
function Field({
  label,
  value,
  last,
  pillBg,
  pillFg
}) {
  return /*#__PURE__*/React.createElement("div", {
    style: {
      padding: '12px 16px',
      display: 'flex',
      alignItems: 'center',
      gap: 12,
      borderBottom: last ? 'none' : '1px solid var(--border)'
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 12,
      color: 'var(--text-tertiary)',
      fontWeight: 600,
      minWidth: 76
    }
  }, label), pillBg ? /*#__PURE__*/React.createElement("span", {
    style: {
      padding: '3px 10px',
      borderRadius: 999,
      background: pillBg,
      color: pillFg,
      fontSize: 13,
      fontWeight: 600
    }
  }, value) : /*#__PURE__*/React.createElement("span", {
    style: {
      flex: 1,
      fontSize: 14,
      fontWeight: 500
    }
  }, value), /*#__PURE__*/React.createElement(Icon, {
    name: "chevron",
    size: 14,
    color: "var(--text-tertiary)"
  }));
}

// ──────────────────────────────────────────────────────────
// Mobile Goals — list with progress rings (full-viewport).

window.FC.MobileGoals = function MobileGoals({
  blurred,
  data,
  onNav
}) {
  const totalCommitted = data.goals.reduce((s, g) => s + g.current, 0);
  const totalTarget = data.goals.reduce((s, g) => s + g.target, 0);
  return /*#__PURE__*/React.createElement("div", {
    style: {
      padding: '8px 16px 96px'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      marginBottom: 16
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 13,
      color: 'var(--text-secondary)'
    }
  }, data.goals.length, " active \xB7 ", blurred ? '••••' : formatMoney(totalCommitted, 'EUR'), " of ", blurred ? '••••' : formatMoney(totalTarget, 'EUR'), " committed")), data.goals.length === 0 && /*#__PURE__*/React.createElement("div", {
    className: "fc-card",
    style: {
      padding: 24,
      borderRadius: 16,
      textAlign: 'center'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 13,
      color: 'var(--text-secondary)'
    }
  }, "No goals yet. Create one from the desktop Goals page.")), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 10
    }
  }, data.goals.map(g => {
    const progress = g.current / g.target;
    const ccy = g.currency || 'EUR';
    return /*#__PURE__*/React.createElement("button", {
      key: g.id,
      type: "button",
      className: "fc-card",
      "aria-label": `Top up ${g.title}`,
      onClick: () => {
        const raw = prompt(`Top-up "${g.title}" (${ccy}):`);
        if (!raw) return;
        const n = parseFloat(raw);
        if (isNaN(n) || n <= 0) return;
        window.FCStore.update('goals', g.id, {
          current: (g.current || 0) + n
        });
        location.reload();
      },
      style: {
        padding: 14,
        borderRadius: 16,
        textAlign: 'left',
        display: 'flex',
        alignItems: 'center',
        gap: 14,
        cursor: 'pointer',
        width: '100%'
      }
    }, /*#__PURE__*/React.createElement(ProgressRing, {
      value: progress,
      size: 52,
      stroke: 4,
      status: g.status,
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
        gap: 6
      }
    }, /*#__PURE__*/React.createElement("span", {
      style: {
        fontSize: 16
      }
    }, g.icon), /*#__PURE__*/React.createElement("span", {
      style: {
        fontSize: 14,
        fontWeight: 600
      }
    }, g.title)), /*#__PURE__*/React.createElement("div", {
      className: "tabular",
      style: {
        fontSize: 11,
        color: 'var(--text-tertiary)',
        marginTop: 2
      }
    }, blurred ? '••••' : formatMoney(g.current, ccy), " / ", blurred ? '••••' : formatMoney(g.target, ccy)), /*#__PURE__*/React.createElement("div", {
      style: {
        marginTop: 6
      }
    }, /*#__PURE__*/React.createElement(StatusPill, {
      status: g.status
    }))), /*#__PURE__*/React.createElement(Icon, {
      name: "chevron",
      size: 16,
      color: "var(--text-tertiary)"
    }));
  })));
};

// ──────────────────────────────────────────────────────────
// Mobile More — links to other sections.

window.FC.MobileMore = function MobileMore({
  data,
  onNav
}) {
  const items = [{
    id: 'accounts',
    label: 'Accounts',
    icon: 'wallet',
    desc: `${(data.accounts || []).length} active`
  }, {
    id: 'cards',
    label: 'Cards',
    icon: 'credit-card',
    desc: 'Debit & credit'
  }, {
    id: 'budgets',
    label: 'Budgets',
    icon: 'pie',
    desc: 'Monthly spending caps'
  }, {
    id: 'recurring',
    label: 'Recurring',
    icon: 'repeat',
    desc: `${(data.bills || []).length} subscriptions`
  }, {
    id: 'investments',
    label: 'Investments',
    icon: 'chart',
    desc: 'Holdings & DCA'
  }, {
    id: 'networth',
    label: 'Net worth',
    icon: 'trend',
    desc: 'History over time'
  }, {
    id: 'import',
    label: 'Import',
    icon: 'upload',
    desc: 'CSV from your bank'
  }, {
    id: 'insights',
    label: 'Insights',
    icon: 'zap',
    desc: 'Where the money went'
  }, {
    id: 'income',
    label: 'Income',
    icon: 'coins',
    desc: 'Gross to net, payslips'
  }, {
    id: 'simulator',
    label: 'Simulator',
    icon: 'sparkles',
    desc: 'What-if forecasts'
  }, {
    id: 'rentbuy',
    label: 'Rent vs. buy',
    icon: 'sliders',
    desc: 'Mortgage vs investing'
  }, {
    id: 'settings',
    label: 'Settings',
    icon: 'settings',
    desc: 'Profile & preferences'
  }];
  return /*#__PURE__*/React.createElement("div", {
    style: {
      padding: '8px 16px 96px'
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "fc-card",
    style: {
      padding: 14,
      borderRadius: 16,
      display: 'flex',
      alignItems: 'center',
      gap: 12,
      marginBottom: 16
    }
  }, /*#__PURE__*/React.createElement(Avatar, {
    initials: data.profile.initials,
    size: 44
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1,
      minWidth: 0
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 15,
      fontWeight: 600
    }
  }, data.profile.name), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      color: 'var(--text-tertiary)'
    }
  }, "Base currency \xB7 ", data.profile.baseCurrency))), /*#__PURE__*/React.createElement("div", {
    className: "fc-card",
    style: {
      padding: 4,
      borderRadius: 16,
      overflow: 'hidden'
    }
  }, items.map((it, i) => /*#__PURE__*/React.createElement("button", {
    key: it.id,
    type: "button",
    "aria-label": it.label,
    onClick: () => onNav(it.id),
    style: {
      width: '100%',
      padding: '12px 12px',
      display: 'flex',
      alignItems: 'center',
      gap: 12,
      borderBottom: i < items.length - 1 ? '1px solid var(--border)' : 'none',
      background: 'transparent',
      textAlign: 'left',
      minHeight: 56
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      width: 38,
      height: 38,
      borderRadius: 10,
      background: 'var(--surface-sunken)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      flex: 'none',
      color: 'var(--text-secondary)'
    }
  }, /*#__PURE__*/React.createElement(Icon, {
    name: it.icon,
    size: 18
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1,
      minWidth: 0
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 14,
      fontWeight: 600
    }
  }, it.label), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      color: 'var(--text-tertiary)'
    }
  }, it.desc)), /*#__PURE__*/React.createElement(Icon, {
    name: "chevron",
    size: 16,
    color: "var(--text-tertiary)"
  })))), /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: () => {
      window.FCAuth && window.FCAuth.logout();
      location.replace('../login.html');
    },
    style: {
      width: '100%',
      marginTop: 16,
      padding: '12px',
      borderRadius: 12,
      background: 'var(--surface)',
      border: '1px solid var(--border)',
      color: 'var(--negative)',
      fontSize: 14,
      fontWeight: 600
    }
  }, "Log out"));
};

// ──────────────────────────────────────────────────────────
// Mobile Add — full-page version of the add-transaction form.
// (Distinct from MobileAddSheet, which is a bottom-sheet overlay.)

window.FC.MobileAdd = function MobileAdd({
  data,
  onNav
}) {
  return /*#__PURE__*/React.createElement("div", {
    style: {
      minHeight: '100vh',
      minHeight: '100dvh',
      display: 'flex',
      flexDirection: 'column',
      background: 'var(--bg)',
      padding: '16px',
      paddingTop: 'calc(16px + env(safe-area-inset-top))'
    }
  }, /*#__PURE__*/React.createElement(MobileAddForm, {
    onNav: onNav,
    data: data
  }));
};
