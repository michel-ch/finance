// Generated from webapp/components/transactions-screen.jsx by tests/scripts/build-jsx.mjs. Edit the .jsx, then run `npm run build:jsx` in tests/.
// Transactions screen — search, filters, grouped-by-day list, multi-currency rows.

var {
  MoneyDisplay,
  StatusPill,
  Icon,
  formatMoney,
  ScreenNudge
} = window.FC;
window.FC.TransactionsScreen = function TransactionsScreen({
  blurred,
  density,
  data
}) {
  // Ledger rows a payslip landed as: matched by amount and date, else by employer.
  const payslipRows = React.useMemo(() => {
    const set = new Set();
    const P = window.FCPayroll;
    if (!P) return set;
    (data.payslips || []).forEach(p => {
      const m = p.transactionId ? {
        id: p.transactionId
      } : P.match(p, data.transactions || []);
      if (m) set.add(m.id);
    });
    return set;
  }, [data]);
  const [filterAccount, setFilterAccount] = React.useState('all');
  const [filterCategory, setFilterCategory] = React.useState('all');
  const [filterDate, setFilterDate] = React.useState('all');
  const [filterCurrency, setFilterCurrency] = React.useState('all');
  const [search, setSearch] = React.useState('');
  const [selected, setSelected] = React.useState(new Set());
  const DATE_OPTIONS = ['all', 'This month', 'Last 30d', 'Last 90d', 'Last 12m'];
  function passesDate(d, filter) {
    if (filter === 'all') return true;
    const dt = window.FC.localDate(d);
    const now = new Date();
    if (filter === 'This month') return dt.getFullYear() === now.getFullYear() && dt.getMonth() === now.getMonth();
    const days = filter === 'Last 30d' ? 30 : filter === 'Last 90d' ? 90 : 365;
    return now - dt < days * 86400 * 1000;
  }

  // Normalize each transaction's `account` display field. We need to handle three
  // historical formats: (a) modern rows with `accountId` set; (b) old imports that
  // wrote `account: <accountId>` without setting `accountId`; (c) clean rows whose
  // `account` already holds the name. Resolve via id-or-name lookup so the
  // name-based filter and row display work for all of them.
  const accountByAny = React.useMemo(() => {
    const m = {};
    (data.accounts || []).forEach(a => {
      if (a && a.id) m[a.id] = a;
      if (a && a.name) m[a.name] = a;
    });
    return m;
  }, [data.accounts]);
  const allTxs = React.useMemo(() => {
    return (data.transactions || []).map(t => {
      const acct = t.accountId && accountByAny[t.accountId] || t.account && accountByAny[t.account];
      if (acct && (acct.type || acct.name && t.account !== acct.name)) {
        return Object.assign({}, t, {
          account: acct.name || t.account,
          accountType: acct.type
        });
      }
      return t;
    });
  }, [data.transactions, accountByAny]);
  const txs = allTxs.filter(t => {
    if (filterAccount !== 'all' && t.account !== filterAccount) return false;
    if (filterCategory !== 'all' && t.category !== filterCategory) return false;
    if (filterCurrency !== 'all' && t.currency !== filterCurrency) return false;
    if (!passesDate(t.date, filterDate)) return false;
    if (search) {
      const q = search.toLowerCase();
      const hay = [t.merchant || '', t.description || '', ...(Array.isArray(t.tags) ? t.tags : [])].join(' ').toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  // Prune selection to the currently visible rows so bulk actions never touch
  // hidden transactions and the "N selected" counter matches what the user sees.
  const visibleIds = React.useMemo(() => new Set(txs.map(t => t.id)), [txs]);
  React.useEffect(() => {
    if (selected.size === 0) return;
    let changed = false;
    const next = new Set();
    selected.forEach(id => {
      if (visibleIds.has(id)) next.add(id);else changed = true;
    });
    if (changed) setSelected(next);
  }, [visibleIds]);

  // Group by date
  const groups = {};
  txs.forEach(t => {
    (groups[t.date] = groups[t.date] || []).push(t);
  });
  const allDates = Object.keys(groups).sort((a, b) => b.localeCompare(a));

  // Render the newest PAGE_ROWS rows and a "show more" button. With a few
  // years of statements the full list is 30,000 DOM nodes in one commit, and
  // it is the part of this page the user scrolls least.
  const PAGE_ROWS = 200;
  const [rowLimit, setRowLimit] = React.useState(PAGE_ROWS);
  const filterKey = [filterAccount, filterCategory, filterDate, filterCurrency, search].join('|');
  React.useEffect(() => {
    setRowLimit(PAGE_ROWS);
  }, [filterKey]);
  const dates = [];
  let shownRows = 0;
  for (const d of allDates) {
    if (shownRows >= rowLimit) break;
    dates.push(d);
    shownRows += groups[d].length;
  }
  const hiddenRows = txs.length - shownRows;
  const totalSpend = txs.filter(t => t.amount < 0 && !t.transfer).reduce((s, t) => s + (t.currencyConverted || t.amount), 0);
  const totalInflow = txs.filter(t => t.amount > 0 && !t.transfer).reduce((s, t) => s + (t.currencyConverted || t.amount), 0);
  const categories = ['all', ...new Set(data.transactions.map(t => t.category))];
  const currencies = ['all', ...new Set(data.transactions.map(t => t.currency).filter(Boolean))];
  return /*#__PURE__*/React.createElement("div", {
    "data-testid": "tx-screen",
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 'var(--sp-6)'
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
  }, "Transactions"), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 13,
      color: 'var(--text-secondary)',
      marginTop: 4
    }
  }, txs.length, " of ", data.transactions.length, " transactions", filterDate === 'all' ? '' : ' · ' + filterDate)), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1
    }
  }), /*#__PURE__*/React.createElement("button", {
    className: "fc-btn fc-btn-secondary",
    style: {
      height: 34
    },
    onClick: () => {
      location.href = 'import.html';
    }
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "box",
    size: 14
  }), "Import CSV"), /*#__PURE__*/React.createElement(OverflowMenu, {
    items: [{
      label: 'Export CSV',
      icon: 'upload',
      title: 'Download the filtered transactions as CSV, for use in another app',
      onSelect: () => exportTransactions(txs)
    }, {
      label: 'Delete by filter',
      icon: 'trash',
      danger: true,
      title: 'Delete transactions by filter',
      onSelect: () => window.dispatchEvent(new CustomEvent('fc:bulk-delete-tx'))
    }]
  })), /*#__PURE__*/React.createElement(ScreenNudge, {
    id: "transactions",
    data: data
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'grid',
      gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
      gap: 'var(--sp-4)'
    }
  }, /*#__PURE__*/React.createElement(SmallStat, {
    label: "Inflow",
    value: totalInflow,
    blurred: blurred,
    colorize: true
  }), /*#__PURE__*/React.createElement(SmallStat, {
    label: "Outflow",
    value: totalSpend,
    blurred: blurred,
    colorize: true
  }), /*#__PURE__*/React.createElement(SmallStat, {
    label: "Net",
    value: totalInflow + totalSpend,
    blurred: blurred,
    colorize: true
  })), /*#__PURE__*/React.createElement("div", {
    className: "fc-card",
    style: {
      padding: 8,
      display: 'flex',
      alignItems: 'center',
      gap: 8,
      flexWrap: 'wrap'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 8,
      padding: '0 10px',
      height: 36,
      flex: 1,
      minWidth: 200,
      maxWidth: 360,
      background: 'var(--surface-sunken)',
      borderRadius: 'var(--r-input)'
    }
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "search",
    size: 14,
    color: "var(--text-tertiary)"
  }), /*#__PURE__*/React.createElement("input", {
    placeholder: "Search merchant, description, tag\u2026",
    value: search,
    onChange: e => setSearch(e.target.value),
    style: {
      background: 'transparent',
      border: 'none',
      outline: 'none',
      flex: 1,
      fontSize: 13
    }
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      gap: 4,
      flexWrap: 'wrap'
    }
  }, ['all', ...data.accounts.map(a => a.name)].map(name => {
    const on = filterAccount === name;
    return /*#__PURE__*/React.createElement("button", {
      key: name,
      onClick: () => setFilterAccount(name),
      title: name === 'all' ? 'All accounts' : name,
      style: {
        height: 32,
        padding: '0 10px',
        borderRadius: 999,
        fontSize: 12,
        fontWeight: 500,
        background: on ? 'var(--accent-soft)' : 'transparent',
        color: on ? 'var(--accent-ink)' : 'var(--text-secondary)',
        border: '1px solid ' + (on ? 'transparent' : 'var(--border)'),
        whiteSpace: 'nowrap',
        maxWidth: 160,
        overflow: 'hidden',
        textOverflow: 'ellipsis'
      }
    }, name === 'all' ? 'All accounts' : name);
  })), /*#__PURE__*/React.createElement(FilterChip, {
    label: "Category",
    value: filterCategory,
    options: categories,
    onChange: setFilterCategory
  }), /*#__PURE__*/React.createElement(FilterChip, {
    label: "Date",
    value: filterDate,
    options: DATE_OPTIONS,
    onChange: setFilterDate
  }), /*#__PURE__*/React.createElement(FilterChip, {
    label: "Currency",
    value: filterCurrency,
    options: currencies,
    onChange: setFilterCurrency
  }), /*#__PURE__*/React.createElement("label", {
    style: {
      height: 32,
      padding: '0 10px',
      display: 'flex',
      alignItems: 'center',
      gap: 6,
      fontSize: 12,
      cursor: txs.length === 0 ? 'not-allowed' : 'pointer',
      border: '1px solid var(--border)',
      borderRadius: 6,
      background: txs.length > 0 && txs.every(t => selected.has(t.id)) ? 'var(--accent-tint)' : 'var(--surface)',
      color: txs.length > 0 && txs.every(t => selected.has(t.id)) ? 'var(--accent)' : 'var(--text-secondary)',
      fontWeight: 500,
      opacity: txs.length === 0 ? 0.5 : 1
    }
  }, /*#__PURE__*/React.createElement("input", {
    type: "checkbox",
    disabled: txs.length === 0,
    checked: txs.length > 0 && txs.every(t => selected.has(t.id)),
    onChange: () => {
      const all = txs.length > 0 && txs.every(t => selected.has(t.id));
      if (all) setSelected(new Set());else setSelected(new Set(txs.map(t => t.id)));
    },
    style: {
      accentColor: 'var(--accent)',
      width: 14,
      height: 14
    }
  }), "Select all", txs.length > 0 ? ` (${txs.length})` : '')), selected.size > 0 && /*#__PURE__*/React.createElement("div", {
    style: {
      padding: '10px 16px',
      borderRadius: 'var(--r-btn)',
      background: 'var(--accent-soft)',
      border: '1px solid var(--border)',
      display: 'flex',
      alignItems: 'center',
      gap: 12
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 13,
      fontWeight: 600,
      color: 'var(--accent-ink)'
    }
  }, selected.size, " selected"), /*#__PURE__*/React.createElement("select", {
    value: "",
    onChange: e => {
      const id = e.target.value;
      if (!id) return;
      const cat = (data.categories || []).find(c => c.id === id);
      if (!cat) return;
      selected.forEach(txId => {
        window.FCStore.update('transactions', txId, {
          categoryId: cat.id,
          category: cat.name,
          cat_icon: cat.icon || '•'
        });
      });
      setSelected(new Set());
      window.dispatchEvent(new Event('fc:tx-saved'));
    },
    style: {
      height: 28,
      padding: '0 8px',
      borderRadius: 6,
      fontSize: 12,
      background: 'var(--surface)',
      color: 'var(--text-primary)',
      border: '1px solid var(--border)'
    }
  }, /*#__PURE__*/React.createElement("option", {
    value: ""
  }, "Recategorize\u2026"), (data.categories || []).map(c => /*#__PURE__*/React.createElement("option", {
    key: c.id,
    value: c.id
  }, (c.icon || '•') + '  ' + c.name))), /*#__PURE__*/React.createElement("button", {
    className: "fc-btn fc-btn-ghost",
    style: {
      height: 28,
      fontSize: 12
    },
    onClick: () => {
      const raw = prompt(`Add tag to ${selected.size} transaction${selected.size === 1 ? '' : 's'}:`);
      if (!raw) return;
      const tag = raw.trim();
      if (!tag) return;
      selected.forEach(id => {
        const existing = window.FCStore.get('transactions', id) || {};
        const tags = Array.isArray(existing.tags) ? existing.tags : [];
        if (!tags.includes(tag)) {
          window.FCStore.update('transactions', id, {
            tags: [...tags, tag]
          });
        }
      });
      setSelected(new Set());
      window.dispatchEvent(new Event('fc:tx-saved'));
    }
  }, "Tag"), /*#__PURE__*/React.createElement("button", {
    className: "fc-btn fc-btn-ghost",
    style: {
      height: 28,
      fontSize: 12,
      color: 'var(--negative-ink)'
    },
    onClick: () => {
      const n = selected.size;
      if (!confirm(`Delete ${n} transaction${n === 1 ? '' : 's'}? This cannot be undone.`)) return;
      selected.forEach(id => window.FCStore.remove('transactions', id));
      setSelected(new Set());
      window.dispatchEvent(new Event('fc:tx-saved'));
    }
  }, "Delete"), /*#__PURE__*/React.createElement("span", {
    style: {
      flex: 1
    }
  }), /*#__PURE__*/React.createElement("button", {
    className: "fc-btn fc-btn-ghost",
    style: {
      height: 28,
      fontSize: 12
    },
    onClick: () => setSelected(new Set())
  }, "Clear")), /*#__PURE__*/React.createElement("div", {
    className: "fc-card",
    style: {
      padding: 0,
      overflow: 'hidden'
    }
  }, dates.map(date => {
    const dt = window.FC.localDate(date);
    const dateLabel = dt.toLocaleDateString('en-US', {
      weekday: 'long',
      month: 'long',
      day: 'numeric'
    });
    const dayTotal = groups[date].filter(t => !t.transfer).reduce((s, t) => s + (t.currencyConverted || t.amount), 0);
    return /*#__PURE__*/React.createElement("div", {
      key: date
    }, /*#__PURE__*/React.createElement("div", {
      style: {
        display: 'flex',
        alignItems: 'center',
        gap: 8,
        padding: '8px 16px',
        background: 'var(--surface-sunken)',
        borderTop: '1px solid var(--border)',
        borderBottom: '1px solid var(--border)',
        position: 'sticky',
        top: 0,
        zIndex: 1
      }
    }, /*#__PURE__*/React.createElement("span", {
      className: "fc-eyebrow"
    }, dateLabel), /*#__PURE__*/React.createElement("span", {
      style: {
        flex: 1
      }
    }), /*#__PURE__*/React.createElement("span", {
      style: {
        fontSize: 11,
        color: 'var(--text-tertiary)'
      }
    }, "Day total: ", blurred ? '••••' : formatMoney(dayTotal, 'EUR', {
      signed: true
    }))), groups[date].map((tx, i) => /*#__PURE__*/React.createElement(TxRow, {
      key: tx.id,
      tx: tx,
      payslip: payslipRows.has(tx.id),
      blurred: blurred,
      density: density,
      selected: selected.has(tx.id),
      onToggle: () => {
        setSelected(s => {
          const n = new Set(s);
          n.has(tx.id) ? n.delete(tx.id) : n.add(tx.id);
          return n;
        });
      }
    })));
  }), hiddenRows > 0 && /*#__PURE__*/React.createElement("div", {
    style: {
      padding: 14,
      textAlign: 'center',
      borderTop: '1px solid var(--border)'
    }
  }, /*#__PURE__*/React.createElement("button", {
    className: "fc-btn fc-btn-ghost",
    "data-testid": "tx-show-more",
    onClick: () => setRowLimit(l => l + PAGE_ROWS)
  }, "Show ", Math.min(PAGE_ROWS, hiddenRows), " more of ", hiddenRows, " older rows"))));
};
function SmallStat({
  label,
  value,
  blurred,
  colorize
}) {
  return /*#__PURE__*/React.createElement("div", {
    className: "fc-card",
    style: {
      padding: '12px 16px',
      display: 'flex',
      alignItems: 'center',
      gap: 12
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "fc-eyebrow"
  }, label), /*#__PURE__*/React.createElement(MoneyDisplay, {
    amount: value,
    currency: "EUR",
    size: "h2",
    blurred: blurred,
    colorize: colorize,
    signed: true
  })));
}

// The options are portaled to document.body together with the click-outside
// layer, and placed from the button's rect: left inside the filter bar's
// card they sat under that layer, and a click never reached them.
function FilterChip({
  label,
  value,
  options,
  onChange
}) {
  const [rect, setRect] = React.useState(null);
  const btnRef = React.useRef(null);
  const close = () => setRect(null);
  return /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'relative'
    }
  }, /*#__PURE__*/React.createElement("button", {
    ref: btnRef,
    onClick: () => setRect(r => r ? null : btnRef.current.getBoundingClientRect()),
    className: "fc-btn",
    style: {
      height: 32,
      padding: '0 10px',
      gap: 4,
      fontSize: 12,
      background: value !== 'all' ? 'var(--accent-tint)' : 'var(--surface)',
      color: value !== 'all' ? 'var(--accent)' : 'var(--text-secondary)',
      border: '1px solid var(--border)',
      fontWeight: 500
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      color: value !== 'all' ? 'var(--accent)' : 'var(--text-tertiary)'
    }
  }, label, ":"), /*#__PURE__*/React.createElement("span", {
    style: {
      fontWeight: 600
    }
  }, value === 'all' ? 'all' : value), /*#__PURE__*/React.createElement(Icon, {
    name: "chevron-down",
    size: 12
  })), rect && ReactDOM.createPortal(/*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("div", {
    onClick: close,
    style: {
      position: 'fixed',
      inset: 0,
      zIndex: 8
    }
  }), /*#__PURE__*/React.createElement("div", {
    className: "fc-card",
    style: {
      position: 'fixed',
      top: rect.bottom + 6,
      left: rect.left,
      background: 'var(--surface)',
      boxShadow: 'var(--shadow-modal)',
      padding: 4,
      minWidth: 180,
      zIndex: 9
    }
  }, options.map(opt => /*#__PURE__*/React.createElement("button", {
    key: opt,
    onClick: () => {
      onChange(opt);
      close();
    },
    style: {
      display: 'block',
      width: '100%',
      padding: '7px 10px',
      borderRadius: 6,
      textAlign: 'left',
      fontSize: 13,
      background: opt === value ? 'var(--accent-tint)' : 'transparent',
      color: opt === value ? 'var(--accent)' : 'var(--text-primary)'
    }
  }, opt)))), document.body));
}

// "More" button and its menu. The menu is portaled to document.body (with its
// click-outside backdrop) because .fc-card's backdrop-filter would trap a
// position: fixed child; it is placed from the button's rect instead.
function OverflowMenu({
  items
}) {
  const [rect, setRect] = React.useState(null);
  const btnRef = React.useRef(null);
  const close = () => setRect(null);
  React.useEffect(() => {
    if (!rect) return;
    function onKey(e) {
      if (e.key === 'Escape') {
        close();
        btnRef.current && btnRef.current.focus();
      }
    }
    window.addEventListener('keydown', onKey);
    window.addEventListener('resize', close);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', close);
    };
  }, [rect]);
  return /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("button", {
    ref: btnRef,
    type: "button",
    className: "fc-btn fc-btn-ghost",
    style: {
      width: 34,
      height: 34,
      padding: 0
    },
    "aria-label": "More actions",
    "aria-haspopup": "menu",
    "aria-expanded": !!rect,
    onClick: () => setRect(r => r ? null : btnRef.current.getBoundingClientRect())
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "more",
    size: 16
  })), rect && ReactDOM.createPortal(/*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("div", {
    onClick: close,
    style: {
      position: 'fixed',
      inset: 0,
      zIndex: 8
    }
  }), /*#__PURE__*/React.createElement("div", {
    role: "menu",
    className: "fc-card fc-rise",
    style: {
      position: 'fixed',
      top: rect.bottom + 6,
      right: Math.max(8, window.innerWidth - rect.right),
      background: 'var(--surface-raised)',
      boxShadow: 'var(--shadow-modal)',
      padding: 4,
      minWidth: 200,
      zIndex: 9
    }
  }, items.map(it => /*#__PURE__*/React.createElement("button", {
    key: it.label,
    type: "button",
    role: "menuitem",
    title: it.title
    // Run the action after the menu unmounts: a download link clicked
    // while this portal's click is still dispatching never downloads.
    ,
    onClick: () => {
      close();
      setTimeout(it.onSelect, 0);
    },
    onMouseEnter: e => {
      e.currentTarget.style.background = 'var(--surface-sunken)';
    },
    onMouseLeave: e => {
      e.currentTarget.style.background = 'transparent';
    },
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 8,
      width: '100%',
      padding: '8px 10px',
      borderRadius: 'var(--r-card-in-4)',
      textAlign: 'left',
      fontSize: 'var(--fs-small)',
      background: 'transparent',
      color: it.danger ? 'var(--negative-ink)' : 'var(--text-primary)'
    }
  }, /*#__PURE__*/React.createElement(Icon, {
    name: it.icon,
    size: 14
  }), it.label)))), document.body));
}

// Color by account type so the account a row belongs to reads at a glance.
// The colour sits on the row's 6px dot only; the name stays secondary text.
const ACCOUNT_TYPE_COLOR = {
  checking: 'var(--info)',
  savings: 'var(--positive)',
  brokerage: 'var(--warning)'
};

// Category dot: income, transfer or spending, by the row's direction.
function categoryDotColor(tx) {
  if (tx.transfer || tx.categoryId === 'cat_transfer') return 'var(--info)';
  return tx.amount > 0 ? 'var(--positive)' : 'var(--text-tertiary)';
}
const META_TEXT = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 6,
  minWidth: 0,
  fontSize: 'var(--fs-caption)',
  lineHeight: 'var(--lh-caption)',
  color: 'var(--text-secondary)',
  whiteSpace: 'nowrap'
};
function TxRow({
  tx,
  blurred,
  density,
  selected,
  onToggle,
  payslip
}) {
  const isTransfer = tx.transfer;
  const compact = density === 'compact';
  const py = compact ? 8 : 12;
  const baseAmount = tx.currencyConverted ?? tx.amount;
  const accountColor = ACCOUNT_TYPE_COLOR[tx.accountType] || 'var(--text-tertiary)';
  const categoryLabel = tx.category || (isTransfer ? 'Transfer' : '');
  return /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'grid',
      gridTemplateColumns: '20px 28px 1fr 220px 84px 140px',
      alignItems: 'center',
      gap: 12,
      padding: `${py}px 16px`,
      borderBottom: '1px solid var(--border)',
      opacity: tx.pending ? 0.85 : 1,
      background: selected ? 'var(--accent-tint)' : 'transparent',
      cursor: 'pointer',
      transition: 'background 100ms var(--ease)'
    },
    onClick: () => window.dispatchEvent(new CustomEvent('fc:add-transaction', {
      detail: {
        id: tx.id
      }
    })),
    onMouseEnter: e => {
      if (!selected) e.currentTarget.style.background = 'var(--surface-sunken)';
    },
    onMouseLeave: e => {
      if (!selected) e.currentTarget.style.background = 'transparent';
    }
  }, /*#__PURE__*/React.createElement("input", {
    type: "checkbox",
    checked: selected,
    onChange: onToggle,
    onClick: e => e.stopPropagation(),
    style: {
      accentColor: 'var(--accent)',
      width: 14,
      height: 14
    }
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      width: 28,
      height: 28,
      borderRadius: 8,
      background: 'var(--surface-sunken)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      fontSize: 13
    }
  }, tx.cat_icon), /*#__PURE__*/React.createElement("div", {
    style: {
      minWidth: 0,
      display: 'flex',
      flexDirection: 'column',
      gap: 2
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 6
    }
  }, payslip && /*#__PURE__*/React.createElement("span", {
    "data-testid": "payslip-marker",
    title: "Matches a payslip on the Income page",
    style: {
      fontSize: 9,
      fontWeight: 700,
      letterSpacing: '0.4px',
      textTransform: 'uppercase',
      color: 'var(--positive-ink)',
      border: '1px solid var(--positive)',
      borderRadius: 4,
      padding: '1px 4px',
      flexShrink: 0
    }
  }, "payslip"), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 14,
      fontWeight: 500,
      whiteSpace: 'nowrap',
      overflow: 'hidden',
      textOverflow: 'ellipsis'
    }
  }, tx.merchant), tx.pending && /*#__PURE__*/React.createElement(StatusPill, {
    status: "pending",
    label: "Pending"
  })), tx.tags?.length > 0 && /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      gap: 4
    }
  }, tx.tags.map(tag => /*#__PURE__*/React.createElement("span", {
    key: tag,
    style: {
      fontSize: 10,
      padding: '1px 6px',
      borderRadius: 999,
      background: 'var(--surface-sunken)',
      color: 'var(--text-secondary)',
      border: '1px solid var(--border)',
      fontWeight: 500
    }
  }, "#", tag)))), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 12,
      minWidth: 0
    }
  }, categoryLabel ? /*#__PURE__*/React.createElement("span", {
    "data-testid": "tx-category",
    style: META_TEXT
  }, /*#__PURE__*/React.createElement("span", {
    className: "fc-dot",
    style: {
      background: categoryDotColor(tx)
    }
  }), categoryLabel) : null, /*#__PURE__*/React.createElement("span", {
    "data-testid": "tx-account",
    title: tx.accountType ? tx.accountType[0].toUpperCase() + tx.accountType.slice(1) + ' account' : undefined,
    style: META_TEXT
  }, /*#__PURE__*/React.createElement("span", {
    className: "fc-dot",
    style: {
      background: accountColor
    }
  }), /*#__PURE__*/React.createElement("span", {
    style: {
      overflow: 'hidden',
      textOverflow: 'ellipsis'
    }
  }, tx.account, tx.card ? ` · ${tx.card}` : ''))), /*#__PURE__*/React.createElement("span", {
    "data-testid": "tx-date",
    style: {
      fontSize: 12,
      color: 'var(--text-tertiary)'
    }
  }, window.FC.localDate(tx.date).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric'
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      textAlign: 'right'
    }
  }, tx.currencyConverted ? /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'flex-end'
    }
  }, /*#__PURE__*/React.createElement(MoneyDisplay, {
    amount: tx.amount,
    currency: tx.currency,
    size: "small",
    weight: 600,
    colorize: !isTransfer && tx.amount > 0,
    signed: true,
    blurred: blurred
  }), /*#__PURE__*/React.createElement("span", {
    className: "tabular",
    style: {
      fontSize: 11,
      color: 'var(--text-tertiary)'
    }
  }, "\u2248 ", blurred ? '••••' : formatMoney(tx.currencyConverted, 'EUR', {
    signed: true
  }))) : /*#__PURE__*/React.createElement(MoneyDisplay, {
    amount: tx.amount,
    currency: tx.currency,
    size: "small",
    weight: 600,
    colorize: !isTransfer && tx.amount > 0,
    signed: true,
    blurred: blurred
  })));
}

// Standard CSV so the rows open in a spreadsheet or another finance app.
// Mirrors exportHoldings() in secondary-screens.jsx, including the
// formula-injection guard (a merchant string starting with = + - @ is
// neutralised so Excel/Sheets never evaluate it).
function exportTransactions(txs) {
  if (!txs || !txs.length) return;
  const headers = ['Date', 'Description', 'Category', 'Account', 'Amount', 'Currency', 'Tags'];
  function csvCell(v) {
    if (v == null) return '';
    let s = String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    if (/[",\n']/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
    return s;
  }
  const rows = txs.map(t => [t.date || '', t.description || t.merchant || '', t.category || '', t.account || '', typeof t.amountOriginal === 'number' ? t.amountOriginal : t.amount, t.currencyOriginal || t.currency || '', (t.tags || []).join('; ')].map(csvCell).join(','));
  const csv = [headers.join(',')].concat(rows).join('\n') + '\n';
  const blob = new Blob([csv], {
    type: 'text/csv;charset=utf-8'
  });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'finch-transactions-' + window.FCStore.ymdLocal(new Date()) + '.csv';
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    URL.revokeObjectURL(a.href);
    a.remove();
  }, 0);
}
