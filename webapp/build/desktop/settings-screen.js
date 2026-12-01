// Generated from webapp/desktop/settings-screen.jsx by tests/scripts/build-jsx.mjs. Edit the .jsx, then run `npm run build:jsx` in tests/.
// Settings screen — implements all 9 sections from master-spec §18.12.
// 1) User  2) Currencies  3) Categories  4) Import templates
// 5) Recurring rules  6) Backup  7) Appearance  8) Privacy  9) About

(function () {
  var R = React;
  var FC = window.FC;
  var Icon = FC.Icon;
  var ALL_CURRENCIES = ['EUR', 'USD', 'GBP', 'CHF', 'JPY', 'CAD', 'AUD', 'SEK', 'NOK', 'DKK', 'PLN', 'CZK', 'HUF', 'RON', 'BGN', 'HRK', 'TRY', 'ILS', 'HKD', 'SGD', 'NZD', 'MXN', 'BRL', 'ZAR', 'INR', 'KRW', 'CNY', 'AED', 'SAR'];
  function Section(p) {
    return R.createElement('section', {
      style: {
        background: 'var(--surface)',
        border: '1px solid var(--border)',
        borderRadius: 12,
        padding: 24,
        marginBottom: 16
      }
    }, R.createElement('div', {
      style: {
        display: 'flex',
        alignItems: 'center',
        gap: 10,
        marginBottom: 4
      }
    }, p.icon && R.createElement(Icon, {
      name: p.icon,
      size: 16,
      color: 'var(--text-tertiary)'
    }), R.createElement('h2', {
      style: {
        margin: 0,
        fontSize: 18,
        fontWeight: 600,
        fontFamily: 'var(--font-display)',
        letterSpacing: '-0.01em'
      }
    }, p.title)), p.subtitle && R.createElement('div', {
      style: {
        fontSize: 13,
        color: 'var(--text-secondary)',
        marginBottom: 16
      }
    }, p.subtitle), R.createElement('div', {
      style: {
        marginTop: p.subtitle ? 0 : 16
      }
    }, p.children));
  }
  function Field(p) {
    return R.createElement('div', {
      style: {
        marginBottom: 14
      }
    }, R.createElement('label', {
      className: 'fc-eyebrow',
      style: {
        display: 'block',
        marginBottom: 6
      }
    }, p.label), p.children, p.hint && R.createElement('div', {
      style: {
        fontSize: 12,
        color: 'var(--text-tertiary)',
        marginTop: 6
      }
    }, p.hint));
  }
  function Input(p) {
    return R.createElement('input', Object.assign({
      className: 'fc-input',
      style: {
        width: '100%'
      }
    }, p));
  }
  function Btn(p) {
    var variant = p.variant || 'secondary';
    var className = 'fc-btn fc-btn-' + variant;
    var props = Object.assign({}, p);
    delete props.variant;
    return R.createElement('button', Object.assign({
      className: className,
      type: 'button'
    }, props), p.children);
  }
  function Toggle({
    on,
    onChange,
    label
  }) {
    return R.createElement('button', {
      type: 'button',
      'aria-label': label,
      'aria-pressed': !!on,
      onClick: function () {
        onChange(!on);
      },
      style: {
        display: 'inline-flex',
        alignItems: 'center',
        gap: 10,
        background: 'transparent',
        border: 'none',
        cursor: 'pointer',
        padding: 0,
        color: 'var(--text-primary)',
        fontSize: 14
      }
    }, R.createElement('span', {
      style: {
        width: 38,
        height: 22,
        borderRadius: 999,
        background: on ? 'var(--accent)' : 'var(--border-strong)',
        position: 'relative',
        transition: 'background 150ms var(--ease)'
      }
    }, R.createElement('span', {
      style: {
        position: 'absolute',
        top: 3,
        left: on ? 19 : 3,
        width: 16,
        height: 16,
        borderRadius: 8,
        background: 'var(--surface)',
        transition: 'left 150ms var(--ease)',
        boxShadow: '0 1px 2px rgba(0,0,0,0.2)'
      }
    })), label && R.createElement('span', null, label));
  }
  function Chip({
    label,
    on,
    onClick
  }) {
    return R.createElement('button', {
      type: 'button',
      onClick: onClick,
      'aria-pressed': !!on,
      style: {
        display: 'inline-flex',
        alignItems: 'center',
        gap: 6,
        height: 28,
        padding: '0 12px',
        borderRadius: 999,
        border: '1px solid ' + (on ? 'var(--accent)' : 'var(--border)'),
        background: on ? 'var(--accent-tint)' : 'var(--surface-sunken)',
        color: on ? 'var(--accent-ink)' : 'var(--text-primary)',
        fontSize: 12,
        fontWeight: 600,
        cursor: 'pointer',
        userSelect: 'none'
      }
    }, label);
  }
  FC.SettingsScreen = function SettingsScreen(props) {
    var profile = window.FCAuth.currentProfile() || {};
    var s1 = R.useState(profile);
    var p = s1[0],
      setProfile = s1[1];

    // Time of the last change made on this screen; null until there is one,
    // so the header never claims a save that did not happen.
    var s2 = R.useState(null);
    var savedAt = s2[0],
      setSavedAt = s2[1];
    function update(patch) {
      var next = Object.assign({}, p, patch);
      setProfile(next);
      window.FCAuth.updateProfile(patch);
      setSavedAt(new Date().toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit'
      }));
    }
    function toggleCurrency(code) {
      var current = (p.activeCurrencies || []).slice();
      var i = current.indexOf(code);
      if (i >= 0) {
        if (code === p.baseCurrency) return alert('Base currency cannot be removed.');
        var inUse = (window.FCStore.list('accounts') || []).filter(function (a) {
          return a.currency === code && !a.archived;
        });
        if (inUse.length > 0) {
          var names = inUse.map(function (a) {
            return a.name;
          }).join(', ');
          var ok = confirm(inUse.length + ' account' + (inUse.length === 1 ? ' uses' : 's use') + ' ' + code + ': ' + names + '. Archive ' + (inUse.length === 1 ? 'it' : 'them') + ' before removing the currency.\n\nRemove ' + code + ' anyway?');
          if (!ok) return;
        }
        current.splice(i, 1);
      } else current.push(code);
      update({
        activeCurrencies: current
      });
    }
    function exportBackup() {
      var blob = window.FCStore.snapshot();
      if (!blob) return;
      var data = JSON.stringify(blob, null, 2);
      var a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([data], {
        type: 'application/json'
      }));
      a.download = 'finch-backup-' + new Date().toISOString().slice(0, 10) + '.json';
      document.body.appendChild(a);
      a.click();
      a.remove();
    }
    function importBackup(e) {
      var f = e.target.files && e.target.files[0];
      if (!f) return;
      var reader = new FileReader();
      reader.onload = function () {
        try {
          var blob = JSON.parse(reader.result);
          if (!blob || !blob.tables || typeof blob.tables !== 'object') throw new Error('not a Finch backup.');
          var counts = Object.keys(blob.tables).map(function (t) {
            return Array.isArray(blob.tables[t]) ? blob.tables[t].length + ' ' + t : null;
          }).filter(Boolean).join(', ');
          var foreign = blob.profileId && blob.profileId !== p.id;
          var msg = (foreign ? 'This backup was exported from a different profile' + (blob.profile && blob.profile.name ? ' (' + blob.profile.name + ')' : '') + '. ' : '') + 'Replace everything in this profile with it? (' + (counts || 'empty') + ')\n\nA copy of the current data is downloaded first.';
          if (!confirm(msg)) return;
          exportBackup(); // irreversible otherwise
          window.FCStore.restore(blob);
          alert('Backup restored. Reloading…');
          location.reload();
        } catch (ex) {
          alert('Restore failed: ' + ex.message);
        }
      };
      reader.readAsText(f);
    }
    function clearAllData() {
      if (!confirm('Clear all accounts, transactions, goals, budgets, recurring rules, and holdings for this profile? Categories and your account credentials are kept. This cannot be undone.')) return;
      ['accounts', 'cards', 'transactions', 'goals', 'budgets', 'recurring', 'holdings', 'dcaPlans', 'importStaging'].forEach(function (t) {
        window.FCStore.set(t, []);
      });
      location.reload();
    }
    function setPin() {
      // Changing or removing a PIN proves the current one first; otherwise
      // anyone at an unlocked session could swap it.
      var gate = p.pin ? Promise.resolve(prompt('Current PIN:')).then(function (cur) {
        if (cur === null) return false;
        return window.FCAuth.verifyPin(cur).then(function (ok) {
          if (!ok) alert('Wrong PIN.');
          return ok;
        });
      }) : Promise.resolve(true);
      gate.then(function (ok) {
        if (!ok) return;
        var pin = prompt('Set 4-digit PIN (leave blank to remove):');
        if (pin === null) return;
        if (pin && !/^\d{4}$/.test(pin)) return alert('PIN must be 4 digits.');
        Promise.resolve(window.FCAuth.setPin(pin || null)).then(function () {
          setProfile(Object.assign({}, p, {
            pin: pin ? '***' : null
          }));
        });
      });
    }
    function logout() {
      if (!confirm('Sign out?')) return;
      window.FCAuth.logout();
      location.replace('../login.html');
    }
    function deleteAccount() {
      if (!confirm('Permanently delete this profile and all of its data? This cannot be undone.')) return;
      window.FCAuth.deleteProfile(p.id).then(function (done) {
        if (done !== false) location.replace('../login.html');
      }).catch(function (ex) {
        alert(ex.message);
      });
    }
    var categories = window.FCStore && window.FCStore.list('categories') || [];
    // Vault and Mono carry their own accent (gold, blue); only Glass takes the picker.
    var style = p.style || document.documentElement.dataset.style || 'glass';
    // The online build syncs to an account; the offline one never leaves the device.
    var online = !!window.FCCloud;
    return R.createElement('div', {
      'data-testid': 'settings-screen'
    }, R.createElement('div', {
      style: {
        display: 'flex',
        alignItems: 'baseline',
        justifyContent: 'space-between',
        marginBottom: 24
      }
    }, R.createElement('div', null, R.createElement('div', {
      className: 'fc-eyebrow'
    }, 'Settings'), R.createElement('h1', {
      style: {
        margin: '4px 0 0',
        fontSize: 36,
        fontFamily: 'var(--font-display)',
        fontWeight: 600,
        letterSpacing: '-0.02em'
      }
    }, 'Cabinet preferences')), savedAt && R.createElement('div', {
      'data-testid': 'settings-saved',
      role: 'status',
      style: {
        fontSize: 12,
        color: 'var(--text-tertiary)'
      }
    }, 'Saved at ' + savedAt)),
    // 1. User
    R.createElement(Section, {
      title: 'User',
      subtitle: 'Display name and account credentials.',
      icon: 'wallet'
    }, R.createElement(Field, {
      label: 'Display name'
    }, R.createElement(Input, {
      value: p.name || '',
      onChange: function (e) {
        update({
          name: e.target.value,
          initials: (e.target.value || 'U').split(/\s+/).map(function (w) {
            return w[0];
          }).slice(0, 2).join('').toUpperCase()
        });
      }
    })), R.createElement(Field, {
      label: 'Email'
    }, R.createElement(Input, {
      value: p.email || '',
      onChange: function (e) {
        update({
          email: e.target.value
        });
      }
    })), R.createElement('div', {
      style: {
        display: 'flex',
        gap: 10,
        marginTop: 6,
        flexWrap: 'wrap'
      }
    }, R.createElement(Btn, {
      variant: 'secondary',
      onClick: setPin
    }, p.pin ? 'Change PIN' : 'Set up PIN'), R.createElement(Btn, {
      variant: 'secondary',
      onClick: logout
    }, 'Sign out'), R.createElement(Btn, {
      variant: 'ghost',
      onClick: deleteAccount,
      style: {
        color: 'var(--negative-ink)'
      }
    }, 'Delete profile'))),
    // 2. Currencies
    R.createElement(Section, {
      title: 'Currencies',
      subtitle: 'Base currency for totals; active currencies show in pickers.',
      icon: 'coins'
    }, R.createElement(Field, {
      label: 'Base currency'
    }, R.createElement('select', {
      className: 'fc-input',
      style: {
        width: 220
      },
      value: p.baseCurrency || 'EUR',
      onChange: function (e) {
        update({
          baseCurrency: e.target.value
        });
      }
    }, ALL_CURRENCIES.map(function (c) {
      return R.createElement('option', {
        key: c,
        value: c
      }, c);
    }))), R.createElement(Field, {
      label: 'Active currencies',
      hint: 'Click to toggle. Base currency is always active.'
    }, R.createElement('div', {
      style: {
        display: 'flex',
        flexWrap: 'wrap',
        gap: 6
      }
    }, ALL_CURRENCIES.map(function (c) {
      var on = (p.activeCurrencies || []).indexOf(c) >= 0;
      return R.createElement(Chip, {
        key: c,
        label: c,
        on: on,
        onClick: function () {
          toggleCurrency(c);
        }
      });
    })))),
    // 3. Categories
    R.createElement(Section, {
      title: 'Categories',
      subtitle: 'Used by transactions and budgets.',
      icon: 'pie'
    }, R.createElement('div', {
      style: {
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))',
        gap: 8,
        marginBottom: 12
      }
    }, categories.map(function (c) {
      return R.createElement('div', {
        key: c.id,
        style: {
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          padding: '8px 12px',
          borderRadius: 8,
          border: '1px solid var(--border)',
          background: 'var(--surface-sunken)',
          fontSize: 13
        }
      }, R.createElement('span', {
        style: {
          fontSize: 14
        }
      }, c.icon), R.createElement('span', {
        style: {
          flex: 1
        }
      }, c.name), R.createElement('button', {
        onClick: function () {
          var rows = window.FCStore.list('categories').filter(function (r) {
            return r.id !== c.id;
          });
          window.FCStore.set('categories', rows);
          setProfile(Object.assign({}, p));
        },
        title: 'Remove',
        'aria-label': 'Remove ' + c.name,
        style: {
          background: 'transparent',
          border: 'none',
          color: 'var(--text-tertiary)',
          cursor: 'pointer',
          padding: 0
        }
      }, R.createElement(Icon, {
        name: 'x',
        size: 14
      })));
    })), R.createElement('form', {
      onSubmit: function (e) {
        e.preventDefault();
        var fd = new FormData(e.target);
        var name = (fd.get('name') || '').toString().trim();
        var icon = (fd.get('icon') || '').toString().trim() || '•';
        if (!name) return;
        window.FCStore.create('categories', {
          name: name,
          icon: icon,
          color: '#6b7280'
        });
        e.target.reset();
        setProfile(Object.assign({}, p));
      },
      style: {
        display: 'flex',
        gap: 8
      }
    }, R.createElement(Input, {
      name: 'icon',
      placeholder: '🏷',
      style: {
        width: 60
      }
    }), R.createElement(Input, {
      name: 'name',
      placeholder: 'New category name',
      style: {
        flex: 1
      }
    }), R.createElement(Btn, {
      variant: 'secondary',
      type: 'submit'
    }, 'Add category'))),
    // 4. Import templates
    R.createElement(Section, {
      title: 'Import templates',
      subtitle: 'Saved column mappings per bank.',
      icon: 'upload'
    }, R.createElement('div', {
      style: {
        fontSize: 13,
        color: 'var(--text-secondary)',
        marginBottom: 8
      }
    }, (window.FCStore.list('importTemplates') || []).length ? null : 'No saved templates yet. Use Import → Custom CSV → Save as template.'), R.createElement(Btn, {
      variant: 'secondary',
      onClick: function () {
        location.href = 'import.html';
      }
    }, 'Open Import')),
    // 5. Recurring rules
    R.createElement(Section, {
      title: 'Recurring rules',
      subtitle: 'Auto-categorize matching transactions on import.',
      icon: 'repeat'
    }, R.createElement('div', {
      style: {
        fontSize: 13,
        color: 'var(--text-secondary)'
      }
    }, 'Pattern → category mapping. Comes online with bank import.')),
    // 6. Backup
    R.createElement(Section, {
      title: 'Backup',
      subtitle: 'Export all data as JSON. Import to restore.',
      icon: 'upload'
    }, R.createElement('div', {
      style: {
        display: 'flex',
        gap: 10,
        flexWrap: 'wrap'
      }
    }, R.createElement(Btn, {
      variant: 'primary',
      onClick: exportBackup
    }, 'Export as JSON'), R.createElement('label', {
      className: 'fc-btn fc-btn-secondary',
      style: {
        cursor: 'pointer'
      }
    }, 'Restore from JSON', R.createElement('input', {
      type: 'file',
      accept: 'application/json',
      onChange: importBackup,
      style: {
        display: 'none'
      }
    })), R.createElement(Btn, {
      variant: 'ghost',
      onClick: clearAllData,
      style: {
        color: 'var(--negative-ink)'
      }
    }, 'Clear all data'))),
    // 7. Appearance
    R.createElement(Section, {
      title: 'Appearance',
      subtitle: style === 'glass' ? 'Style, theme, accent color, density.' : 'Style, theme, density. ' + (style === 'vault' ? 'Vault' : 'Mono') + ' has its own accent.',
      icon: 'sun'
    }, R.createElement(Field, {
      label: 'Style'
    }, R.createElement(FC.Segmented, {
      label: 'Style',
      value: style,
      options: [{
        value: 'glass',
        label: 'Glass'
      }, {
        value: 'vault',
        label: 'Vault'
      }, {
        value: 'mono',
        label: 'Mono'
      }],
      onChange: function (code) {
        document.documentElement.dataset.style = code;
        update({
          style: code
        });
      }
    })), R.createElement(Field, {
      label: 'Theme'
    }, R.createElement(FC.Segmented, {
      label: 'Theme',
      value: p.theme || document.documentElement.dataset.theme,
      options: [{
        value: 'light',
        label: 'Light'
      }, {
        value: 'dark',
        label: 'Dark'
      }],
      onChange: function (t) {
        document.documentElement.dataset.theme = t;
        update({
          theme: t
        });
      }
    })), style === 'glass' && R.createElement(Field, {
      label: 'Accent color'
    }, R.createElement(FC.Segmented, {
      label: 'Accent color',
      value: p.accent || document.documentElement.dataset.accent || 'teal',
      options: [{
        value: 'teal',
        label: 'Teal'
      }, {
        value: 'indigo',
        label: 'Indigo'
      }, {
        value: 'amber',
        label: 'Amber'
      }],
      onChange: function (code) {
        document.documentElement.dataset.accent = code;
        update({
          accent: code
        });
      }
    })), R.createElement(Field, {
      label: 'Density'
    }, R.createElement(FC.Segmented, {
      label: 'Density',
      value: p.density || 'comfortable',
      options: [{
        value: 'comfortable',
        label: 'Comfortable'
      }, {
        value: 'compact',
        label: 'Compact'
      }],
      onChange: function (d) {
        update({
          density: d
        });
      }
    }))),
    // 8. Privacy
    R.createElement(Section, {
      title: 'Savings target',
      subtitle: 'The share of income you keep. Home holds you to it every month.',
      icon: 'target'
    }, R.createElement(Field, {
      label: 'Target (% of income)',
      hint: 'Default 20%. The Home card measures this month against it and names the cut when you are behind.'
    }, R.createElement(Input, {
      type: 'number',
      min: 1,
      max: 90,
      step: 1,
      style: {
        width: 120
      },
      'aria-label': 'Savings target percent',
      value: Math.round((typeof p.savingsTarget === 'number' ? p.savingsTarget : 0.2) * 100),
      onChange: function (e) {
        var v = parseInt(e.target.value, 10);
        if (!isFinite(v)) return;
        update({
          savingsTarget: Math.min(90, Math.max(1, v)) / 100
        });
      }
    }))), R.createElement(Section, {
      title: 'Live market charts',
      subtitle: online ? 'A third-party chart, separate from your Finch account.' : 'The one thing in Finch that talks to the internet.',
      icon: 'trend'
    }, R.createElement('div', {
      style: {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between'
      }
    }, R.createElement('div', null, R.createElement('div', {
      style: {
        fontWeight: 600,
        fontSize: 14
      }
    }, 'TradingView chart on Investments'), R.createElement('div', {
      style: {
        fontSize: 12,
        color: 'var(--text-tertiary)',
        marginTop: 2
      }
    }, online ? 'Loads a third-party widget from tradingview.com with a ticker search. Off by default.' : 'Loads a third-party widget from tradingview.com with a ticker search. Off by default; everything else stays offline.')), R.createElement(Toggle, {
      on: !!p.liveCharts,
      label: 'Live market charts',
      onChange: function (v) {
        update({
          liveCharts: v
        });
      }
    }))), R.createElement(Section, {
      title: 'Privacy',
      subtitle: 'Blur amounts, lock with PIN, idle auto-lock.',
      icon: 'shield'
    }, R.createElement('div', {
      style: {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 14
      }
    }, R.createElement('div', null, R.createElement('div', {
      style: {
        fontWeight: 600,
        fontSize: 14
      }
    }, 'Always start blurred'), R.createElement('div', {
      style: {
        fontSize: 12,
        color: 'var(--text-tertiary)',
        marginTop: 2
      }
    }, 'Hide all monetary values on launch.')), R.createElement(Toggle, {
      on: !!p.privacyDefault,
      label: 'Always start blurred',
      onChange: function (v) {
        update({
          privacyDefault: v
        });
      }
    })), R.createElement(Field, {
      label: 'Idle auto-lock (minutes)',
      hint: '0 to disable'
    }, R.createElement(Input, {
      type: 'number',
      min: 0,
      max: 120,
      style: {
        width: 120
      },
      'aria-label': 'Idle auto-lock minutes',
      value: p.idleLockMinutes || 0,
      onChange: function (e) {
        update({
          idleLockMinutes: parseInt(e.target.value, 10) || 0
        });
      }
    }))),
    // 9. About
    R.createElement(Section, {
      title: 'About',
      icon: 'info'
    }, R.createElement('div', {
      style: {
        fontSize: 13,
        color: 'var(--text-secondary)',
        lineHeight: 1.7
      }
    }, R.createElement('div', null, 'Finch · v0.1.0 · ' + (online ? 'Personal finance cockpit, synced to your account' : 'Local-first personal finance cockpit')), R.createElement('div', null, 'Storage: ' + (JSON.stringify(localStorage).length / 1024 | 0) + (online ? ' KB cached on this device' : ' KB local')), R.createElement('div', null, 'Profile created: ', new Date(p.createdAt || Date.now()).toLocaleString()))));
  };
})();
