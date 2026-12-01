// Income screen — FC.IncomeScreen.
//
// What a payslip says against what the bank saw. The waterfall from gross to
// net paid for the latest payslip, one line on how it compares with the usual
// one, a twelve-month table, the calendar-year block, and a form to enter a
// payslip by hand (the Import page reads payslip PDFs into the same table).
//
// The savings rate elsewhere stays on net-received income; nothing here is a
// second denominator.

var { Icon, formatMoney, MoneyDisplay, EmptyState } = window.FC;

window.FC.IncomeScreen = function IncomeScreen({ data, blurred, displayFont, onNav }) {
  const P = window.FCPayroll;
  const currency = (data && data.profile && data.profile.baseCurrency) || 'EUR';
  const payslips = React.useMemo(
    () => ((data && data.payslips) || []).slice().sort((a, b) => (a.periodYm < b.periodYm ? 1 : -1)),
    [data]
  );
  const txs = (data && data.transactions) || [];
  const latest = payslips[0] || null;
  const [editing, setEditing] = React.useState(null);   // null | 'new' | payslip id
  const money = (v) => blurred ? '•••' : formatMoney(Math.round(v), currency, { decimals: 0 });
  const blur = blurred ? { filter: 'blur(6px)' } : undefined;

  const matched = React.useMemo(() => {
    const out = {};
    payslips.forEach(p => { out[p.id] = p.transactionId ? txs.find(t => t.id === p.transactionId) || null : P.match(p, txs); });
    return out;
  }, [payslips, txs]);

  const years = Array.from(new Set(payslips.map(p => String(p.periodYm).slice(0, 4)))).sort().reverse();

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24, minWidth: 0 }}>
      <div style={{ display: 'flex', alignItems: 'flex-end', gap: 16, flexWrap: 'wrap' }}>
        <div style={{ flex: 1, minWidth: 240 }}>
          <h1 style={{ margin: 0, fontSize: 'clamp(22px, 4vw, 28px)', lineHeight: 1.25, fontWeight: 600, letterSpacing: '-0.02em' }}>Income</h1>
          <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 4 }}>
            Gross to net, and whether the bank saw it. The savings target still counts what actually lands.
          </div>
        </div>
        <button className="fc-btn fc-btn-primary" onClick={() => setEditing('new')}>
          <Icon name="plus" size={14} /> Add payslip
        </button>
      </div>

      {editing && (
        <PayslipForm
          key={editing}
          currency={currency}
          payslip={editing === 'new' ? null : payslips.find(p => p.id === editing)}
          onClose={() => setEditing(null)}
        />
      )}

      {!latest ? (
        <div className="fc-card">
          <EmptyState icon="file" title="No payslip yet"
            detail="Add one by hand, or drop the PDF on the Import page. Five numbers are enough: gross, employee contributions, taxable net, tax at source, net paid. The rest follows."
            action={{ label: 'Import a payslip PDF', onClick: () => { if (onNav) onNav('import'); else location.href = 'import.html'; } }} />
        </div>
      ) : (
        <>
          <Waterfall payslip={latest} payslips={payslips} currency={currency} money={money} blur={blur} blurred={blurred} matched={matched[latest.id]} />

          <div className="fc-card" style={{ padding: 0, overflow: 'auto' }}>
            <div className="fc-eyebrow" style={{ padding: '14px 18px', borderBottom: '1px solid var(--border)' }}>
              Payslips
            </div>
            <table data-testid="payslip-table" style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
              <thead>
                <tr className="fc-eyebrow">
                  {['Period', 'Employer', 'Gross', 'Contributions', 'Taxable net', 'Tax', 'Net paid', 'Bank', ''].map((h, i) => (
                    <th key={h + i} style={{ textAlign: i >= 2 && i <= 6 ? 'right' : 'left', padding: '8px 12px', fontWeight: 600, borderBottom: '1px solid var(--border)' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody style={blur}>
                {payslips.slice(0, 12).map(p => {
                  const c = P.complete(p);
                  const m = matched[p.id];
                  return (
                    <tr key={p.id} style={{ borderBottom: '1px solid var(--border)' }}>
                      <td style={{ padding: '8px 12px' }}>{p.periodYm}</td>
                      <td style={{ padding: '8px 12px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: 180 }}>{p.employer || '—'}</td>
                      {['gross', 'employeeContrib', 'netTaxable', 'tax', 'netPaid'].map(k => (
                        <td key={k} className="tabular" style={{ padding: '8px 12px', textAlign: 'right', fontWeight: k === 'netPaid' ? 600 : 400 }}>{money(c[k] || 0)}</td>
                      ))}
                      <td style={{ padding: '8px 12px', fontSize: 12, color: m ? 'var(--positive-ink)' : 'var(--text-tertiary)' }}>
                        {m ? 'seen ' + m.date : 'not seen yet'}
                      </td>
                      <td style={{ padding: '8px 12px', textAlign: 'right' }}>
                        <button className="fc-btn fc-btn-ghost" style={{ height: 26, fontSize: 12, padding: '0 8px' }} onClick={() => setEditing(p.id)}>Edit</button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {years.map(y => <YearBlock key={y} year={y} payslips={payslips} txs={txs} money={money} blur={blur} />)}
        </>
      )}
    </div>
  );
};

// Net paid is what the month runs on, so it is the figure; the waterfall under
// it says how gross got there.
function Waterfall({ payslip, payslips, currency, money, blur, blurred, matched }) {
  const P = window.FCPayroll;
  const rows = P.waterfall(payslip);
  const cmp = P.compare(payslip, payslips);
  const max = rows.length ? rows[0].amount : 1;
  const net = P.complete(payslip).netPaid || 0;
  return (
    <div className="fc-card" data-testid="payslip-waterfall" style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 12, flexWrap: 'wrap' }}>
        <div className="fc-eyebrow">
          Latest payslip, net paid · {payslip.periodYm}{payslip.employer ? ' · ' + payslip.employer : ''}
        </div>
        <div style={{ fontSize: 12, color: matched ? 'var(--positive-ink)' : 'var(--text-tertiary)' }}>
          {matched ? 'Landed in the bank on ' + matched.date : 'The bank has not seen this one yet'}
        </div>
      </div>
      <div data-testid="payslip-net">
        <MoneyDisplay amount={net} currency={payslip.currency || currency} size="hero" display blurred={blurred} />
      </div>
      {cmp && (
        <div data-testid="payslip-compare" style={{ fontSize: 15, fontWeight: 600, color: cmp.tone === 'warn' ? 'var(--warning-ink)' : 'var(--positive-ink)' }}>
          {cmp.title} <span style={{ fontWeight: 400, color: 'var(--text-secondary)', fontSize: 13 }}>{cmp.detail}</span>
        </div>
      )}
      <div data-testid="payslip-rows" style={{ display: 'flex', flexDirection: 'column', gap: 8, ...(blur || {}) }}>
        {rows.map(r => (
          <div key={r.key} style={{ display: 'grid', gridTemplateColumns: '180px 1fr 110px', alignItems: 'center', gap: 12, fontSize: 13 }}>
            <span style={{ color: r.kind === 'minus' ? 'var(--text-secondary)' : 'var(--text-primary)', fontWeight: r.kind === 'total' ? 600 : 400 }}>{r.label}</span>
            <div style={{ height: 8, borderRadius: 4, background: 'var(--surface-sunken)' }}>
              <div style={{ width: (Math.abs(r.amount) / max * 100) + '%', height: '100%', borderRadius: 4,
                background: r.kind === 'minus' ? 'var(--negative)' : r.key === 'netPaid' ? 'var(--positive)' : 'var(--text-tertiary)', opacity: r.kind === 'minus' ? 0.7 : 1 }} />
            </div>
            <span className="tabular" style={{ textAlign: 'right', fontWeight: r.kind === 'total' ? 600 : 400 }}>
              {r.kind === 'minus' ? '− ' : ''}{money(Math.abs(r.amount))}
            </span>
          </div>
        ))}
      </div>
      <div style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>
        {rows.length ? 'You keep ' + Math.round(rows[rows.length - 1].shareOfGross * 100) + '% of gross.' : ''}
        {payslip.employerContrib > 0 ? ' Employer contributions on top: ' + money(payslip.employerContrib) + '.' : ''}
      </div>
    </div>
  );
}

window.FC.IncomeYearBlock = YearBlock;
function YearBlock({ year, payslips, txs, money, blur }) {
  const y = window.FCPayroll.year(payslips, txs, year);
  if (!y) return null;
  const tile = (label, value, sub) => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <span className="fc-eyebrow">{label}</span>
      <span className="tabular" style={{ fontSize: 18, fontWeight: 600 }}>{value}</span>
      {sub && <span style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>{sub}</span>}
    </div>
  );
  return (
    <div className="fc-card" data-testid={'income-year-' + year} style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="fc-eyebrow">
        {year} · {y.months} payslip{y.months === 1 ? '' : 's'}
      </div>
      <div style={{ display: 'grid', gap: 16, gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', ...(blur || {}) }}>
        {tile('Gross earned', money(y.gross))}
        {tile('Contributions', money(y.employeeContrib), 'employee side')}
        {tile('Tax at source', money(y.tax))}
        {tile('Net kept', money(y.netPaid), Math.round(y.keptShare * 100) + '% of gross')}
        {tile('Saved, per the bank', money(y.saved), Math.round(y.savedShareOfNet * 100) + '% of net, those months')}
      </div>
    </div>
  );
}

// Five numbers; the rest follows. Writes to the payslips table and refreshes
// through fc:payslip-saved like every other modal.
function PayslipForm({ currency, payslip, onClose }) {
  const P = window.FCPayroll;
  const R = React;
  const today = window.FC.todayIso();
  const [form, setForm] = R.useState(() => payslip ? Object.assign({}, payslip) : {
    employer: '', periodYm: today.slice(0, 7), paidOn: today, gross: '', employeeContrib: '', netTaxable: '', tax: '', netPaid: '', employerContrib: '',
  });
  const [err, setErr] = R.useState('');
  // Delete is two steps, inline: no native confirm() to block the page.
  const [confirming, setConfirming] = R.useState(false);
  const set = (k) => (e) => setForm(f => Object.assign({}, f, { [k]: e.target.value }));
  const preview = P.complete(form);

  function save() {
    const c = P.complete(form);
    if (!/^\d{4}-\d{2}$/.test(form.periodYm || '')) { setErr('Period must be YYYY-MM.'); return; }
    if (!(c.gross > 0) || !(c.netPaid > 0)) { setErr('Gross and net paid are needed.'); return; }
    const row = {
      employer: (form.employer || '').trim(), periodYm: form.periodYm, paidOn: form.paidOn || form.periodYm + '-28', currency,
      gross: c.gross, employeeContrib: c.employeeContrib || 0, netTaxable: c.netTaxable, tax: c.tax || 0, netPaid: c.netPaid,
      employerContrib: form.employerContrib === '' || form.employerContrib == null ? undefined : Number(form.employerContrib),
      source: payslip && payslip.source ? payslip.source : 'manual',
    };
    const S = window.FCStore;
    if (payslip) S.update('payslips', payslip.id, row); else S.create('payslips', row);
    // Keep the "usual" figures and the forecast's income rule in step.
    const all = S.list('payslips');
    const u = P.usual(all, '9999-99') || P.complete(all[0] || {});
    if (u && u.netPaid > 0 && window.FCAuth && window.FCAuth.updateProfile) {
      window.FCAuth.updateProfile({ incomeProfile: { employer: row.employer, grossMonthly: u.gross, netMonthly: u.netPaid, taxRate: u.gross ? (u.tax || 0) / u.gross : 0, updatedAt: today } });
    }
    window.dispatchEvent(new CustomEvent('fc:payslip-saved'));
    onClose();
  }
  function remove() {
    if (!payslip) return;
    window.FCStore.remove('payslips', payslip.id);
    window.dispatchEvent(new CustomEvent('fc:payslip-saved'));
    onClose();
  }

  const field = (label, k, type, hint) => (
    <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12, color: 'var(--text-secondary)' }}>
      <span className="fc-eyebrow">{label}</span>
      <input className="fc-input" type={type || 'number'} step="0.01" aria-label={label} value={form[k] == null ? '' : form[k]} onChange={set(k)} placeholder={hint || ''} style={{ height: 32 }} />
    </label>
  );

  return (
    <div className="fc-card" data-testid="payslip-form" style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ fontSize: 14, fontWeight: 600 }}>{payslip ? 'Edit payslip' : 'New payslip'}</div>
      <div style={{ display: 'grid', gap: 12, gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))' }}>
        {field('Employer', 'employer', 'text', 'e.g. Electricite de France')}
        {field('Period (YYYY-MM)', 'periodYm', 'text')}
        {field('Paid on', 'paidOn', 'date')}
        {field('Gross', 'gross')}
        {field('Employee contributions', 'employeeContrib')}
        {field('Taxable net', 'netTaxable')}
        {field('Tax at source', 'tax')}
        {field('Net paid', 'netPaid')}
        {field('Employer contributions (optional)', 'employerContrib')}
      </div>
      <div style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>
        {preview.gross > 0 && preview.netPaid > 0
          ? 'Reads as: gross ' + Math.round(preview.gross) + ' → taxable ' + Math.round(preview.netTaxable || 0) + ' → net paid ' + Math.round(preview.netPaid) + ' (' + Math.round(preview.netPaid / preview.gross * 100) + '% kept).'
          : 'Gross and net paid are enough; contributions and tax are derived when one of them is missing.'}
      </div>
      {err && <div style={{ fontSize: 13, color: 'var(--negative-ink)' }}>{err}</div>}
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
        <button className="fc-btn fc-btn-primary" onClick={save}>Save payslip</button>
        <button className="fc-btn fc-btn-ghost" onClick={onClose}>Cancel</button>
        <div style={{ flex: 1 }} />
        {payslip && !confirming && <button className="fc-btn fc-btn-ghost" style={{ color: 'var(--negative-ink)' }} onClick={() => setConfirming(true)}>Delete</button>}
        {payslip && confirming && (
          <div data-testid="payslip-delete-confirm" className="fc-rise" style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>Delete the {payslip.periodYm} payslip? This cannot be undone.</span>
            <button className="fc-btn fc-btn-secondary" style={{ color: 'var(--negative-ink)' }} onClick={remove}>Delete payslip</button>
            <button className="fc-btn fc-btn-ghost" onClick={() => setConfirming(false)}>Keep it</button>
          </div>
        )}
      </div>
    </div>
  );
}
