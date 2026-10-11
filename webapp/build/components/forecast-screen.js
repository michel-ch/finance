// Generated from webapp/components/forecast-screen.jsx by tests/build-jsx.mjs. Edit the .jsx, then run `npm run build:jsx` in tests/.
// Forecast screen — the signature visualization.
// Aggregate balance line: solid past, dashed future, variance band, event markers,
// red zone shading, goal overlays, and a "Simulate purchase" what-if input.

var {
  MoneyDisplay,
  StatusPill,
  Icon,
  formatMoney,
  ScreenNudge
} = window.FC;
window.FC.ForecastScreen = function ForecastScreen({
  blurred,
  data,
  displayFont
}) {
  const [horizon, setHorizon] = React.useState(60);
  const baseCurrency = data.profile && data.profile.baseCurrency || 'EUR';
  const [activeAccounts, setActiveAccounts] = React.useState(Object.fromEntries((data.accounts || []).map(a => [a.id, true])));
  // Accounts created while this page is open arrive through fc:account-saved;
  // they start selected like the others instead of silently excluded.
  React.useEffect(() => {
    setActiveAccounts(prev => {
      const next = Object.assign({}, prev);
      (data.accounts || []).forEach(a => {
        if (!(a.id in next)) next[a.id] = true;
      });
      return next;
    });
  }, [data.accounts]);
  const [sim, setSim] = React.useState({
    enabled: false,
    amount: 450,
    day: 14,
    currency: baseCurrency
  });
  const horizons = [30, 60, 90, 180, 365];

  // Rebuild projection whenever toggles or horizon change so per-account toggles
  // actually re-aggregate from the engine instead of fake-scaling the whole line.
  const selectedIds = Object.keys(activeAccounts).filter(id => activeAccounts[id]);
  const live = React.useMemo(() => {
    if (!selectedIds.length) return zeroForecast(horizon, data.today);
    return window.FCStore && typeof window.FCStore.buildForecast === 'function' ? window.FCStore.buildForecast({
      days: horizon,
      accountIds: selectedIds,
      baseCurrency
    }) : data.forecast || {
      history: [],
      projection: [],
      events: []
    };
  },
  // `data` changes on every fc:*-saved event; without it the projection
  // would ignore a transaction logged from this page until reload.
  [horizon, selectedIds.join(','), baseCurrency, data]);
  const fHistory = live.history || [];
  const fProjection = live.projection || [];
  const fEvents = live.events || [];
  if (!data.accounts.length || !fProjection.length) {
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
    }, "Forecast"), /*#__PURE__*/React.createElement("div", {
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
    }, "\uD83D\uDCC8"), /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: 18,
        fontWeight: 600,
        marginBottom: 6,
        fontFamily: 'var(--font-display)'
      }
    }, "Not enough data to forecast yet"), /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: 14,
        color: 'var(--text-secondary)',
        marginBottom: 18
      }
    }, !data.accounts.length ? 'Add an account first.' : 'Add at least one recurring expense to unlock the projection.'), /*#__PURE__*/React.createElement("div", {
      style: {
        display: 'inline-flex',
        gap: 10
      }
    }, /*#__PURE__*/React.createElement("a", {
      href: "accounts.html",
      className: "fc-btn fc-btn-secondary",
      style: {
        textDecoration: 'none'
      }
    }, "Accounts"), /*#__PURE__*/React.createElement("a", {
      href: "recurring.html",
      className: "fc-btn fc-btn-primary",
      style: {
        textDecoration: 'none'
      }
    }, "Add recurring"))));
  }

  // Projection is already pre-filtered by horizon and account selection in
  // FCStore.buildForecast above. History is unused until snapshots exist.
  const history = fHistory;
  const projection = fProjection;

  // apply simulation
  const simProjection = sim.enabled ? projection.map(p => ({
    ...p,
    v: p.d >= sim.day ? p.v - sim.amount : p.v
  })) : null;
  const lowest = projection.reduce((min, p) => p.v < min.v ? p : min, projection[0]);
  const lowestSim = simProjection ? simProjection.reduce((m, p) => p.v < m.v ? p : m, simProjection[0]) : null;
  const lowestDate = new Date(data.today);
  lowestDate.setDate(lowestDate.getDate() + lowest.d);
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
      gap: 24,
      flexWrap: 'wrap'
    }
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("h1", {
    style: {
      margin: 0,
      fontSize: 28,
      lineHeight: '36px',
      fontWeight: 600,
      letterSpacing: '-0.02em'
    }
  }, "Forecast"), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 13,
      color: 'var(--text-secondary)',
      marginTop: 4
    }
  }, "Layer\xA01 deterministic \xB7 Layer\xA02 behavioral variance band")), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1
    }
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      gap: 4,
      padding: 4,
      background: 'var(--surface-sunken)',
      borderRadius: 8
    }
  }, horizons.map(h => /*#__PURE__*/React.createElement("button", {
    key: h,
    onClick: () => setHorizon(h),
    style: {
      height: 28,
      padding: '0 12px',
      borderRadius: 6,
      fontSize: 12,
      fontWeight: 600,
      background: horizon === h ? 'var(--surface)' : 'transparent',
      color: horizon === h ? 'var(--text-primary)' : 'var(--text-secondary)',
      boxShadow: horizon === h ? 'var(--shadow-card)' : 'none'
    }
  }, h, "d")))), /*#__PURE__*/React.createElement(ScreenNudge, {
    id: "forecast",
    data: data
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'grid',
      gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
      gap: 12
    }
  }, /*#__PURE__*/React.createElement(StatTile, {
    label: "Today's liquid",
    value: projection[0]?.v,
    currency: baseCurrency,
    blurred: blurred,
    display: displayFont
  }), /*#__PURE__*/React.createElement(StatTile, {
    label: "Projected end",
    value: projection[projection.length - 1]?.v,
    currency: baseCurrency,
    blurred: blurred,
    sub: `in ${horizon}d`
  }), /*#__PURE__*/React.createElement(StatTile, {
    label: "Lowest point",
    value: lowest.v,
    blurred: blurred,
    currency: baseCurrency,
    status: lowest.v < 0 ? 'off-track' : lowest.v < 1500 ? 'slipping' : 'on-track',
    sub: lowestDate.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric'
    })
  }), /*#__PURE__*/React.createElement(StatTile, {
    label: "Net flow",
    value: projection[projection.length - 1]?.v - projection[0]?.v,
    currency: baseCurrency,
    blurred: blurred,
    signed: true,
    colorize: true,
    sub: "across horizon"
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'grid',
      gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
      gap: 20
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "fc-card",
    style: {
      padding: 24,
      display: 'flex',
      flexDirection: 'column',
      gap: 16
    }
  }, /*#__PURE__*/React.createElement(ChartLegend, null), /*#__PURE__*/React.createElement(ForecastChart, {
    history: history,
    projection: projection,
    events: fEvents,
    simProjection: simProjection,
    sim: sim,
    blurred: blurred,
    today: data.today,
    horizon: horizon
  }), /*#__PURE__*/React.createElement(SimulatorBar, {
    sim: sim,
    setSim: setSim,
    lowest: lowest,
    lowestSim: lowestSim,
    blurred: blurred,
    horizon: horizon,
    currency: baseCurrency
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 16
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "fc-card",
    style: {
      padding: 16
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      color: 'var(--text-tertiary)',
      fontWeight: 600,
      letterSpacing: '0.6px',
      textTransform: 'uppercase',
      marginBottom: 10
    }
  }, "Include accounts"), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 6
    }
  }, data.accounts.map(acc => /*#__PURE__*/React.createElement("button", {
    key: acc.id,
    onClick: () => setActiveAccounts(s => ({
      ...s,
      [acc.id]: !s[acc.id]
    })),
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 10,
      padding: '6px 8px',
      borderRadius: 6,
      background: 'transparent',
      textAlign: 'left'
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      width: 16,
      height: 16,
      borderRadius: 4,
      background: activeAccounts[acc.id] ? 'var(--accent)' : 'var(--surface-sunken)',
      border: `1px solid ${activeAccounts[acc.id] ? 'var(--accent)' : 'var(--border-strong)'}`,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      color: 'var(--accent-fg)',
      fontSize: 11
    }
  }, activeAccounts[acc.id] ? '✓' : ''), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 13,
      flex: 1,
      color: activeAccounts[acc.id] ? 'var(--text-primary)' : 'var(--text-tertiary)'
    }
  }, acc.name), /*#__PURE__*/React.createElement("span", {
    className: "tabular",
    style: {
      fontSize: 11,
      color: 'var(--text-tertiary)'
    }
  }, acc.currency))))), /*#__PURE__*/React.createElement("div", {
    className: "fc-card",
    style: {
      padding: 0,
      display: 'flex',
      flexDirection: 'column',
      minHeight: 0
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      padding: '14px 16px 10px',
      borderBottom: '1px solid var(--border)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      color: 'var(--text-tertiary)',
      fontWeight: 600,
      letterSpacing: '0.6px',
      textTransform: 'uppercase'
    }
  }, "Upcoming events"), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 11,
      color: 'var(--text-tertiary)'
    }
  }, fEvents.length, " in horizon")), /*#__PURE__*/React.createElement("div", {
    className: "fc-scroll",
    style: {
      overflow: 'auto',
      maxHeight: 320
    }
  }, fEvents.map((ev, i) => {
    const dt = window.FC.localDate(ev.date);
    const today0 = new Date(data.today);
    today0.setHours(0, 0, 0, 0);
    const daysOut = Math.round((dt - today0) / 86400000);
    const positive = ev.a > 0;
    return /*#__PURE__*/React.createElement("div", {
      key: i,
      style: {
        padding: '10px 16px',
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        borderBottom: '1px solid var(--border)'
      }
    }, /*#__PURE__*/React.createElement("div", {
      style: {
        width: 6,
        height: 6,
        borderRadius: 3,
        background: positive ? 'var(--positive)' : 'var(--accent)'
      }
    }), /*#__PURE__*/React.createElement("div", {
      style: {
        flex: 1,
        minWidth: 0
      }
    }, /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: 12,
        fontWeight: 500
      }
    }, ev.n), /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: 11,
        color: 'var(--text-tertiary)'
      }
    }, dt.toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric'
    }), " \xB7 in ", daysOut, "d")), /*#__PURE__*/React.createElement(MoneyDisplay, {
      amount: ev.a,
      currency: baseCurrency,
      size: "small",
      colorize: true,
      signed: true,
      blurred: blurred
    }));
  }))))));
};
function zeroForecast(days, today) {
  function ymd(d) {
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  const start = today ? new Date(today) : new Date();
  start.setHours(0, 0, 0, 0);
  const projection = [];
  for (let i = 0; i <= days; i++) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    projection.push({
      d: i,
      date: ymd(d),
      v: 0
    });
  }
  return {
    history: [],
    projection,
    events: []
  };
}
function StatTile({
  label,
  value = 0,
  currency = 'EUR',
  sub,
  blurred,
  signed,
  colorize,
  status,
  display
}) {
  return /*#__PURE__*/React.createElement("div", {
    className: "fc-card",
    style: {
      padding: 16,
      display: 'flex',
      flexDirection: 'column',
      gap: 6
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 6
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      color: 'var(--text-tertiary)',
      fontWeight: 600,
      letterSpacing: '0.6px',
      textTransform: 'uppercase'
    }
  }, label), status && /*#__PURE__*/React.createElement(StatusPill, {
    status: status
  })), /*#__PURE__*/React.createElement(MoneyDisplay, {
    amount: value,
    currency: currency,
    size: "h1",
    colorize: colorize,
    signed: signed,
    blurred: blurred,
    display: display
  }), sub && /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 12,
      color: 'var(--text-tertiary)'
    }
  }, sub));
}
function ChartLegend() {
  return /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 16,
      flexWrap: 'wrap'
    }
  }, /*#__PURE__*/React.createElement(Legend, {
    swatch: /*#__PURE__*/React.createElement("svg", {
      width: "20",
      height: "6"
    }, /*#__PURE__*/React.createElement("line", {
      x1: "0",
      y1: "3",
      x2: "20",
      y2: "3",
      stroke: "var(--accent)",
      strokeWidth: "1.75"
    })),
    label: "History"
  }), /*#__PURE__*/React.createElement(Legend, {
    swatch: /*#__PURE__*/React.createElement("svg", {
      width: "20",
      height: "6"
    }, /*#__PURE__*/React.createElement("line", {
      x1: "0",
      y1: "3",
      x2: "20",
      y2: "3",
      stroke: "var(--accent)",
      strokeWidth: "1.75",
      strokeDasharray: "3 3"
    })),
    label: "Layer 1 projection"
  }), /*#__PURE__*/React.createElement(Legend, {
    swatch: /*#__PURE__*/React.createElement("div", {
      style: {
        width: 20,
        height: 8,
        background: 'var(--forecast-band)',
        borderRadius: 1
      }
    }),
    label: "Layer 2 variance"
  }), /*#__PURE__*/React.createElement(Legend, {
    swatch: /*#__PURE__*/React.createElement("div", {
      style: {
        width: 8,
        height: 8,
        borderRadius: 4,
        background: 'var(--text-secondary)'
      }
    }),
    label: "Event"
  }), /*#__PURE__*/React.createElement(Legend, {
    swatch: /*#__PURE__*/React.createElement("div", {
      style: {
        width: 20,
        height: 8,
        background: 'var(--negative-soft)',
        borderRadius: 1
      }
    }),
    label: "Below zero"
  }));
}
function Legend({
  swatch,
  label
}) {
  return /*#__PURE__*/React.createElement("span", {
    style: {
      display: 'inline-flex',
      alignItems: 'center',
      gap: 6
    }
  }, swatch, /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 11,
      color: 'var(--text-secondary)',
      fontWeight: 500
    }
  }, label));
}

// ──────────────────────────────────────────────────────────
// Main forecast chart

function ForecastChart({
  history,
  projection,
  events,
  simProjection,
  sim,
  blurred,
  today,
  horizon
}) {
  const w = 800,
    h = 320;
  const padL = 56,
    padR = 16,
    padT = 16,
    padB = 32;
  const innerW = w - padL - padR,
    innerH = h - padT - padB;
  const all = [...history, ...projection];
  // Band: variance around projection. Anchor on history's last value when present,
  // otherwise on projection's first value (case for a fresh user with no snapshots).
  const histLast = history.length ? history[history.length - 1].v : projection[0] ? projection[0].v : 0;
  const band = projection.map(p => {
    const drift = p.d / horizon;
    const spread = histLast * 0.04 * Math.sqrt(p.d);
    return {
      d: p.d,
      low: p.v - spread,
      high: p.v + spread
    };
  });
  const allYs = [...all.map(p => p.v), ...band.map(b => b.low), ...band.map(b => b.high), 0];
  const minY = Math.min(...allYs);
  const maxY = Math.max(...allYs);
  const yRange = maxY - minY || 1;
  const padFrac = 0.08;
  const yMin = minY - yRange * padFrac;
  const yMax = maxY + yRange * padFrac;
  const yR = yMax - yMin;
  const xMin = -history.length + 1;
  const xMax = horizon;
  const xR = xMax - xMin;
  const X = d => padL + (d - xMin) / xR * innerW;
  const Y = v => padT + (1 - (v - yMin) / yR) * innerH;
  const Xidx = (i, total) => padL + i / (total - 1) * innerW;

  // build paths
  const histPath = history.map((p, i) => {
    const x = X(p.d),
      y = Y(p.v);
    return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`;
  }).join(' ');
  const projPath = projection.map((p, i) => {
    const x = X(p.d),
      y = Y(p.v);
    return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`;
  }).join(' ');

  // History area (skipped entirely when there is no history).
  const histArea = history.length ? histPath + ` L${X(history[history.length - 1].d).toFixed(1)} ${Y(yMin).toFixed(1)} L${X(history[0].d).toFixed(1)} ${Y(yMin).toFixed(1)} Z` : '';

  // band area
  const bandArea = (() => {
    const top = band.map((b, i) => `${i === 0 ? 'M' : 'L'}${X(b.d).toFixed(1)} ${Y(b.high).toFixed(1)}`).join(' ');
    const bot = [...band].reverse().map((b, i) => `L${X(b.d).toFixed(1)} ${Y(b.low).toFixed(1)}`).join(' ');
    return `${top} ${bot} Z`;
  })();

  // simulated path
  const simPath = simProjection ? simProjection.map((p, i) => `${i === 0 ? 'M' : 'L'}${X(p.d).toFixed(1)} ${Y(p.v).toFixed(1)}`).join(' ') : null;

  // y ticks
  const yTickCount = 5;
  const yTicks = Array.from({
    length: yTickCount + 1
  }, (_, i) => yMin + yR * i / yTickCount);
  // x ticks
  const xTickStep = horizon <= 30 ? 7 : horizon <= 90 ? 14 : horizon <= 180 ? 30 : 60;
  const xTicks = [];
  for (let d = -Math.floor(history.length / xTickStep) * xTickStep; d <= horizon; d += xTickStep) xTicks.push(d);

  // events within projection — map each engine event (keyed by ISO date) onto its
  // projection day-offset and running value so the marker sits on the line. Live
  // events are { date, t, n, a }; the old mock attached a `.event` to projection
  // rows, which the real engine no longer produces.
  const projByDate = {};
  projection.forEach(p => {
    projByDate[p.date] = p;
  });
  const eventsInWindow = (events || []).map(ev => {
    const p = projByDate[ev.date];
    return p ? {
      d: p.d,
      v: p.v,
      amount: ev.a,
      label: ev.n
    } : null;
  }).filter(Boolean);

  // zero zone
  const showZeroZone = yMin < 0;
  return /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'relative',
      filter: blurred ? 'blur(6px)' : undefined
    }
  }, /*#__PURE__*/React.createElement("svg", {
    width: "100%",
    viewBox: `0 0 ${w} ${h}`,
    preserveAspectRatio: "none",
    style: {
      display: 'block'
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
  }, t >= 1000 ? `${Math.round(t / 1000)}k` : t.toFixed(0), " \u20AC"))), showZeroZone && /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("rect", {
    x: padL,
    y: Y(0),
    width: innerW,
    height: Math.max(0, h - padB - Y(0)),
    fill: "var(--negative-soft)",
    opacity: "0.45"
  }), /*#__PURE__*/React.createElement("line", {
    x1: padL,
    x2: w - padR,
    y1: Y(0),
    y2: Y(0),
    stroke: "var(--negative)",
    strokeWidth: "1",
    strokeDasharray: "2 3",
    opacity: "0.6"
  })), xTicks.map((d, i) => {
    const dt = new Date(today);
    dt.setDate(dt.getDate() + d);
    const lbl = dt.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric'
    });
    return /*#__PURE__*/React.createElement("g", {
      key: i
    }, /*#__PURE__*/React.createElement("line", {
      x1: X(d),
      x2: X(d),
      y1: padT,
      y2: h - padB,
      stroke: "var(--grid-line)",
      strokeWidth: "1"
    }), /*#__PURE__*/React.createElement("text", {
      x: X(d),
      y: h - padB + 16,
      textAnchor: "middle",
      fontSize: "10",
      fill: "var(--text-tertiary)"
    }, lbl));
  }), /*#__PURE__*/React.createElement("line", {
    x1: X(0),
    x2: X(0),
    y1: padT,
    y2: h - padB,
    stroke: "var(--text-tertiary)",
    strokeOpacity: "0.5",
    strokeWidth: "1",
    strokeDasharray: "2 4"
  }), /*#__PURE__*/React.createElement("text", {
    x: X(0) + 6,
    y: padT + 12,
    fontSize: "10",
    fill: "var(--text-tertiary)",
    fontWeight: "600"
  }, "TODAY"), history.length > 0 && /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("path", {
    d: histArea,
    fill: "var(--accent-tint)",
    shapeRendering: "geometricPrecision"
  }), /*#__PURE__*/React.createElement("path", {
    d: histPath,
    fill: "none",
    stroke: "var(--accent)",
    strokeWidth: "1.5",
    strokeLinejoin: "miter",
    strokeLinecap: "butt",
    shapeRendering: "geometricPrecision"
  })), /*#__PURE__*/React.createElement("path", {
    d: bandArea,
    fill: "var(--forecast-band)"
  }), /*#__PURE__*/React.createElement("path", {
    d: projPath,
    fill: "none",
    stroke: "var(--accent)",
    strokeOpacity: "0.95",
    strokeWidth: "1.5",
    strokeDasharray: "4 3",
    strokeLinejoin: "miter",
    strokeLinecap: "butt",
    shapeRendering: "geometricPrecision"
  }), simPath && /*#__PURE__*/React.createElement("path", {
    d: simPath,
    fill: "none",
    stroke: "var(--negative)",
    strokeWidth: "1.5",
    strokeDasharray: "2 2",
    strokeLinejoin: "miter",
    strokeLinecap: "butt",
    shapeRendering: "geometricPrecision"
  }), eventsInWindow.map((p, i) => {
    const x = X(p.d),
      y = Y(p.v);
    const isIncome = p.amount > 0;
    return /*#__PURE__*/React.createElement("g", {
      key: i
    }, /*#__PURE__*/React.createElement("line", {
      x1: x,
      x2: x,
      y1: y,
      y2: h - padB,
      stroke: "var(--text-tertiary)",
      strokeOpacity: "0.18",
      strokeWidth: "1"
    }), /*#__PURE__*/React.createElement("circle", {
      cx: x,
      cy: y,
      r: "4",
      fill: "var(--surface)",
      stroke: isIncome ? 'var(--positive)' : 'var(--accent)',
      strokeWidth: "1.75"
    }), /*#__PURE__*/React.createElement("text", {
      x: x,
      y: y - 9,
      fontSize: "9.5",
      fill: "var(--text-secondary)",
      textAnchor: "middle",
      fontWeight: "500"
    }, p.label));
  }), sim.enabled && (() => {
    const day = sim.day;
    const p = projection.find(pp => pp.d === day);
    if (!p) return null;
    return /*#__PURE__*/React.createElement("g", null, /*#__PURE__*/React.createElement("line", {
      x1: X(day),
      x2: X(day),
      y1: padT,
      y2: h - padB,
      stroke: "var(--negative)",
      strokeWidth: "1",
      strokeDasharray: "2 3"
    }), /*#__PURE__*/React.createElement("circle", {
      cx: X(day),
      cy: Y(p.v - sim.amount),
      r: "5",
      fill: "var(--negative)",
      stroke: "var(--surface)",
      strokeWidth: "2"
    }), /*#__PURE__*/React.createElement("text", {
      x: X(day),
      y: padT + 12,
      fontSize: "10",
      fontWeight: "700",
      fill: "var(--negative)",
      textAnchor: "middle"
    }, "SIM"));
  })(), /*#__PURE__*/React.createElement("circle", {
    cx: X(0),
    cy: Y(histLast),
    r: "4.5",
    fill: "var(--surface)",
    stroke: "var(--accent)",
    strokeWidth: "2"
  })));
}

// ──────────────────────────────────────────────────────────
// Simulator bar

function SimulatorBar({
  sim,
  setSim,
  lowest,
  lowestSim,
  blurred,
  horizon,
  currency
}) {
  return /*#__PURE__*/React.createElement("div", {
    style: {
      borderTop: '1px solid var(--border)',
      paddingTop: 16,
      display: 'flex',
      alignItems: 'center',
      gap: 16,
      flexWrap: 'wrap'
    }
  }, /*#__PURE__*/React.createElement("button", {
    onClick: () => setSim(s => ({
      ...s,
      enabled: !s.enabled
    })),
    className: "fc-btn",
    style: {
      background: sim.enabled ? 'var(--negative-soft)' : 'var(--accent-tint)',
      color: sim.enabled ? 'var(--negative)' : 'var(--accent)',
      border: `1px solid ${sim.enabled ? 'var(--negative)' : 'var(--accent)'}`,
      fontWeight: 600
    }
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "sparkles",
    size: 14
  }), sim.enabled ? 'Stop simulation' : 'Simulate a purchase'), sim.enabled && /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement(SimField, {
    label: "Amount"
  }, /*#__PURE__*/React.createElement("span", {
    className: "tabular",
    style: {
      fontSize: 14,
      fontWeight: 600
    }
  }, currency), /*#__PURE__*/React.createElement("input", {
    type: "number",
    value: sim.amount,
    onChange: e => setSim(s => ({
      ...s,
      amount: +e.target.value
    })),
    style: {
      width: 80,
      height: 28,
      border: 'none',
      background: 'transparent',
      outline: 'none',
      fontWeight: 600,
      fontSize: 14,
      fontVariantNumeric: 'tabular-nums'
    }
  })), /*#__PURE__*/React.createElement(SimField, {
    label: "In"
  }, /*#__PURE__*/React.createElement("input", {
    type: "range",
    min: 1,
    max: horizon,
    value: Math.min(sim.day, horizon),
    onChange: e => setSim(s => ({
      ...s,
      day: +e.target.value
    })),
    style: {
      width: 120,
      accentColor: 'var(--negative)'
    }
  }), /*#__PURE__*/React.createElement("span", {
    className: "tabular",
    style: {
      fontSize: 13,
      fontWeight: 600,
      minWidth: 32
    }
  }, Math.min(sim.day, horizon), "d")), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1,
      minWidth: 200
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      color: 'var(--text-tertiary)',
      fontWeight: 600,
      letterSpacing: '0.4px',
      textTransform: 'uppercase'
    }
  }, "Impact on lowest point"), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 8,
      marginTop: 4
    }
  }, /*#__PURE__*/React.createElement(MoneyDisplay, {
    amount: lowest.v,
    currency: currency,
    size: "small",
    blurred: blurred
  }), /*#__PURE__*/React.createElement(Icon, {
    name: "arrow",
    size: 14,
    color: "var(--text-tertiary)"
  }), /*#__PURE__*/React.createElement(MoneyDisplay, {
    amount: lowestSim?.v ?? lowest.v,
    currency: currency,
    size: "small",
    colorize: (lowestSim?.v ?? lowest.v) < 0,
    blurred: blurred
  }), /*#__PURE__*/React.createElement(StatusPill, {
    status: (lowestSim?.v ?? lowest.v) < 0 ? 'off-track' : (lowestSim?.v ?? lowest.v) < 1500 ? 'slipping' : 'on-track'
  })))));
}
function SimField({
  label,
  children
}) {
  return /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 8,
      padding: '4px 12px',
      height: 36,
      background: 'var(--surface-sunken)',
      borderRadius: 8,
      border: '1px solid var(--border)'
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 10,
      color: 'var(--text-tertiary)',
      fontWeight: 600,
      letterSpacing: '0.5px',
      textTransform: 'uppercase'
    }
  }, label), children);
}
