// Generated from webapp/components/desktop-shell.jsx by tests/scripts/build-jsx.mjs. Edit the .jsx, then run `npm run build:jsx` in tests/.
// Desktop shell — sidebar nav + header. Hosts the active screen as children.
//
// Responsive: >=1024 full sidebar, 700-1023 an icon-only rail, <700 the rail
// hides behind a drawer. This matters because mobile/page.js sends un-ported
// screens to their desktop page, so these layouts are opened on phones.

/** Viewport width, re-read on resize. */
function useViewportWidth() {
  const get = () => typeof window !== 'undefined' ? window.innerWidth : 1440;
  const [w, setW] = React.useState(get);
  React.useEffect(() => {
    let frame = null;
    const onResize = () => {
      if (frame) cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => setW(get()));
    };
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);
  return w;
}
var {
  MoneyDisplay,
  Sparkline,
  StatusPill,
  ProgressRing,
  Icon,
  Avatar
} = window.FC;
window.FC.DesktopShell = function DesktopShell({
  active,
  onNav,
  onTogglePrivacy,
  blurred,
  onToggleTheme,
  theme,
  accent,
  onSetAccent,
  density,
  children,
  profile,
  query,
  setQuery
}) {
  const [notifOpen, setNotifOpen] = React.useState(false);
  // Where the portalled panel sits: under the bell, right edges aligned.
  const [notifAt, setNotifAt] = React.useState(null);
  const bellRef = React.useRef(null);
  function toggleNotif() {
    const r = bellRef.current && bellRef.current.getBoundingClientRect();
    if (r) setNotifAt({
      top: r.bottom + 8,
      right: Math.max(16, window.innerWidth - r.right)
    });
    setNotifOpen(o => !o);
  }
  const [navOpen, setNavOpen] = React.useState(false);
  const notifications = buildNotifications();

  // Responsive breakpoints. mobile/page.js routes un-ported screens to their
  // desktop page, so these pages are genuinely opened on phones — the sidebar
  // has to collapse rather than eat 240px of a 390px viewport.
  const width = useViewportWidth();
  const compact = width < 1024; // icon-only rail
  const mobile = width < 700; // rail hidden behind a drawer
  const sidebarWidth = compact ? 72 : 240;
  // The drawer is 260px wide, so labels come back there; only the rail is icon-only.
  const railOnly = compact && !mobile;
  const navItems = [{
    id: 'home',
    label: 'Home',
    icon: 'home'
  }, {
    id: 'accounts',
    label: 'Accounts',
    icon: 'wallet'
  }, {
    id: 'cards',
    label: 'Cards',
    icon: 'credit-card'
  }, {
    id: 'transactions',
    label: 'Transactions',
    icon: 'list'
  }, {
    id: 'forecast',
    label: 'Forecast',
    icon: 'trend',
    highlight: true
  }, {
    id: 'simulator',
    label: 'Can I afford?',
    icon: 'sim'
  }, {
    id: 'rentbuy',
    label: 'Rent vs. buy',
    icon: 'sliders'
  }, {
    id: 'goals',
    label: 'Goals',
    icon: 'target'
  }, {
    id: 'budgets',
    label: 'Budgets',
    icon: 'pie'
  }, {
    id: 'insights',
    label: 'Insights',
    icon: 'zap'
  }, {
    id: 'income',
    label: 'Income',
    icon: 'coins'
  }, {
    id: 'recurring',
    label: 'Recurring',
    icon: 'repeat'
  }, {
    id: 'investments',
    label: 'Investments',
    icon: 'chart'
  }, {
    id: 'networth',
    label: 'Net Worth',
    icon: 'coins'
  }, {
    id: 'import',
    label: 'Import',
    icon: 'upload'
  }];

  // On mobile the sidebar leaves the grid and becomes an overlay drawer.
  const showSidebar = !mobile || navOpen;
  return /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'grid',
      gridTemplateColumns: mobile ? '1fr' : sidebarWidth + 'px 1fr',
      // The page itself: Glass paints a gradient here, the other styles a flat color.
      minHeight: '100vh',
      background: 'var(--frame-bg, var(--bg))'
    }
  }, mobile && navOpen && /*#__PURE__*/React.createElement("div", {
    onClick: () => setNavOpen(false),
    style: {
      position: 'fixed',
      inset: 0,
      background: 'rgba(0,0,0,0.5)',
      zIndex: 40
    }
  }), showSidebar && /*#__PURE__*/React.createElement("aside", {
    style: {
      background: 'var(--surface)',
      borderRight: '1px solid var(--border)',
      display: 'flex',
      flexDirection: 'column',
      position: mobile ? 'fixed' : 'sticky',
      top: 0,
      left: 0,
      height: '100vh',
      width: mobile ? 260 : undefined,
      zIndex: mobile ? 41 : undefined,
      boxShadow: mobile ? 'var(--shadow-modal)' : undefined
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      padding: railOnly ? '20px 0 16px' : '20px 16px 16px',
      display: 'flex',
      alignItems: 'center',
      gap: 10,
      justifyContent: railOnly ? 'center' : undefined,
      borderBottom: '1px solid var(--border)'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      width: 28,
      height: 28,
      borderRadius: 7,
      background: 'var(--text-primary)',
      color: 'var(--bg)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      fontFamily: 'var(--font-display)',
      fontWeight: 700,
      fontSize: 17,
      letterSpacing: '-0.04em'
    }
  }, "\u0192"), !railOnly && /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 'var(--fs-body)',
      fontWeight: 'var(--fw-semibold)',
      letterSpacing: 'var(--track-tight)'
    }
  }, "Cabinet")), /*#__PURE__*/React.createElement("nav", {
    style: {
      padding: 12,
      display: 'flex',
      flexDirection: 'column',
      gap: 2,
      flex: 1
    }
  }, navItems.map((it, i) => {
    const isActive = active === it.id;
    return /*#__PURE__*/React.createElement("button", {
      key: it.id,
      onClick: () => {
        setNavOpen(false);
        onNav(it.id);
      },
      title: railOnly ? it.label : undefined,
      style: {
        display: 'flex',
        alignItems: 'center',
        gap: 10,
        justifyContent: railOnly ? 'center' : undefined,
        padding: railOnly ? '10px 0' : '8px 10px',
        borderRadius: 8,
        background: isActive ? 'var(--accent-tint)' : 'transparent',
        color: isActive ? 'var(--accent)' : 'var(--text-secondary)',
        fontWeight: isActive ? 600 : 500,
        fontSize: 14,
        position: 'relative',
        transition: 'background 120ms var(--ease), color 120ms var(--ease)',
        textAlign: 'left'
      },
      onMouseEnter: e => {
        if (!isActive) e.currentTarget.style.background = 'var(--surface-sunken)';
      },
      onMouseLeave: e => {
        if (!isActive) e.currentTarget.style.background = 'transparent';
      }
    }, isActive && /*#__PURE__*/React.createElement("span", {
      style: {
        position: 'absolute',
        left: 0,
        top: 8,
        bottom: 8,
        width: 2,
        background: 'var(--accent)',
        borderRadius: 2
      }
    }), /*#__PURE__*/React.createElement(Icon, {
      name: it.icon,
      size: 16
    }), !railOnly && /*#__PURE__*/React.createElement("span", {
      style: {
        flex: 1
      }
    }, it.label));
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      padding: 12,
      borderTop: '1px solid var(--border)',
      display: 'flex',
      alignItems: 'center',
      gap: 10,
      flexDirection: railOnly ? 'column' : 'row'
    }
  }, /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: () => onNav('profiles'),
    title: "Switch profile",
    style: {
      flex: 1,
      display: 'flex',
      alignItems: 'center',
      gap: 10,
      padding: 0,
      background: 'transparent',
      border: 'none',
      cursor: 'pointer',
      textAlign: 'left',
      color: 'inherit'
    }
  }, /*#__PURE__*/React.createElement(Avatar, {
    initials: profile.initials,
    size: 32
  }), !railOnly && /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1,
      minWidth: 0
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 13,
      fontWeight: 600,
      whiteSpace: 'nowrap',
      overflow: 'hidden',
      textOverflow: 'ellipsis'
    }
  }, profile.name), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 'var(--fs-micro)',
      color: 'var(--text-tertiary)'
    }
  }, "Switch profile"))), /*#__PURE__*/React.createElement("button", {
    className: "fc-btn fc-btn-ghost",
    "aria-label": "Settings",
    title: "Settings",
    style: {
      width: 28,
      height: 28,
      padding: 0
    },
    onClick: () => onNav('settings')
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "settings",
    size: 16
  })))), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      minWidth: 0
    }
  }, /*#__PURE__*/React.createElement("header", {
    style: {
      height: 60,
      padding: mobile ? '0 var(--sp-3)' : '0 var(--sp-8)',
      display: 'flex',
      alignItems: 'center',
      gap: mobile ? 'var(--sp-2)' : 'var(--sp-3)',
      background: 'var(--bg)',
      borderBottom: '1px solid var(--border)',
      position: 'sticky',
      top: 0,
      zIndex: 'var(--z-sticky)'
    }
  }, mobile && /*#__PURE__*/React.createElement("button", {
    className: "fc-btn fc-btn-ghost",
    "aria-label": "Open navigation",
    style: {
      width: 34,
      height: 34,
      padding: 0,
      flex: 'none'
    },
    onClick: () => setNavOpen(true)
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "grid",
    size: 16
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      display: mobile ? 'none' : 'flex',
      alignItems: 'center',
      gap: 8,
      background: 'var(--surface)',
      border: '1px solid var(--border)',
      borderRadius: 8,
      padding: '0 12px',
      height: 34,
      flex: compact ? '1 1 auto' : '0 0 320px',
      minWidth: 0,
      maxWidth: 320
    }
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "search",
    size: 16,
    color: "var(--text-tertiary)"
  }), /*#__PURE__*/React.createElement("input", {
    placeholder: "Search transactions, accounts, goals\u2026",
    value: query,
    onChange: e => setQuery(e.target.value),
    style: {
      background: 'transparent',
      border: 'none',
      outline: 'none',
      flex: 1,
      fontSize: 13,
      color: 'var(--text-primary)'
    }
  })), (!compact || mobile) && /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1
    }
  }), /*#__PURE__*/React.createElement("button", {
    className: "fc-btn fc-btn-ghost",
    style: {
      height: 34,
      padding: '0 10px',
      gap: 6
    },
    onClick: onTogglePrivacy,
    title: "Toggle privacy blur"
  }, /*#__PURE__*/React.createElement(Icon, {
    name: blurred ? 'eye-off' : 'eye',
    size: 16
  }), !compact && /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 12
    }
  }, blurred ? 'Hidden' : 'Visible')), /*#__PURE__*/React.createElement("button", {
    className: "fc-btn fc-btn-ghost",
    style: {
      width: 34,
      height: 34,
      padding: 0
    },
    onClick: onToggleTheme,
    "aria-label": theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme',
    title: theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'
  }, /*#__PURE__*/React.createElement(Icon, {
    name: theme === 'dark' ? 'sun' : 'moon',
    size: 16
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'relative'
    }
  }, /*#__PURE__*/React.createElement("button", {
    ref: bellRef,
    className: "fc-btn fc-btn-ghost",
    style: {
      width: 34,
      height: 34,
      padding: 0,
      position: 'relative'
    },
    onClick: toggleNotif,
    title: notifications.length === 0 ? 'No notifications' : notifications.length + ' notification' + (notifications.length === 1 ? '' : 's')
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "bell",
    size: 16
  }), notifications.length > 0 && /*#__PURE__*/React.createElement("span", {
    className: "fc-dot",
    style: {
      position: 'absolute',
      top: 8,
      right: 9,
      background: 'var(--negative)'
    }
  })), notifOpen && notifAt && ReactDOM.createPortal(/*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("div", {
    "data-testid": "notif-overlay",
    onClick: () => setNotifOpen(false),
    style: {
      position: 'fixed',
      inset: 0,
      zIndex: 'var(--z-dropdown)'
    }
  }), /*#__PURE__*/React.createElement("div", {
    className: "fc-card",
    "data-testid": "notif-panel",
    style: {
      position: 'fixed',
      top: notifAt.top,
      right: notifAt.right,
      width: 'min(340px, calc(100vw - 32px))',
      maxHeight: 460,
      overflowY: 'auto',
      background: 'var(--surface-raised)',
      border: '1px solid var(--border)',
      borderRadius: 'var(--r-card)',
      boxShadow: 'var(--shadow-modal)',
      padding: 0,
      zIndex: 'var(--z-dropdown)'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      padding: '14px 16px 10px',
      borderBottom: '1px solid var(--border)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between'
    }
  }, /*#__PURE__*/React.createElement("strong", {
    style: {
      fontSize: 14,
      fontWeight: 600
    }
  }, "Notifications"), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 11,
      color: 'var(--text-tertiary)'
    }
  }, notifications.length === 0 ? 'All clear' : notifications.length + ' active')), notifications.length === 0 ? /*#__PURE__*/React.createElement("div", {
    style: {
      padding: '24px 16px',
      textAlign: 'center',
      color: 'var(--text-tertiary)',
      fontSize: 13
    }
  }, "Nothing to flag right now.") : notifications.map(n => /*#__PURE__*/React.createElement("button", {
    key: n.id,
    type: "button",
    onClick: () => {
      setNotifOpen(false);
      onNav(n.nav);
    },
    style: {
      width: '100%',
      textAlign: 'left',
      padding: '10px 16px',
      display: 'flex',
      alignItems: 'center',
      gap: 10,
      background: 'transparent',
      border: 'none',
      borderBottom: '1px solid var(--border)',
      cursor: 'pointer',
      color: 'var(--text-primary)'
    },
    onMouseEnter: e => {
      e.currentTarget.style.background = 'var(--surface-sunken)';
    },
    onMouseLeave: e => {
      e.currentTarget.style.background = 'transparent';
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      width: 28,
      height: 28,
      borderRadius: 8,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      background: n.tone === 'warn' ? 'var(--negative-soft)' : 'var(--surface-sunken)',
      color: n.tone === 'warn' ? 'var(--negative-ink)' : 'var(--text-secondary)',
      fontSize: 13,
      flex: 'none'
    }
  }, n.icon), /*#__PURE__*/React.createElement("span", {
    style: {
      flex: 1,
      minWidth: 0
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      display: 'block',
      fontSize: 13,
      fontWeight: 500,
      whiteSpace: 'nowrap',
      overflow: 'hidden',
      textOverflow: 'ellipsis'
    }
  }, n.title), /*#__PURE__*/React.createElement("span", {
    style: {
      display: 'block',
      fontSize: 11,
      color: 'var(--text-tertiary)'
    }
  }, n.meta)))))), document.body)), /*#__PURE__*/React.createElement("button", {
    className: "fc-btn fc-btn-secondary",
    style: {
      height: 34,
      padding: mobile ? '0 10px' : undefined,
      flex: 'none'
    },
    title: "Add transaction",
    onClick: () => window.dispatchEvent(new CustomEvent('fc:add-transaction'))
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "plus",
    size: 16
  }), !mobile && /*#__PURE__*/React.createElement("span", null, "Add transaction"))), /*#__PURE__*/React.createElement("main", {
    style: {
      flex: 1,
      width: '100%',
      minWidth: 0,
      overflow: 'auto',
      padding: mobile ? 'var(--sp-5) var(--sp-4) 80px' : 'var(--sp-6) var(--sp-8) var(--sp-16)'
    },
    className: "fc-scroll"
  }, children)));
};

// Derive bell-icon notifications from the live store. Categories:
//   – bills due in the next 7 days (recurring.nextDate)
//   – budgets where spent > cap
//   – goals flagged off-track or slipping
//   – pending transactions
//   – overdrawn (negative) account balances
function buildNotifications() {
  if (!window.FCStore) return [];
  const items = [];
  const today = new Date();
  const ymd = d => window.FCStore && window.FCStore.ymdLocal ? window.FCStore.ymdLocal(d) : d.toISOString().slice(0, 10);
  const todayStr = ymd(today);
  const in7 = ymd(new Date(today.getTime() + 7 * 24 * 3600 * 1000));
  (window.FCStore.list('recurring') || []).forEach(r => {
    if (!r.nextDate) return;
    const d = String(r.nextDate).slice(0, 10);
    if (d >= todayStr && d <= in7) {
      items.push({
        id: 'bill-' + r.id,
        icon: r.icon || '◇',
        tone: 'info',
        title: (r.name || 'Bill') + ' due',
        meta: d + ' · ' + (r.amount != null ? r.amount : '') + ' ' + (r.currency || ''),
        nav: 'recurring'
      });
    }
  });
  (window.FCStore.list('budgets') || []).forEach(b => {
    const cap = b.amount != null ? b.amount : b.budget;
    if (cap && b.spent > cap) {
      items.push({
        id: 'budget-' + b.id,
        icon: '!',
        tone: 'warn',
        title: (b.cat || 'Budget') + ' over cap',
        meta: Math.round(b.spent) + ' / ' + cap + ' ' + (b.currency || 'EUR'),
        nav: 'budgets'
      });
    }
  });
  (window.FCStore.list('goals') || []).forEach(g => {
    if (g.status === 'off-track' || g.status === 'slipping') {
      items.push({
        id: 'goal-' + g.id,
        icon: g.icon || '◎',
        tone: g.status === 'off-track' ? 'warn' : 'info',
        title: g.title || 'Goal',
        meta: g.status === 'off-track' ? 'Off track' : 'Slipping',
        nav: 'goals'
      });
    }
  });
  const pending = (window.FCStore.list('transactions') || []).filter(t => t.pending);
  if (pending.length > 0) {
    items.push({
      id: 'pending-tx',
      icon: '⏱',
      tone: 'info',
      title: pending.length + ' pending transaction' + (pending.length === 1 ? '' : 's'),
      meta: 'Awaiting clearance',
      nav: 'transactions'
    });
  }

  // The savings target: last month's result in the first days of a month,
  // otherwise only when the month is slipping. Silent when on pace.
  try {
    const profile = window.FCAuth && window.FCAuth.currentProfile() || {};
    const plan = window.FCInsights && window.FCInsights.savingsPlan ? window.FCInsights.savingsPlan({
      baseCurrency: profile.baseCurrency || 'EUR',
      target: profile.savingsTarget
    }) : null;
    if (plan && plan.lastMonth && plan.day <= 5) {
      items.push({
        id: 'target-close-' + plan.lastMonth.ym,
        icon: plan.lastMonth.hit ? '\u2713' : '!',
        tone: plan.lastMonth.hit ? 'info' : 'warn',
        title: 'Last month closed at ' + Math.round(plan.lastMonth.rate * 100) + '%',
        meta: (plan.lastMonth.hit ? 'Target met' : 'Target was ' + Math.round(plan.target * 100) + '%') + ' \u00b7 ' + Math.round(plan.lastMonth.saved) + ' ' + (profile.baseCurrency || 'EUR') + ' kept',
        nav: 'home'
      });
    } else if (plan && plan.status === 'behind') {
      items.push({
        id: 'target-behind-' + plan.ym,
        icon: '!',
        tone: 'warn',
        title: 'Behind your savings target',
        meta: Math.round(plan.gap) + ' ' + (profile.baseCurrency || 'EUR') + ' over pace \u00b7 ' + (plan.daysLeft === 0 ? 'last day' : plan.daysLeft + (plan.daysLeft === 1 ? ' day' : ' days') + ' left'),
        nav: 'home'
      });
    }
  } catch (e) {/* the bell never blocks the shell */}
  (window.FCStore.list('accounts') || []).forEach(a => {
    if (typeof a.balance === 'number' && a.balance < 0 && !a.archived) {
      items.push({
        id: 'overdrawn-' + a.id,
        icon: '!',
        tone: 'warn',
        title: (a.name || 'Account') + ' overdrawn',
        meta: a.balance.toFixed(2) + ' ' + (a.currency || ''),
        nav: 'accounts'
      });
    }
  });
  return items;
}
