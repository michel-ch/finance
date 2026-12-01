// Generated from webapp/components/mobile-screens.jsx by tests/scripts/build-jsx.mjs. Edit the .jsx, then run `npm run build:jsx` in tests/.
// Mobile screens — Home, Forecast, Transactions, plus a generic phone frame.
// Bottom tab bar, FAB, sheet-style add transaction.

var {
  MoneyDisplay,
  Sparkline,
  StatusPill,
  ProgressRing,
  Icon,
  Avatar,
  formatMoney,
  EmptyState,
  Segmented
} = window.FC;

// Account type -> the colour of the 6px dot beside an account name.
var MOBILE_ACCOUNT_DOT = {
  checking: 'var(--info)',
  savings: 'var(--positive)',
  brokerage: 'var(--warning)'
};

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
      background: 'var(--frame-bg, var(--bg))',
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
    size: 12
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
      size: 20,
      strokeWidth: isActive ? 2 : 1.75
    }), /*#__PURE__*/React.createElement("span", {
      style: {
        fontSize: 'var(--fs-micro)',
        fontWeight: 600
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
  const currency = data.profile && data.profile.baseCurrency || 'EUR';
  // Finch keeps no net-worth snapshots yet, so there is usually no history to
  // compare against. Without one the change line is left out, not faked as +0.
  const spark = data.netWorthSpark || [];
  const delta = data.netWorthDelta;
  const hasHistory = spark.length > 1 && typeof delta === 'number' && isFinite(delta);
  const direction = delta > 0 ? 'up' : delta < 0 ? 'down' : 'flat';
  const bills = window.FC.upcomingBills(data.bills, 4, 30);
  return /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("div", {
    style: {
      padding: 'var(--sp-2) var(--sp-5) var(--sp-4)',
      display: 'flex',
      alignItems: 'center',
      gap: 'var(--sp-3)'
    }
  }, /*#__PURE__*/React.createElement(Avatar, {
    initials: data.profile.initials,
    size: 36
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "fc-eyebrow"
  }, new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric'
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 'var(--fs-h3)',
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
    size: 20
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
    size: 20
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
      padding: '0 var(--sp-5) 96px',
      display: 'flex',
      flexDirection: 'column',
      gap: 'var(--sp-6)'
    }
  }, /*#__PURE__*/React.createElement(window.FC.SavingsPlanCard, {
    data: data,
    blurred: blurred,
    onNav: onNav,
    compact: true
  }), /*#__PURE__*/React.createElement("div", {
    className: "fc-card",
    style: {
      padding: 'var(--sp-5)'
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "fc-eyebrow"
  }, "Net worth \xB7 ", currency), /*#__PURE__*/React.createElement("div", {
    style: {
      marginTop: 'var(--sp-1)',
      marginBottom: 'var(--sp-1)'
    }
  }, /*#__PURE__*/React.createElement(MoneyDisplay, {
    amount: data.netWorthBase,
    currency: currency,
    size: "display",
    display: displayFont,
    blurred: blurred
  })), hasHistory && /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("div", {
    "data-testid": "nw-delta",
    "data-direction": direction,
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 'var(--sp-1)',
      marginBottom: 'var(--sp-3)',
      fontSize: 'var(--fs-caption)',
      fontWeight: 600,
      color: direction === 'up' ? 'var(--positive-ink)' : direction === 'down' ? 'var(--negative-ink)' : 'var(--text-secondary)'
    }
  }, direction !== 'flat' && /*#__PURE__*/React.createElement(Icon, {
    name: direction === 'up' ? 'arrow-up' : 'arrow-down',
    size: 12
  }), /*#__PURE__*/React.createElement("span", null, blurred ? '••••' : formatMoney(Math.abs(delta), currency)), /*#__PURE__*/React.createElement("span", {
    style: {
      marginLeft: 'var(--sp-1)',
      color: 'var(--text-secondary)',
      fontWeight: 'var(--fw-regular)'
    }
  }, "vs last month")), /*#__PURE__*/React.createElement(Sparkline, {
    values: spark,
    width: 320,
    height: 42,
    blurred: blurred,
    color: "var(--accent)"
  }))), (() => {
    const proj30 = (data.forecast && data.forecast.projection || []).slice(0, 30);
    const low = proj30.length ? proj30.reduce((m, p) => p.v < m.v ? p : m, proj30[0]) : null;
    const lowDate = low ? new Date((data.today || new Date()).getTime() + low.d * 86400000) : null;
    return /*#__PURE__*/React.createElement("button", {
      type: "button",
      "aria-label": "Open forecast",
      onClick: () => onNav('forecast'),
      className: "fc-card",
      style: {
        padding: 'var(--sp-4)',
        textAlign: 'left',
        display: 'flex',
        alignItems: 'center',
        gap: 'var(--sp-3)'
      }
    }, /*#__PURE__*/React.createElement("div", {
      style: {
        width: 40,
        height: 40,
        borderRadius: 'var(--r-btn)',
        background: 'var(--surface-sunken)',
        color: 'var(--text-secondary)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        flex: 'none'
      }
    }, /*#__PURE__*/React.createElement(Icon, {
      name: "trend",
      size: 20
    })), /*#__PURE__*/React.createElement("div", {
      style: {
        flex: 1
      }
    }, /*#__PURE__*/React.createElement("div", {
      className: "fc-eyebrow"
    }, "Lowest balance, next 30 days"), low ? /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement(MoneyDisplay, {
      amount: low.v,
      currency: currency,
      size: "h2",
      colorize: low.v < 0,
      blurred: blurred
    }), /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: 'var(--fs-caption)',
        color: 'var(--text-secondary)',
        marginTop: 2
      }
    }, lowDate.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric'
    }))) : /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: 'var(--fs-small)',
        color: 'var(--text-secondary)',
        marginTop: 'var(--sp-1)'
      }
    }, "Open Forecast to see projections.")), /*#__PURE__*/React.createElement(Icon, {
      name: "chevron",
      size: 16,
      color: "var(--text-tertiary)"
    }));
  })(), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement(SectionHeader, {
    title: "Accounts",
    action: {
      label: 'All accounts',
      onClick: () => onNav('accounts')
    }
  }), data.accounts.length === 0 ? /*#__PURE__*/React.createElement("div", {
    className: "fc-card"
  }, /*#__PURE__*/React.createElement(EmptyState, {
    icon: "wallet",
    title: "No accounts yet",
    detail: "Add the account your salary lands in and your balance shows up here.",
    action: {
      label: 'Add an account',
      onClick: () => onNav('accounts')
    },
    style: {
      padding: 'var(--sp-5) var(--sp-4)'
    }
  })) : /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      gap: 'var(--sp-3)',
      overflowX: 'auto',
      padding: '0 0 var(--sp-1)',
      margin: '0 calc(-1 * var(--sp-5))',
      paddingLeft: 'var(--sp-5)',
      paddingRight: 'var(--sp-5)'
    },
    className: "fc-scroll"
  }, data.accounts.map(acc => /*#__PURE__*/React.createElement("div", {
    key: acc.id,
    className: "fc-card",
    style: {
      padding: 'var(--sp-3)',
      minWidth: 180,
      flex: 'none',
      display: 'flex',
      flexDirection: 'column',
      gap: 'var(--sp-2)'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 'var(--sp-2)',
      color: 'var(--text-secondary)'
    }
  }, /*#__PURE__*/React.createElement(Icon, {
    name: acc.type === 'savings' ? 'coins' : acc.type === 'brokerage' ? 'chart' : 'wallet',
    size: 14
  }), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 'var(--fs-caption)',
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
  }), acc.spark && acc.spark.length > 1 && /*#__PURE__*/React.createElement(Sparkline, {
    values: acc.spark,
    width: 150,
    height: 20,
    blurred: blurred
  }))))), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement(SectionHeader, {
    title: "Goals",
    action: data.goals.length ? {
      label: 'All goals',
      onClick: () => onNav('goals')
    } : null
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 'var(--sp-2)'
    }
  }, data.goals.length === 0 && /*#__PURE__*/React.createElement("div", {
    className: "fc-card"
  }, /*#__PURE__*/React.createElement(EmptyState, {
    icon: "target",
    title: "No goals yet",
    detail: "Name something you are saving for and Finch tracks the pace.",
    action: {
      label: 'Set a goal',
      onClick: () => onNav('goals')
    },
    style: {
      padding: 'var(--sp-5) var(--sp-4)'
    }
  })), data.goals.slice(0, 3).map(g => /*#__PURE__*/React.createElement("div", {
    key: g.id,
    className: "fc-card",
    style: {
      padding: 'var(--sp-3)',
      display: 'flex',
      alignItems: 'center',
      gap: 'var(--sp-3)'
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
      fontSize: 'var(--fs-small)',
      fontWeight: 600
    }
  }, g.title)), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 'var(--fs-caption)',
      color: 'var(--text-secondary)'
    }
  }, blurred ? '••••' : formatMoney(g.current, 'EUR'), " / ", blurred ? '••••' : formatMoney(g.target, 'EUR'))), /*#__PURE__*/React.createElement(StatusPill, {
    status: g.status
  }))))), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement(SectionHeader, {
    title: "Bills due",
    subtitle: "Next 30 days",
    action: {
      label: 'All bills',
      onClick: () => onNav('recurring')
    }
  }), /*#__PURE__*/React.createElement("div", {
    className: "fc-card",
    style: {
      padding: 'var(--sp-1)'
    }
  }, bills.length === 0 && /*#__PURE__*/React.createElement(EmptyState, {
    icon: "calendar",
    title: data.bills.length ? 'Nothing due in the next 30 days' : 'No recurring bills yet',
    detail: data.bills.length ? null : 'Add rent, subscriptions and salary so the forecast can see them coming.',
    action: data.bills.length ? null : {
      label: 'Add a bill',
      onClick: () => onNav('recurring')
    },
    style: {
      padding: 'var(--sp-5) var(--sp-4)'
    }
  }), bills.map((b, i) => /*#__PURE__*/React.createElement("div", {
    key: b.id,
    style: {
      padding: 'var(--sp-3)',
      display: 'flex',
      alignItems: 'center',
      gap: 'var(--sp-3)',
      borderBottom: i < bills.length - 1 ? '1px solid var(--border)' : 'none'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      width: 32,
      height: 32,
      borderRadius: 'var(--r-btn)',
      background: 'var(--surface-sunken)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      fontSize: 14,
      flex: 'none'
    }
  }, b.icon), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1,
      minWidth: 0
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 'var(--fs-small)',
      fontWeight: 500,
      whiteSpace: 'nowrap',
      overflow: 'hidden',
      textOverflow: 'ellipsis'
    }
  }, b.name), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 'var(--fs-caption)',
      color: 'var(--text-secondary)'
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
      boxShadow: 'var(--shadow-fab)',
      fontSize: 14,
      fontWeight: 600,
      zIndex: 4
    }
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "plus",
    size: 20,
    strokeWidth: 2.25
  }), "Add"), /*#__PURE__*/React.createElement(MobileTabs, {
    active: "home",
    onNav: onNav
  })));
};

// `action` is { label, onClick }: a real link to the full list, not a label.
function SectionHeader({
  title,
  subtitle,
  action
}) {
  return /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 'var(--sp-2)',
      padding: '0 2px',
      minHeight: 28
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'baseline',
      gap: 'var(--sp-2)'
    }
  }, /*#__PURE__*/React.createElement("h3", {
    style: {
      margin: 0,
      fontSize: 'var(--fs-h3)',
      fontWeight: 600,
      letterSpacing: '-0.01em'
    }
  }, title), subtitle && /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 'var(--fs-caption)',
      color: 'var(--text-secondary)'
    }
  }, subtitle)), action && /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "fc-btn fc-btn-ghost",
    onClick: action.onClick,
    style: {
      height: 28,
      padding: '0 var(--sp-2)',
      fontSize: 'var(--fs-small)',
      color: 'var(--accent-ink)'
    }
  }, action.label));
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
  const currency = data.profile && data.profile.baseCurrency || 'EUR';
  // The shell builds a 30-day forecast; a longer horizon asks the engine for
  // its own, so 60d/90d/1y show the occurrences that land beyond day 30.
  const live = React.useMemo(() => {
    const base = data.forecast || {
      history: [],
      projection: [],
      events: []
    };
    if (horizon === 30 || !window.FCStore || typeof window.FCStore.buildForecast !== 'function') return base;
    return window.FCStore.buildForecast({
      days: horizon,
      baseCurrency: currency
    });
  }, [horizon, currency, data]);
  const projection = (live.projection || []).slice(0, horizon + 1);
  const events = live.events || [];
  const lowest = projection.length ? projection.reduce((m, p) => p.v < m.v ? p : m, projection[0]) : null;
  const windowLabel = horizon === 365 ? 'next 12 months' : 'next ' + horizon + ' days';
  return /*#__PURE__*/React.createElement(React.Fragment, null, chrome && /*#__PURE__*/React.createElement("div", {
    style: {
      padding: 'var(--sp-2) var(--sp-5) var(--sp-4)',
      display: 'flex',
      alignItems: 'center',
      gap: 'var(--sp-3)'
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
    name: "chevron-left",
    size: 20
  })), /*#__PURE__*/React.createElement("h1", {
    style: {
      margin: 0,
      fontSize: 'var(--fs-h1)',
      fontWeight: 600,
      letterSpacing: '-0.02em',
      flex: 1
    }
  }, "Forecast")), /*#__PURE__*/React.createElement("div", {
    style: {
      padding: 'var(--sp-4) var(--sp-5) 100px',
      display: 'flex',
      flexDirection: 'column',
      gap: 'var(--sp-4)'
    }
  }, /*#__PURE__*/React.createElement(Segmented, {
    label: "Forecast horizon",
    value: horizon,
    onChange: setHorizon,
    options: HORIZONS.map(h => ({
      value: h,
      label: h === 365 ? '1y' : h + 'd'
    })),
    style: {
      alignSelf: 'flex-start'
    }
  }), lowest ? /*#__PURE__*/React.createElement("div", {
    className: "fc-card",
    style: {
      padding: 'var(--sp-4)'
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "fc-eyebrow"
  }, "Lowest balance \xB7 ", new Date(data.today.getTime() + lowest.d * 86400000).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric'
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      marginTop: 'var(--sp-1)'
    }
  }, /*#__PURE__*/React.createElement(MoneyDisplay, {
    amount: lowest.v,
    currency: currency,
    size: "h1",
    blurred: blurred,
    colorize: lowest.v < 0
  })), /*#__PURE__*/React.createElement(MobileForecastChart, {
    projection: projection,
    history: live.history || [],
    blurred: blurred,
    today: data.today
  })) : /*#__PURE__*/React.createElement("div", {
    className: "fc-card"
  }, /*#__PURE__*/React.createElement(EmptyState, {
    icon: "trend",
    title: "No forecast yet",
    detail: "Add an account and Finch projects its balance day by day.",
    action: {
      label: 'Add an account',
      onClick: () => onNav('accounts')
    }
  })), /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "fc-card",
    "aria-label": "Simulate a purchase",
    onClick: () => onNav('simulator'),
    style: {
      padding: 'var(--sp-3)',
      textAlign: 'left',
      display: 'flex',
      alignItems: 'center',
      gap: 'var(--sp-3)',
      cursor: 'pointer'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      width: 36,
      height: 36,
      borderRadius: 'var(--r-btn)',
      background: 'var(--surface-sunken)',
      color: 'var(--text-secondary)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      flex: 'none'
    }
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "sparkles",
    size: 20
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 'var(--fs-small)',
      fontWeight: 600
    }
  }, "Simulate a purchase"), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 'var(--fs-caption)',
      color: 'var(--text-secondary)',
      marginTop: 1
    }
  }, "See how it changes your forecast")), /*#__PURE__*/React.createElement(Icon, {
    name: "chevron",
    size: 16,
    color: "var(--text-tertiary)"
  })), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement(SectionHeader, {
    title: "Upcoming events",
    subtitle: windowLabel
  }), /*#__PURE__*/React.createElement("div", {
    className: "fc-card",
    style: {
      padding: 0,
      overflow: 'hidden'
    }
  }, events.length === 0 && /*#__PURE__*/React.createElement(EmptyState, {
    icon: "calendar",
    title: 'Nothing scheduled in the ' + windowLabel,
    detail: "Recurring bills and income appear here before they land.",
    action: {
      label: 'Add a recurring bill',
      onClick: () => onNav('recurring')
    },
    style: {
      padding: 'var(--sp-5) var(--sp-4)'
    }
  }), events.slice(0, 6).map((ev, i, arr) => {
    const dt = window.FC.localDate(ev.date);
    const today0 = new Date(data.today);
    today0.setHours(0, 0, 0, 0);
    const daysOut = Math.round((dt - today0) / 86400000);
    const positive = ev.a > 0;
    return /*#__PURE__*/React.createElement("div", {
      key: i,
      style: {
        padding: 'var(--sp-3) var(--sp-4)',
        display: 'flex',
        alignItems: 'center',
        gap: 'var(--sp-3)',
        borderBottom: i === arr.length - 1 ? 'none' : '1px solid var(--border)'
      }
    }, /*#__PURE__*/React.createElement("span", {
      className: "fc-dot",
      style: {
        background: positive ? 'var(--positive)' : 'var(--negative)'
      }
    }), /*#__PURE__*/React.createElement("div", {
      style: {
        flex: 1
      }
    }, /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: 'var(--fs-small)',
        fontWeight: 500
      }
    }, ev.n), /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: 'var(--fs-caption)',
        color: 'var(--text-secondary)'
      }
    }, dt.toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric'
    }), " \xB7 in ", daysOut, "d")), /*#__PURE__*/React.createElement(MoneyDisplay, {
      amount: ev.a,
      currency: currency,
      size: "small",
      colorize: true,
      signed: true,
      blurred: blurred
    }));
  })))), chrome && /*#__PURE__*/React.createElement(MobileTabs, {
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
    textAnchor: projStart === 0 ? 'start' : 'middle'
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
    size: 20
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
    size: 20
  }))), /*#__PURE__*/React.createElement("div", {
    style: {
      padding: 'var(--sp-3) var(--sp-5)',
      display: 'flex',
      gap: 'var(--sp-2)',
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
        padding: '6px var(--sp-3)',
        borderRadius: 'var(--r-pill)',
        fontSize: 'var(--fs-caption)',
        fontWeight: 600,
        background: isActive ? 'var(--accent-tint)' : 'var(--surface)',
        color: isActive ? 'var(--accent-ink)' : 'var(--text-secondary)',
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
      margin: 'var(--sp-2) var(--sp-5)'
    }
  }, data.transactions.length === 0 ? /*#__PURE__*/React.createElement(EmptyState, {
    icon: "inbox",
    title: "No transactions yet",
    detail: "Log what you spend and it shows up here, newest first.",
    action: {
      label: 'Add a transaction',
      onClick: () => onNav('add')
    }
  }) : /*#__PURE__*/React.createElement(EmptyState, {
    icon: "inbox",
    title: "Nothing on this account yet",
    action: {
      label: 'Show all accounts',
      onClick: () => setActiveAccount('all')
    }
  })), dates.map(date => {
    const dt = window.FC.localDate(date);
    return /*#__PURE__*/React.createElement("div", {
      key: date
    }, /*#__PURE__*/React.createElement("div", {
      className: "fc-eyebrow",
      style: {
        padding: 'var(--sp-3) var(--sp-5) var(--sp-2)',
        background: 'var(--bg)',
        position: 'sticky',
        top: 0,
        zIndex: 1
      }
    }, dt.toLocaleDateString('en-US', {
      weekday: 'long',
      month: 'long',
      day: 'numeric'
    })), groups[date].map((tx, i, arr) => {
      // Account and category are secondary text; the dot carries the account type.
      const acc = accountById[tx.accountId] || (data.accounts || []).find(a => a.name === tx.account);
      const accountName = acc && acc.name || tx.account;
      const category = tx.category || ((data.categories || []).find(c => c.id === tx.categoryId) || {}).name;
      const meta = [accountName, category, tx.pending ? 'Pending' : null, tx.tags?.length ? '#' + tx.tags[0] : null].filter(Boolean);
      return /*#__PURE__*/React.createElement("div", {
        key: tx.id,
        style: {
          padding: 'var(--sp-3) var(--sp-5)',
          display: 'flex',
          alignItems: 'center',
          gap: 'var(--sp-3)',
          borderBottom: i === arr.length - 1 ? 'none' : '1px solid var(--border)',
          opacity: tx.pending ? 0.85 : 1
        }
      }, /*#__PURE__*/React.createElement("div", {
        style: {
          width: 36,
          height: 36,
          borderRadius: 'var(--r-btn)',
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
          fontSize: 'var(--fs-label)',
          fontWeight: 500,
          whiteSpace: 'nowrap',
          overflow: 'hidden',
          textOverflow: 'ellipsis'
        }
      }, tx.merchant), /*#__PURE__*/React.createElement("div", {
        "data-testid": "tx-meta",
        style: {
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          minWidth: 0,
          fontSize: 'var(--fs-caption)',
          color: 'var(--text-secondary)'
        }
      }, accountName && /*#__PURE__*/React.createElement("span", {
        className: "fc-dot",
        style: {
          background: acc && MOBILE_ACCOUNT_DOT[acc.type] || 'var(--text-tertiary)'
        }
      }), /*#__PURE__*/React.createElement("span", {
        style: {
          whiteSpace: 'nowrap',
          overflow: 'hidden',
          textOverflow: 'ellipsis'
        }
      }, meta.join(' · ')))), /*#__PURE__*/React.createElement("div", {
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
        style: {
          fontSize: 'var(--fs-micro)',
          color: 'var(--text-tertiary)'
        }
      }, "\u2248 ", blurred ? '••••' : formatMoney(tx.currencyConverted, 'EUR'))));
    }));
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
      boxShadow: 'var(--shadow-fab)',
      fontSize: 14,
      fontWeight: 600,
      zIndex: 4
    }
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "plus",
    size: 20,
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
  // A double tap fires two clicks before the page navigates away; the ref
  // stops the second one synchronously, the state shows the busy button.
  const savingRef = React.useRef(false);
  const [saving, setSaving] = React.useState(false);
  const inputStyle = {
    width: '100%',
    height: 40,
    padding: '0 var(--sp-3)',
    border: '1px solid var(--border)',
    borderRadius: 'var(--r-input)',
    background: 'var(--surface)',
    color: 'var(--text-primary)',
    fontSize: 'var(--fs-label)',
    outline: 'none'
  };
  function save() {
    if (savingRef.current) return;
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
    savingRef.current = true;
    setSaving(true);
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
      marginBottom: 'var(--sp-4)'
    }
  }, /*#__PURE__*/React.createElement("h2", {
    style: {
      margin: 0,
      fontSize: 'var(--fs-h2)',
      fontWeight: 600,
      letterSpacing: '-0.01em'
    }
  }, "Add transaction"), /*#__PURE__*/React.createElement("button", {
    className: "fc-btn fc-btn-ghost",
    onClick: () => onNav('home'),
    style: {
      fontSize: 'var(--fs-label)'
    }
  }, "Cancel")), /*#__PURE__*/React.createElement("div", {
    style: {
      padding: 'var(--sp-5)',
      borderRadius: 'var(--r-card)',
      background: 'var(--surface-sunken)',
      display: 'flex',
      alignItems: 'center',
      gap: 'var(--sp-3)',
      marginBottom: 'var(--sp-3)'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1
    }
  }, /*#__PURE__*/React.createElement("label", {
    htmlFor: "m-add-amount",
    className: "fc-eyebrow"
  }, "Amount"), /*#__PURE__*/React.createElement("input", {
    id: "m-add-amount",
    type: "number",
    inputMode: "decimal",
    placeholder: "0.00",
    value: amount,
    onChange: e => setAmount(e.target.value),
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
    "aria-label": "Currency",
    value: currency,
    onChange: e => setCurrency(e.target.value),
    style: {
      height: 36,
      padding: '0 var(--sp-3)',
      borderRadius: 'var(--r-input)',
      background: 'var(--surface)',
      border: '1px solid var(--border)',
      fontWeight: 600,
      fontSize: 'var(--fs-small)',
      color: 'var(--text-primary)'
    }
  }, activeCurrencies.map(c => /*#__PURE__*/React.createElement("option", {
    key: c,
    value: c
  }, c)))), /*#__PURE__*/React.createElement(Segmented, {
    label: "Direction",
    value: sign,
    onChange: setSign,
    options: [{
      value: '-',
      label: 'Expense'
    }, {
      value: '+',
      label: 'Income'
    }],
    style: {
      marginBottom: 'var(--sp-4)',
      alignSelf: 'flex-start'
    }
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 'var(--sp-2)'
    }
  }, /*#__PURE__*/React.createElement("label", {
    htmlFor: "m-add-date",
    className: "fc-eyebrow"
  }, "Date"), /*#__PURE__*/React.createElement("input", {
    id: "m-add-date",
    type: "date",
    value: date,
    onChange: e => setDate(e.target.value),
    style: inputStyle
  }), /*#__PURE__*/React.createElement("label", {
    htmlFor: "m-add-account",
    className: "fc-eyebrow",
    style: {
      marginTop: 'var(--sp-1)'
    }
  }, "Account"), /*#__PURE__*/React.createElement("select", {
    id: "m-add-account",
    value: accountId,
    onChange: e => setAccountId(e.target.value),
    style: inputStyle
  }, accounts.length === 0 && /*#__PURE__*/React.createElement("option", {
    value: ""
  }, "No accounts \u2014 add one first"), accounts.map(a => /*#__PURE__*/React.createElement("option", {
    key: a.id,
    value: a.id
  }, a.name))), /*#__PURE__*/React.createElement("label", {
    htmlFor: "m-add-category",
    className: "fc-eyebrow",
    style: {
      marginTop: 'var(--sp-1)'
    }
  }, "Category"), /*#__PURE__*/React.createElement("select", {
    id: "m-add-category",
    value: categoryId,
    onChange: e => setCategoryId(e.target.value),
    style: inputStyle
  }, /*#__PURE__*/React.createElement("option", {
    value: ""
  }, categories.length === 0 ? 'No categories' : 'Uncategorized'), categories.map(c => /*#__PURE__*/React.createElement("option", {
    key: c.id,
    value: c.id
  }, (c.icon || '•') + '  ' + c.name))), /*#__PURE__*/React.createElement("label", {
    htmlFor: "m-add-description",
    className: "fc-eyebrow",
    style: {
      marginTop: 'var(--sp-1)'
    }
  }, "Description"), /*#__PURE__*/React.createElement("input", {
    id: "m-add-description",
    type: "text",
    placeholder: "e.g. Lunch with team",
    value: description,
    onChange: e => setDescription(e.target.value),
    style: inputStyle
  })), err && /*#__PURE__*/React.createElement("div", {
    role: "alert",
    style: {
      color: 'var(--negative-ink)',
      fontSize: 'var(--fs-small)',
      marginTop: 'var(--sp-3)'
    }
  }, err), /*#__PURE__*/React.createElement("button", {
    className: "fc-btn fc-btn-primary",
    onClick: save,
    disabled: saving,
    "aria-busy": saving ? 'true' : undefined,
    style: {
      width: '100%',
      height: 52,
      marginTop: 'var(--sp-4)',
      fontSize: 'var(--fs-body)',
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
      padding: 'var(--sp-2) var(--sp-4) 96px'
    }
  }, data.goals.length > 0 && /*#__PURE__*/React.createElement("div", {
    style: {
      marginBottom: 'var(--sp-4)',
      fontSize: 'var(--fs-small)',
      color: 'var(--text-secondary)'
    }
  }, data.goals.length, " active \xB7 ", blurred ? '••••' : formatMoney(totalCommitted, 'EUR'), " of ", blurred ? '••••' : formatMoney(totalTarget, 'EUR'), " committed"), data.goals.length === 0 && /*#__PURE__*/React.createElement("div", {
    className: "fc-card"
  }, /*#__PURE__*/React.createElement(EmptyState, {
    icon: "target",
    title: "No goals yet",
    detail: "Name something you are saving for, a target and a date, and Finch tracks the pace.",
    action: {
      label: 'Create a goal',
      onClick: () => {
        location.href = '../desktop/goals.html';
      }
    }
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 'var(--sp-3)'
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
        padding: 'var(--sp-4)',
        textAlign: 'left',
        display: 'flex',
        alignItems: 'center',
        gap: 'var(--sp-3)',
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
        fontSize: 'var(--fs-label)',
        fontWeight: 600
      }
    }, g.title)), /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: 'var(--fs-caption)',
        color: 'var(--text-secondary)',
        marginTop: 2
      }
    }, blurred ? '••••' : formatMoney(g.current, ccy), " / ", blurred ? '••••' : formatMoney(g.target, ccy)), /*#__PURE__*/React.createElement("div", {
      style: {
        marginTop: 'var(--sp-2)'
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
      padding: 'var(--sp-2) var(--sp-4) 96px'
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "fc-card",
    style: {
      padding: 'var(--sp-4)',
      display: 'flex',
      alignItems: 'center',
      gap: 'var(--sp-3)',
      marginBottom: 'var(--sp-4)'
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
      fontSize: 'var(--fs-body)',
      fontWeight: 600
    }
  }, data.profile.name), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 'var(--fs-caption)',
      color: 'var(--text-secondary)'
    }
  }, "Base currency \xB7 ", data.profile.baseCurrency))), /*#__PURE__*/React.createElement("div", {
    className: "fc-card",
    style: {
      padding: 'var(--sp-1)',
      overflow: 'hidden'
    }
  }, items.map((it, i) => /*#__PURE__*/React.createElement("button", {
    key: it.id,
    type: "button",
    "aria-label": it.label,
    onClick: () => onNav(it.id),
    style: {
      width: '100%',
      padding: 'var(--sp-3)',
      display: 'flex',
      alignItems: 'center',
      gap: 'var(--sp-3)',
      borderBottom: i < items.length - 1 ? '1px solid var(--border)' : 'none',
      background: 'transparent',
      textAlign: 'left',
      minHeight: 56
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      width: 36,
      height: 36,
      borderRadius: 'var(--r-btn)',
      background: 'var(--surface-sunken)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      flex: 'none',
      color: 'var(--text-secondary)'
    }
  }, /*#__PURE__*/React.createElement(Icon, {
    name: it.icon,
    size: 20
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1,
      minWidth: 0
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 'var(--fs-label)',
      fontWeight: 600
    }
  }, it.label), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 'var(--fs-caption)',
      color: 'var(--text-secondary)'
    }
  }, it.desc)), /*#__PURE__*/React.createElement(Icon, {
    name: "chevron",
    size: 16,
    color: "var(--text-tertiary)"
  })))), /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "fc-btn fc-btn-secondary",
    onClick: () => {
      window.FCAuth && window.FCAuth.logout();
      location.replace('../login.html');
    },
    style: {
      width: '100%',
      marginTop: 'var(--sp-4)',
      height: 44,
      color: 'var(--negative-ink)',
      fontSize: 'var(--fs-label)',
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
      background: 'var(--frame-bg, var(--bg))',
      padding: 'var(--sp-4)',
      paddingTop: 'calc(var(--sp-4) + env(safe-area-inset-top))'
    }
  }, /*#__PURE__*/React.createElement(MobileAddForm, {
    onNav: onNav,
    data: data
  }));
};
