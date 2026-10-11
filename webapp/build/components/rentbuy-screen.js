// Generated from webapp/components/rentbuy-screen.jsx by tests/build-jsx.mjs. Edit the .jsx, then run `npm run build:jsx` in tests/.
// Rent vs. Buy screen — FC.RentBuyScreen.
//
// A what-if calculator over FCRentBuy. It reads three values from the user's
// data once, to prefill (rent, apport, currency), then the controls own the
// state. The single write path is "turn the down payment into a goal".

var {
  Icon,
  formatMoney
} = window.FC;

// Fields shown per preset, in display order. Keeping this as data rather than
// two hand-written forms means the France branch cannot drift out of sync with
// the engine's France defaults.
const GENERIC_FIELDS = [{
  key: 'price',
  label: 'Home price',
  min: 50000,
  max: 2000000,
  step: 10000,
  kind: 'money'
}, {
  key: 'downPct',
  label: 'Down payment',
  min: 0,
  max: 0.50,
  step: 0.01,
  kind: 'pct'
}, {
  key: 'rate',
  label: 'Mortgage rate',
  min: 0.01,
  max: 0.12,
  step: 0.001,
  kind: 'pct',
  market: 'mortgageUS30'
}, {
  key: 'termYears',
  label: 'Loan term',
  min: 10,
  max: 40,
  step: 1,
  kind: 'years'
}, {
  key: 'propertyTaxPct',
  label: 'Property tax',
  min: 0,
  max: 0.03,
  step: 0.001,
  kind: 'pct'
}, {
  key: 'maintenancePct',
  label: 'Maintenance',
  min: 0,
  max: 0.03,
  step: 0.001,
  kind: 'pct'
}, {
  key: 'homeGrowth',
  label: 'Home growth',
  min: -0.02,
  max: 0.10,
  step: 0.001,
  kind: 'pct'
}, {
  key: 'transactionPct',
  label: 'Round-trip costs',
  min: 0,
  max: 0.15,
  step: 0.001,
  kind: 'pct'
}, {
  key: 'rent0',
  label: 'Monthly rent',
  min: 300,
  max: 6000,
  step: 25,
  kind: 'money'
}, {
  key: 'rentGrowth',
  label: 'Rent growth',
  min: 0,
  max: 0.08,
  step: 0.001,
  kind: 'pct'
}, {
  key: 'investReturn',
  label: 'Investment return',
  min: 0,
  max: 0.12,
  step: 0.001,
  kind: 'pct',
  market: 'equityGlobal'
}, {
  key: 'horizonYears',
  label: 'Years you stay',
  min: 1,
  max: 40,
  step: 1,
  kind: 'years'
}];
const FRANCE_FIELDS = [{
  key: 'price',
  label: 'Prix du bien',
  min: 50000,
  max: 2000000,
  step: 10000,
  kind: 'money'
}, {
  key: 'downPct',
  label: 'Apport',
  min: 0,
  max: 0.50,
  step: 0.01,
  kind: 'pct'
}, {
  key: 'rate',
  label: 'Taux',
  min: 0.01,
  max: 0.12,
  step: 0.001,
  kind: 'pct',
  market: 'mortgageFR25'
}, {
  key: 'termYears',
  label: 'Duree',
  min: 10,
  max: 27,
  step: 1,
  kind: 'years'
}, {
  key: 'notairePct',
  label: 'Frais de notaire',
  min: 0,
  max: 0.10,
  step: 0.001,
  kind: 'pct'
}, {
  key: 'agencyPct',
  label: "Frais d'agence",
  min: 0,
  max: 0.08,
  step: 0.001,
  kind: 'pct'
}, {
  key: 'garantiePct',
  label: 'Garantie du pret',
  min: 0,
  max: 0.03,
  step: 0.001,
  kind: 'pct'
}, {
  key: 'adiPct',
  label: 'Assurance emprunteur',
  min: 0,
  max: 0.006,
  step: 0.0005,
  kind: 'pct'
}, {
  key: 'taxeFonciere',
  label: 'Taxe fonciere / an',
  min: 0,
  max: 6000,
  step: 50,
  kind: 'money'
}, {
  key: 'coproMonthly',
  label: 'Charges copro / mois',
  min: 0,
  max: 800,
  step: 10,
  kind: 'money'
}, {
  key: 'maintenancePct',
  label: 'Entretien',
  min: 0,
  max: 0.03,
  step: 0.001,
  kind: 'pct'
}, {
  key: 'homeGrowth',
  label: 'Appreciation',
  min: -0.02,
  max: 0.10,
  step: 0.001,
  kind: 'pct',
  market: 'housePriceFR'
}, {
  key: 'rent0',
  label: 'Loyer CC / mois',
  min: 300,
  max: 6000,
  step: 25,
  kind: 'money'
}, {
  key: 'rentGrowth',
  label: 'IRL (loyer)',
  min: 0,
  max: 0.08,
  step: 0.001,
  kind: 'pct',
  market: 'rentIndexFR'
}, {
  key: 'investReturn',
  label: 'Rendement brut',
  min: 0,
  max: 0.12,
  step: 0.001,
  kind: 'pct',
  market: 'equityGlobal'
}, {
  key: 'horizonYears',
  label: 'Horizon',
  min: 1,
  max: 40,
  step: 1,
  kind: 'years'
}];

// Category names that count as "this is what I pay to live somewhere" when
// prefilling the rent slider from the user's recurring rules.
const RENT_HINT = /rent|loyer|housing|logement|mortgage/i;

/**
 * Best-effort monthly rent from the user's recurring outflows.
 * Returns null when nothing looks like rent, so the caller keeps the preset
 * default. Tolerates both row shapes (category name vs categoryId).
 */
function guessMonthlyRent(data) {
  const rows = data && data.bills || [];
  let best = null;
  rows.forEach(r => {
    if (!r || r.direction === 'in') return;
    const label = [r.name, r.merchant, r.cat, r.category].filter(Boolean).join(' ');
    if (!RENT_HINT.test(label)) return;
    const amount = Math.abs(r.amount || 0);
    if (!amount) return;
    const monthly = r.freq === 'yearly' ? amount / 12 : r.freq === 'weekly' ? amount * 52 / 12 : amount;
    if (!best || monthly > best) best = monthly;
  });
  return best;
}
function clamp(v, lo, hi) {
  return Math.min(hi, Math.max(lo, v));
}
window.FC.RentBuyScreen = function RentBuyScreen({
  data,
  blurred,
  displayFont
}) {
  const engine = window.FCRentBuy;
  const currency = data && data.profile && data.profile.baseCurrency || 'EUR';
  const [preset, setPreset] = React.useState('generic');
  const [wrapper, setWrapper] = React.useState('cto');
  const [showExclusions, setShowExclusions] = React.useState(false);
  const [goalMsg, setGoalMsg] = React.useState('');

  // Prefill once per preset switch. After mount the controls own the state —
  // moving a slider must never be undone by a data refresh.
  const [inputs, setInputs] = React.useState(() => seed('generic'));
  function seed(which) {
    const base = Object.assign({}, engine.PRESETS[which]);
    const rent = guessMonthlyRent(data);
    if (rent) base.rent0 = Math.round(clamp(rent, 300, 6000));
    const nw = data && data.netWorthBase;
    if (typeof nw === 'number' && nw > 0 && base.price) {
      base.downPct = clamp(nw / base.price, 0, 0.5);
    }
    return base;
  }
  function switchPreset(which) {
    setPreset(which);
    setInputs(seed(which));
    setGoalMsg('');
  }
  function set(key, value) {
    setInputs(prev => Object.assign({}, prev, {
      [key]: value
    }));
  }
  const fields = preset === 'france' ? FRANCE_FIELDS : GENERIC_FIELDS;
  const result = engine.simulate(Object.assign({}, inputs, {
    preset,
    wrapperTaxRate: preset === 'france' ? engine.WRAPPERS[wrapper].rate : 0
  }));
  function createGoal() {
    const store = window.FCStore;
    if (!store || typeof store.create !== 'function') return;
    const target = Math.round(result.upfront);
    const title = preset === 'france' ? 'Apport + frais' : 'Home down payment';
    const due = new Date();
    due.setFullYear(due.getFullYear() + 3);
    const deadline = window.FCStore && window.FCStore.ymdLocal ? window.FCStore.ymdLocal(due) : due.toISOString().slice(0, 10);
    // Same shape GoalFormModal writes, so Goals and Home render it properly.
    store.create('goals', {
      title: title,
      name: title,
      type: 'save',
      target: target,
      current: 0,
      currency: currency,
      deadline: deadline,
      contribMonthly: Math.round(target / 36),
      icon: '\uD83C\uDFE0',
      status: 'on-track',
      linkedAccountId: null,
      linkedCategoryId: null,
      why: 'Upfront cash for a ' + formatMoney(inputs.price, currency, {
        decimals: 0
      }) + ' home'
    });
    window.dispatchEvent(new CustomEvent('fc:goal-saved'));
    setGoalMsg('Goal created for ' + formatMoney(target, currency, {
      decimals: 0
    }) + '.');
  }
  const money = v => formatMoney(Math.round(v), currency, {
    decimals: 0
  });
  return /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 24
    }
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("h1", {
    style: {
      margin: 0,
      fontSize: 'clamp(22px, 4vw, 28px)',
      lineHeight: 1.25,
      fontWeight: 600,
      letterSpacing: '-0.02em'
    }
  }, "Rent vs. buy"), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 13,
      color: 'var(--text-secondary)',
      marginTop: 4
    }
  }, "Buy a home, or rent and invest the difference? Compare where you land after ", inputs.horizonYears, " years.")), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      gap: 8
    }
  }, /*#__PURE__*/React.createElement(PresetTab, {
    active: preset === 'generic',
    onClick: () => switchPreset('generic'),
    label: "Generic"
  }), /*#__PURE__*/React.createElement(PresetTab, {
    active: preset === 'france',
    onClick: () => switchPreset('france'),
    label: "France (2026)"
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexWrap: 'wrap',
      gap: 20,
      alignItems: 'flex-start'
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "fc-card",
    style: {
      flex: '1 1 300px',
      maxWidth: 420,
      minWidth: 0,
      padding: 'clamp(16px, 3vw, 24px)',
      display: 'flex',
      flexDirection: 'column',
      gap: 14
    }
  }, fields.map(f => /*#__PURE__*/React.createElement(SliderRow, {
    key: f.key,
    field: f,
    value: inputs[f.key],
    currency: currency,
    onChange: v => set(f.key, v)
  })), preset === 'france' && /*#__PURE__*/React.createElement("div", {
    style: {
      borderTop: '1px solid var(--border)',
      paddingTop: 14
    }
  }, /*#__PURE__*/React.createElement("label", {
    style: {
      fontSize: 11,
      color: 'var(--text-tertiary)',
      fontWeight: 600,
      letterSpacing: '0.5px',
      textTransform: 'uppercase'
    }
  }, "Enveloppe d'investissement"), /*#__PURE__*/React.createElement("select", {
    value: wrapper,
    onChange: e => setWrapper(e.target.value),
    className: "fc-input",
    style: {
      marginTop: 6,
      width: '100%'
    }
  }, Object.keys(engine.WRAPPERS).map(k => /*#__PURE__*/React.createElement("option", {
    key: k,
    value: k
  }, engine.WRAPPERS[k].label, " \u2014 ", (engine.WRAPPERS[k].rate * 100).toFixed(1), "%"))), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      color: 'var(--text-tertiary)',
      marginTop: 6
    }
  }, "Tax on the renter's gains at the horizon. The home is a residence principale, so its own gain is untaxed."))), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: '3 1 380px',
      minWidth: 0,
      display: 'flex',
      flexDirection: 'column',
      gap: 20
    }
  }, /*#__PURE__*/React.createElement(Verdict, {
    result: result,
    money: money,
    years: inputs.horizonYears,
    blurred: blurred,
    displayFont: displayFont
  }), /*#__PURE__*/React.createElement("div", {
    className: "fc-card",
    style: {
      padding: 'clamp(16px, 3vw, 24px)',
      minWidth: 0
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 13,
      fontWeight: 600,
      marginBottom: 14
    }
  }, "Net position by year"), /*#__PURE__*/React.createElement(TrajectoryChart, {
    result: result,
    currency: currency,
    blurred: blurred
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      gap: 16,
      marginTop: 12,
      flexWrap: 'wrap'
    }
  }, /*#__PURE__*/React.createElement(Swatch, {
    color: "var(--accent)",
    label: "Buy"
  }), /*#__PURE__*/React.createElement(Swatch, {
    color: "var(--text-secondary)",
    label: "Rent + invest",
    dashed: true
  }))), /*#__PURE__*/React.createElement("div", {
    className: "fc-card",
    style: {
      padding: 'clamp(16px, 3vw, 24px)',
      display: 'flex',
      flexDirection: 'column',
      gap: 12,
      minWidth: 0
    }
  }, /*#__PURE__*/React.createElement(Line, {
    label: "Monthly mortgage payment",
    value: money(result.monthlyPayment)
  }), /*#__PURE__*/React.createElement(Line, {
    label: "Loan principal",
    value: money(result.loan)
  }), /*#__PURE__*/React.createElement(Line, {
    label: "Cash needed up front",
    value: money(result.upfront),
    strong: true
  }), preset === 'france' && /*#__PURE__*/React.createElement(Line, {
    label: "Tax paid by the renter at exit",
    value: money(result.rent.length ? result.rent[result.rent.length - 1].taxPaid : 0)
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      borderTop: '1px solid var(--border)',
      paddingTop: 12,
      display: 'flex',
      alignItems: 'center',
      gap: 12,
      flexWrap: 'wrap'
    }
  }, /*#__PURE__*/React.createElement("button", {
    className: "fc-btn fc-btn-primary",
    onClick: createGoal
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "target",
    size: 14
  }), " Turn the up-front cash into a goal"), goalMsg && /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 12,
      color: 'var(--positive)'
    }
  }, goalMsg))), /*#__PURE__*/React.createElement("div", {
    className: "fc-card",
    style: {
      padding: 'clamp(16px, 3vw, 24px)'
    }
  }, /*#__PURE__*/React.createElement("button", {
    onClick: () => setShowExclusions(s => !s),
    style: {
      background: 'transparent',
      border: 'none',
      padding: 0,
      cursor: 'pointer',
      color: 'var(--text-primary)',
      display: 'flex',
      alignItems: 'center',
      gap: 8,
      fontSize: 13,
      fontWeight: 600
    }
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "info",
    size: 14
  }), "What this model leaves out (", result.notModeled.length, ")"), showExclusions && /*#__PURE__*/React.createElement("ul", {
    style: {
      margin: '12px 0 0',
      paddingLeft: 20,
      fontSize: 12,
      color: 'var(--text-secondary)',
      lineHeight: '20px'
    }
  }, result.notModeled.map((s, i) => /*#__PURE__*/React.createElement("li", {
    key: i
  }, s)))), /*#__PURE__*/React.createElement(MarketSources, null))));
};

// ────────────────────────────────────────────────────────────

function PresetTab({
  active,
  onClick,
  label
}) {
  return /*#__PURE__*/React.createElement("button", {
    onClick: onClick,
    style: {
      padding: '7px 14px',
      borderRadius: 999,
      cursor: 'pointer',
      fontSize: 12,
      fontWeight: 600,
      border: '1px solid ' + (active ? 'var(--accent)' : 'var(--border)'),
      background: active ? 'var(--accent-tint)' : 'transparent',
      color: active ? 'var(--accent)' : 'var(--text-secondary)'
    }
  }, label);
}
function SliderRow({
  field,
  value,
  currency,
  onChange
}) {
  const shown = field.kind === 'pct' ? (value * 100).toFixed(field.step < 0.001 ? 2 : 1) + '%' : field.kind === 'years' ? value + (value === 1 ? ' yr' : ' yrs') : window.FC.formatMoney(value, currency, {
    decimals: 0
  });
  return /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'baseline'
    }
  }, /*#__PURE__*/React.createElement("label", {
    style: {
      fontSize: 12,
      color: 'var(--text-secondary)'
    }
  }, field.label), /*#__PURE__*/React.createElement("span", {
    className: "tabular",
    style: {
      fontSize: 13,
      fontWeight: 600
    }
  }, shown)), /*#__PURE__*/React.createElement("input", {
    type: "range",
    min: field.min,
    max: field.max,
    step: field.step,
    value: value,
    onChange: e => onChange(parseFloat(e.target.value)),
    style: {
      width: '100%',
      accentColor: 'var(--accent)',
      marginTop: 4
    }
  }), /*#__PURE__*/React.createElement(MarketHint, {
    field: field
  }));
}

// Shows the published figure behind a slider, so the gap between what the
// market last did and what the user is assuming stays visible.
//
// The "observed" series are printed as a contrast, never as the default: a
// quarterly year-on-year print is not a ten-year growth rate, and compounding
// one for a decade would swing the verdict on a single quarter of data.
function MarketHint({
  field
}) {
  const m = window.FCMarket;
  const s = field.market && m && m.series ? m.series(field.market) : null;
  if (!s) return null;
  const pct = (s.value * 100).toFixed(2).replace(/\.?0+$/, '') + '%';
  const word = s.kind === 'observed' ? 'Latest actual' : s.kind === 'spot' ? 'Market today' : 'Long-run outlook';
  return /*#__PURE__*/React.createElement("div", {
    title: s.source,
    style: {
      fontSize: 11,
      color: 'var(--text-tertiary)',
      marginTop: 2
    }
  }, word, ": ", /*#__PURE__*/React.createElement("span", {
    className: "tabular"
  }, pct), " - ", s.date);
}

// Provenance for every checked-in market figure.
//
// Finch never calls out to a rate feed, so these numbers are only as good as
// the last time someone re-read them. Saying when that was, out loud and in
// the UI, is the difference between a sourced assumption and a stale guess.
function MarketSources() {
  const [open, setOpen] = React.useState(false);
  const m = window.FCMarket;
  if (!m || !m.keys) return null;
  const stale = m.isStale();
  const age = m.ageMonths();
  return /*#__PURE__*/React.createElement("div", {
    className: "fc-card",
    style: {
      padding: 'clamp(16px, 3vw, 24px)'
    }
  }, /*#__PURE__*/React.createElement("button", {
    onClick: () => setOpen(o => !o),
    style: {
      background: 'transparent',
      border: 'none',
      padding: 0,
      cursor: 'pointer',
      color: 'var(--text-primary)',
      display: 'flex',
      alignItems: 'center',
      gap: 8,
      fontSize: 13,
      fontWeight: 600
    }
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "info",
    size: 14
  }), "Where these numbers come from"), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      color: stale ? 'var(--warning)' : 'var(--text-tertiary)',
      marginTop: 6
    }
  }, stale ? 'Last checked ' + age + ' months ago. Re-read them before you trust a verdict.' : 'Last checked ' + m.asOf + '.'), open && /*#__PURE__*/React.createElement("ul", {
    style: {
      margin: '12px 0 0',
      paddingLeft: 20,
      fontSize: 12,
      color: 'var(--text-secondary)',
      lineHeight: '20px'
    }
  }, m.keys().map(k => {
    const row = m.series(k);
    return /*#__PURE__*/React.createElement("li", {
      key: k,
      style: {
        marginBottom: 6
      }
    }, /*#__PURE__*/React.createElement("span", {
      style: {
        color: 'var(--text-primary)'
      }
    }, row.label), ' - ', /*#__PURE__*/React.createElement("span", {
      className: "tabular"
    }, (row.value * 100).toFixed(2).replace(/\.?0+$/, ''), "%"), /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: 11,
        color: 'var(--text-tertiary)'
      }
    }, row.source));
  })));
}
function Verdict({
  result,
  money,
  years,
  blurred,
  displayFont
}) {
  const wins = result.verdict;
  const tone = wins === 'even' ? 'var(--text-secondary)' : wins === 'buy' ? 'var(--positive)' : 'var(--accent)';
  const headline = wins === 'even' ? 'Too close to call' : wins === 'buy' ? 'Buying comes out ahead' : 'Renting + investing comes out ahead';
  const buyNW = result.buy.length ? result.buy[result.buy.length - 1].netWorth : 0;
  const rentNW = result.rent.length ? result.rent[result.rent.length - 1].netWorth : 0;
  return /*#__PURE__*/React.createElement("div", {
    className: "fc-card",
    style: {
      padding: 'clamp(16px, 3vw, 24px)',
      minWidth: 0,
      filter: blurred ? 'blur(6px)' : undefined
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      letterSpacing: '0.5px',
      textTransform: 'uppercase',
      color: 'var(--text-tertiary)',
      fontWeight: 600
    }
  }, "After ", years, " years"), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 'clamp(19px, 3.2vw, 24px)',
      lineHeight: 1.25,
      fontWeight: 600,
      color: tone,
      marginTop: 6,
      fontFamily: displayFont ? 'var(--font-display)' : undefined
    }
  }, headline), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 13,
      color: 'var(--text-secondary)',
      marginTop: 4
    }
  }, wins === 'even' ? 'The gap is ' + money(Math.abs(result.delta)) + ', inside the ' + money(result.band) + ' margin this model can actually resolve.' : 'By ' + money(Math.abs(result.delta)) + '.'), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      gap: 'clamp(18px, 4vw, 32px)',
      marginTop: 18,
      flexWrap: 'wrap'
    }
  }, /*#__PURE__*/React.createElement(Big, {
    label: "Buy",
    value: money(buyNW)
  }), /*#__PURE__*/React.createElement(Big, {
    label: "Rent + invest",
    value: money(rentNW)
  })));
}
function Big({
  label,
  value
}) {
  return /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      color: 'var(--text-tertiary)',
      fontWeight: 600,
      letterSpacing: '0.5px',
      textTransform: 'uppercase'
    }
  }, label), /*#__PURE__*/React.createElement("div", {
    className: "tabular",
    style: {
      fontSize: 'clamp(20px, 3.6vw, 26px)',
      fontWeight: 600,
      letterSpacing: '-0.02em',
      marginTop: 2
    }
  }, value));
}
function Line({
  label,
  value,
  strong
}) {
  return /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'baseline',
      gap: 12,
      flexWrap: 'wrap'
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 13,
      color: 'var(--text-secondary)'
    }
  }, label), /*#__PURE__*/React.createElement("span", {
    className: "tabular",
    style: {
      fontSize: 14,
      fontWeight: strong ? 700 : 500
    }
  }, value));
}
function Swatch({
  color,
  label,
  dashed
}) {
  return /*#__PURE__*/React.createElement("span", {
    style: {
      display: 'inline-flex',
      alignItems: 'center',
      gap: 6
    }
  }, /*#__PURE__*/React.createElement("svg", {
    width: "20",
    height: "6"
  }, /*#__PURE__*/React.createElement("line", {
    x1: "0",
    y1: "3",
    x2: "20",
    y2: "3",
    stroke: color,
    strokeWidth: "1.75",
    strokeDasharray: dashed ? '3 3' : undefined
  })), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 11,
      color: 'var(--text-secondary)',
      fontWeight: 500
    }
  }, label));
}

/** Two-line yearly trajectory, plus the "too close to call" band at the horizon. */
function TrajectoryChart({
  result,
  currency,
  blurred
}) {
  const w = 760,
    h = 280;
  const padL = 60,
    padR = 16,
    padT = 16,
    padB = 28;
  const innerW = w - padL - padR,
    innerH = h - padT - padB;
  const buy = result.buy,
    rent = result.rent;
  if (!buy.length) return null;
  const values = buy.map(p => p.netWorth).concat(rent.map(p => p.netWorth));
  let yMin = Math.min(0, Math.min.apply(null, values));
  let yMax = Math.max.apply(null, values);
  if (yMax === yMin) yMax = yMin + 1;
  const pad = (yMax - yMin) * 0.08;
  yMin -= pad;
  yMax += pad;
  const X = year => padL + (buy.length === 1 ? innerW / 2 : (year - 1) / (buy.length - 1) * innerW);
  const Y = v => padT + innerH - (v - yMin) / (yMax - yMin) * innerH;
  const path = rows => rows.map((p, i) => (i ? 'L' : 'M') + X(p.year) + ' ' + Y(p.netWorth)).join(' ');
  const ticks = 4;
  const yTicks = [];
  for (let i = 0; i <= ticks; i++) yTicks.push(yMin + (yMax - yMin) * i / ticks);
  const xTicks = buy.length <= 10 ? buy.map(p => p.year) : buy.filter(p => p.year % Math.ceil(buy.length / 8) === 0).map(p => p.year);
  const lastYear = buy[buy.length - 1].year;
  const mid = (buy[buy.length - 1].netWorth + rent[rent.length - 1].netWorth) / 2;
  return /*#__PURE__*/React.createElement("div", {
    style: {
      filter: blurred ? 'blur(6px)' : undefined,
      overflowX: 'auto'
    }
  }, /*#__PURE__*/React.createElement("svg", {
    width: "100%",
    viewBox: `0 0 ${w} ${h}`,
    style: {
      display: 'block',
      minWidth: 320
    }
  }, yTicks.map((t, i) => /*#__PURE__*/React.createElement("g", {
    key: i
  }, /*#__PURE__*/React.createElement("line", {
    x1: padL,
    x2: w - padR,
    y1: Y(t),
    y2: Y(t),
    stroke: "var(--border)",
    strokeWidth: "1"
  }), /*#__PURE__*/React.createElement("text", {
    x: padL - 8,
    y: Y(t) + 4,
    textAnchor: "end",
    fontSize: "10",
    fill: "var(--text-tertiary)",
    style: {
      fontVariantNumeric: 'tabular-nums'
    }
  }, Math.abs(t) >= 1000 ? `${Math.round(t / 1000)}k` : t.toFixed(0)))), xTicks.map((yr, i) => /*#__PURE__*/React.createElement("text", {
    key: i,
    x: X(yr),
    y: h - 8,
    textAnchor: "middle",
    fontSize: "10",
    fill: "var(--text-tertiary)"
  }, yr)), /*#__PURE__*/React.createElement("rect", {
    x: X(lastYear) - 6,
    y: Y(mid + result.band / 2),
    width: "12",
    height: Math.max(2, Math.abs(Y(mid + result.band / 2) - Y(mid - result.band / 2))),
    fill: "var(--text-tertiary)",
    opacity: "0.18"
  }), /*#__PURE__*/React.createElement("path", {
    d: path(rent),
    fill: "none",
    stroke: "var(--text-secondary)",
    strokeWidth: "1.75",
    strokeDasharray: "3 3"
  }), /*#__PURE__*/React.createElement("path", {
    d: path(buy),
    fill: "none",
    stroke: "var(--accent)",
    strokeWidth: "2"
  })));
}
