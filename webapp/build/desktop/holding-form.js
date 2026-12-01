// Generated from webapp/desktop/holding-form.jsx by tests/scripts/build-jsx.mjs. Edit the .jsx, then run `npm run build:jsx` in tests/.
// HoldingFormModal — create / edit a single holding.
// Listens for `fc:edit-holding` (detail = holding object or null/undefined for new).
// Per master-spec §18.10 + §9 Holding schema.
//
// Exposes window.FC.HoldingFormModal for mounting in page.js.

(function () {
  const COMMON_CURRENCIES = ['EUR', 'USD', 'GBP', 'CHF', 'JPY'];
  function FormField({
    label,
    hint,
    children
  }) {
    return /*#__PURE__*/React.createElement("label", {
      style: {
        display: 'flex',
        flexDirection: 'column',
        gap: 6
      }
    }, /*#__PURE__*/React.createElement("span", {
      className: "fc-eyebrow"
    }, label), children, hint && /*#__PURE__*/React.createElement("span", {
      style: {
        fontSize: 11,
        color: 'var(--text-tertiary)'
      }
    }, hint));
  }
  window.FC.HoldingFormModal = function HoldingFormModal() {
    const [open, setOpen] = React.useState(false);
    const [editing, setEditing] = React.useState(null); // null = new
    const [form, setForm] = React.useState(blankForm());
    // One write per open: a double click runs save() twice before the
    // closed modal re-renders.
    const savedRef = React.useRef(false);
    function blankForm() {
      return {
        ticker: '',
        name: '',
        currency: 'EUR',
        quantity: '',
        avgCost: '',
        price: '',
        accountId: ''
      };
    }
    React.useEffect(function () {
      function handler(e) {
        const h = e && e.detail || null;
        if (h) {
          setEditing(h);
          setForm({
            ticker: h.ticker || '',
            name: h.name || '',
            currency: h.currency || 'EUR',
            quantity: h.qty != null ? h.qty : h.quantity != null ? h.quantity : '',
            avgCost: h.avgCost != null ? h.avgCost : h.basis != null ? h.basis : '',
            price: h.price != null ? h.price : '',
            accountId: h.accountId || ''
          });
        } else {
          setEditing(null);
          setForm(blankForm());
        }
        savedRef.current = false;
        setOpen(true);
      }
      window.addEventListener('fc:edit-holding', handler);
      return function () {
        window.removeEventListener('fc:edit-holding', handler);
      };
    }, []);

    // Raw materials come with a checked-in spot (market.js). Typing XAU, GOLD,
    // BRENT... fills the price, currency and name once, and only into fields
    // the user has left empty - never over something they typed.
    const spot = window.FCMarket && window.FCMarket.commodity ? window.FCMarket.commodity(form.ticker) : null;
    React.useEffect(function () {
      if (!spot || !open) return;
      setForm(f => {
        const next = Object.assign({}, f);
        if (f.price === '' || f.price == null) next.price = spot.price;
        if (!f.name) next.name = spot.name;
        if (!editing) next.currency = spot.currency;
        return next;
      });
    }, [spot && spot.ticker, open]);
    if (!open) return null;
    const FCStore = window.FCStore;
    const accounts = FCStore ? FCStore.list('accounts') : [];
    function close() {
      setOpen(false);
      setEditing(null);
    }
    function patch(p) {
      setForm(f => Object.assign({}, f, p));
    }
    function save() {
      const ticker = (form.ticker || '').trim().toUpperCase();
      if (!ticker) return;
      const qty = parseFloat(form.quantity);
      const avg = parseFloat(form.avgCost);
      if (!isFinite(qty) || qty <= 0) {
        alert('Enter a positive quantity.');
        return;
      }
      if (!isFinite(avg) || avg < 0) {
        alert('Enter a valid average cost.');
        return;
      }
      if (savedRef.current) return;
      savedRef.current = true;
      const priceIn = parseFloat(form.price);
      const payload = {
        ticker,
        name: (form.name || '').trim() || ticker,
        currency: form.currency || 'EUR',
        qty,
        quantity: qty,
        avgCost: avg,
        basis: avg,
        // No price entered means "worth what I paid" - the same 0 P/L the
        // screen already assumed, now written down instead of implied.
        price: isFinite(priceIn) && priceIn >= 0 ? priceIn : avg,
        priceAsOf: spot && isFinite(priceIn) && priceIn === spot.price ? spot.date : undefined,
        accountId: form.accountId || null
      };
      if (FCStore) {
        if (editing && editing.id) {
          FCStore.update('holdings', editing.id, payload);
        } else if (editing && editing.ticker) {
          // Legacy seed holding with no id — match by ticker, replace in place
          // and assign a fresh id so future edits/deletes use the fast path.
          const list = FCStore.list('holdings');
          const idx = Number.isInteger(editing._legacyIndex) ? editing._legacyIndex : list.findIndex(h => h.ticker === editing.ticker);
          if (idx >= 0) {
            const newId = list[idx].id || 'h_' + Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4);
            list[idx] = Object.assign({}, list[idx], payload, {
              id: newId
            });
            FCStore.set('holdings', list);
          } else {
            FCStore.create('holdings', payload);
          }
        } else {
          FCStore.create('holdings', payload);
        }
        // Notify any screens to refresh
        window.dispatchEvent(new CustomEvent('fc:holdings-changed', {
          detail: {
            message: editing ? 'Holding updated' : 'Holding added'
          }
        }));
      }
      close();
    }
    function destroy() {
      if (!editing || !FCStore) return close();
      if (savedRef.current) return;
      if (!window.confirm('Remove this holding? This does not delete linked transactions.')) return;
      savedRef.current = true;
      if (editing.id) {
        FCStore.remove('holdings', editing.id);
      } else if (editing.ticker) {
        // Legacy seed holding without an id — remove only the selected row.
        const list = FCStore.list('holdings');
        const idx = Number.isInteger(editing._legacyIndex) ? editing._legacyIndex : list.findIndex(h => h.ticker === editing.ticker);
        if (idx >= 0) {
          list.splice(idx, 1);
          FCStore.set('holdings', list);
        }
      } else {
        return close();
      }
      window.dispatchEvent(new CustomEvent('fc:holdings-changed', {
        detail: {
          message: 'Holding removed'
        }
      }));
      close();
    }
    return /*#__PURE__*/React.createElement("div", {
      onClick: close,
      style: {
        position: 'fixed',
        inset: 0,
        zIndex: 100,
        background: 'var(--scrim)',
        backdropFilter: 'blur(4px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 24
      }
    }, /*#__PURE__*/React.createElement("div", {
      onClick: e => e.stopPropagation(),
      className: "fc-card",
      style: {
        width: '100%',
        maxWidth: 520,
        padding: 24,
        display: 'flex',
        flexDirection: 'column',
        gap: 18,
        boxShadow: 'var(--shadow-modal)'
      }
    }, /*#__PURE__*/React.createElement("div", {
      style: {
        display: 'flex',
        alignItems: 'flex-start',
        gap: 12
      }
    }, /*#__PURE__*/React.createElement("div", {
      style: {
        flex: 1
      }
    }, /*#__PURE__*/React.createElement("h2", {
      style: {
        margin: 0,
        fontSize: 20,
        fontWeight: 600,
        letterSpacing: '-0.01em'
      }
    }, editing ? 'Edit holding' : 'Add holding'), /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: 12,
        color: 'var(--text-secondary)',
        marginTop: 4
      }
    }, editing ? 'Update ticker, quantity, or cost basis.' : 'Track a stock, ETF, or crypto position.')), /*#__PURE__*/React.createElement("button", {
      onClick: close,
      "aria-label": "Close",
      style: {
        width: 28,
        height: 28,
        borderRadius: 'var(--r-sm)',
        border: 'none',
        cursor: 'pointer',
        background: 'var(--surface-sunken)',
        color: 'var(--text-secondary)',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 0
      }
    }, /*#__PURE__*/React.createElement(window.FC.Icon, {
      name: "x",
      size: 16
    }))), /*#__PURE__*/React.createElement("div", {
      style: {
        display: 'grid',
        gridTemplateColumns: '1fr 1fr',
        gap: 14
      }
    }, /*#__PURE__*/React.createElement(FormField, {
      label: "Ticker",
      hint: "e.g. VWCE.DE, CSPX, BTC"
    }, /*#__PURE__*/React.createElement("input", {
      value: form.ticker,
      onChange: e => patch({
        ticker: e.target.value
      }),
      placeholder: "VWCE",
      className: "fc-input",
      style: {
        height: 36,
        fontFamily: 'var(--font-mono)'
      },
      autoFocus: true
    })), /*#__PURE__*/React.createElement(FormField, {
      label: "Currency"
    }, /*#__PURE__*/React.createElement("select", {
      value: form.currency,
      onChange: e => patch({
        currency: e.target.value
      }),
      className: "fc-input",
      style: {
        height: 36
      }
    }, COMMON_CURRENCIES.map(c => /*#__PURE__*/React.createElement("option", {
      key: c,
      value: c
    }, c)))), /*#__PURE__*/React.createElement("div", {
      style: {
        gridColumn: '1 / -1'
      }
    }, /*#__PURE__*/React.createElement(FormField, {
      label: "Name"
    }, /*#__PURE__*/React.createElement("input", {
      value: form.name,
      onChange: e => patch({
        name: e.target.value
      }),
      placeholder: "Vanguard FTSE All-World",
      className: "fc-input",
      style: {
        height: 36
      }
    }))), /*#__PURE__*/React.createElement(FormField, {
      label: "Quantity"
    }, /*#__PURE__*/React.createElement("input", {
      type: "number",
      step: "any",
      value: form.quantity,
      onChange: e => patch({
        quantity: e.target.value
      }),
      placeholder: "0",
      className: "fc-input tabular",
      style: {
        height: 36
      }
    })), /*#__PURE__*/React.createElement(FormField, {
      label: "Avg cost (per unit)"
    }, /*#__PURE__*/React.createElement("input", {
      type: "number",
      step: "any",
      value: form.avgCost,
      onChange: e => patch({
        avgCost: e.target.value
      }),
      placeholder: "0.00",
      className: "fc-input tabular",
      style: {
        height: 36
      }
    })), /*#__PURE__*/React.createElement("div", {
      style: {
        gridColumn: '1 / -1'
      }
    }, /*#__PURE__*/React.createElement(FormField, {
      label: "Current price (per unit)",
      hint: spot ? spot.name + ' spot ' + spot.price.toLocaleString() + ' ' + spot.currency + '/' + spot.unit + ' as of ' + spot.date + ' (' + spot.source + ').' : 'Leave blank to value it at cost. Finch has no price feed; this is what you last saw.'
    }, /*#__PURE__*/React.createElement("input", {
      type: "number",
      step: "any",
      "aria-label": "Current price per unit",
      value: form.price,
      onChange: e => patch({
        price: e.target.value
      }),
      placeholder: "0.00",
      className: "fc-input tabular",
      style: {
        height: 36
      }
    }))), /*#__PURE__*/React.createElement("div", {
      style: {
        gridColumn: '1 / -1'
      }
    }, /*#__PURE__*/React.createElement(FormField, {
      label: "Linked account",
      hint: "Optional \u2014 the brokerage account this holding lives in."
    }, /*#__PURE__*/React.createElement("select", {
      value: form.accountId,
      onChange: e => patch({
        accountId: e.target.value
      }),
      className: "fc-input",
      style: {
        height: 36
      }
    }, /*#__PURE__*/React.createElement("option", {
      value: ""
    }, "\u2014 None \u2014"), accounts.map(a => /*#__PURE__*/React.createElement("option", {
      key: a.id,
      value: a.id
    }, a.name, " (", a.currency, ")")))))), /*#__PURE__*/React.createElement("div", {
      style: {
        display: 'flex',
        gap: 8,
        marginTop: 4
      }
    }, editing && /*#__PURE__*/React.createElement("button", {
      onClick: destroy,
      className: "fc-btn fc-btn-ghost",
      style: {
        height: 36,
        color: 'var(--negative-ink)'
      }
    }, "Delete"), /*#__PURE__*/React.createElement("div", {
      style: {
        flex: 1
      }
    }), /*#__PURE__*/React.createElement("button", {
      onClick: close,
      className: "fc-btn fc-btn-secondary",
      style: {
        height: 36
      }
    }, "Cancel"), /*#__PURE__*/React.createElement("button", {
      onClick: save,
      className: "fc-btn fc-btn-primary",
      style: {
        height: 36
      },
      disabled: !(form.ticker || '').trim()
    }, editing ? 'Save changes' : 'Save holding'))));
  };
})();
