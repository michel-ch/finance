// Generated from webapp/components/extra-screens.jsx by tests/build-jsx.mjs. Edit the .jsx, then run `npm run build:jsx` in tests/.
// Additional screens: Profile picker, Onboarding, Cards, Import, Simulator,
// plus ETF benchmark compare. All exported to window.FC.

var {
  MoneyDisplay,
  Sparkline,
  StatusPill,
  Icon,
  Avatar,
  formatMoney,
  ScreenNudge
} = window.FC;

// ────────────────────────────────────────────────────────────
// Profile picker — Netflix-style, full bleed.

window.FC.ProfilePickerScreen = function ProfilePickerScreen({
  data,
  onNav
}) {
  return /*#__PURE__*/React.createElement("div", {
    style: {
      minHeight: 'calc(100vh - 60px)',
      margin: '-28px -32px -60px',
      padding: '80px 32px',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      gap: 40,
      background: 'radial-gradient(ellipse at top, var(--accent-tint), transparent 60%), var(--bg)'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      textAlign: 'center'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      letterSpacing: '0.6px',
      textTransform: 'uppercase',
      color: 'var(--text-tertiary)',
      fontWeight: 600
    }
  }, "Finch"), /*#__PURE__*/React.createElement("h1", {
    style: {
      margin: '8px 0 6px',
      fontSize: 36,
      fontFamily: 'var(--font-display)',
      fontWeight: 600,
      letterSpacing: '-0.025em'
    }
  }, "Who's tracking?"), /*#__PURE__*/React.createElement("p", {
    style: {
      margin: 0,
      fontSize: 14,
      color: 'var(--text-secondary)'
    }
  }, "Pick a profile. Each one has fully isolated accounts and data.")), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      gap: 28,
      flexWrap: 'wrap',
      justifyContent: 'center'
    }
  }, data.profiles.map(p => /*#__PURE__*/React.createElement("button", {
    key: p.id,
    onClick: () => onNav('home'),
    style: {
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      gap: 14,
      background: 'transparent',
      border: 'none',
      cursor: 'pointer',
      transition: 'transform 160ms var(--ease)'
    },
    onMouseEnter: e => e.currentTarget.style.transform = 'translateY(-4px)',
    onMouseLeave: e => e.currentTarget.style.transform = 'translateY(0)'
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      width: 132,
      height: 132,
      borderRadius: 22,
      background: p.color,
      color: '#fff',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      fontFamily: 'var(--font-display)',
      fontSize: 46,
      fontWeight: 600,
      letterSpacing: '-0.03em',
      boxShadow: '0 18px 40px -16px rgba(0,0,0,0.4), 0 1px 0 rgba(255,255,255,0.1) inset',
      position: 'relative'
    }
  }, p.initials, p.pin && /*#__PURE__*/React.createElement("span", {
    style: {
      position: 'absolute',
      bottom: 8,
      right: 8,
      width: 22,
      height: 22,
      borderRadius: 11,
      background: 'rgba(0,0,0,0.4)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center'
    }
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "lock",
    size: 11,
    color: "#fff"
  }))), /*#__PURE__*/React.createElement("div", {
    style: {
      textAlign: 'center'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 15,
      fontWeight: 600
    }
  }, p.name), /*#__PURE__*/React.createElement("div", {
    className: "tabular",
    style: {
      fontSize: 11,
      color: 'var(--text-tertiary)',
      marginTop: 2
    }
  }, p.accounts, " accounts \xB7 ", p.tx, " tx \xB7 ", p.baseCurrency)))), /*#__PURE__*/React.createElement("button", {
    onClick: () => onNav('onboarding'),
    style: {
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      gap: 14,
      background: 'transparent',
      border: 'none',
      cursor: 'pointer',
      opacity: 0.6,
      transition: 'opacity 160ms'
    },
    onMouseEnter: e => e.currentTarget.style.opacity = 1,
    onMouseLeave: e => e.currentTarget.style.opacity = 0.6
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      width: 132,
      height: 132,
      borderRadius: 22,
      background: 'var(--surface)',
      border: '2px dashed var(--border-strong)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      color: 'var(--text-secondary)'
    }
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "plus",
    size: 42
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 15,
      fontWeight: 500,
      color: 'var(--text-secondary)'
    }
  }, "Add profile"))), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      gap: 16,
      marginTop: 20
    }
  }, /*#__PURE__*/React.createElement("button", {
    className: "fc-btn fc-btn-ghost",
    style: {
      height: 36,
      fontSize: 13
    }
  }, "Manage profiles"), /*#__PURE__*/React.createElement("button", {
    className: "fc-btn fc-btn-ghost",
    style: {
      height: 36,
      fontSize: 13
    }
  }, "Restore from backup")));
};

// ────────────────────────────────────────────────────────────
// Onboarding — base + active currencies.

window.FC.OnboardingScreen = function OnboardingScreen({
  onNav
}) {
  const allCurrencies = [{
    code: 'EUR',
    name: 'Euro',
    symbol: '€',
    region: 'Europe'
  }, {
    code: 'USD',
    name: 'US Dollar',
    symbol: '$',
    region: 'Americas'
  }, {
    code: 'GBP',
    name: 'Pound Sterling',
    symbol: '£',
    region: 'Europe'
  }, {
    code: 'CHF',
    name: 'Swiss Franc',
    symbol: 'Fr.',
    region: 'Europe'
  }, {
    code: 'JPY',
    name: 'Japanese Yen',
    symbol: '¥',
    region: 'Asia'
  }, {
    code: 'SEK',
    name: 'Swedish Krona',
    symbol: 'kr',
    region: 'Europe'
  }, {
    code: 'CAD',
    name: 'Canadian Dollar',
    symbol: 'C$',
    region: 'Americas'
  }, {
    code: 'AUD',
    name: 'Australian Dollar',
    symbol: 'A$',
    region: 'Oceania'
  }, {
    code: 'SGD',
    name: 'Singapore Dollar',
    symbol: 'S$',
    region: 'Asia'
  }];
  const [base, setBase] = React.useState('EUR');
  const [active, setActive] = React.useState(new Set(['EUR', 'USD', 'GBP']));
  const toggle = code => {
    if (code === base) return;
    const s = new Set(active);
    s.has(code) ? s.delete(code) : s.add(code);
    setActive(s);
  };
  return /*#__PURE__*/React.createElement("div", {
    style: {
      maxWidth: 720,
      margin: '0 auto',
      display: 'flex',
      flexDirection: 'column',
      gap: 32,
      paddingTop: 20
    }
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      gap: 6,
      marginBottom: 16
    }
  }, [1, 2, 3, 4].map(i => /*#__PURE__*/React.createElement("div", {
    key: i,
    style: {
      flex: 1,
      height: 4,
      borderRadius: 2,
      background: i <= 2 ? 'var(--accent)' : 'var(--surface-sunken)'
    }
  }))), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      letterSpacing: '0.6px',
      textTransform: 'uppercase',
      color: 'var(--accent)',
      fontWeight: 700
    }
  }, "Step 2 of 4"), /*#__PURE__*/React.createElement("h1", {
    style: {
      margin: '6px 0 8px',
      fontSize: 32,
      fontFamily: 'var(--font-display)',
      fontWeight: 600,
      letterSpacing: '-0.025em'
    }
  }, "Set your currencies"), /*#__PURE__*/React.createElement("p", {
    style: {
      margin: 0,
      fontSize: 14,
      color: 'var(--text-secondary)',
      lineHeight: 1.5
    }
  }, "Pick a ", /*#__PURE__*/React.createElement("b", null, "base currency"), " for totals and net worth, plus the small set of ", /*#__PURE__*/React.createElement("b", null, "active currencies"), " you actually use. You can change the active list later \u2014 but the base is hard to change.")), /*#__PURE__*/React.createElement("div", {
    className: "fc-card",
    style: {
      padding: 20
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 12,
      color: 'var(--text-tertiary)',
      fontWeight: 600,
      letterSpacing: '0.5px',
      textTransform: 'uppercase',
      marginBottom: 12
    }
  }, "Base currency"), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'grid',
      gridTemplateColumns: 'repeat(auto-fit, minmax(110px, 1fr))',
      gap: 8
    }
  }, ['EUR', 'USD', 'GBP', 'CHF'].map(c => /*#__PURE__*/React.createElement("button", {
    key: c,
    onClick: () => setBase(c),
    style: {
      padding: '12px 14px',
      borderRadius: 10,
      border: '1px solid ' + (base === c ? 'var(--accent)' : 'var(--border)'),
      background: base === c ? 'var(--accent-tint)' : 'var(--surface)',
      color: base === c ? 'var(--accent)' : 'var(--text-primary)',
      textAlign: 'left',
      cursor: 'pointer',
      display: 'flex',
      flexDirection: 'column',
      gap: 2
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 18,
      fontWeight: 600,
      fontFamily: 'var(--font-mono)'
    }
  }, c), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 11,
      opacity: 0.7
    }
  }, allCurrencies.find(x => x.code === c).name))))), /*#__PURE__*/React.createElement("div", {
    className: "fc-card",
    style: {
      padding: 20
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 12
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 12,
      color: 'var(--text-tertiary)',
      fontWeight: 600,
      letterSpacing: '0.5px',
      textTransform: 'uppercase'
    }
  }, "Active currencies"), /*#__PURE__*/React.createElement("span", {
    className: "tabular",
    style: {
      fontSize: 11,
      color: 'var(--text-tertiary)'
    }
  }, active.size, " selected")), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'grid',
      gridTemplateColumns: '1fr 1fr',
      gap: 6
    }
  }, allCurrencies.map(c => {
    const isBase = c.code === base;
    const isActive = active.has(c.code) || isBase;
    return /*#__PURE__*/React.createElement("label", {
      key: c.code,
      style: {
        display: 'flex',
        alignItems: 'center',
        gap: 10,
        padding: '8px 12px',
        borderRadius: 8,
        cursor: isBase ? 'default' : 'pointer',
        background: isActive ? 'var(--surface-sunken)' : 'transparent',
        opacity: isBase ? 0.6 : 1
      }
    }, /*#__PURE__*/React.createElement("input", {
      type: "checkbox",
      checked: isActive,
      disabled: isBase,
      onChange: () => toggle(c.code),
      style: {
        accentColor: 'var(--accent)',
        width: 14,
        height: 14
      }
    }), /*#__PURE__*/React.createElement("span", {
      style: {
        fontFamily: 'var(--font-mono)',
        fontSize: 13,
        fontWeight: 600,
        width: 38
      }
    }, c.code), /*#__PURE__*/React.createElement("span", {
      style: {
        fontSize: 13,
        flex: 1
      }
    }, c.name), isBase && /*#__PURE__*/React.createElement("span", {
      style: {
        fontSize: 10,
        fontWeight: 700,
        letterSpacing: '0.4px',
        color: 'var(--accent)'
      }
    }, "BASE"), /*#__PURE__*/React.createElement("span", {
      style: {
        fontSize: 11,
        color: 'var(--text-tertiary)'
      }
    }, c.region));
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      marginTop: 14,
      padding: 12,
      background: 'var(--surface-sunken)',
      borderRadius: 8,
      fontSize: 12,
      color: 'var(--text-secondary)',
      lineHeight: 1.5
    }
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "info",
    size: 12,
    style: {
      display: 'inline',
      verticalAlign: 'middle',
      marginRight: 6
    }
  }), "FX rates from ", /*#__PURE__*/React.createElement("span", {
    style: {
      fontFamily: 'var(--font-mono)'
    }
  }, "frankfurter.app"), " (ECB-based, free). Every cross-currency transaction snapshots the rate at its date so historical net worth stays stable.")), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center'
    }
  }, /*#__PURE__*/React.createElement("button", {
    className: "fc-btn fc-btn-ghost",
    style: {
      height: 38
    },
    onClick: () => onNav('profiles')
  }, "\u2190 Back"), /*#__PURE__*/React.createElement("button", {
    className: "fc-btn fc-btn-primary",
    style: {
      height: 38,
      padding: '0 18px'
    },
    onClick: () => onNav('home')
  }, "Continue \u2192 ", /*#__PURE__*/React.createElement("span", {
    style: {
      opacity: 0.7,
      marginLeft: 6
    }
  }, "Accounts"))));
};

// ────────────────────────────────────────────────────────────
// Cards — debit + credit, with credit settlement timeline.

window.FC.CardsScreen = function CardsScreen({
  blurred,
  data
}) {
  const cards = data.cards || [];
  const accounts = data.accounts || [];
  const baseCurrency = data.profile && data.profile.baseCurrency || 'EUR';
  const credit = cards.filter(c => c.kind === 'credit');
  const debit = cards.filter(c => c.kind === 'debit');
  const totalLiab = credit.reduce((s, c) => {
    const fx = window.FCStore ? window.FCStore.getFxRate(c.currency || baseCurrency, baseCurrency) : 1;
    return s + (c.cycleSpend || 0) * fx;
  }, 0);
  if (!cards.length) {
    return /*#__PURE__*/React.createElement("div", {
      style: {
        display: 'flex',
        flexDirection: 'column',
        gap: 24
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
    }, "Cards"), /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: 13,
        color: 'var(--text-secondary)',
        marginTop: 4
      }
    }, "0 cards")), /*#__PURE__*/React.createElement("div", {
      style: {
        flex: 1
      }
    }), /*#__PURE__*/React.createElement("button", {
      className: "fc-btn fc-btn-primary",
      style: {
        height: 34
      },
      onClick: () => window.dispatchEvent(new CustomEvent('fc:edit-card'))
    }, /*#__PURE__*/React.createElement(Icon, {
      name: "plus",
      size: 14
    }), " Add card")), /*#__PURE__*/React.createElement("div", {
      className: "fc-card",
      style: {
        padding: 48,
        textAlign: 'center'
      }
    }, /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: 32,
        marginBottom: 12
      }
    }, "\uD83D\uDCB3"), /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: 18,
        fontWeight: 600,
        marginBottom: 6,
        fontFamily: 'var(--font-display)'
      }
    }, "Add a card"), /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: 14,
        color: 'var(--text-secondary)'
      }
    }, accounts.length ? 'Link a debit or credit card to one of your accounts.' : 'Add an account first, then attach cards to it.')));
  }

  // Map account ids → names so settlement summary doesn't hardcode any.
  function settlementAccount() {
    if (!credit.length) return null;
    const ids = credit.map(c => c.accountId).filter(Boolean);
    const acc = accounts.find(a => ids.includes(a.id));
    return acc ? acc.name : null;
  }
  return /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 24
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
  }, "Cards"), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 13,
      color: 'var(--text-secondary)',
      marginTop: 4
    }
  }, cards.length, " card", cards.length === 1 ? '' : 's', " \xB7 ", credit.length, " credit cycle", credit.length === 1 ? '' : 's', " pending settlement")), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1
    }
  }), /*#__PURE__*/React.createElement("button", {
    className: "fc-btn fc-btn-primary",
    style: {
      height: 34
    },
    onClick: () => window.dispatchEvent(new CustomEvent('fc:edit-card'))
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "plus",
    size: 14
  }), " Add card")), /*#__PURE__*/React.createElement(ScreenNudge, {
    id: "cards",
    data: data
  }), credit.length > 0 && /*#__PURE__*/React.createElement("div", {
    className: "fc-card",
    style: {
      padding: 24,
      display: 'flex',
      gap: 32,
      alignItems: 'flex-start'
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
      letterSpacing: '0.5px',
      textTransform: 'uppercase'
    }
  }, "Pending credit liability"), /*#__PURE__*/React.createElement(MoneyDisplay, {
    amount: -totalLiab,
    currency: baseCurrency,
    size: "display",
    colorize: true,
    blurred: blurred
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 13,
      color: 'var(--text-secondary)',
      marginTop: 6
    }
  }, settlementAccount() ? /*#__PURE__*/React.createElement(React.Fragment, null, "Settles against ", /*#__PURE__*/React.createElement("b", null, settlementAccount()), " on the dates below. The forecast already accounts for this.") : 'The forecast already accounts for upcoming settlements.')), /*#__PURE__*/React.createElement("div", {
    style: {
      width: 360
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      color: 'var(--text-tertiary)',
      fontWeight: 600,
      letterSpacing: '0.5px',
      textTransform: 'uppercase',
      marginBottom: 10
    }
  }, "Upcoming settlements"), credit.map(c => /*#__PURE__*/React.createElement("div", {
    key: c.id,
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 12,
      padding: '8px 0',
      borderTop: '1px solid var(--border)'
    }
  }, /*#__PURE__*/React.createElement(CardChip, {
    kind: c.network,
    small: true
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 13,
      fontWeight: 500
    }
  }, c.name || 'Card', " ", c.last4 ? '•• ' + c.last4 : ''), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      color: 'var(--text-tertiary)'
    }
  }, c.dueDate ? window.FC.localDate(c.dueDate).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric'
  }) : '—', c.statementDate ? ' · cycle ends ' + window.FC.localDate(c.statementDate).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric'
  }) : '')), /*#__PURE__*/React.createElement(MoneyDisplay, {
    amount: -(c.cycleSpend || 0) * (window.FCStore ? window.FCStore.getFxRate(c.currency || baseCurrency, baseCurrency) : 1),
    currency: baseCurrency,
    size: "body",
    colorize: true,
    blurred: blurred
  }))))), credit.length > 0 && /*#__PURE__*/React.createElement("h2", {
    style: {
      margin: '4px 0 -8px',
      fontSize: 16,
      fontWeight: 600
    }
  }, "Credit cards"), credit.length > 0 && /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'grid',
      gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
      gap: 16
    }
  }, credit.map(c => /*#__PURE__*/React.createElement(CreditCardTile, {
    key: c.id,
    card: c,
    blurred: blurred,
    baseCurrency: baseCurrency
  }))), debit.length > 0 && /*#__PURE__*/React.createElement("h2", {
    style: {
      margin: '4px 0 -8px',
      fontSize: 16,
      fontWeight: 600
    }
  }, "Debit cards"), debit.length > 0 && /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'grid',
      gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
      gap: 16
    }
  }, debit.map(c => /*#__PURE__*/React.createElement(DebitCardTile, {
    key: c.id,
    card: c,
    blurred: blurred,
    baseCurrency: baseCurrency
  }))));
};
function CardChip({
  kind,
  small
}) {
  const labels = {
    visa: 'VISA',
    mastercard: 'MC',
    amex: 'AMEX'
  };
  const colors = {
    visa: '#1a1f71',
    mastercard: '#eb001b',
    amex: '#016fd0'
  };
  return /*#__PURE__*/React.createElement("span", {
    style: {
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      width: small ? 32 : 44,
      height: small ? 22 : 28,
      borderRadius: 4,
      background: colors[kind] || 'var(--surface-sunken)',
      color: '#fff',
      fontSize: small ? 9 : 11,
      fontWeight: 700,
      letterSpacing: '0.04em',
      fontFamily: 'var(--font-mono)'
    }
  }, labels[kind]);
}
function CreditCardTile({
  card,
  blurred,
  baseCurrency
}) {
  const currency = card.currency || baseCurrency || 'EUR';
  return /*#__PURE__*/React.createElement("div", {
    onClick: () => window.dispatchEvent(new CustomEvent('fc:edit-card', {
      detail: {
        id: card.id
      }
    })),
    style: {
      borderRadius: 14,
      padding: 20,
      color: '#fff',
      background: 'linear-gradient(135deg, #1f2937, #0b1220)',
      display: 'flex',
      flexDirection: 'column',
      gap: 14,
      minHeight: 200,
      position: 'relative',
      overflow: 'hidden',
      border: '1px solid var(--border)',
      cursor: 'pointer'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'absolute',
      inset: 0,
      background: 'radial-gradient(ellipse at top right, var(--accent-tint), transparent 60%)',
      opacity: 0.25,
      pointerEvents: 'none'
    }
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'flex-start',
      justifyContent: 'space-between',
      position: 'relative'
    }
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 13,
      fontWeight: 600,
      letterSpacing: '-0.005em'
    }
  }, card.name), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      opacity: 0.6
    }
  }, card.accountName)), /*#__PURE__*/React.createElement(CardChip, {
    kind: card.network
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1
    }
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      fontFamily: 'var(--font-mono)',
      fontSize: 15,
      letterSpacing: '0.18em',
      opacity: 0.85
    }
  }, "\u2022\u2022\u2022\u2022 \u2022\u2022\u2022\u2022 \u2022\u2022\u2022\u2022 ", card.last4), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'flex-end',
      justifyContent: 'space-between'
    }
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 9,
      opacity: 0.55,
      fontWeight: 600,
      letterSpacing: '0.5px',
      textTransform: 'uppercase'
    }
  }, "Cycle spend"), /*#__PURE__*/React.createElement("div", {
    className: "tabular",
    style: {
      fontSize: 18,
      fontWeight: 600,
      filter: blurred ? 'blur(6px)' : undefined
    }
  }, formatMoney(card.cycleSpend || 0, currency)), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 10,
      opacity: 0.6
    }
  }, "of ", formatMoney(card.limit || card.creditLimit || 0, currency), " limit")), /*#__PURE__*/React.createElement("div", {
    style: {
      textAlign: 'right'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 9,
      opacity: 0.55,
      fontWeight: 600,
      letterSpacing: '0.5px',
      textTransform: 'uppercase'
    }
  }, "Settles"), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 13,
      fontWeight: 600
    }
  }, card.dueDate ? window.FC.localDate(card.dueDate).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric'
  }) : '—'))), (() => {
    const lim = card.limit || card.creditLimit || 0;
    const util = card.utilization != null ? card.utilization : lim > 0 ? Math.min(1, (card.cycleSpend || 0) / lim) : 0;
    return /*#__PURE__*/React.createElement("div", {
      style: {
        position: 'absolute',
        left: 20,
        right: 20,
        bottom: 8,
        height: 3,
        background: 'rgba(255,255,255,0.1)',
        borderRadius: 2
      }
    }, /*#__PURE__*/React.createElement("div", {
      style: {
        width: `${util * 100}%`,
        height: '100%',
        background: util > 0.7 ? 'var(--negative)' : '#fff',
        borderRadius: 2
      }
    }));
  })());
}
function DebitCardTile({
  card,
  blurred,
  baseCurrency
}) {
  const currency = card.currency || baseCurrency || 'EUR';
  return /*#__PURE__*/React.createElement("div", {
    className: "fc-card",
    style: {
      padding: 18,
      display: 'flex',
      alignItems: 'center',
      gap: 16,
      cursor: 'pointer'
    },
    onClick: () => window.dispatchEvent(new CustomEvent('fc:edit-card', {
      detail: {
        id: card.id
      }
    }))
  }, /*#__PURE__*/React.createElement(CardChip, {
    kind: card.network
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 14,
      fontWeight: 600
    }
  }, card.name, " ", /*#__PURE__*/React.createElement("span", {
    style: {
      color: 'var(--text-tertiary)',
      fontWeight: 500,
      fontFamily: 'var(--font-mono)'
    }
  }, "\u2022\u2022 ", card.last4)), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      color: 'var(--text-tertiary)'
    }
  }, card.accountName, " \xB7 settles instantly")), /*#__PURE__*/React.createElement("div", {
    style: {
      textAlign: 'right'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 10,
      color: 'var(--text-tertiary)',
      fontWeight: 600,
      letterSpacing: '0.4px',
      textTransform: 'uppercase'
    }
  }, "This month"), /*#__PURE__*/React.createElement(MoneyDisplay, {
    amount: -(card.cycleSpend || 0),
    currency: currency,
    size: "body",
    colorize: true,
    blurred: blurred
  })));
}

// ────────────────────────────────────────────────────────────
// Import staging — review CSV rows before commit.

window.FC.ImportScreen = function ImportScreen({
  data,
  blurred
}) {
  const s = data.importStaging;
  const [filter, setFilter] = React.useState('all');
  const filtered = s.rows_preview.filter(r => filter === 'all' ? true : r.status === filter);
  return /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 24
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
  }, "Import review"), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 13,
      color: 'var(--text-secondary)',
      marginTop: 4
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontFamily: 'var(--font-mono)'
    }
  }, s.file), " \xB7 ", s.bank, " \xB7 ", s.rows, " rows")), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1
    }
  }), /*#__PURE__*/React.createElement("button", {
    className: "fc-btn fc-btn-ghost",
    style: {
      height: 34
    }
  }, "Reject all"), /*#__PURE__*/React.createElement("button", {
    className: "fc-btn fc-btn-primary",
    style: {
      height: 34
    }
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "check",
    size: 14
  }), " Approve ", s.rows - s.duplicates)), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'grid',
      gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
      gap: 12
    }
  }, /*#__PURE__*/React.createElement(SummaryStat, {
    label: "Auto-categorized",
    value: s.autoMatched,
    accent: "var(--positive)"
  }), /*#__PURE__*/React.createElement(SummaryStat, {
    label: "Need review",
    value: s.needsCategory,
    accent: "var(--warning)"
  }), /*#__PURE__*/React.createElement(SummaryStat, {
    label: "Duplicates",
    value: s.duplicates,
    accent: "var(--negative)"
  }), /*#__PURE__*/React.createElement(SummaryStat, {
    label: "Total rows",
    value: s.rows
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      gap: 6,
      padding: 4,
      background: 'var(--surface-sunken)',
      borderRadius: 8,
      alignSelf: 'flex-start'
    }
  }, [['all', 'All'], ['auto', 'Auto'], ['review', 'Review'], ['needs', 'Uncategorized'], ['duplicate', 'Duplicates']].map(([v, l]) => /*#__PURE__*/React.createElement("button", {
    key: v,
    onClick: () => setFilter(v),
    style: {
      height: 28,
      padding: '0 12px',
      borderRadius: 6,
      fontSize: 12,
      fontWeight: 600,
      background: filter === v ? 'var(--surface)' : 'transparent',
      color: filter === v ? 'var(--text-primary)' : 'var(--text-secondary)',
      boxShadow: filter === v ? 'var(--shadow-card)' : 'none'
    }
  }, l))), /*#__PURE__*/React.createElement("div", {
    className: "fc-card",
    style: {
      padding: 0,
      overflow: 'hidden'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      padding: '10px 16px',
      borderBottom: '1px solid var(--border)',
      display: 'grid',
      gridTemplateColumns: '24px 90px 1fr 110px 200px 100px 80px',
      gap: 12,
      fontSize: 10,
      color: 'var(--text-tertiary)',
      fontWeight: 700,
      letterSpacing: '0.5px',
      textTransform: 'uppercase',
      background: 'var(--surface-sunken)'
    }
  }, /*#__PURE__*/React.createElement("span", null), /*#__PURE__*/React.createElement("span", null, "Date"), /*#__PURE__*/React.createElement("span", null, "Description"), /*#__PURE__*/React.createElement("span", {
    style: {
      textAlign: 'right'
    }
  }, "Amount"), /*#__PURE__*/React.createElement("span", null, "Suggested category"), /*#__PURE__*/React.createElement("span", null, "Confidence"), /*#__PURE__*/React.createElement("span", null)), filtered.map((r, i) => /*#__PURE__*/React.createElement("div", {
    key: r.id,
    style: {
      padding: '10px 16px',
      display: 'grid',
      gridTemplateColumns: '24px 90px 1fr 110px 200px 100px 80px',
      gap: 12,
      alignItems: 'center',
      fontSize: 13,
      borderBottom: i === filtered.length - 1 ? 'none' : '1px solid var(--border)',
      opacity: r.status === 'duplicate' ? 0.55 : 1
    }
  }, /*#__PURE__*/React.createElement("input", {
    type: "checkbox",
    defaultChecked: r.status !== 'duplicate',
    style: {
      accentColor: 'var(--accent)'
    }
  }), /*#__PURE__*/React.createElement("span", {
    className: "tabular",
    style: {
      fontSize: 12,
      color: 'var(--text-secondary)'
    }
  }, r.date.slice(5)), /*#__PURE__*/React.createElement("span", {
    style: {
      fontFamily: 'var(--font-mono)',
      fontSize: 12,
      whiteSpace: 'nowrap',
      overflow: 'hidden',
      textOverflow: 'ellipsis'
    }
  }, r.desc), /*#__PURE__*/React.createElement("span", {
    style: {
      textAlign: 'right'
    }
  }, /*#__PURE__*/React.createElement(MoneyDisplay, {
    amount: r.amount,
    currency: "EUR",
    size: "body",
    colorize: true,
    blurred: blurred
  })), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 12,
      padding: '3px 8px',
      borderRadius: 999,
      background: r.status === 'needs' ? 'var(--warning-soft)' : 'var(--accent-tint)',
      color: r.status === 'needs' ? 'var(--warning)' : 'var(--accent)',
      fontWeight: 500,
      justifySelf: 'start'
    }
  }, r.suggested), /*#__PURE__*/React.createElement(ConfidenceBar, {
    value: r.confidence
  }), /*#__PURE__*/React.createElement(StatusPill, {
    status: r.status === 'auto' ? 'on-track' : r.status === 'review' ? 'slipping' : r.status === 'needs' ? 'slipping' : 'off-track',
    label: r.status,
    icon: "\u25CF"
  })))));
};
function SummaryStat({
  label,
  value,
  accent
}) {
  return /*#__PURE__*/React.createElement("div", {
    className: "fc-card",
    style: {
      padding: 16,
      display: 'flex',
      flexDirection: 'column',
      gap: 4
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 10,
      color: 'var(--text-tertiary)',
      fontWeight: 600,
      letterSpacing: '0.5px',
      textTransform: 'uppercase'
    }
  }, label), /*#__PURE__*/React.createElement("div", {
    className: "tabular",
    style: {
      fontSize: 26,
      fontWeight: 600,
      color: accent || 'var(--text-primary)',
      letterSpacing: '-0.02em'
    }
  }, value));
}
function ConfidenceBar({
  value
}) {
  const pct = Math.round(value * 100);
  const color = value >= 0.85 ? 'var(--positive)' : value >= 0.6 ? 'var(--warning)' : 'var(--negative)';
  return /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 8
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1,
      height: 4,
      background: 'var(--surface-sunken)',
      borderRadius: 2,
      overflow: 'hidden'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      width: `${pct}%`,
      height: '100%',
      background: color
    }
  })), /*#__PURE__*/React.createElement("span", {
    className: "tabular",
    style: {
      fontSize: 11,
      color: 'var(--text-secondary)',
      fontWeight: 600,
      minWidth: 28
    }
  }, pct, "%"));
}

// ────────────────────────────────────────────────────────────
// "Can I afford this?" simulator — full screen.

window.FC.SimulatorScreen = function SimulatorScreen({
  data,
  blurred,
  displayFont
}) {
  const accounts = data.accounts || [];
  const [amount, setAmount] = React.useState(1200);
  const [from, setFrom] = React.useState(accounts[0] ? accounts[0].id : '');
  const [date, setDate] = React.useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 14);
    return window.FCStore && window.FCStore.ymdLocal ? window.FCStore.ymdLocal(d) : d.toISOString().slice(0, 10);
  });
  const [recurring, setRecurring] = React.useState(false);
  if (!accounts.length) {
    return /*#__PURE__*/React.createElement("div", {
      style: {
        display: 'flex',
        flexDirection: 'column',
        gap: 24
      }
    }, /*#__PURE__*/React.createElement("h1", {
      style: {
        margin: 0,
        fontSize: 28,
        lineHeight: '36px',
        fontWeight: 600,
        letterSpacing: '-0.02em'
      }
    }, "Can I afford this?"), /*#__PURE__*/React.createElement("div", {
      className: "fc-card",
      style: {
        padding: 48,
        textAlign: 'center'
      }
    }, /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: 32,
        marginBottom: 12
      }
    }, "\uD83D\uDCB8"), /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: 18,
        fontWeight: 600,
        marginBottom: 6,
        fontFamily: 'var(--font-display)'
      }
    }, "Add an account first"), /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: 14,
        color: 'var(--text-secondary)',
        marginBottom: 18
      }
    }, "The simulator needs at least one account to run hypotheticals against."), /*#__PURE__*/React.createElement("a", {
      href: "accounts.html",
      className: "fc-btn fc-btn-primary",
      style: {
        textDecoration: 'none'
      }
    }, /*#__PURE__*/React.createElement(Icon, {
      name: "plus",
      size: 14
    }), " Add account")));
  }
  const acc = accounts.find(a => a.id === from) || accounts[0];
  const projectedLow = acc.balance - amount - 350;
  const safe = projectedLow > 200;
  const goalsImpact = (data.goals || []).slice(0, 2);
  return /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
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
  }, "Can I afford this?"), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 13,
      color: 'var(--text-secondary)',
      marginTop: 4
    }
  }, "Simulate a purchase against your forecast and goals.")), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'grid',
      gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
      gap: 20,
      alignItems: 'flex-start'
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "fc-card",
    style: {
      padding: 24,
      display: 'flex',
      flexDirection: 'column',
      gap: 16
    }
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("label", {
    style: {
      fontSize: 11,
      color: 'var(--text-tertiary)',
      fontWeight: 600,
      letterSpacing: '0.5px',
      textTransform: 'uppercase'
    }
  }, "Amount"), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'baseline',
      gap: 6,
      marginTop: 6
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 24,
      color: 'var(--text-tertiary)'
    }
  }, "\u20AC"), /*#__PURE__*/React.createElement("input", {
    type: "number",
    value: amount,
    onChange: e => setAmount(+e.target.value || 0),
    className: "tabular",
    style: {
      fontSize: 38,
      fontFamily: 'var(--font-display)',
      fontWeight: 600,
      border: 'none',
      outline: 'none',
      background: 'transparent',
      color: 'var(--text-primary)',
      width: '100%',
      letterSpacing: '-0.02em'
    }
  })), /*#__PURE__*/React.createElement("input", {
    type: "range",
    min: "50",
    max: "6000",
    step: "50",
    value: amount,
    onChange: e => setAmount(+e.target.value),
    style: {
      width: '100%',
      accentColor: 'var(--accent)',
      marginTop: 8
    }
  })), /*#__PURE__*/React.createElement(FormRow, {
    label: "From"
  }, /*#__PURE__*/React.createElement("select", {
    value: from,
    onChange: e => setFrom(e.target.value),
    className: "fc-input"
  }, data.accounts.map(a => /*#__PURE__*/React.createElement("option", {
    key: a.id,
    value: a.id
  }, a.name)))), /*#__PURE__*/React.createElement(FormRow, {
    label: "Date"
  }, /*#__PURE__*/React.createElement("input", {
    type: "date",
    value: date,
    onChange: e => setDate(e.target.value),
    className: "fc-input"
  })), /*#__PURE__*/React.createElement(FormRow, {
    label: "Make this recurring"
  }, /*#__PURE__*/React.createElement("button", {
    onClick: () => setRecurring(!recurring),
    style: {
      width: 44,
      height: 24,
      borderRadius: 999,
      border: 'none',
      cursor: 'pointer',
      background: recurring ? 'var(--accent)' : 'var(--surface-sunken)',
      position: 'relative',
      transition: 'background 160ms'
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      position: 'absolute',
      top: 2,
      left: recurring ? 22 : 2,
      width: 20,
      height: 20,
      borderRadius: 10,
      background: '#fff',
      transition: 'left 160ms',
      boxShadow: '0 1px 3px rgba(0,0,0,0.2)'
    }
  }))), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      gap: 8,
      flexWrap: 'wrap',
      marginTop: 4
    }
  }, [['Camera', 1200], ['Flight', 380], ['Apartment deposit', 4500], ['Subscription', 49]].map(([l, v]) => /*#__PURE__*/React.createElement("button", {
    key: l,
    onClick: () => setAmount(v),
    style: {
      fontSize: 11,
      padding: '5px 10px',
      borderRadius: 999,
      border: '1px solid var(--border)',
      background: 'var(--surface)',
      color: 'var(--text-secondary)',
      cursor: 'pointer'
    }
  }, l, " \xB7 \u20AC", v)))), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 16
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "fc-card",
    style: {
      padding: 24,
      background: safe ? 'var(--positive-soft)' : 'var(--negative-soft)',
      borderColor: safe ? 'var(--positive)' : 'var(--negative)'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 12,
      marginBottom: 10
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      width: 36,
      height: 36,
      borderRadius: 18,
      background: safe ? 'var(--positive)' : 'var(--negative)',
      color: '#fff',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center'
    }
  }, /*#__PURE__*/React.createElement(Icon, {
    name: safe ? 'check' : 'alert',
    size: 18
  })), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 20,
      fontWeight: 600,
      color: safe ? 'var(--positive)' : 'var(--negative)',
      letterSpacing: '-0.01em'
    }
  }, safe ? 'You can afford this.' : 'Not without trade-offs.'), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 13,
      color: 'var(--text-secondary)',
      marginTop: 2
    }
  }, "Projected lowest balance over the next 60 days: ", /*#__PURE__*/React.createElement("b", {
    className: "tabular"
  }, formatMoney(projectedLow, 'EUR'))))), /*#__PURE__*/React.createElement("div", {
    style: {
      height: 90,
      background: 'var(--surface)',
      borderRadius: 8,
      padding: 12,
      position: 'relative',
      overflow: 'hidden'
    }
  }, /*#__PURE__*/React.createElement(ForecastMini, {
    blurred: blurred,
    amount: amount
  }))), /*#__PURE__*/React.createElement("div", {
    className: "fc-card",
    style: {
      padding: 20
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      color: 'var(--text-tertiary)',
      fontWeight: 600,
      letterSpacing: '0.5px',
      textTransform: 'uppercase',
      marginBottom: 12
    }
  }, "Impact on goals"), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 12
    }
  }, goalsImpact.map(g => {
    const hasContrib = g.contribMonthly > 0;
    const slip = hasContrib ? Math.round(amount / g.contribMonthly * 30) : 0;
    return /*#__PURE__*/React.createElement("div", {
      key: g.id,
      style: {
        display: 'flex',
        alignItems: 'center',
        gap: 12
      }
    }, /*#__PURE__*/React.createElement("div", {
      style: {
        width: 36,
        height: 36,
        borderRadius: 8,
        background: 'var(--surface-sunken)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontSize: 16
      }
    }, g.icon), /*#__PURE__*/React.createElement("div", {
      style: {
        flex: 1
      }
    }, /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: 13,
        fontWeight: 500
      }
    }, g.title), /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: 11,
        color: 'var(--text-tertiary)'
      }
    }, hasContrib ? /*#__PURE__*/React.createElement(React.Fragment, null, "Slips by ~", slip, " days \xB7 still ", window.FC.localDate(g.deadline).toLocaleDateString('en-US', {
      month: 'short',
      year: 'numeric'
    })) : /*#__PURE__*/React.createElement(React.Fragment, null, "No monthly contribution set"))), /*#__PURE__*/React.createElement("span", {
      className: "tabular",
      style: {
        fontSize: 12,
        fontWeight: 600,
        color: 'var(--warning)'
      }
    }, hasContrib ? '+' + slip + 'd' : '—'));
  }))), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      gap: 8
    }
  }, /*#__PURE__*/React.createElement("button", {
    className: "fc-btn fc-btn-secondary",
    style: {
      height: 36,
      flex: 1
    },
    onClick: () => {
      const name = prompt('Name this scenario:', `${formatMoney(amount, 'EUR')} on ${date}`);
      if (!name) return;
      const key = 'fc.simulator.scenarios';
      let saved = [];
      try {
        saved = JSON.parse(localStorage.getItem(key) || '[]');
      } catch (e) {
        saved = [];
      }
      saved.push({
        name,
        amount,
        from,
        date,
        recurring,
        savedAt: new Date().toISOString()
      });
      localStorage.setItem(key, JSON.stringify(saved));
      alert(`Saved "${name}". ${saved.length} scenario${saved.length === 1 ? '' : 's'} stored.`);
    }
  }, "Save scenario"), /*#__PURE__*/React.createElement("button", {
    className: "fc-btn fc-btn-primary",
    style: {
      height: 36,
      flex: 1
    },
    onClick: () => {
      if (recurring) {
        if (!confirm(`Create a monthly recurring rule of ${formatMoney(amount, 'EUR')} starting ${date}?`)) return;
        window.FCStore.create('recurring', {
          name: `Simulator: ${formatMoney(amount, acc.currency || 'EUR')}`,
          amount: Math.abs(amount),
          direction: 'out',
          currency: acc.currency || 'EUR',
          freq: 'monthly',
          nextDate: date,
          accountId: from,
          account: acc.name
        });
        window.dispatchEvent(new CustomEvent('fc:recurring-saved'));
        alert('Recurring rule added. View it on the Recurring page.');
      } else {
        const cur = acc.currency || 'EUR';
        const base = data.profile && data.profile.baseCurrency || 'EUR';
        const fx = window.FCStore.getFxRate(cur, base);
        if (!confirm(`Add a planned transaction of ${formatMoney(amount, cur)} on ${date}?`)) return;
        // Pending and dated ahead: the forecast sees it, today's balance does not.
        window.FCStore.create('transactions', {
          accountId: from,
          account: acc.name,
          description: 'Simulator: planned purchase',
          merchant: 'Simulator: planned purchase',
          categoryId: null,
          category: '',
          cat_icon: '\u2022',
          tags: [],
          date,
          amount: -Math.abs(amount),
          amountOriginal: -Math.abs(amount),
          currency: cur,
          currencyOriginal: cur,
          amountBase: cur === base ? -Math.abs(amount) : -Math.abs(amount) * fx,
          currencyConverted: cur === base ? null : -Math.abs(amount) * fx,
          fxRateSnapshot: fx,
          pending: true
        });
        window.dispatchEvent(new Event('fc:tx-saved'));
        alert('Planned transaction added (marked Pending). View it on the Transactions page.');
      }
    }
  }, "Add as planned tx")))));
};
function FormRow({
  label,
  children
}) {
  return /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 12
    }
  }, /*#__PURE__*/React.createElement("label", {
    style: {
      fontSize: 12,
      color: 'var(--text-secondary)',
      width: 120
    }
  }, label), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1
    }
  }, children));
}

// A sketch of "balance dips when the purchase lands", not a forecast: the
// numbers are invented. The caption under it says so.
function ForecastMini({
  amount,
  blurred
}) {
  const w = 600,
    h = 66;
  const pts = [];
  let v = 4287;
  for (let i = 0; i < 60; i++) {
    v += Math.sin(i * 0.5) * 80 - 30;
    if (i === 14) v -= amount;
    pts.push(v);
  }
  const min = Math.min(...pts),
    max = Math.max(...pts);
  const path = pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${i / (pts.length - 1) * w} ${h - (p - min) / (max - min || 1) * (h - 8) - 4}`).join(' ');
  return /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("svg", {
    width: "100%",
    height: h,
    viewBox: `0 0 ${w} ${h}`,
    preserveAspectRatio: "none",
    style: {
      filter: blurred ? 'blur(4px)' : undefined,
      opacity: 0.55
    }
  }, /*#__PURE__*/React.createElement("line", {
    x1: 14 / 59 * w,
    y1: "0",
    x2: 14 / 59 * w,
    y2: h,
    stroke: "var(--negative)",
    strokeWidth: "1",
    strokeDasharray: "2 2"
  }), /*#__PURE__*/React.createElement("path", {
    d: path,
    fill: "none",
    stroke: "var(--accent)",
    strokeWidth: "1.5"
  }), /*#__PURE__*/React.createElement("circle", {
    cx: 14 / 59 * w,
    cy: h - (pts[14] - min) / (max - min || 1) * (h - 8) - 4,
    r: "3",
    fill: "var(--negative)"
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      color: 'var(--text-tertiary)',
      marginTop: 4
    }
  }, "Illustrative shape, not your balance. Use Forecast for the real projection."));
}

// add an alert + check + lock + info icon support if missing — atoms.jsx covers core ones
