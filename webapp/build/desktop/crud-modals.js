// Generated from webapp/desktop/crud-modals.jsx by tests/scripts/build-jsx.mjs. Edit the .jsx, then run `npm run build:jsx` in tests/.
// CRUD modals — Account / Card / Goal / Budget / Recurring.
// Each modal listens for `fc:edit-<table>` (CustomEvent with optional { id }).
// On save it dispatches `fc:<table>-saved` so screens can refresh.
//
// Visual language matches Settings: surface-raised, --r-modal radius, 480px wide.

(function () {
  const R = React;
  const FC = window.FC || (window.FC = {});

  // ───── helpers ──────────────────────────────────────────────

  function activeCurrencies() {
    const p = window.FCAuth && window.FCAuth.currentProfile();
    const list = p && p.activeCurrencies && p.activeCurrencies.length ? p.activeCurrencies : ['EUR', 'USD', 'GBP'];
    return list.slice();
  }

  // Local calendar day: toISOString() is UTC and is yesterday before 02:00 in Paris.
  function todayIso() {
    return window.FCStore && window.FCStore.ymdLocal ? window.FCStore.ymdLocal(new Date()) : new Date().toISOString().slice(0, 10);
  }
  function thisMonth() {
    return todayIso().slice(0, 7);
  }
  function useEditEvent(eventName) {
    const [open, setOpen] = R.useState(false);
    const [editId, setEditId] = R.useState(null);
    // One write per open. Two clicks in the same frame both run save() before
    // React re-renders the closed modal, so the guard is a ref, not state.
    const busyRef = R.useRef(false);
    const [busy, setBusy] = R.useState(false);
    R.useEffect(function () {
      function onOpen(e) {
        const detail = e && e.detail || {};
        busyRef.current = false;
        setBusy(false);
        setEditId(detail.id || null);
        setOpen(true);
      }
      window.addEventListener(eventName, onOpen);
      return function () {
        window.removeEventListener(eventName, onOpen);
      };
    }, [eventName]);
    R.useEffect(function () {
      if (!open) return;
      function onKey(e) {
        if (e.key === 'Escape') setOpen(false);
      }
      window.addEventListener('keydown', onKey);
      return function () {
        window.removeEventListener('keydown', onKey);
      };
    }, [open]);
    return {
      open,
      editId,
      busy,
      close: function () {
        setOpen(false);
      },
      // Call once validation passed, with the writes: they run once per open.
      // If the store refuses one, the form is handed back for another try.
      write: function (writes) {
        if (busyRef.current) return;
        busyRef.current = true;
        setBusy(true);
        try {
          writes();
        } catch (e) {
          busyRef.current = false;
          setBusy(false);
          window.dispatchEvent(new CustomEvent('fc:toast', {
            detail: {
              message: window.FC.SAVE_FAILED
            }
          }));
        }
      }
    };
  }

  // The toast says what happened; the event name and detail stay as before.
  function dispatchSaved(table, message) {
    window.dispatchEvent(new CustomEvent('fc:' + table + '-saved', {
      detail: {
        message: message
      }
    }));
  }

  // ───── shared UI primitives ─────────────────────────────────

  function Modal({
    open,
    onClose,
    title,
    subtitle,
    children
  }) {
    if (!open) return null;
    return /*#__PURE__*/React.createElement("div", {
      onMouseDown: function (e) {
        if (e.target === e.currentTarget) onClose();
      },
      style: {
        position: 'fixed',
        inset: 0,
        zIndex: 200,
        background: 'var(--scrim)',
        backdropFilter: 'blur(4px)',
        display: 'flex',
        alignItems: 'flex-start',
        justifyContent: 'center',
        padding: '8vh 16px'
      }
    }, /*#__PURE__*/React.createElement("div", {
      role: "dialog",
      "aria-modal": "true",
      "aria-label": title,
      style: {
        width: '100%',
        maxWidth: 480,
        background: 'var(--surface-raised)',
        border: '1px solid var(--border)',
        borderRadius: 'var(--r-modal)',
        boxShadow: 'var(--shadow-modal)',
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column'
      }
    }, /*#__PURE__*/React.createElement("div", {
      style: {
        padding: '20px 24px 8px'
      }
    }, /*#__PURE__*/React.createElement("h2", {
      style: {
        margin: 0,
        fontSize: 18,
        fontWeight: 600,
        fontFamily: 'var(--font-display)',
        letterSpacing: '-0.01em'
      }
    }, title), subtitle && /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: 13,
        color: 'var(--text-secondary)',
        marginTop: 4
      }
    }, subtitle)), /*#__PURE__*/React.createElement("div", {
      style: {
        padding: '12px 24px 20px',
        display: 'flex',
        flexDirection: 'column',
        gap: 12
      }
    }, children)));
  }
  function Field({
    label,
    hint,
    children
  }) {
    return /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("label", {
      className: "fc-eyebrow",
      style: {
        display: 'block',
        marginBottom: 6
      }
    }, label), children, hint && /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: 12,
        color: 'var(--text-tertiary)',
        marginTop: 4
      }
    }, hint));
  }
  function Row({
    children
  }) {
    return /*#__PURE__*/React.createElement("div", {
      style: {
        display: 'grid',
        gridTemplateColumns: '1fr 1fr',
        gap: 10
      }
    }, children);
  }
  function Footer({
    onCancel,
    onSave,
    onDelete,
    saveLabel,
    busy
  }) {
    return /*#__PURE__*/React.createElement("div", {
      style: {
        display: 'flex',
        alignItems: 'center',
        gap: 8,
        marginTop: 4
      }
    }, onDelete && /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "fc-btn fc-btn-ghost",
      onClick: onDelete,
      style: {
        color: 'var(--negative-ink)'
      },
      disabled: busy
    }, "Delete"), /*#__PURE__*/React.createElement("div", {
      style: {
        flex: 1
      }
    }), /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "fc-btn fc-btn-secondary",
      onClick: onCancel
    }, "Cancel"), /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "fc-btn fc-btn-primary",
      onClick: onSave,
      disabled: busy,
      "aria-busy": busy || undefined
    }, saveLabel || 'Save'));
  }
  function Chip({
    label,
    on,
    onClick
  }) {
    return /*#__PURE__*/React.createElement("button", {
      type: "button",
      onClick: onClick,
      "aria-pressed": !!on,
      style: {
        height: 30,
        padding: '0 12px',
        borderRadius: 999,
        border: '1px solid ' + (on ? 'var(--accent)' : 'var(--border)'),
        background: on ? 'var(--accent-tint)' : 'var(--surface-sunken)',
        color: on ? 'var(--accent-ink)' : 'var(--text-primary)',
        fontSize: 12,
        fontWeight: 600,
        cursor: 'pointer'
      }
    }, label);
  }
  function Toggle({
    on,
    onChange,
    label
  }) {
    return /*#__PURE__*/React.createElement("button", {
      type: "button",
      "aria-pressed": !!on,
      "aria-label": label,
      onClick: function () {
        onChange(!on);
      },
      style: {
        width: 38,
        height: 22,
        borderRadius: 999,
        background: on ? 'var(--accent)' : 'var(--border-strong)',
        position: 'relative',
        border: 'none',
        cursor: 'pointer',
        padding: 0
      }
    }, /*#__PURE__*/React.createElement("span", {
      style: {
        position: 'absolute',
        top: 3,
        left: on ? 19 : 3,
        width: 16,
        height: 16,
        borderRadius: 8,
        background: 'var(--surface)',
        transition: 'left 150ms var(--ease)'
      }
    }));
  }
  function ToggleField({
    label,
    hint,
    on,
    onChange
  }) {
    return /*#__PURE__*/React.createElement("div", {
      style: {
        display: 'flex',
        alignItems: 'center',
        gap: 12
      }
    }, /*#__PURE__*/React.createElement(Toggle, {
      on: on,
      onChange: onChange,
      label: label
    }), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: 13,
        fontWeight: 500
      }
    }, label), hint && /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: 12,
        color: 'var(--text-tertiary)'
      }
    }, hint)));
  }

  // ───── 1. Account ───────────────────────────────────────────

  FC.AccountFormModal = function AccountFormModal() {
    const ev = useEditEvent('fc:edit-account');
    const isEdit = !!ev.editId;
    const currencies = activeCurrencies();
    const empty = function () {
      return {
        name: '',
        type: 'checking',
        currency: currencies[0] || 'EUR',
        openingBalance: '',
        openingDate: todayIso(),
        archived: false
      };
    };
    const [form, setForm] = R.useState(empty);
    const [err, setErr] = R.useState('');
    R.useEffect(function () {
      if (!ev.open) {
        setErr('');
        return;
      }
      if (ev.editId) {
        const row = window.FCStore.get('accounts', ev.editId);
        if (row) {
          setForm({
            name: row.name || '',
            type: row.type || 'checking',
            currency: row.currency || currencies[0] || 'EUR',
            openingBalance: row.openingBalance != null ? String(row.openingBalance) : '',
            openingDate: (row.openingDate || todayIso()).slice(0, 10),
            archived: !!row.archived
          });
        }
      } else {
        setForm(empty());
      }
    }, [ev.open, ev.editId]);
    function set(k, v) {
      setForm(function (f) {
        return Object.assign({}, f, {
          [k]: v
        });
      });
    }
    function save() {
      if (!form.name.trim()) {
        setErr('Name is required.');
        return;
      }
      const bal = parseFloat(form.openingBalance);
      if (isNaN(bal)) {
        setErr('Opening balance must be a number.');
        return;
      }
      const patch = {
        name: form.name.trim(),
        type: form.type,
        currency: form.currency,
        openingBalance: bal,
        openingDate: form.openingDate
      };
      ev.write(function () {
        if (isEdit) {
          // Currency is immutable post-create, never include it in update.
          delete patch.currency;
          patch.archived = !!form.archived;
          window.FCStore.update('accounts', ev.editId, patch);
        } else {
          patch.archived = false;
          patch.balance = bal; // mirror for legacy screen consumers
          window.FCStore.create('accounts', patch);
        }
        dispatchSaved('account', isEdit ? 'Account updated' : 'Account added');
        ev.close();
      });
    }
    function del() {
      if (!isEdit) return;
      if (!confirm('Delete this account? Linked transactions are kept.')) return;
      ev.write(function () {
        window.FCStore.remove('accounts', ev.editId);
        dispatchSaved('account', 'Account deleted');
        ev.close();
      });
    }
    const types = ['checking', 'savings', 'brokerage', 'cash', 'crypto'];
    return /*#__PURE__*/React.createElement(Modal, {
      open: ev.open,
      onClose: ev.close,
      title: isEdit ? 'Edit account' : 'New account',
      subtitle: isEdit ? 'Currency is immutable after creation.' : 'Real-world money container.'
    }, /*#__PURE__*/React.createElement(Field, {
      label: "Name"
    }, /*#__PURE__*/React.createElement("input", {
      className: "fc-input",
      value: form.name,
      onChange: function (e) {
        set('name', e.target.value);
      },
      autoFocus: true
    })), /*#__PURE__*/React.createElement(Field, {
      label: "Type"
    }, /*#__PURE__*/React.createElement("div", {
      style: {
        display: 'flex',
        flexWrap: 'wrap',
        gap: 6
      }
    }, types.map(function (t) {
      return /*#__PURE__*/React.createElement(Chip, {
        key: t,
        label: t,
        on: form.type === t,
        onClick: function () {
          set('type', t);
        }
      });
    }))), /*#__PURE__*/React.createElement(Row, null, /*#__PURE__*/React.createElement(Field, {
      label: "Currency",
      hint: isEdit ? 'Immutable.' : null
    }, /*#__PURE__*/React.createElement("select", {
      className: "fc-input",
      value: form.currency,
      disabled: isEdit,
      onChange: function (e) {
        set('currency', e.target.value);
      }
    }, currencies.map(function (c) {
      return /*#__PURE__*/React.createElement("option", {
        key: c,
        value: c
      }, c);
    }))), /*#__PURE__*/React.createElement(Field, {
      label: "Opening date"
    }, /*#__PURE__*/React.createElement("input", {
      type: "date",
      className: "fc-input",
      value: form.openingDate,
      onChange: function (e) {
        set('openingDate', e.target.value);
      }
    }))), /*#__PURE__*/React.createElement(Field, {
      label: "Opening balance"
    }, /*#__PURE__*/React.createElement("input", {
      className: "fc-input tabular",
      inputMode: "decimal",
      value: form.openingBalance,
      onChange: function (e) {
        set('openingBalance', e.target.value);
      },
      placeholder: "0.00"
    })), isEdit && /*#__PURE__*/React.createElement(ToggleField, {
      label: "Archived",
      hint: "Hidden from lists; data retained.",
      on: form.archived,
      onChange: function (v) {
        set('archived', v);
      }
    }), err && /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: 12,
        color: 'var(--negative-ink)'
      }
    }, err), /*#__PURE__*/React.createElement(Footer, {
      onCancel: ev.close,
      onSave: save,
      onDelete: isEdit ? del : null,
      busy: ev.busy,
      saveLabel: isEdit ? 'Save' : 'Create account'
    }));
  };

  // ───── 2. Card ──────────────────────────────────────────────

  FC.CardFormModal = function CardFormModal() {
    const ev = useEditEvent('fc:edit-card');
    const isEdit = !!ev.editId;
    const [accounts, setAccounts] = R.useState(function () {
      return window.FCStore.list('accounts') || [];
    });
    const empty = function () {
      const a = window.FCStore.list('accounts') || [];
      return {
        accountId: a.length ? a[0].id : '',
        kind: 'debit',
        billingDay: '15',
        creditLimit: '',
        name: '',
        last4: ''
      };
    };
    const [form, setForm] = R.useState(empty);
    const [err, setErr] = R.useState('');
    R.useEffect(function () {
      if (!ev.open) {
        setErr('');
        return;
      }
      const fresh = window.FCStore.list('accounts') || [];
      setAccounts(fresh);
      if (ev.editId) {
        const row = window.FCStore.get('cards', ev.editId);
        if (row) {
          setForm({
            accountId: row.accountId || (fresh.length ? fresh[0].id : ''),
            kind: row.kind || 'debit',
            billingDay: row.billingDay != null ? String(row.billingDay) : '15',
            creditLimit: row.creditLimit != null ? String(row.creditLimit) : row.limit != null ? String(row.limit) : '',
            name: row.name || '',
            last4: row.last4 || ''
          });
        }
      } else {
        setForm(empty());
      }
    }, [ev.open, ev.editId]);
    function set(k, v) {
      setForm(function (f) {
        return Object.assign({}, f, {
          [k]: v
        });
      });
    }
    function save() {
      if (!form.accountId) {
        setErr('Pick a linked account.');
        return;
      }
      if (!form.name.trim()) {
        setErr('Card name is required.');
        return;
      }
      const acc = accounts.find(function (a) {
        return a.id === form.accountId;
      });
      const patch = {
        accountId: form.accountId,
        accountName: acc ? acc.name : '',
        kind: form.kind,
        name: form.name.trim(),
        last4: (form.last4 || '').replace(/\D/g, '').slice(-4)
      };
      if (form.kind === 'credit') {
        const day = parseInt(form.billingDay, 10);
        if (isNaN(day) || day < 1 || day > 31) {
          setErr('Billing day must be 1–31.');
          return;
        }
        const lim = parseFloat(form.creditLimit);
        if (isNaN(lim) || lim <= 0) {
          setErr('Credit limit is required for credit cards.');
          return;
        }
        patch.billingDay = day;
        patch.creditLimit = lim;
        patch.limit = lim;
      } else {
        patch.billingDay = null;
        patch.creditLimit = null;
      }
      ev.write(function () {
        if (isEdit) window.FCStore.update('cards', ev.editId, patch);else window.FCStore.create('cards', patch);
        dispatchSaved('card', isEdit ? 'Card updated' : 'Card added');
        ev.close();
      });
    }
    function del() {
      if (!isEdit) return;
      if (!confirm('Delete this card?')) return;
      ev.write(function () {
        window.FCStore.remove('cards', ev.editId);
        dispatchSaved('card', 'Card deleted');
        ev.close();
      });
    }
    return /*#__PURE__*/React.createElement(Modal, {
      open: ev.open,
      onClose: ev.close,
      title: isEdit ? 'Edit card' : 'New card',
      subtitle: "Payment instrument tied to an account."
    }, /*#__PURE__*/React.createElement(Field, {
      label: "Linked account"
    }, /*#__PURE__*/React.createElement("select", {
      className: "fc-input",
      value: form.accountId,
      onChange: function (e) {
        set('accountId', e.target.value);
      }
    }, accounts.length === 0 && /*#__PURE__*/React.createElement("option", {
      value: ""
    }, "(no accounts \u2014 create one first)"), accounts.map(function (a) {
      return /*#__PURE__*/React.createElement("option", {
        key: a.id,
        value: a.id
      }, a.name, " \xB7 ", a.currency);
    }))), /*#__PURE__*/React.createElement(Field, {
      label: "Kind"
    }, /*#__PURE__*/React.createElement("div", {
      style: {
        display: 'flex',
        gap: 6
      }
    }, /*#__PURE__*/React.createElement(Chip, {
      label: "Debit",
      on: form.kind === 'debit',
      onClick: function () {
        set('kind', 'debit');
      }
    }), /*#__PURE__*/React.createElement(Chip, {
      label: "Credit",
      on: form.kind === 'credit',
      onClick: function () {
        set('kind', 'credit');
      }
    }))), /*#__PURE__*/React.createElement(Row, null, /*#__PURE__*/React.createElement(Field, {
      label: "Card name"
    }, /*#__PURE__*/React.createElement("input", {
      className: "fc-input",
      value: form.name,
      onChange: function (e) {
        set('name', e.target.value);
      },
      placeholder: "Visa Premier"
    })), /*#__PURE__*/React.createElement(Field, {
      label: "Last 4"
    }, /*#__PURE__*/React.createElement("input", {
      className: "fc-input tabular",
      value: form.last4,
      maxLength: 4,
      inputMode: "numeric",
      onChange: function (e) {
        set('last4', e.target.value);
      },
      placeholder: "4421"
    }))), form.kind === 'credit' && /*#__PURE__*/React.createElement(Row, null, /*#__PURE__*/React.createElement(Field, {
      label: "Billing day",
      hint: "Day of month (1\u201331)"
    }, /*#__PURE__*/React.createElement("input", {
      className: "fc-input tabular",
      inputMode: "numeric",
      value: form.billingDay,
      onChange: function (e) {
        set('billingDay', e.target.value);
      }
    })), /*#__PURE__*/React.createElement(Field, {
      label: "Credit limit"
    }, /*#__PURE__*/React.createElement("input", {
      className: "fc-input tabular",
      inputMode: "decimal",
      value: form.creditLimit,
      onChange: function (e) {
        set('creditLimit', e.target.value);
      },
      placeholder: "4000"
    }))), err && /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: 12,
        color: 'var(--negative-ink)'
      }
    }, err), /*#__PURE__*/React.createElement(Footer, {
      onCancel: ev.close,
      onSave: save,
      onDelete: isEdit ? del : null,
      busy: ev.busy,
      saveLabel: isEdit ? 'Save' : 'Create card'
    }));
  };

  // ───── 3. Goal ──────────────────────────────────────────────

  FC.GoalFormModal = function GoalFormModal() {
    const ev = useEditEvent('fc:edit-goal');
    const isEdit = !!ev.editId;
    const currencies = activeCurrencies();
    const [accounts, setAccounts] = R.useState(function () {
      return window.FCStore.list('accounts') || [];
    });
    const [categories, setCategories] = R.useState(function () {
      return window.FCStore.list('categories') || [];
    });
    R.useEffect(function () {
      if (!ev.open) return;
      setAccounts(window.FCStore.list('accounts') || []);
      setCategories(window.FCStore.list('categories') || []);
    }, [ev.open]);
    const empty = function () {
      return {
        title: '',
        type: 'save',
        target: '',
        currency: currencies[0] || 'EUR',
        deadline: '',
        linkedAccountId: '',
        linkedCategoryId: '',
        contribMonthly: ''
      };
    };
    const [form, setForm] = R.useState(empty);
    const [err, setErr] = R.useState('');
    R.useEffect(function () {
      if (!ev.open) {
        setErr('');
        return;
      }
      if (ev.editId) {
        const row = window.FCStore.get('goals', ev.editId);
        if (row) {
          setForm({
            title: row.title || '',
            type: row.type || 'save',
            target: row.target != null ? String(row.target) : '',
            currency: row.currency || currencies[0] || 'EUR',
            deadline: (row.deadline || '').slice(0, 10),
            linkedAccountId: row.linkedAccountId || '',
            linkedCategoryId: row.linkedCategoryId || '',
            contribMonthly: row.contribMonthly != null ? String(row.contribMonthly) : ''
          });
        }
      } else {
        setForm(empty());
      }
    }, [ev.open, ev.editId]);
    function set(k, v) {
      setForm(function (f) {
        return Object.assign({}, f, {
          [k]: v
        });
      });
    }
    function save() {
      if (!form.title.trim()) {
        setErr('Title is required.');
        return;
      }
      const tgt = parseFloat(form.target);
      if (isNaN(tgt) || tgt <= 0) {
        setErr('Target must be a positive number.');
        return;
      }
      if (!form.deadline) {
        setErr('Deadline is required.');
        return;
      }
      const contrib = form.contribMonthly === '' ? 0 : parseFloat(form.contribMonthly);
      if (isNaN(contrib) || contrib < 0) {
        setErr('Monthly contribution must be a number.');
        return;
      }
      const patch = {
        title: form.title.trim(),
        type: form.type,
        target: tgt,
        currency: form.currency,
        deadline: form.deadline,
        linkedAccountId: form.linkedAccountId || null,
        linkedCategoryId: form.linkedCategoryId || null,
        contribMonthly: contrib
      };
      ev.write(function () {
        if (isEdit) {
          window.FCStore.update('goals', ev.editId, patch);
        } else {
          patch.current = 0;
          patch.status = 'on-track';
          patch.icon = '🎯';
          window.FCStore.create('goals', patch);
        }
        dispatchSaved('goal', isEdit ? 'Goal updated' : 'Goal added');
        ev.close();
      });
    }
    function del() {
      if (!isEdit) return;
      if (!confirm('Delete this goal?')) return;
      ev.write(function () {
        window.FCStore.remove('goals', ev.editId);
        dispatchSaved('goal', 'Goal deleted');
        ev.close();
      });
    }
    const needsAccount = form.type === 'save' || form.type === 'pay-off';
    const needsCategory = form.type === 'cap-spend';
    const typeLabels = {
      save: 'Save by date',
      'pay-off': 'Pay off liability',
      'cap-spend': 'Cap spending',
      'net-worth': 'Reach net worth'
    };
    return /*#__PURE__*/React.createElement(Modal, {
      open: ev.open,
      onClose: ev.close,
      title: isEdit ? 'Edit goal' : 'New goal'
    }, /*#__PURE__*/React.createElement(Field, {
      label: "Title"
    }, /*#__PURE__*/React.createElement("input", {
      className: "fc-input",
      value: form.title,
      autoFocus: true,
      onChange: function (e) {
        set('title', e.target.value);
      },
      placeholder: "Tokyo trip"
    })), /*#__PURE__*/React.createElement(Field, {
      label: "Type"
    }, /*#__PURE__*/React.createElement("div", {
      style: {
        display: 'flex',
        flexWrap: 'wrap',
        gap: 6
      }
    }, Object.keys(typeLabels).map(function (t) {
      return /*#__PURE__*/React.createElement(Chip, {
        key: t,
        label: typeLabels[t],
        on: form.type === t,
        onClick: function () {
          set('type', t);
        }
      });
    }))), /*#__PURE__*/React.createElement(Row, null, /*#__PURE__*/React.createElement(Field, {
      label: "Target amount"
    }, /*#__PURE__*/React.createElement("input", {
      className: "fc-input tabular",
      inputMode: "decimal",
      value: form.target,
      onChange: function (e) {
        set('target', e.target.value);
      },
      placeholder: "4000"
    })), /*#__PURE__*/React.createElement(Field, {
      label: "Currency"
    }, /*#__PURE__*/React.createElement("select", {
      className: "fc-input",
      value: form.currency,
      onChange: function (e) {
        set('currency', e.target.value);
      }
    }, currencies.map(function (c) {
      return /*#__PURE__*/React.createElement("option", {
        key: c,
        value: c
      }, c);
    })))), /*#__PURE__*/React.createElement(Row, null, /*#__PURE__*/React.createElement(Field, {
      label: "Deadline"
    }, /*#__PURE__*/React.createElement("input", {
      type: "date",
      className: "fc-input",
      value: form.deadline,
      onChange: function (e) {
        set('deadline', e.target.value);
      }
    })), /*#__PURE__*/React.createElement(Field, {
      label: "Per month"
    }, /*#__PURE__*/React.createElement("input", {
      className: "fc-input tabular",
      inputMode: "decimal",
      value: form.contribMonthly,
      onChange: function (e) {
        set('contribMonthly', e.target.value);
      },
      placeholder: "250"
    }))), needsAccount && /*#__PURE__*/React.createElement(Field, {
      label: "Linked account",
      hint: "Where contributions land."
    }, /*#__PURE__*/React.createElement("select", {
      className: "fc-input",
      value: form.linkedAccountId,
      onChange: function (e) {
        set('linkedAccountId', e.target.value);
      }
    }, /*#__PURE__*/React.createElement("option", {
      value: ""
    }, "\u2014 none"), accounts.map(function (a) {
      return /*#__PURE__*/React.createElement("option", {
        key: a.id,
        value: a.id
      }, a.name);
    }))), needsCategory && /*#__PURE__*/React.createElement(Field, {
      label: "Linked category",
      hint: "Spending in this category counts."
    }, /*#__PURE__*/React.createElement("select", {
      className: "fc-input",
      value: form.linkedCategoryId,
      onChange: function (e) {
        set('linkedCategoryId', e.target.value);
      }
    }, /*#__PURE__*/React.createElement("option", {
      value: ""
    }, "\u2014 none"), categories.map(function (c) {
      return /*#__PURE__*/React.createElement("option", {
        key: c.id,
        value: c.id
      }, c.name);
    }))), err && /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: 12,
        color: 'var(--negative-ink)'
      }
    }, err), /*#__PURE__*/React.createElement(Footer, {
      onCancel: ev.close,
      onSave: save,
      onDelete: isEdit ? del : null,
      busy: ev.busy,
      saveLabel: isEdit ? 'Save' : 'Create goal'
    }));
  };

  // ───── 4. Budget ────────────────────────────────────────────

  FC.BudgetFormModal = function BudgetFormModal() {
    const ev = useEditEvent('fc:edit-budget');
    const isEdit = !!ev.editId;
    const currencies = activeCurrencies();
    const [categories, setCategories] = R.useState(function () {
      return window.FCStore.list('categories') || [];
    });
    R.useEffect(function () {
      if (ev.open) setCategories(window.FCStore.list('categories') || []);
    }, [ev.open]);
    const empty = function () {
      return {
        categoryId: categories.length ? categories[0].id : '',
        month: thisMonth(),
        amount: '',
        currency: currencies[0] || 'EUR',
        isHard: false,
        rollover: false
      };
    };
    const [form, setForm] = R.useState(empty);
    const [err, setErr] = R.useState('');
    R.useEffect(function () {
      if (!ev.open) {
        setErr('');
        return;
      }
      if (ev.editId) {
        const row = window.FCStore.get('budgets', ev.editId);
        if (row) {
          setForm({
            categoryId: row.categoryId || (categories.length ? categories[0].id : ''),
            month: (row.month || thisMonth()).slice(0, 7),
            amount: row.amount != null ? String(row.amount) : row.budget != null ? String(row.budget) : '',
            currency: row.currency || currencies[0] || 'EUR',
            isHard: !!(row.isHard || row.hard),
            rollover: !!row.rollover
          });
        }
      } else {
        setForm(empty());
      }
    }, [ev.open, ev.editId]);
    function set(k, v) {
      setForm(function (f) {
        return Object.assign({}, f, {
          [k]: v
        });
      });
    }
    function save() {
      if (!form.categoryId) {
        setErr('Pick a category.');
        return;
      }
      const amt = parseFloat(form.amount);
      if (isNaN(amt) || amt < 0) {
        setErr('Amount must be a non-negative number.');
        return;
      }
      const cat = categories.find(function (c) {
        return c.id === form.categoryId;
      });
      const patch = {
        categoryId: form.categoryId,
        month: form.month,
        amount: amt,
        currency: form.currency,
        isHard: form.isHard,
        rollover: form.rollover,
        // legacy mirrors for screens using old shape
        cat: cat ? cat.name : '',
        icon: cat ? cat.icon : '◯',
        budget: amt,
        spent: 0,
        hard: form.isHard
      };
      ev.write(function () {
        if (isEdit) window.FCStore.update('budgets', ev.editId, patch);else window.FCStore.create('budgets', patch);
        dispatchSaved('budget', isEdit ? 'Budget updated' : 'Budget added');
        ev.close();
      });
    }
    function del() {
      if (!isEdit) return;
      if (!confirm('Delete this budget envelope?')) return;
      ev.write(function () {
        window.FCStore.remove('budgets', ev.editId);
        dispatchSaved('budget', 'Budget deleted');
        ev.close();
      });
    }
    return /*#__PURE__*/React.createElement(Modal, {
      open: ev.open,
      onClose: ev.close,
      title: isEdit ? 'Edit budget' : 'New budget',
      subtitle: "Monthly envelope per category."
    }, /*#__PURE__*/React.createElement(Field, {
      label: "Category"
    }, /*#__PURE__*/React.createElement("select", {
      className: "fc-input",
      value: form.categoryId,
      onChange: function (e) {
        set('categoryId', e.target.value);
      }
    }, categories.length === 0 && /*#__PURE__*/React.createElement("option", {
      value: ""
    }, "(no categories yet)"), categories.map(function (c) {
      return /*#__PURE__*/React.createElement("option", {
        key: c.id,
        value: c.id
      }, c.icon ? c.icon + ' ' : '', c.name);
    }))), /*#__PURE__*/React.createElement(Row, null, /*#__PURE__*/React.createElement(Field, {
      label: "Month"
    }, /*#__PURE__*/React.createElement("input", {
      type: "month",
      className: "fc-input",
      value: form.month,
      onChange: function (e) {
        set('month', e.target.value);
      }
    })), /*#__PURE__*/React.createElement(Field, {
      label: "Currency"
    }, /*#__PURE__*/React.createElement("select", {
      className: "fc-input",
      value: form.currency,
      onChange: function (e) {
        set('currency', e.target.value);
      }
    }, currencies.map(function (c) {
      return /*#__PURE__*/React.createElement("option", {
        key: c,
        value: c
      }, c);
    })))), /*#__PURE__*/React.createElement(Field, {
      label: "Amount"
    }, /*#__PURE__*/React.createElement("input", {
      className: "fc-input tabular",
      inputMode: "decimal",
      value: form.amount,
      onChange: function (e) {
        set('amount', e.target.value);
      },
      placeholder: "0.00"
    })), /*#__PURE__*/React.createElement(ToggleField, {
      label: "Hard cap",
      hint: "Block, don't just warn.",
      on: form.isHard,
      onChange: function (v) {
        set('isHard', v);
      }
    }), /*#__PURE__*/React.createElement(ToggleField, {
      label: "Rollover",
      hint: "Carry unused amount to next month.",
      on: form.rollover,
      onChange: function (v) {
        set('rollover', v);
      }
    }), err && /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: 12,
        color: 'var(--negative-ink)'
      }
    }, err), /*#__PURE__*/React.createElement(Footer, {
      onCancel: ev.close,
      onSave: save,
      onDelete: isEdit ? del : null,
      busy: ev.busy,
      saveLabel: isEdit ? 'Save' : 'Create budget'
    }));
  };

  // ───── 5. Recurring ────────────────────────────────────────

  FC.RecurringFormModal = function RecurringFormModal() {
    const ev = useEditEvent('fc:edit-recurring');
    const isEdit = !!ev.editId;
    const currencies = activeCurrencies();
    const [accounts, setAccounts] = R.useState(function () {
      return window.FCStore.list('accounts') || [];
    });
    const [categories, setCategories] = R.useState(function () {
      return window.FCStore.list('categories') || [];
    });
    R.useEffect(function () {
      if (!ev.open) return;
      setAccounts(window.FCStore.list('accounts') || []);
      setCategories(window.FCStore.list('categories') || []);
    }, [ev.open]);
    const empty = function () {
      return {
        name: '',
        amount: '',
        currency: currencies[0] || 'EUR',
        direction: 'out',
        freq: 'monthly',
        nextDate: todayIso(),
        accountId: accounts.length ? accounts[0].id : '',
        categoryId: '',
        endDate: '',
        canSkip: true
      };
    };
    const [form, setForm] = R.useState(empty);
    const [err, setErr] = R.useState('');
    R.useEffect(function () {
      if (!ev.open) {
        setErr('');
        return;
      }
      if (ev.editId) {
        const row = window.FCStore.get('recurring', ev.editId);
        if (row) {
          setForm({
            name: row.name || '',
            amount: row.amount != null ? String(row.amount) : '',
            currency: row.currency || currencies[0] || 'EUR',
            direction: row.direction || 'out',
            freq: row.freq || 'monthly',
            nextDate: (row.nextDate || row.date || todayIso()).slice(0, 10),
            accountId: row.accountId || (accounts.length ? accounts[0].id : ''),
            categoryId: row.categoryId || '',
            endDate: (row.endDate || '').slice(0, 10),
            canSkip: row.canSkip !== false
          });
        }
      } else {
        setForm(empty());
      }
    }, [ev.open, ev.editId]);
    function set(k, v) {
      setForm(function (f) {
        return Object.assign({}, f, {
          [k]: v
        });
      });
    }
    function save() {
      if (!form.name.trim()) {
        setErr('Name is required.');
        return;
      }
      const amt = parseFloat(form.amount);
      if (isNaN(amt) || amt <= 0) {
        setErr('Amount must be positive.');
        return;
      }
      if (!form.nextDate) {
        setErr('Next date is required.');
        return;
      }
      const acc = accounts.find(function (a) {
        return a.id === form.accountId;
      });
      const patch = {
        name: form.name.trim(),
        amount: amt,
        currency: form.currency,
        direction: form.direction || 'out',
        freq: form.freq,
        nextDate: form.nextDate,
        accountId: form.accountId || null,
        account: acc ? acc.name : '',
        categoryId: form.categoryId || null,
        endDate: form.endDate || null,
        canSkip: !!form.canSkip,
        icon: '◇',
        // legacy mirror
        date: form.nextDate
      };
      ev.write(function () {
        if (isEdit) window.FCStore.update('recurring', ev.editId, patch);else window.FCStore.create('recurring', patch);
        dispatchSaved('recurring', isEdit ? 'Recurring rule updated' : 'Recurring rule added');
        ev.close();
      });
    }
    function del() {
      if (!isEdit) return;
      if (!confirm('Delete this recurring rule?')) return;
      ev.write(function () {
        window.FCStore.remove('recurring', ev.editId);
        dispatchSaved('recurring', 'Recurring rule deleted');
        ev.close();
      });
    }
    const freqs = ['daily', 'weekly', 'monthly', 'yearly', 'custom'];
    return /*#__PURE__*/React.createElement(Modal, {
      open: ev.open,
      onClose: ev.close,
      title: isEdit ? 'Edit recurring rule' : 'New recurring rule'
    }, /*#__PURE__*/React.createElement(Field, {
      label: "Name"
    }, /*#__PURE__*/React.createElement("input", {
      className: "fc-input",
      value: form.name,
      autoFocus: true,
      onChange: function (e) {
        set('name', e.target.value);
      },
      placeholder: "Spotify Family"
    })), /*#__PURE__*/React.createElement(Row, null, /*#__PURE__*/React.createElement(Field, {
      label: "Amount"
    }, /*#__PURE__*/React.createElement("input", {
      className: "fc-input tabular",
      inputMode: "decimal",
      value: form.amount,
      onChange: function (e) {
        set('amount', e.target.value);
      },
      placeholder: "0.00"
    })), /*#__PURE__*/React.createElement(Field, {
      label: "Currency"
    }, /*#__PURE__*/React.createElement("select", {
      className: "fc-input",
      value: form.currency,
      onChange: function (e) {
        set('currency', e.target.value);
      }
    }, currencies.map(function (c) {
      return /*#__PURE__*/React.createElement("option", {
        key: c,
        value: c
      }, c);
    })))), /*#__PURE__*/React.createElement(Field, {
      label: "Type"
    }, /*#__PURE__*/React.createElement("div", {
      style: {
        display: 'flex',
        gap: 6
      }
    }, /*#__PURE__*/React.createElement(Chip, {
      label: "Expense",
      on: form.direction !== 'in',
      onClick: function () {
        set('direction', 'out');
      }
    }), /*#__PURE__*/React.createElement(Chip, {
      label: "Income",
      on: form.direction === 'in',
      onClick: function () {
        set('direction', 'in');
      }
    }))), /*#__PURE__*/React.createElement(Field, {
      label: "Frequency"
    }, /*#__PURE__*/React.createElement("div", {
      style: {
        display: 'flex',
        flexWrap: 'wrap',
        gap: 6
      }
    }, freqs.map(function (f) {
      return /*#__PURE__*/React.createElement(Chip, {
        key: f,
        label: f,
        on: form.freq === f,
        onClick: function () {
          set('freq', f);
        }
      });
    }))), /*#__PURE__*/React.createElement(Row, null, /*#__PURE__*/React.createElement(Field, {
      label: "Next date"
    }, /*#__PURE__*/React.createElement("input", {
      type: "date",
      className: "fc-input",
      value: form.nextDate,
      onChange: function (e) {
        set('nextDate', e.target.value);
      }
    })), /*#__PURE__*/React.createElement(Field, {
      label: "End date",
      hint: "Optional"
    }, /*#__PURE__*/React.createElement("input", {
      type: "date",
      className: "fc-input",
      value: form.endDate,
      onChange: function (e) {
        set('endDate', e.target.value);
      }
    }))), /*#__PURE__*/React.createElement(Field, {
      label: "Account"
    }, /*#__PURE__*/React.createElement("select", {
      className: "fc-input",
      value: form.accountId,
      onChange: function (e) {
        set('accountId', e.target.value);
      }
    }, accounts.length === 0 && /*#__PURE__*/React.createElement("option", {
      value: ""
    }, "(no accounts yet)"), accounts.map(function (a) {
      return /*#__PURE__*/React.createElement("option", {
        key: a.id,
        value: a.id
      }, a.name);
    }))), /*#__PURE__*/React.createElement(Field, {
      label: "Category"
    }, /*#__PURE__*/React.createElement("select", {
      className: "fc-input",
      value: form.categoryId,
      onChange: function (e) {
        set('categoryId', e.target.value);
      }
    }, /*#__PURE__*/React.createElement("option", {
      value: ""
    }, "\u2014 none"), categories.map(function (c) {
      return /*#__PURE__*/React.createElement("option", {
        key: c.id,
        value: c.id
      }, c.icon ? c.icon + ' ' : '', c.name);
    }))), /*#__PURE__*/React.createElement(ToggleField, {
      label: "Allow skip",
      hint: "Lets you skip the next occurrence without deleting the rule.",
      on: form.canSkip,
      onChange: function (v) {
        set('canSkip', v);
      }
    }), err && /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: 12,
        color: 'var(--negative-ink)'
      }
    }, err), /*#__PURE__*/React.createElement(Footer, {
      onCancel: ev.close,
      onSave: save,
      onDelete: isEdit ? del : null,
      busy: ev.busy,
      saveLabel: isEdit ? 'Save' : 'Create rule'
    }));
  };

  // ───── Mount helper — exposed so page.js can render all 5 in one go.

  FC.CrudModals = function CrudModals() {
    return /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement(FC.AccountFormModal, null), /*#__PURE__*/React.createElement(FC.CardFormModal, null), /*#__PURE__*/React.createElement(FC.GoalFormModal, null), /*#__PURE__*/React.createElement(FC.BudgetFormModal, null), /*#__PURE__*/React.createElement(FC.RecurringFormModal, null));
  };
})();
