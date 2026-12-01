// Add/Edit Transaction modal — desktop.
//
// Per master-spec §18.4 (Add/edit transaction) and §9 (data model).
//
// Listens on `window` for `fc:add-transaction`:
//   - new tx:    window.dispatchEvent(new CustomEvent('fc:add-transaction'))
//   - edit tx:   window.dispatchEvent(new CustomEvent('fc:add-transaction', { detail: { id: 'tx_…' } }))
//
// On save:
//   - persists via FCStore (create or update)
//   - for transfers, also writes the paired second tx, linked via transferPairId
//   - dispatches `fc:tx-saved` so screens can refresh
//
// Uses the same fields the existing transactions-screen.jsx renders — merchant,
// category, cat_icon, account, card, tags, transfer, currencyConverted — alongside
// the canonical §9 snapshot fields (amountOriginal, currencyOriginal, amountBase,
// fxRateSnapshot, categoryId).

var { Icon } = window.FC;

window.FC.AddTransactionModal = function AddTransactionModal() {
  const R = React;
  const [open, setOpen] = R.useState(false);
  const [editId, setEditId] = R.useState(null);

  // Form state — kept strings where possible to avoid input churn.
  const [amount, setAmount] = R.useState('');
  const [sign, setSign] = R.useState('-');               // '-' = expense, '+' = income
  const [currency, setCurrency] = R.useState('EUR');
  const [date, setDate] = R.useState(todayIso());
  const [accountId, setAccountId] = R.useState('');
  const [cardId, setCardId] = R.useState('');
  const [categoryId, setCategoryId] = R.useState('');
  const [tags, setTags] = R.useState([]);
  const [tagDraft, setTagDraft] = R.useState('');
  const [description, setDescription] = R.useState('');
  const [merchant, setMerchant] = R.useState('');
  const [isTransfer, setIsTransfer] = R.useState(false);
  const [transferToAccountId, setTransferToAccountId] = R.useState('');
  const [isRecurring, setIsRecurring] = R.useState(false);
  const [recurringFreq, setRecurringFreq] = R.useState('monthly');
  const [error, setError] = R.useState('');
  // One save per open: a double click or Enter+click in the same frame both
  // reach handleSubmit before React re-renders, so state alone cannot stop it.
  const savingRef = R.useRef(false);
  const [saving, setSaving] = R.useState(false);

  // Original bank text of the row being edited (set once, at open, from
  // descriptionOriginal/merchant/description — never from the form fields,
  // which the user may go on to change) — the stem "apply to similar
  // transactions" below matches against. Empty on a new transaction.
  const [editedDescriptor, setEditedDescriptor] = R.useState('');
  const [applySimilar, setApplySimilar] = R.useState(false);

  // Live snapshots from store. Re-read each open so we have the freshest data.
  const [accounts, setAccounts] = R.useState([]);
  const [cards, setCards] = R.useState([]);
  const [categories, setCategories] = R.useState([]);
  const [recentCategoryIds, setRecentCategoryIds] = R.useState([]);
  const [activeCurrencies, setActiveCurrencies] = R.useState(['EUR']);

  // Listen for the global event.
  R.useEffect(function () {
    function onOpen(e) {
      const id = (e && e.detail && e.detail.id) || null;
      openModal(id);
    }
    window.addEventListener('fc:add-transaction', onOpen);
    return function () { window.removeEventListener('fc:add-transaction', onOpen); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Escape closes.
  R.useEffect(function () {
    if (!open) return;
    function onKey(e) {
      if (e.key === 'Escape') { e.preventDefault(); setOpen(false); }
    }
    window.addEventListener('keydown', onKey);
    return function () { window.removeEventListener('keydown', onKey); };
  }, [open]);

  function openModal(id) {
    const FC = window.FCStore;
    const profile = (window.FCAuth && window.FCAuth.currentProfile()) || {};
    const allAccts = FC ? FC.list('accounts') : [];
    const accts = allAccts.filter(function (a) { return !a.archived; });
    const cs = FC ? FC.list('cards') : [];
    const cats = FC ? FC.list('categories') : [];
    const txs = FC ? FC.list('transactions') : [];

    // Recent categories: most-used over the last 30 txs.
    const counts = {};
    txs.slice(0, 30).forEach(function (t) {
      if (t.categoryId) counts[t.categoryId] = (counts[t.categoryId] || 0) + 1;
    });
    const recent = Object.keys(counts).sort(function (a, b) { return counts[b] - counts[a]; }).slice(0, 5);

    setAccounts(accts);
    setCards(cs);
    setCategories(cats);
    setRecentCategoryIds(recent);
    setActiveCurrencies(profile.activeCurrencies || ['EUR']);
    setError('');
    savingRef.current = false;
    setSaving(false);

    if (id) {
      const tx = FC ? FC.get('transactions', id) : null;
      if (!tx) { setEditId(null); resetForNew(accts, profile); setOpen(true); return; }
      setEditId(id);
      const orig = tx.amountOriginal != null ? tx.amountOriginal : tx.amount;
      setSign(orig < 0 ? '-' : '+');
      setAmount(String(Math.abs(orig)));
      setCurrency(tx.currencyOriginal || tx.currency || 'EUR');
      setDate((tx.date || todayIso()).slice(0, 10));
      // accountId may be the legacy mock-data 'name' or a real id — try to match by name first.
      // A transaction on an archived account keeps that account; it is offered
      // (marked archived) rather than silently moved to the first live one.
      const own = allAccts.find(function (a) { return a.id === tx.accountId || (!tx.accountId && a.name === tx.account); });
      const choices = own && own.archived ? accts.concat([own]) : accts;
      setAccounts(choices);
      setAccountId(resolveAccountId(choices, tx));
      setCardId(resolveCardId(cs, tx));
      setCategoryId(tx.categoryId || '');
      setTags(Array.isArray(tx.tags) ? tx.tags.slice() : []);
      setTagDraft('');
      setDescription(tx.description || '');
      setMerchant(tx.merchant || '');
      setIsTransfer(!!tx.transfer || !!tx.transferPairId);
      setTransferToAccountId(resolveTransferToAccountId(accts, txs, tx));
      setIsRecurring(!!tx.recurringId);
      setRecurringFreq('monthly');
      setEditedDescriptor(tx.descriptionOriginal || tx.merchant || tx.description || '');
      setApplySimilar(false);
    } else {
      setEditId(null);
      setEditedDescriptor('');
      setApplySimilar(false);
      resetForNew(accts, profile);
    }
    setOpen(true);
  }

  function resetForNew(accts, profile) {
    const first = accts[0];
    setSign('-');
    setAmount('');
    setCurrency((first && first.currency) || profile.baseCurrency || 'EUR');
    setDate(todayIso());
    setAccountId(first ? first.id : '');
    setCardId('');
    setCategoryId('');
    setTags([]);
    setTagDraft('');
    setDescription('');
    setMerchant('');
    setIsTransfer(false);
    setTransferToAccountId('');
    setIsRecurring(false);
    setRecurringFreq('monthly');
  }

  // When user changes account, default the currency to that account's currency
  // (only when creating a new tx — don't overwrite an explicit edit).
  R.useEffect(function () {
    if (!open || editId) return;
    const acct = accounts.find(function (a) { return a.id === accountId; });
    if (acct && acct.currency) setCurrency(acct.currency);
    // Reset card if it doesn't belong to the selected account.
    const accountCards = cards.filter(function (c) { return c.accountId === accountId; });
    if (cardId && !accountCards.find(function (c) { return c.id === cardId; })) setCardId('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accountId, open]);

  function close() { setOpen(false); }

  // Delete from the sheet (handoff footer: Delete left, on edit). A transfer
  // takes its paired leg with it, the same way saving one as non-transfer does.
  function removeTransaction() {
    const FC = window.FCStore;
    if (!editId || !FC || savingRef.current) return;
    if (!confirm('Delete this transaction? This cannot be undone.')) return;
    savingRef.current = true;
    const row = FC.get('transactions', editId);
    const pairId = row && row.transferPairId;
    if (pairId) {
      FC.list('transactions').forEach(function (t) {
        if (t.transferPairId === pairId && t.id !== editId) FC.remove('transactions', t.id);
      });
    }
    FC.remove('transactions', editId);
    setOpen(false);
    window.dispatchEvent(new CustomEvent('fc:tx-saved', { detail: { message: 'Transaction deleted' } }));
  }

  function saveTransaction(e) {
    if (e && e.preventDefault) e.preventDefault();
    if (savingRef.current) return;

    const numeric = parseManualAmount(amount);
    if (!isFinite(numeric) || numeric <= 0) { setError('Amount must be a positive number.'); return; }
    if (!isValidIsoDate(date)) { setError('Pick a date.'); return; }
    if (!accountId) { setError('Pick an account.'); return; }
    if (isTransfer && !transferToAccountId) { setError('Pick the destination account for the transfer.'); return; }
    if (isTransfer && transferToAccountId === accountId) { setError('Transfer source and destination must differ.'); return; }

    const FC = window.FCStore;
    if (!FC) { setError('Store unavailable.'); return; }
    savingRef.current = true;
    setSaving(true);
    const profile = (window.FCAuth && window.FCAuth.currentProfile()) || {};
    const baseCurrency = profile.baseCurrency || 'EUR';

    const acct = accounts.find(function (a) { return a.id === accountId; });
    const card = cards.find(function (c) { return c.id === cardId; });
    const cat = categories.find(function (c) { return c.id === categoryId; });

    const signed = sign === '-' ? -Math.abs(numeric) : Math.abs(numeric);
    const fxRate = window.FCStore.getFxRate(currency, baseCurrency);
    const amountBase = currency === baseCurrency ? signed : signed * fxRate;

    const baseSnapshot = {
      profileId: profile.id || null,
      householdId: profile.householdId || null,
      accountId: accountId,
      cardId: card ? card.id : null,
      date: date,
      amountOriginal: signed,
      currencyOriginal: currency,
      amountBase: amountBase,
      fxRateSnapshot: fxRate,
      categoryId: cat ? cat.id : null,
      tags: tags.slice(),
      description: description || '',
      // Mirror fields used by transactions-screen.jsx for rendering.
      amount: signed,
      currency: currency,
      currencyConverted: currency === baseCurrency ? null : amountBase,
      account: acct ? acct.name : '',
      card: card ? (card.name + (card.last4 ? ' •• ' + card.last4 : '')) : null,
      category: cat ? cat.name : '',
      cat_icon: cat ? (cat.icon || '•') : '•',
      merchant: merchant || description || (cat ? cat.name : 'Transaction'),
      transfer: isTransfer || undefined,
      pending: false,
    };

    if (isTransfer) {
      const dest = accounts.find(function (a) { return a.id === transferToAccountId; });
      const existingPair = editId ? FC.get('transactions', editId) : null;
      const pairId = (existingPair && existingPair.transferPairId) || ('pair_' + Math.random().toString(36).slice(2, 10));
      const out = Object.assign({}, baseSnapshot, {
        amount: -Math.abs(numeric),
        amountOriginal: -Math.abs(numeric),
        amountBase: currency === baseCurrency ? -Math.abs(numeric) : -Math.abs(numeric) * fxRate,
        currencyConverted: currency === baseCurrency ? null : -Math.abs(numeric) * fxRate,
        merchant: 'Transfer → ' + (dest ? dest.name : 'Account'),
        transferPairId: pairId,
        transfer: true,
      });
      // The receiving leg is booked in the destination account's currency;
      // both legs share the same base amount.
      const destCurrency = (dest && dest.currency) || currency;
      const destAmount = destCurrency === currency ? Math.abs(numeric) : Math.abs(numeric) * window.FCStore.getFxRate(currency, destCurrency);
      const inn = Object.assign({}, baseSnapshot, {
        accountId: transferToAccountId,
        account: dest ? dest.name : '',
        card: null,
        cardId: null,
        amount: destAmount,
        amountOriginal: destAmount,
        currency: destCurrency,
        currencyOriginal: destCurrency,
        amountBase: currency === baseCurrency ? Math.abs(numeric) : Math.abs(numeric) * fxRate,
        currencyConverted: destCurrency === baseCurrency ? null : (currency === baseCurrency ? Math.abs(numeric) : Math.abs(numeric) * fxRate),
        merchant: 'Transfer ← ' + (acct ? acct.name : 'Account'),
        transferPairId: pairId,
        transfer: true,
      });

      if (editId) {
        FC.update('transactions', editId, out);
        // Keep the paired inflow leg in sync. Find it by the shared pairId; a legacy
        // transfer that never had a pair gets its missing leg created now.
        const mate = FC.list('transactions').find(function (t) {
          return t.transferPairId === pairId && t.id !== editId;
        });
        if (mate) FC.update('transactions', mate.id, inn);
        else FC.create('transactions', inn);
      } else {
        FC.create('transactions', out);
        FC.create('transactions', inn);
      }
    } else {
      if (editId) {
        const previous = FC.get('transactions', editId);
        const pairId = previous && previous.transferPairId;
        if (pairId) {
          FC.list('transactions').forEach(function (t) {
            if (t.transferPairId === pairId && t.id !== editId) FC.remove('transactions', t.id);
          });
        }
        FC.update('transactions', editId, Object.assign({}, baseSnapshot, {
          transfer: false,
          transferPairId: null,
        }));
      }
      else FC.create('transactions', baseSnapshot);

      // Apply the same category to other ledger rows from the same seller,
      // when the user asked to. Scoped to edits of a non-transfer row with a
      // category actually picked; never on a brand-new transaction, since
      // there both "the row" and "similar rows" would mean the same thing.
      if (editId && applySimilar && cat && window.FCAnnotate) {
        const matches = window.FCAnnotate.similarTransactions(
          editedDescriptor, FC.list('transactions'), editId, cat.id
        );
        matches.forEach(function (m) {
          FC.update('transactions', m.id, {
            categoryId: cat.id,
            category: cat.name,
            cat_icon: cat.icon || '•',
          });
        });
      }
    }

    if (isRecurring && !editId) {
      // Best-effort: create a Recurring rule for NEW transactions only — editing must
      // not fork a duplicate. Source-of-truth screen is §18.6.
      try {
        FC.create('recurring', {
          name: baseSnapshot.merchant,
          amount: Math.abs(numeric),
          direction: sign === '+' ? 'in' : 'out',
          currency: currency,
          freq: recurringFreq,
          nextDate: date,
          accountId: accountId,
          categoryId: cat ? cat.id : null,
          canSkip: true,
        });
      } catch (_) { /* non-blocking */ }
    }

    setOpen(false);
    window.dispatchEvent(new CustomEvent('fc:tx-saved', { detail: { message: editId ? 'Transaction updated' : 'Transaction added' } }));
  }

  // If the store refuses a write, the one-shot guard is released and the form
  // says so: without this the Save button stayed dead until the sheet reopened.
  function releasing(write) {
    return function (e) {
      try { write(e); }
      catch (err) {
        savingRef.current = false;
        setSaving(false);
        setError(window.FC.SAVE_FAILED);
      }
    };
  }
  const handleSubmit = releasing(saveTransaction);
  const handleDelete = releasing(removeTransaction);

  // Other rows from the same seller, recomputed whenever the editor is open
  // on an existing row (cheap: it's a filter over the ledger, not a store write).
  const similarCount = R.useMemo(function () {
    if (!open || !editId || !editedDescriptor || !window.FCAnnotate || !window.FCStore) return 0;
    return window.FCAnnotate.similarTransactions(
      editedDescriptor, window.FCStore.list('transactions'), editId, categoryId || null
    ).length;
  }, [open, editId, editedDescriptor, categoryId]);

  if (!open) return null;

  const accountCards = cards.filter(function (c) { return c.accountId === accountId; });
  const recentCats = recentCategoryIds
    .map(function (id) { return categories.find(function (c) { return c.id === id; }); })
    .filter(Boolean);

  return (
    <div
      onClick={close}
      style={{
        position: 'fixed', inset: 0, zIndex: 100,
        background: 'var(--scrim)',
        display: 'flex', alignItems: 'flex-start', justifyContent: 'center',
        padding: '6vh 16px',
        overflowY: 'auto',
      }}
    >
      <div
        onClick={function (e) { e.stopPropagation(); }}
        role="dialog"
        aria-modal="true"
        aria-label={editId ? 'Edit transaction' : 'Add transaction'}
        style={{
          width: '100%', maxWidth: 560,
          background: 'var(--surface-modal)',
          backdropFilter: 'blur(var(--blur))', WebkitBackdropFilter: 'blur(var(--blur))',
          color: 'var(--text-primary)',
          border: '1px solid var(--border)',
          borderRadius: 'var(--r-modal)',
          boxShadow: 'var(--shadow-modal)',
          overflow: 'hidden',
          display: 'flex', flexDirection: 'column',
        }}
      >
        {/* Header */}
        <div style={{
          padding: '16px 20px', borderBottom: '1px solid var(--border)',
          display: 'flex', alignItems: 'center', gap: 12,
        }}>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 17, fontWeight: 600, letterSpacing: '-0.01em' }}>
              {editId ? 'Edit transaction' : 'New transaction'}
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-tertiary)', marginTop: 2 }}>
              {editId ? 'Update the details and save.' : 'Log a manual entry. Imports stay separate.'}
            </div>
          </div>
          <button
            type="button"
            onClick={close}
            className="fc-btn fc-btn-ghost"
            style={{ width: 32, height: 32, padding: 0 }}
            aria-label="Close"
          >
            <Icon name="x" size={16} color="currentColor" strokeWidth={1.75} />
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 16 }}>

            {/* Amount + currency */}
            <div>
              <Label>Amount</Label>
              <div style={{
                display: 'flex', alignItems: 'stretch', gap: 8,
                border: '1px solid var(--border)',
                borderRadius: 'var(--r-input)',
                background: 'var(--surface)',
                overflow: 'visible',
                position: 'relative',
              }}>
                {/* −/+ segmented (handoff): expense or income, never a mystery toggle. */}
                <div role="group" aria-label="Expense or income" style={{
                  display: 'flex', alignSelf: 'center', marginLeft: 8, padding: 2, gap: 2,
                  background: 'var(--surface-sunken)', borderRadius: 'var(--r-btn)', flex: 'none',
                }}>
                  {[['-', 'Expense'], ['+', 'Income']].map(function (opt) {
                    const on = sign === opt[0];
                    return (
                      <button key={opt[0]} type="button" onClick={function () { setSign(opt[0]); }} title={opt[1]}
                        aria-pressed={on}
                        style={{
                          width: 32, height: 32, borderRadius: 'calc(var(--r-btn) - 2px)',
                          fontSize: 18, fontWeight: 600, lineHeight: '32px',
                          background: on ? 'var(--surface)' : 'transparent',
                          color: on ? (opt[0] === '-' ? 'var(--text-primary)' : 'var(--positive-ink)') : 'var(--text-tertiary)',
                          boxShadow: on ? 'var(--shadow-card)' : 'none',
                        }}>{opt[0]}</button>
                    );
                  })}
                </div>
                <input
                  className="tabular"
                  inputMode="decimal"
                  placeholder="0.00"
                  value={amount}
                  onChange={function (e) { setAmount(e.target.value); }}
                  autoFocus
                  style={{
                    flex: 1, minWidth: 0,
                    fontSize: 48, lineHeight: '52px', fontWeight: 'var(--weight-display)',
                    fontFamily: 'var(--font-display)',
                    letterSpacing: 'var(--tracking-display)',
                    padding: '8px 10px',
                    background: 'transparent', border: 'none', outline: 'none',
                    color: 'var(--text-primary)',
                  }}
                />
                <select
                  className="fc-input tabular"
                  aria-label="Currency"
                  value={currency}
                  onChange={function (e) { setCurrency(e.target.value); }}
                  style={{
                    width: 'auto', alignSelf: 'center', marginRight: 8, height: 32,
                    fontSize: 13, fontWeight: 600, color: 'var(--text-secondary)', flex: 'none',
                  }}
                >
                  {(activeCurrencies.indexOf(currency) < 0 ? [currency].concat(activeCurrencies) : activeCurrencies).map(function (c) {
                    return <option key={c} value={c}>{c}</option>;
                  })}
                </select>
              </div>
            </div>

            {/* Two-column grid (handoff): Date, Account, Merchant, Card. */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <div>
                <Label>Date</Label>
                <input
                  type="date"
                  className="fc-input"
                  value={date}
                  onChange={function (e) { setDate(e.target.value); }}
                />
              </div>
              <div>
                <Label>Account</Label>
                <select
                  className="fc-input"
                  value={accountId}
                  onChange={function (e) { setAccountId(e.target.value); }}
                >
                  {accounts.length === 0 && <option value="">No accounts</option>}
                  {accounts.map(function (a) {
                    return (
                      <option key={a.id} value={a.id}>
                        {a.name} · {a.currency}
                      </option>
                    );
                  })}
                </select>
              </div>
              <div style={{ gridColumn: accountCards.length > 0 ? 'auto' : '1 / -1' }}>
                <Label>Merchant / payee</Label>
                <input
                  className="fc-input"
                  placeholder="e.g. Monoprix"
                  value={merchant}
                  onChange={function (e) { setMerchant(e.target.value); }}
                />
              </div>
              {accountCards.length > 0 && (
                <div>
                  <Label>Card</Label>
                  <select
                    className="fc-input"
                    value={cardId}
                    onChange={function (e) { setCardId(e.target.value); }}
                  >
                    <option value="">— None —</option>
                    {accountCards.map(function (c) {
                      return (
                        <option key={c.id} value={c.id}>
                          {c.name}{c.last4 ? ' •• ' + c.last4 : ''}
                        </option>
                      );
                    })}
                  </select>
                </div>
              )}
            </div>

            {/* Category */}
            <div>
              <Label>Category</Label>
              {recentCats.length > 0 && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
                  <span className="fc-eyebrow" style={{ alignSelf: 'center', marginRight: 2 }}>Recent</span>
                  {recentCats.map(function (c) {
                    const active = categoryId === c.id;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={function () { setCategoryId(c.id); }}
                        style={{
                          padding: '4px 10px', borderRadius: 999,
                          fontSize: 12, fontWeight: 500,
                          ...catChipStyle(c, active, 'var(--surface-sunken)'),
                          display: 'inline-flex', alignItems: 'center', gap: 4,
                        }}
                      >
                        <span>{c.icon || '•'}</span>
                        <span>{c.name}</span>
                      </button>
                    );
                  })}
                </div>
              )}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {categories.map(function (c) {
                  const active = categoryId === c.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={function () { setCategoryId(active ? '' : c.id); }}
                      style={{
                        padding: '4px 10px', borderRadius: 999,
                        fontSize: 12, fontWeight: 500,
                        ...catChipStyle(c, active, 'transparent'),
                        display: 'inline-flex', alignItems: 'center', gap: 4,
                      }}
                    >
                      <span>{c.icon || '•'}</span>
                      <span>{c.name}</span>
                    </button>
                  );
                })}
                {categories.length === 0 && (
                  <span style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>
                    No categories yet — add some in Settings.
                  </span>
                )}
              </div>
              {editId && categoryId && similarCount > 0 && (
                <label style={{
                  display: 'flex', alignItems: 'center', gap: 10, marginTop: 10,
                  padding: '10px 12px', borderRadius: 'var(--r-btn)',
                  background: 'var(--accent-soft)', color: 'var(--accent-ink)',
                  fontSize: 13, fontWeight: 500, cursor: 'pointer',
                }}>
                  <input
                    type="checkbox"
                    checked={applySimilar}
                    onChange={function (e) { setApplySimilar(e.target.checked); }}
                    style={{ accentColor: 'var(--accent)', width: 14, height: 14 }}
                  />
                  Also apply this category to {similarCount} other
                  transaction{similarCount === 1 ? '' : 's'} from the same seller
                </label>
              )}
            </div>

            {/* Tags */}
            <div>
              <Label>Tags</Label>
              <div style={{
                display: 'flex', flexWrap: 'wrap', gap: 6,
                padding: '6px 8px', minHeight: 36,
                border: '1px solid var(--border)', borderRadius: 'var(--r-input)',
                background: 'var(--surface)',
              }}>
                {tags.map(function (t) {
                  return (
                    <span key={t} style={{
                      padding: '2px 8px', borderRadius: 999,
                      fontSize: 12, fontWeight: 500,
                      background: 'var(--surface-sunken)',
                      color: 'var(--text-secondary)',
                      border: '1px solid var(--border)',
                      display: 'inline-flex', alignItems: 'center', gap: 4,
                    }}>
                      #{t}
                      <button
                        type="button"
                        onClick={function () { setTags(function (xs) { return xs.filter(function (x) { return x !== t; }); }); }}
                        style={{
                          color: 'var(--text-tertiary)', fontSize: 13,
                          padding: 0, background: 'transparent',
                        }}
                        aria-label={'Remove tag ' + t}
                      ><Icon name="x" size={12} /></button>
                    </span>
                  );
                })}
                <input
                  placeholder={tags.length === 0 ? 'Add tag and press Enter' : ''}
                  value={tagDraft}
                  onChange={function (e) { setTagDraft(e.target.value); }}
                  onKeyDown={function (e) {
                    if (e.key === 'Enter' || e.key === ',') {
                      e.preventDefault();
                      const t = tagDraft.trim().replace(/^#/, '');
                      if (t && tags.indexOf(t) < 0) setTags(tags.concat([t]));
                      setTagDraft('');
                    } else if (e.key === 'Backspace' && !tagDraft && tags.length) {
                      setTags(tags.slice(0, -1));
                    }
                  }}
                  style={{
                    flex: 1, minWidth: 80,
                    background: 'transparent', border: 'none', outline: 'none',
                    fontSize: 13, color: 'var(--text-primary)',
                  }}
                />
              </div>
            </div>

            {/* Description */}
            <div>
              <Label>Description (optional)</Label>
              <textarea
                className="fc-input"
                rows={2}
                value={description}
                onChange={function (e) { setDescription(e.target.value); }}
                placeholder="Anything you'll want to remember later"
                style={{ height: 'auto', padding: 10, resize: 'vertical', minHeight: 56 }}
              />
            </div>

            {/* Toggles row */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <Toggle
                checked={isTransfer}
                onChange={setIsTransfer}
                label="Mark as transfer"
                hint="Move money between two of your accounts."
              />
              {isTransfer && (
                <div style={{ paddingLeft: 32 }}>
                  <Label>Transfer to</Label>
                  <select
                    className="fc-input"
                    value={transferToAccountId}
                    onChange={function (e) { setTransferToAccountId(e.target.value); }}
                  >
                    <option value="">Pick destination account</option>
                    {accounts.filter(function (a) { return a.id !== accountId; }).map(function (a) {
                      return (
                        <option key={a.id} value={a.id}>
                          {a.name} · {a.currency}
                        </option>
                      );
                    })}
                  </select>
                </div>
              )}

              <Toggle
                checked={isRecurring}
                onChange={setIsRecurring}
                label="Mark as recurring"
                hint="Add a rule that repeats this on a schedule."
              />
              {isRecurring && (
                <div style={{ paddingLeft: 32 }}>
                  <Label>Frequency</Label>
                  <window.FC.Segmented
                    label="Frequency"
                    value={recurringFreq}
                    onChange={setRecurringFreq}
                    options={['daily', 'weekly', 'monthly', 'yearly'].map(function (f) {
                      return { value: f, label: f[0].toUpperCase() + f.slice(1) };
                    })}
                  />
                </div>
              )}
            </div>

            {error && (
              <div style={{
                padding: '8px 12px', borderRadius: 'var(--r-sm)',
                background: 'var(--negative-soft)', color: 'var(--negative-ink)',
                fontSize: 12, fontWeight: 500,
                display: 'flex', alignItems: 'center', gap: 8,
              }}>
                <Icon name="alert" size={14} />
                <span>{error}</span>
              </div>
            )}
          </div>

          {/* Footer actions */}
          <div style={{
            padding: '14px 20px',
            borderTop: '1px solid var(--border)',
            background: 'var(--surface)',
            display: 'flex', alignItems: 'center', gap: 8,
          }}>
            {editId && (
              <button
                type="button"
                onClick={handleDelete}
                className="fc-btn fc-btn-ghost"
                style={{ height: 36, color: 'var(--negative-ink)', paddingLeft: 10 }}
              >
                <Icon name="trash" size={14} />
                Delete
              </button>
            )}
            <span style={{ flex: 1, fontSize: 11, color: 'var(--text-tertiary)' }}>
              Esc to cancel
            </span>
            <button
              type="button"
              onClick={close}
              className="fc-btn fc-btn-secondary"
              style={{ height: 36 }}
            >Cancel</button>
            <button
              type="submit"
              className="fc-btn fc-btn-primary"
              disabled={saving}
              aria-busy={saving || undefined}
              style={{ height: 36 }}
            >
              {editId ? 'Save changes' : 'Add transaction'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

// ──────────────────────────────────────────────────────────
// Internal helpers (not exported)

// A category chip: idle in the given background, selected in the category's
// own colour (soft wash + ink), the accent only when a category has none.
function catChipStyle(c, active, idleBg) {
  const hex = c && /^#[0-9a-fA-F]{6}$/.test(c.color || '') ? c.color : null;
  if (!active) return { border: '1px solid var(--border)', background: idleBg, color: 'var(--text-secondary)' };
  return hex
    ? { border: '1px solid ' + hex + '66', background: hex + '2E', color: hex }
    : { border: '1px solid transparent', background: 'var(--accent-soft)', color: 'var(--accent-ink)' };
}

function Label(props) {
  return (
    <label className="fc-eyebrow" style={{ display: 'block', marginBottom: 6 }}>{props.children}</label>
  );
}

// A checkbox with a label and hint (handoff: Transfer / Repeats are checkboxes).
// The whole label is the hit target, so clicking the text toggles it too.
function Toggle(props) {
  const on = !!props.checked;
  return (
    <label style={{
      display: 'flex', alignItems: 'flex-start', gap: 10,
      cursor: 'pointer',
    }}>
      <input
        type="checkbox"
        checked={on}
        onChange={function (e) { props.onChange(e.target.checked); }}
        style={{ accentColor: 'var(--accent)', width: 16, height: 16, marginTop: 2, flex: 'none' }}
      />
      <span style={{ display: 'flex', flexDirection: 'column' }}>
        <span style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-primary)' }}>{props.label}</span>
        {props.hint && (
          <span style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>{props.hint}</span>
        )}
      </span>
    </label>
  );
}

function todayIso() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return y + '-' + m + '-' + day;
}

function resolveAccountId(accts, tx) {
  if (!tx) return '';
  if (tx.accountId) {
    const byId = accts.find(function (a) { return a.id === tx.accountId; });
    if (byId) return byId.id;
  }
  if (tx.account) {
    const byName = accts.find(function (a) { return a.name === tx.account; });
    if (byName) return byName.id;
  }
  return '';   // never guess an account for an existing transaction
}

function resolveCardId(cards, tx) {
  if (!tx) return '';
  if (tx.cardId) {
    const byId = cards.find(function (c) { return c.id === tx.cardId; });
    if (byId) return byId.id;
  }
  if (tx.card) {
    // tx.card in legacy shape is a string like "Visa •• 4421"
    const byName = cards.find(function (c) {
      const display = c.name + (c.last4 ? ' •• ' + c.last4 : '');
      return display === tx.card || c.name === tx.card;
    });
    if (byName) return byName.id;
  }
  return '';
}

function resolveTransferToAccountId(accts, txs, tx) {
  if (!tx || !tx.transferPairId) return '';
  const mate = (txs || []).find(function (t) {
    return t.transferPairId === tx.transferPairId && t.id !== tx.id;
  });
  return resolveAccountId(accts, mate);
}

function parseManualAmount(raw) {
  const s = String(raw == null ? '' : raw).trim().replace(',', '.');
  if (!/^\d+(?:\.\d+)?$/.test(s)) return NaN;
  return Number(s);
}

function isValidIsoDate(raw) {
  const s = String(raw || '').trim();
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return false;
  const y = Number(m[1]), mo = Number(m[2]), day = Number(m[3]);
  const d = new Date(y, mo - 1, day);
  return d.getFullYear() === y && d.getMonth() === mo - 1 && d.getDate() === day;
}
