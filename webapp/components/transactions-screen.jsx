// Transactions screen — search, filters, grouped-by-day list, multi-currency rows.

var { MoneyDisplay, StatusPill, Icon, formatMoney, ScreenNudge } = window.FC;

window.FC.TransactionsScreen = function TransactionsScreen({ blurred, density, data }) {
  // Ledger rows a payslip landed as: matched by amount and date, else by employer.
  const payslipRows = React.useMemo(() => {
    const set = new Set();
    const P = window.FCPayroll;
    if (!P) return set;
    (data.payslips || []).forEach(p => {
      const m = p.transactionId ? { id: p.transactionId } : P.match(p, data.transactions || []);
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
    return (now - dt) < days * 86400 * 1000;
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
      const acct = (t.accountId && accountByAny[t.accountId])
        || (t.account && accountByAny[t.account]);
      if (acct && (acct.type || (acct.name && t.account !== acct.name))) {
        return Object.assign({}, t, { account: acct.name || t.account, accountType: acct.type });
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
      const hay = [
        t.merchant || '',
        t.description || '',
        ...(Array.isArray(t.tags) ? t.tags : []),
      ].join(' ').toLowerCase();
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
      if (visibleIds.has(id)) next.add(id);
      else changed = true;
    });
    if (changed) setSelected(next);
  }, [visibleIds]);

  // Group by date
  const groups = {};
  txs.forEach(t => { (groups[t.date] = groups[t.date] || []).push(t); });
  const allDates = Object.keys(groups).sort((a, b) => b.localeCompare(a));

  // Render the newest PAGE_ROWS rows and a "show more" button. With a few
  // years of statements the full list is 30,000 DOM nodes in one commit, and
  // it is the part of this page the user scrolls least.
  const PAGE_ROWS = 200;
  const [rowLimit, setRowLimit] = React.useState(PAGE_ROWS);
  const filterKey = [filterAccount, filterCategory, filterDate, filterCurrency, search].join('|');
  React.useEffect(() => { setRowLimit(PAGE_ROWS); }, [filterKey]);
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

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div style={{ display: 'flex', alignItems: 'flex-end', gap: 24 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 28, lineHeight: '36px', fontWeight: 600, letterSpacing: '-0.02em' }}>Transactions</h1>
          <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 4 }}>
            {txs.length} of {data.transactions.length} transactions{filterDate === 'all' ? '' : ' · ' + filterDate}
          </div>
        </div>
        <div style={{ flex: 1 }} />
        <button className="fc-btn fc-btn-secondary" style={{ height: 34 }}
          onClick={() => exportTransactions(txs)}
          title="Download the filtered transactions as CSV, for use in another app">
          <Icon name="upload" size={14} />
          Export CSV
        </button>
        <button className="fc-btn fc-btn-secondary" style={{ height: 34 }}
          onClick={() => { location.href = 'import.html'; }}>
          <Icon name="box" size={14} />
          Import CSV
        </button>
        <button className="fc-btn fc-btn-secondary" style={{ height: 34, color: 'var(--negative)' }}
          onClick={() => window.dispatchEvent(new CustomEvent('fc:bulk-delete-tx'))}
          title="Delete transactions by filter">
          <Icon name="trash" size={14} />
          Delete by filter
        </button>
        <button className="fc-btn fc-btn-primary" style={{ height: 34 }}
          onClick={() => window.dispatchEvent(new CustomEvent('fc:add-transaction'))}>
          <Icon name="plus" size={14} />
          Add
        </button>
      </div>
      <ScreenNudge id="transactions" data={data} />

      {/* Stat strip */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12 }}>
        <SmallStat label="Inflow" value={totalInflow} blurred={blurred} colorize />
        <SmallStat label="Outflow" value={totalSpend} blurred={blurred} colorize />
        <SmallStat label="Net" value={totalInflow + totalSpend} blurred={blurred} colorize />
      </div>

      {/* Filter bar */}
      <div className="fc-card" style={{ padding: 8, display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <div style={{
          display: 'flex', alignItems: 'center', gap: 8,
          padding: '0 10px', height: 32, flex: 1, minWidth: 200,
          background: 'var(--surface-sunken)', borderRadius: 6,
        }}>
          <Icon name="search" size={14} color="var(--text-tertiary)" />
          <input
            placeholder="Search merchant, description, tag…"
            value={search} onChange={e => setSearch(e.target.value)}
            style={{ background: 'transparent', border: 'none', outline: 'none', flex: 1, fontSize: 13 }}
          />
        </div>

        <FilterChip label="Account" value={filterAccount} options={['all', ...data.accounts.map(a => a.name)]} onChange={setFilterAccount} />
        <FilterChip label="Category" value={filterCategory} options={categories} onChange={setFilterCategory} />
        <FilterChip label="Date" value={filterDate} options={DATE_OPTIONS} onChange={setFilterDate} />
        <FilterChip label="Currency" value={filterCurrency} options={currencies} onChange={setFilterCurrency} />

        <label style={{
          height: 32, padding: '0 10px', display: 'flex', alignItems: 'center', gap: 6,
          fontSize: 12, cursor: txs.length === 0 ? 'not-allowed' : 'pointer',
          border: '1px solid var(--border)', borderRadius: 6,
          background: txs.length > 0 && txs.every(t => selected.has(t.id)) ? 'var(--accent-tint)' : 'var(--surface)',
          color: txs.length > 0 && txs.every(t => selected.has(t.id)) ? 'var(--accent)' : 'var(--text-secondary)',
          fontWeight: 500, opacity: txs.length === 0 ? 0.5 : 1,
        }}>
          <input
            type="checkbox"
            disabled={txs.length === 0}
            checked={txs.length > 0 && txs.every(t => selected.has(t.id))}
            onChange={() => {
              const all = txs.length > 0 && txs.every(t => selected.has(t.id));
              if (all) setSelected(new Set());
              else setSelected(new Set(txs.map(t => t.id)));
            }}
            style={{ accentColor: 'var(--accent)', width: 14, height: 14 }}
          />
          Select all{txs.length > 0 ? ` (${txs.length})` : ''}
        </label>
      </div>

      {/* Selection bar */}
      {selected.size > 0 && (
        <div style={{
          padding: '10px 16px', borderRadius: 10,
          background: 'var(--accent-tint)', border: `1px solid var(--accent)`,
          display: 'flex', alignItems: 'center', gap: 12,
        }}>
          <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--accent)' }}>{selected.size} selected</span>
          <select
            value=""
            onChange={e => {
              const id = e.target.value;
              if (!id) return;
              const cat = (data.categories || []).find(c => c.id === id);
              if (!cat) return;
              selected.forEach(txId => {
                window.FCStore.update('transactions', txId, {
                  categoryId: cat.id, category: cat.name, cat_icon: cat.icon || '•',
                });
              });
              setSelected(new Set());
              window.dispatchEvent(new Event('fc:tx-saved'));
            }}
            style={{
              height: 28, padding: '0 8px', borderRadius: 6, fontSize: 12,
              background: 'var(--surface)', color: 'var(--text-primary)',
              border: '1px solid var(--border)',
            }}
          >
            <option value="">Recategorize…</option>
            {(data.categories || []).map(c => (
              <option key={c.id} value={c.id}>{(c.icon || '•') + '  ' + c.name}</option>
            ))}
          </select>
          <button
            className="fc-btn fc-btn-ghost"
            style={{ height: 28, fontSize: 12 }}
            onClick={() => {
              const raw = prompt(`Add tag to ${selected.size} transaction${selected.size === 1 ? '' : 's'}:`);
              if (!raw) return;
              const tag = raw.trim();
              if (!tag) return;
              selected.forEach(id => {
                const existing = window.FCStore.get('transactions', id) || {};
                const tags = Array.isArray(existing.tags) ? existing.tags : [];
                if (!tags.includes(tag)) {
                  window.FCStore.update('transactions', id, { tags: [...tags, tag] });
                }
              });
              setSelected(new Set());
              window.dispatchEvent(new Event('fc:tx-saved'));
            }}
          >Tag</button>
          <button
            className="fc-btn fc-btn-ghost"
            style={{ height: 28, fontSize: 12, color: 'var(--negative)' }}
            onClick={() => {
              const n = selected.size;
              if (!confirm(`Delete ${n} transaction${n === 1 ? '' : 's'}? This cannot be undone.`)) return;
              selected.forEach(id => window.FCStore.remove('transactions', id));
              setSelected(new Set());
              window.dispatchEvent(new Event('fc:tx-saved'));
            }}
          >Delete</button>
          <span style={{ flex: 1 }} />
          <button className="fc-btn fc-btn-ghost" style={{ height: 28, fontSize: 12 }} onClick={() => setSelected(new Set())}>Clear</button>
        </div>
      )}

      {/* List */}
      <div className="fc-card" style={{ padding: 0, overflow: 'hidden' }}>
        {dates.map(date => {
          const dt = window.FC.localDate(date);
          const dateLabel = dt.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
          const dayTotal = groups[date].filter(t => !t.transfer).reduce((s, t) => s + (t.currencyConverted || t.amount), 0);
          return (
            <div key={date}>
              <div style={{
                display: 'flex', alignItems: 'center', gap: 8,
                padding: '10px 16px',
                background: 'var(--surface-sunken)',
                borderTop: '1px solid var(--border)', borderBottom: '1px solid var(--border)',
                position: 'sticky', top: 0, zIndex: 1,
              }}>
                <span style={{ fontSize: 11, color: 'var(--text-tertiary)', fontWeight: 600, letterSpacing: '0.4px', textTransform: 'uppercase' }}>
                  {dateLabel}
                </span>
                <span style={{ flex: 1 }} />
                <span className="tabular" style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>
                  Day total: {blurred ? '••••' : formatMoney(dayTotal, 'EUR', { signed: true })}
                </span>
              </div>
              {groups[date].map((tx, i) => (
                <TxRow
                  key={tx.id}
                  tx={tx}
                  payslip={payslipRows.has(tx.id)}
                  blurred={blurred}
                  density={density}
                  selected={selected.has(tx.id)}
                  onToggle={() => {
                    setSelected(s => {
                      const n = new Set(s);
                      n.has(tx.id) ? n.delete(tx.id) : n.add(tx.id);
                      return n;
                    });
                  }}
                />
              ))}
            </div>
          );
        })}
        {hiddenRows > 0 && (
          <div style={{ padding: 14, textAlign: 'center', borderTop: '1px solid var(--border)' }}>
            <button className="fc-btn fc-btn-ghost" data-testid="tx-show-more" onClick={() => setRowLimit(l => l + PAGE_ROWS)}>
              Show {Math.min(PAGE_ROWS, hiddenRows)} more of {hiddenRows} older rows
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

function SmallStat({ label, value, blurred, colorize }) {
  return (
    <div className="fc-card" style={{ padding: '12px 16px', display: 'flex', alignItems: 'center', gap: 12 }}>
      <div style={{ flex: 1 }}>
        <div style={{ fontSize: 11, color: 'var(--text-tertiary)', fontWeight: 600, letterSpacing: '0.5px', textTransform: 'uppercase' }}>{label}</div>
        <MoneyDisplay amount={value} currency="EUR" size="h2" blurred={blurred} colorize={colorize} signed />
      </div>
    </div>
  );
}

function FilterChip({ label, value, options, onChange }) {
  const [open, setOpen] = React.useState(false);
  return (
    <div style={{ position: 'relative' }}>
      <button
        onClick={() => setOpen(o => !o)}
        className="fc-btn"
        style={{
          height: 32, padding: '0 10px', gap: 4, fontSize: 12,
          background: value !== 'all' ? 'var(--accent-tint)' : 'var(--surface)',
          color: value !== 'all' ? 'var(--accent)' : 'var(--text-secondary)',
          border: '1px solid var(--border)',
          fontWeight: 500,
        }}
      >
        <span style={{ color: value !== 'all' ? 'var(--accent)' : 'var(--text-tertiary)' }}>{label}:</span>
        <span style={{ fontWeight: 600 }}>{value === 'all' ? 'all' : value}</span>
        <Icon name="chevron-down" size={12} />
      </button>
      {open && (
        <>
          <div onClick={() => setOpen(false)} style={{ position: 'fixed', inset: 0, zIndex: 8 }} />
          <div className="fc-card" style={{
            position: 'absolute', top: 38, left: 0,
            background: 'var(--surface)', boxShadow: 'var(--shadow-modal)',
            padding: 4, minWidth: 180, zIndex: 9,
          }}>
            {options.map(opt => (
              <button
                key={opt}
                onClick={() => { onChange(opt); setOpen(false); }}
                style={{
                  display: 'block', width: '100%', padding: '7px 10px', borderRadius: 6,
                  textAlign: 'left', fontSize: 13,
                  background: opt === value ? 'var(--accent-tint)' : 'transparent',
                  color: opt === value ? 'var(--accent)' : 'var(--text-primary)',
                }}
              >
                {opt}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

// Color by account type so the account a row belongs to reads at a glance,
// same {bg, fg} pattern as StatusPill's status map in atoms.jsx.
const ACCOUNT_TYPE_COLOR = {
  checking:  { bg: 'var(--info-soft)',    fg: 'var(--info)' },
  savings:   { bg: 'var(--positive-soft)', fg: 'var(--positive)' },
  brokerage: { bg: 'var(--warning-soft)', fg: 'var(--warning)' },
};

function TxRow({ tx, blurred, density, selected, onToggle, payslip }) {
  const isTransfer = tx.transfer;
  const compact = density === 'compact';
  const py = compact ? 8 : 12;
  const baseAmount = tx.currencyConverted ?? tx.amount;
  const accountColor = ACCOUNT_TYPE_COLOR[tx.accountType] || { bg: 'var(--accent-tint)', fg: 'var(--accent)' };
  return (
    <div style={{
      display: 'grid',
      gridTemplateColumns: '20px 28px 1fr 220px 120px 140px',
      alignItems: 'center', gap: 12,
      padding: `${py}px 16px`,
      borderBottom: '1px solid var(--border)',
      opacity: tx.pending ? 0.85 : 1,
      background: selected ? 'var(--accent-tint)' : 'transparent',
      cursor: 'pointer',
      transition: 'background 100ms var(--ease)',
    }}
      onClick={() => window.dispatchEvent(new CustomEvent('fc:add-transaction', { detail: { id: tx.id } }))}
      onMouseEnter={e => { if (!selected) e.currentTarget.style.background = 'var(--surface-sunken)'; }}
      onMouseLeave={e => { if (!selected) e.currentTarget.style.background = 'transparent'; }}
    >
      <input
        type="checkbox"
        checked={selected}
        onChange={onToggle}
        onClick={e => e.stopPropagation()}
        style={{ accentColor: 'var(--accent)', width: 14, height: 14 }}
      />
      <div style={{
        width: 28, height: 28, borderRadius: 8,
        background: 'var(--surface-sunken)',
        display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 13,
      }}>{tx.cat_icon}</div>

      <div style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          {payslip && (
            <span data-testid="payslip-marker" title="Matches a payslip on the Income page" style={{
              fontSize: 9, fontWeight: 700, letterSpacing: '0.4px', textTransform: 'uppercase', color: 'var(--positive)',
              border: '1px solid var(--positive)', borderRadius: 4, padding: '1px 4px', flexShrink: 0,
            }}>payslip</span>
          )}
          <span style={{ fontSize: 14, fontWeight: 500, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {tx.merchant}
          </span>
          {tx.pending && <StatusPill status="pending" label="Pending" />}
          {isTransfer && <StatusPill status="forecast" label="Transfer" />}
        </div>
        {tx.tags?.length > 0 && (
          <div style={{ display: 'flex', gap: 4 }}>
            {tx.tags.map(tag => (
              <span key={tag} style={{
                fontSize: 10, padding: '1px 6px', borderRadius: 999,
                background: 'var(--surface-sunken)', color: 'var(--text-secondary)',
                border: '1px solid var(--border)', fontWeight: 500,
              }}>#{tag}</span>
            ))}
          </div>
        )}
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
        <span style={{
          padding: '2px 8px', borderRadius: 999,
          background: 'var(--surface-sunken)', border: '1px solid var(--border)',
          fontSize: 11, color: 'var(--text-secondary)', fontWeight: 500,
          whiteSpace: 'nowrap',
        }}>{tx.category}</span>
        <span
          title={tx.accountType ? tx.accountType[0].toUpperCase() + tx.accountType.slice(1) + ' account' : undefined}
          style={{
            padding: '2px 8px', borderRadius: 999,
            background: accountColor.bg, color: accountColor.fg,
            fontSize: 12, fontWeight: 700,
            whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', minWidth: 0,
          }}>
          {tx.account}{tx.card ? ` · ${tx.card}` : ''}
        </span>
      </div>

      <span className="tabular" style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>
        {window.FC.localDate(tx.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
      </span>

      <div style={{ textAlign: 'right' }}>
        {tx.currencyConverted ? (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
            <MoneyDisplay
              amount={tx.amount}
              currency={tx.currency}
              size="body"
              colorize={!isTransfer}
              signed
              blurred={blurred}
            />
            <span className="tabular" style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>
              ≈ {blurred ? '••••' : formatMoney(tx.currencyConverted, 'EUR', { signed: true })}
            </span>
          </div>
        ) : (
          <MoneyDisplay
            amount={tx.amount}
            currency={tx.currency}
            size="body"
            colorize={!isTransfer}
            signed
            blurred={blurred}
          />
        )}
      </div>
    </div>
  );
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
  const rows = txs.map(t => [
    t.date || '',
    t.description || t.merchant || '',
    t.category || '',
    t.account || '',
    typeof t.amountOriginal === 'number' ? t.amountOriginal : t.amount,
    t.currencyOriginal || t.currency || '',
    (t.tags || []).join('; '),
  ].map(csvCell).join(','));
  const csv = [headers.join(',')].concat(rows).join('\n') + '\n';
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'finch-transactions-' + new Date().toISOString().slice(0, 10) + '.csv';
  document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 0);
}
