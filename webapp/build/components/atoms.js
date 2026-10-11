// Generated from webapp/components/atoms.jsx by tests/build-jsx.mjs. Edit the .jsx, then run `npm run build:jsx` in tests/.
// Core atoms — MoneyDisplay, Sparkline, StatusPill, ProgressRing, Icons.
// All respect the global privacy-blur state and theme tokens.

const FC = window.FC || (window.FC = {});

// ──────────────────────────────────────────────────────────
// Currency formatting

const CURRENCY_SYMBOLS = {
  EUR: '€',
  USD: '$',
  GBP: '£',
  JPY: '¥',
  CHF: 'CHF'
};
FC.formatMoney = function (amount, currency = 'EUR', opts = {}) {
  const {
    signed = false,
    decimals = 2
  } = opts;
  const sym = CURRENCY_SYMBOLS[currency] || currency + ' ';
  const abs = Math.abs(amount);
  const neg = amount < 0;
  const fixed = abs.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals
  });
  // EUR uses suffix; others prefix
  const symFront = currency !== 'EUR';
  const body = symFront ? `${sym}${fixed}` : `${fixed} ${sym}`;
  if (signed && !neg) return `+${body}`;
  if (neg) return `−${body}`;
  return body;
};

// ──────────────────────────────────────────────────────────
// MoneyDisplay — single source of truth for monetary values

FC.MoneyDisplay = function MoneyDisplay({
  amount,
  currency = 'EUR',
  originalAmount,
  originalCurrency,
  size = 'body',
  // 'display' | 'h1' | 'h2' | 'body' | 'small' | 'micro'
  colorize = false,
  signed = false,
  blurred = false,
  display = false,
  // use display font?
  weight // optional override
}) {
  const sizeMap = {
    display: {
      fontSize: 48,
      lineHeight: '56px',
      fontWeight: 600,
      letterSpacing: '-0.02em'
    },
    h1: {
      fontSize: 28,
      lineHeight: '36px',
      fontWeight: 600,
      letterSpacing: '-0.01em'
    },
    h2: {
      fontSize: 20,
      lineHeight: '28px',
      fontWeight: 600
    },
    body: {
      fontSize: 15,
      lineHeight: '22px',
      fontWeight: 500
    },
    small: {
      fontSize: 13,
      lineHeight: '18px',
      fontWeight: 500
    },
    micro: {
      fontSize: 11,
      lineHeight: '14px',
      fontWeight: 600,
      letterSpacing: '0.4px',
      textTransform: 'uppercase'
    }
  };
  const sty = sizeMap[size] || sizeMap.body;
  if (weight) sty.fontWeight = weight;
  let color;
  if (colorize) {
    if (amount > 0) color = 'var(--positive)';else if (amount < 0) color = 'var(--negative)';else color = 'var(--text-primary)';
  }
  const formatted = FC.formatMoney(amount, currency, {
    signed
  });
  if (blurred) {
    // Replicate visual width with •
    const dotCount = Math.max(4, Math.round(formatted.length * 0.7));
    const dots = '•'.repeat(dotCount);
    return /*#__PURE__*/React.createElement("span", {
      className: "tabular fc-money-blurred",
      style: {
        ...sty,
        color,
        fontFamily: display ? 'var(--font-display)' : undefined
      }
    }, dots);
  }
  const main = /*#__PURE__*/React.createElement("span", {
    className: "tabular",
    style: {
      ...sty,
      color,
      fontFamily: display ? 'var(--font-display)' : undefined
    }
  }, formatted);
  if (originalAmount != null && originalCurrency && originalCurrency !== currency) {
    if (blurred) {
      const origStr = FC.formatMoney(originalAmount, originalCurrency, {
        signed
      });
      const dotCount = Math.max(4, Math.round(origStr.length * 0.7));
      return /*#__PURE__*/React.createElement("span", {
        style: {
          display: 'inline-flex',
          flexDirection: 'column',
          alignItems: 'flex-end'
        }
      }, /*#__PURE__*/React.createElement("span", {
        className: "tabular fc-money-blurred",
        style: {
          ...sty,
          color
        }
      }, '•'.repeat(dotCount)), /*#__PURE__*/React.createElement("span", {
        className: "tabular fc-money-blurred",
        style: {
          fontSize: 11,
          lineHeight: '14px',
          color: 'var(--text-tertiary)',
          fontWeight: 500
        }
      }, "\u2248 \u2022\u2022\u2022\u2022"));
    }
    return /*#__PURE__*/React.createElement("span", {
      style: {
        display: 'inline-flex',
        flexDirection: 'column',
        alignItems: 'flex-end'
      }
    }, /*#__PURE__*/React.createElement("span", {
      className: "tabular",
      style: {
        ...sty,
        color
      }
    }, FC.formatMoney(originalAmount, originalCurrency, {
      signed
    })), /*#__PURE__*/React.createElement("span", {
      className: "tabular",
      style: {
        fontSize: 11,
        lineHeight: '14px',
        color: 'var(--text-tertiary)',
        fontWeight: 500
      }
    }, "\u2248 ", FC.formatMoney(amount, currency)));
  }
  return main;
};

// ──────────────────────────────────────────────────────────
// Sparkline — tiny trend SVG

FC.Sparkline = function Sparkline({
  values,
  width = 80,
  height = 28,
  color,
  fillBelow = true,
  blurred = false
}) {
  if (!values || values.length === 0) return null;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;
  const stepX = width / (values.length - 1);
  const pts = values.map((v, i) => [i * stepX, height - (v - min) / range * (height - 4) - 2]);
  const path = pts.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
  const area = `${path} L${width} ${height} L0 ${height} Z`;
  const stroke = color || (values[values.length - 1] >= values[0] ? 'var(--positive)' : 'var(--negative)');
  const fillId = `spark-${Math.random().toString(36).slice(2, 8)}`;
  return /*#__PURE__*/React.createElement("svg", {
    width: width,
    height: height,
    viewBox: `0 0 ${width} ${height}`,
    style: {
      display: 'block',
      filter: blurred ? 'blur(4px)' : undefined
    }
  }, /*#__PURE__*/React.createElement("defs", null, /*#__PURE__*/React.createElement("linearGradient", {
    id: fillId,
    x1: "0",
    x2: "0",
    y1: "0",
    y2: "1"
  }, /*#__PURE__*/React.createElement("stop", {
    offset: "0%",
    stopColor: stroke,
    stopOpacity: "0.18"
  }), /*#__PURE__*/React.createElement("stop", {
    offset: "100%",
    stopColor: stroke,
    stopOpacity: "0"
  }))), fillBelow && /*#__PURE__*/React.createElement("path", {
    d: area,
    fill: `url(#${fillId})`
  }), /*#__PURE__*/React.createElement("path", {
    d: path,
    fill: "none",
    stroke: stroke,
    strokeWidth: "1.25",
    strokeLinecap: "butt",
    strokeLinejoin: "miter",
    shapeRendering: "geometricPrecision"
  }));
};

// ──────────────────────────────────────────────────────────
// StatusPill — on-track / slipping / off-track + generic

FC.StatusPill = function StatusPill({
  status = 'on-track',
  label,
  icon
}) {
  const map = {
    'on-track': {
      bg: 'var(--positive-soft)',
      fg: 'var(--positive)',
      dot: 'var(--positive)',
      text: label || 'On track',
      ico: '●'
    },
    'slipping': {
      bg: 'var(--warning-soft)',
      fg: 'var(--warning)',
      dot: 'var(--warning)',
      text: label || 'Slipping',
      ico: '◐'
    },
    'off-track': {
      bg: 'var(--negative-soft)',
      fg: 'var(--negative)',
      dot: 'var(--negative)',
      text: label || 'Off track',
      ico: '✕'
    },
    'pending': {
      bg: 'var(--surface-sunken)',
      fg: 'var(--text-secondary)',
      dot: 'var(--text-tertiary)',
      text: label || 'Pending',
      ico: '◌'
    },
    'forecast': {
      bg: 'var(--accent-tint)',
      fg: 'var(--accent)',
      dot: 'var(--accent)',
      text: label || 'Forecast',
      ico: '◇'
    }
  };
  const s = map[status] || map['on-track'];
  return /*#__PURE__*/React.createElement("span", {
    className: "fc-pill",
    style: {
      background: s.bg,
      color: s.fg
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 8
    }
  }, icon || s.ico), s.text);
};

// ──────────────────────────────────────────────────────────
// ProgressRing — circular progress for goals

FC.ProgressRing = function ProgressRing({
  value = 0,
  size = 64,
  stroke = 6,
  color,
  trackColor,
  status,
  label,
  showPercent = true
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const offset = c - Math.min(value, 1) * c;
  const finalColor = color || (status === 'off-track' ? 'var(--negative)' : status === 'slipping' ? 'var(--warning)' : 'var(--accent)');
  const track = trackColor || 'var(--border)';
  return /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'relative',
      width: size,
      height: size,
      flex: 'none'
    }
  }, /*#__PURE__*/React.createElement("svg", {
    width: size,
    height: size
  }, /*#__PURE__*/React.createElement("circle", {
    cx: size / 2,
    cy: size / 2,
    r: r,
    fill: "none",
    stroke: track,
    strokeWidth: stroke
  }), /*#__PURE__*/React.createElement("circle", {
    cx: size / 2,
    cy: size / 2,
    r: r,
    fill: "none",
    stroke: finalColor,
    strokeWidth: stroke,
    strokeLinecap: "round",
    strokeDasharray: c,
    strokeDashoffset: offset,
    transform: `rotate(-90 ${size / 2} ${size / 2})`,
    style: {
      transition: 'stroke-dashoffset 600ms var(--ease)'
    }
  })), showPercent && /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'absolute',
      inset: 0,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      fontSize: size > 80 ? 18 : 13,
      fontWeight: 600,
      color: 'var(--text-primary)',
      fontVariantNumeric: 'tabular-nums'
    }
  }, label || `${Math.round(value * 100)}%`));
};

// ──────────────────────────────────────────────────────────
// Lucide-ish icons (1.5px stroke)

FC.Icon = function Icon({
  name,
  size = 20,
  color = 'currentColor',
  strokeWidth = 1.75
}) {
  const paths = {
    home: /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("path", {
      d: "M3 10.5 12 3l9 7.5"
    }), /*#__PURE__*/React.createElement("path", {
      d: "M5 9.5V21h14V9.5"
    })),
    wallet: /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("path", {
      d: "M3 7h15a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z"
    }), /*#__PURE__*/React.createElement("path", {
      d: "M3 7V6a2 2 0 0 1 2-2h11"
    }), /*#__PURE__*/React.createElement("circle", {
      cx: "17",
      cy: "14",
      r: "1.4"
    })),
    list: /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("path", {
      d: "M8 6h13"
    }), /*#__PURE__*/React.createElement("path", {
      d: "M8 12h13"
    }), /*#__PURE__*/React.createElement("path", {
      d: "M8 18h13"
    }), /*#__PURE__*/React.createElement("circle", {
      cx: "3.5",
      cy: "6",
      r: "1"
    }), /*#__PURE__*/React.createElement("circle", {
      cx: "3.5",
      cy: "12",
      r: "1"
    }), /*#__PURE__*/React.createElement("circle", {
      cx: "3.5",
      cy: "18",
      r: "1"
    })),
    trend: /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("path", {
      d: "m3 17 6-6 4 4 8-8"
    }), /*#__PURE__*/React.createElement("path", {
      d: "M14 7h7v7"
    })),
    target: /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("circle", {
      cx: "12",
      cy: "12",
      r: "9"
    }), /*#__PURE__*/React.createElement("circle", {
      cx: "12",
      cy: "12",
      r: "5"
    }), /*#__PURE__*/React.createElement("circle", {
      cx: "12",
      cy: "12",
      r: "1.2"
    })),
    pie: /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("path", {
      d: "M21 12a9 9 0 1 1-9-9v9h9Z"
    }), /*#__PURE__*/React.createElement("path", {
      d: "M14 4.2A9 9 0 0 1 19.8 10H14V4.2Z"
    })),
    repeat: /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("path", {
      d: "M3 12a9 9 0 0 1 15.5-6.3L21 8"
    }), /*#__PURE__*/React.createElement("path", {
      d: "M21 4v4h-4"
    }), /*#__PURE__*/React.createElement("path", {
      d: "M21 12a9 9 0 0 1-15.5 6.3L3 16"
    }), /*#__PURE__*/React.createElement("path", {
      d: "M3 20v-4h4"
    })),
    chart: /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("path", {
      d: "M3 3v18h18"
    }), /*#__PURE__*/React.createElement("path", {
      d: "M7 14l4-4 4 3 5-7"
    })),
    coins: /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("circle", {
      cx: "9",
      cy: "9",
      r: "6"
    }), /*#__PURE__*/React.createElement("path", {
      d: "M14.5 8.5A6 6 0 0 1 21 14.5a6 6 0 0 1-9.5 5"
    })),
    settings: /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("circle", {
      cx: "12",
      cy: "12",
      r: "3"
    }), /*#__PURE__*/React.createElement("path", {
      d: "M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 0 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 0 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 0 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 0 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z"
    })),
    eye: /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("path", {
      d: "M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"
    }), /*#__PURE__*/React.createElement("circle", {
      cx: "12",
      cy: "12",
      r: "3"
    })),
    'eye-off': /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("path", {
      d: "m3 3 18 18"
    }), /*#__PURE__*/React.createElement("path", {
      d: "M10.6 6.1A10 10 0 0 1 12 6c6.5 0 10 7 10 7a18 18 0 0 1-3 3.6"
    }), /*#__PURE__*/React.createElement("path", {
      d: "M6.6 6.6A18 18 0 0 0 2 12s3.5 7 10 7c1.6 0 3-.3 4.3-.8"
    }), /*#__PURE__*/React.createElement("path", {
      d: "M14.1 14.1A3 3 0 0 1 9.9 9.9"
    })),
    plus: /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("path", {
      d: "M12 5v14"
    }), /*#__PURE__*/React.createElement("path", {
      d: "M5 12h14"
    })),
    search: /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("circle", {
      cx: "11",
      cy: "11",
      r: "7"
    }), /*#__PURE__*/React.createElement("path", {
      d: "m20 20-4-4"
    })),
    filter: /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("path", {
      d: "M3 5h18"
    }), /*#__PURE__*/React.createElement("path", {
      d: "M6 12h12"
    }), /*#__PURE__*/React.createElement("path", {
      d: "M10 19h4"
    })),
    chevron: /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("path", {
      d: "m9 6 6 6-6 6"
    })),
    'chevron-down': /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("path", {
      d: "m6 9 6 6 6-6"
    })),
    arrow: /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("path", {
      d: "M5 12h14"
    }), /*#__PURE__*/React.createElement("path", {
      d: "m13 6 6 6-6 6"
    })),
    'arrow-up': /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("path", {
      d: "M12 19V5"
    }), /*#__PURE__*/React.createElement("path", {
      d: "m6 11 6-6 6 6"
    })),
    'arrow-down': /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("path", {
      d: "M12 5v14"
    }), /*#__PURE__*/React.createElement("path", {
      d: "m18 13-6 6-6-6"
    })),
    bell: /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("path", {
      d: "M6 8a6 6 0 0 1 12 0c0 7 3 8 3 8H3s3-1 3-8"
    }), /*#__PURE__*/React.createElement("path", {
      d: "M10 21h4"
    })),
    calendar: /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("rect", {
      x: "3",
      y: "5",
      width: "18",
      height: "16",
      rx: "2"
    }), /*#__PURE__*/React.createElement("path", {
      d: "M3 10h18"
    }), /*#__PURE__*/React.createElement("path", {
      d: "M8 3v4"
    }), /*#__PURE__*/React.createElement("path", {
      d: "M16 3v4"
    })),
    sparkles: /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("path", {
      d: "M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6 8 8M16 16l2.4 2.4M18.4 5.6 16 8M8 16l-2.4 2.4"
    })),
    sun: /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("circle", {
      cx: "12",
      cy: "12",
      r: "4"
    }), /*#__PURE__*/React.createElement("path", {
      d: "M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"
    })),
    moon: /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("path", {
      d: "M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z"
    })),
    check: /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("path", {
      d: "m4 12 5 5L20 6"
    })),
    alert: /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("path", {
      d: "M12 9v4"
    }), /*#__PURE__*/React.createElement("path", {
      d: "M12 17h.01"
    }), /*#__PURE__*/React.createElement("path", {
      d: "M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z"
    })),
    lock: /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("rect", {
      x: "4",
      y: "11",
      width: "16",
      height: "10",
      rx: "2"
    }), /*#__PURE__*/React.createElement("path", {
      d: "M8 11V7a4 4 0 0 1 8 0v4"
    })),
    info: /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("circle", {
      cx: "12",
      cy: "12",
      r: "9"
    }), /*#__PURE__*/React.createElement("path", {
      d: "M12 11v6"
    }), /*#__PURE__*/React.createElement("path", {
      d: "M12 7h.01"
    })),
    upload: /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("path", {
      d: "M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"
    }), /*#__PURE__*/React.createElement("path", {
      d: "m17 8-5-5-5 5"
    }), /*#__PURE__*/React.createElement("path", {
      d: "M12 3v12"
    })),
    user: /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("circle", {
      cx: "12",
      cy: "8",
      r: "4"
    }), /*#__PURE__*/React.createElement("path", {
      d: "M4 21a8 8 0 0 1 16 0"
    })),
    'credit-card': /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("rect", {
      x: "3",
      y: "6",
      width: "18",
      height: "13",
      rx: "2"
    }), /*#__PURE__*/React.createElement("path", {
      d: "M3 11h18"
    }), /*#__PURE__*/React.createElement("path", {
      d: "M7 16h4"
    })),
    sim: /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("path", {
      d: "M12 3v18"
    }), /*#__PURE__*/React.createElement("path", {
      d: "M3 12h18"
    }), /*#__PURE__*/React.createElement("circle", {
      cx: "12",
      cy: "12",
      r: "9"
    })),
    grid: /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("rect", {
      x: "3",
      y: "3",
      width: "7",
      height: "7",
      rx: "1"
    }), /*#__PURE__*/React.createElement("rect", {
      x: "14",
      y: "3",
      width: "7",
      height: "7",
      rx: "1"
    }), /*#__PURE__*/React.createElement("rect", {
      x: "3",
      y: "14",
      width: "7",
      height: "7",
      rx: "1"
    }), /*#__PURE__*/React.createElement("rect", {
      x: "14",
      y: "14",
      width: "7",
      height: "7",
      rx: "1"
    })),
    sliders: /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("path", {
      d: "M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3"
    }), /*#__PURE__*/React.createElement("path", {
      d: "M1 14h6M9 8h6M17 16h6"
    })),
    play: /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("path", {
      d: "m6 4 14 8-14 8V4Z"
    })),
    star: /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("path", {
      d: "m12 2 3 7 7 .8-5.2 4.7L18.4 22 12 18l-6.4 4 1.6-7.5L2 9.8l7-.8L12 2Z"
    })),
    coffee: /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("path", {
      d: "M3 8h14v6a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V8Z"
    }), /*#__PURE__*/React.createElement("path", {
      d: "M17 11h2a3 3 0 0 1 0 6h-2"
    }), /*#__PURE__*/React.createElement("path", {
      d: "M7 4v2M11 4v2"
    })),
    car: /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("path", {
      d: "M5 15V9l1.5-3.5A2 2 0 0 1 8.3 4h7.4a2 2 0 0 1 1.8 1.5L19 9v6"
    }), /*#__PURE__*/React.createElement("circle", {
      cx: "8",
      cy: "15",
      r: "2"
    }), /*#__PURE__*/React.createElement("circle", {
      cx: "16",
      cy: "15",
      r: "2"
    }), /*#__PURE__*/React.createElement("path", {
      d: "M3 11h2M19 11h2"
    })),
    bag: /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("path", {
      d: "M5 8h14l-1.2 11.2A2 2 0 0 1 15.8 21H8.2a2 2 0 0 1-2-1.8L5 8Z"
    }), /*#__PURE__*/React.createElement("path", {
      d: "M9 8a3 3 0 0 1 6 0"
    })),
    zap: /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("path", {
      d: "M13 2 4 14h7l-1 8 9-12h-7l1-8Z"
    })),
    drop: /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("path", {
      d: "M12 3s7 7.5 7 12a7 7 0 0 1-14 0c0-4.5 7-12 7-12Z"
    })),
    'box': /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("path", {
      d: "M3 7 12 3l9 4v10l-9 4-9-4V7Z"
    }), /*#__PURE__*/React.createElement("path", {
      d: "m3 7 9 4 9-4M12 11v10"
    })),
    trash: /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("path", {
      d: "M3 6h18"
    }), /*#__PURE__*/React.createElement("path", {
      d: "M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"
    }), /*#__PURE__*/React.createElement("path", {
      d: "M6 6v14a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V6"
    }), /*#__PURE__*/React.createElement("path", {
      d: "M10 11v6M14 11v6"
    })),
    shield: /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("path", {
      d: "M12 3l7 3v6c0 4-3 7-7 8-4-1-7-4-7-8V6l7-3Z"
    })),
    x: /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("path", {
      d: "M18 6 6 18M6 6l12 12"
    }))
  };
  return /*#__PURE__*/React.createElement("svg", {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: color,
    strokeWidth: strokeWidth,
    strokeLinecap: "round",
    strokeLinejoin: "round",
    style: {
      display: 'block',
      flex: 'none'
    }
  }, paths[name] || null);
};

// ──────────────────────────────────────────────────────────
// Avatar (initials)

FC.Avatar = function Avatar({
  initials,
  size = 32,
  color
}) {
  const bg = color || 'var(--accent)';
  return /*#__PURE__*/React.createElement("div", {
    style: {
      width: size,
      height: size,
      borderRadius: '50%',
      background: bg,
      color: 'var(--accent-fg)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      fontSize: size * 0.4,
      fontWeight: 600,
      letterSpacing: '0.03em',
      flex: 'none'
    }
  }, initials);
};

// ──────────────────────────────────────────────────────────
// Nudge — the motivational callout used across the money screens.
//
// Takes the object FCInsights.nudge() returns and renders it, or renders
// nothing when there is nothing honest to say. Screens can pass the engine
// result straight through without a null check of their own.

FC.Nudge = function Nudge({
  nudge,
  onNav,
  style
}) {
  if (!nudge || !nudge.title) return null;
  const tones = {
    good: {
      border: 'var(--positive)',
      tint: 'var(--positive-soft)',
      icon: 'check',
      color: 'var(--positive)'
    },
    warn: {
      border: 'var(--warning)',
      tint: 'var(--warning-soft)',
      icon: 'alert',
      color: 'var(--warning)'
    },
    bad: {
      border: 'var(--negative)',
      tint: 'var(--negative-soft)',
      icon: 'alert',
      color: 'var(--negative)'
    },
    neutral: {
      border: 'var(--border)',
      tint: 'var(--surface-sunken)',
      icon: 'info',
      color: 'var(--text-secondary)'
    }
  };
  const t = tones[nudge.tone] || tones.neutral;
  return /*#__PURE__*/React.createElement("div", {
    style: Object.assign({
      display: 'flex',
      alignItems: 'flex-start',
      gap: 12,
      padding: '14px 16px',
      borderRadius: 12,
      minWidth: 0,
      background: t.tint,
      borderLeft: '3px solid ' + t.border
    }, style)
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      color: t.color,
      flex: 'none',
      marginTop: 1
    }
  }, /*#__PURE__*/React.createElement(FC.Icon, {
    name: t.icon,
    size: 17
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1,
      minWidth: 0
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 14,
      fontWeight: 600,
      lineHeight: '20px'
    }
  }, nudge.title), nudge.detail && /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 12,
      color: 'var(--text-secondary)',
      marginTop: 3,
      lineHeight: '18px'
    }
  }, nudge.detail)), nudge.action && onNav && /*#__PURE__*/React.createElement("button", {
    className: "fc-btn fc-btn-ghost",
    style: {
      height: 28,
      flex: 'none',
      fontSize: 12
    },
    onClick: () => onNav(nudge.action)
  }, "Look"));
};

// Screen-level convenience wrapper: asks the engine for this screen's single
// most actionable message and renders it, or renders nothing. Keeps the ctx
// plumbing in one place so a screen only needs one line.

// The one number Home holds the user to: the share of income they said they
// would keep. Reads FCInsights.savingsPlan and says, in one breath, where the
// month stands and the single cut that fixes it. Same voice as Insights: the
// number, the target, the gap, the prescription. No cheerleading.
// 'YYYY-MM-DD' -> local midnight. new Date('YYYY-MM-DD') is UTC midnight, which
// is the previous evening west of Greenwich and shows every date a day early.
FC.localDate = function (v) {
  if (v instanceof Date) return v;
  if (window.FCStore && FCStore.parseLocalDate) return FCStore.parseLocalDate(v);
  return new Date(String(v).slice(0, 10) + 'T00:00:00');
};
FC.todayIso = function () {
  const d = new Date();
  return window.FCStore && FCStore.ymdLocal ? FCStore.ymdLocal(d) : d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
};

// Recurring rules due within `days` days, soonest first, at most `limit`.
FC.upcomingBills = function (bills, limit, days) {
  const today = FC.todayIso();
  const end = new Date(FC.localDate(today).getTime() + (days || 30) * 86400000);
  const endIso = window.FCStore && FCStore.ymdLocal ? FCStore.ymdLocal(end) : end.toISOString().slice(0, 10);
  return (bills || []).filter(b => b && b.nextDate && String(b.nextDate).slice(0, 10) >= today && String(b.nextDate).slice(0, 10) <= endIso).sort((a, b) => String(a.nextDate).localeCompare(String(b.nextDate))).slice(0, limit || 5);
};
FC.SavingsPlanCard = function SavingsPlanCard({
  data,
  blurred,
  onNav,
  compact,
  style
}) {
  const d = data || {};
  const currency = d.profile && d.profile.baseCurrency || 'EUR';
  const target = d.profile && typeof d.profile.savingsTarget === 'number' ? d.profile.savingsTarget : 0.2;
  const plan = React.useMemo(function () {
    if (!window.FCInsights || !window.FCInsights.savingsPlan) return null;
    return window.FCInsights.savingsPlan({
      baseCurrency: currency,
      target,
      bills: d.bills
    });
  }, [data, currency, target]);
  const pct = v => Math.round(v * 100) + '%';
  const money = v => blurred ? '\u2022\u2022\u2022' : FC.formatMoney(Math.round(v), currency, {
    decimals: 0
  });

  // "Cap it": turn the prescription into this month's budget for that
  // category in one click, instead of sending the user to retype the number.
  const [capped, setCapped] = React.useState(false);
  React.useEffect(function () {
    setCapped(false);
  }, [plan && plan.ym, plan && plan.prescription && plan.prescription.categoryId]);
  function capIt() {
    const rx = plan && plan.prescription;
    if (!rx || !window.FCStore) return;
    const cat = (d.categories || []).find(c => c.id === rx.categoryId) || {};
    // A budget caps the whole month, so it is what is already spent plus
    // what may still be spent; the card's "hold under" figure is only the latter.
    const amt = Math.round(rx.monthCap != null ? rx.monthCap : rx.currentSpend + rx.cap);
    const existing = (window.FCStore.list('budgets') || []).find(b => b.categoryId === rx.categoryId && (b.month || '').slice(0, 7) === plan.ym);
    const patch = {
      categoryId: rx.categoryId,
      month: plan.ym,
      amount: amt,
      currency: currency,
      isHard: false,
      rollover: false,
      cat: cat.name || rx.name,
      icon: cat.icon || '\u25EF',
      budget: amt,
      spent: 0,
      hard: false,
      source: 'savings-plan'
    };
    if (existing) window.FCStore.update('budgets', existing.id, patch);else window.FCStore.create('budgets', patch);
    window.dispatchEvent(new CustomEvent('fc:budget-saved'));
    setCapped(true);
  }

  // First days of a month: lead with the month that just closed.
  const monthClose = plan && plan.lastMonth && plan.day <= 5 ? plan.lastMonth : null;
  const monthName = ym => new Date(parseInt(ym.slice(0, 4), 10), parseInt(ym.slice(5, 7), 10) - 1, 1).toLocaleString('en', {
    month: 'long'
  });
  let tone, title, detail;
  if (!plan) {
    tone = 'neutral';
    title = 'Nothing to measure yet.';
    detail = 'Log this month\'s income and this card holds you to ' + pct(target) + '.';
  } else if (plan.status === 'behind') {
    const rx = plan.prescription;
    title = (plan.projectedRate < 0 ? 'Spending more than you earn this month.' : 'Saving ' + pct(plan.projectedRate) + ' this month.') + ' You said ' + pct(plan.target) + '.';
    const left = plan.daysLeft === 0 ? 'today is the last day' : plan.daysLeft + (plan.daysLeft === 1 ? ' day' : ' days') + ' left';
    const lead = money(plan.gap) + ' behind pace, ' + left + '. ';
    const rest = plan.daysLeft === 0 ? 'today' : 'for the rest of the month';
    if (!rx) {
      tone = 'bad';
      detail = lead + 'Nothing discretionary to cut: the fixed costs are the problem.';
    } else if (rx.fixable) {
      tone = 'warn';
      detail = lead + 'Hold ' + rx.name + ' under ' + money(rx.cap) + ' ' + rest + ' and you make it.';
    } else {
      tone = 'bad';
      detail = lead + 'Even zero on ' + rx.name + ' leaves you ' + money(rx.shortBy) + ' short' + (rx.second ? ' \u2014 ' + rx.second + ' has to give too.' : '. This month is gone; make next month count.');
    }
    if (plan.uncategorized && plan.uncategorized.spend > 0) {
      detail += ' ' + money(plan.uncategorized.spend) + ' across ' + plan.uncategorized.count + (plan.uncategorized.count === 1 ? ' row is' : ' rows are') + ' uncategorized; sort that before trusting the cut.';
    }
  } else if (plan.status === 'ahead') {
    tone = 'good';
    title = 'Saving ' + pct(plan.projectedRate) + ' this month \u2014 ahead of your ' + pct(plan.target) + '.';
    detail = money(plan.remainingAllowance) + ' of room left. Don\'t spend it because it\'s there.';
  } else {
    tone = 'good';
    title = 'Saving ' + pct(plan.projectedRate) + ' this month \u2014 on pace for ' + pct(plan.target) + '.';
    detail = money(plan.remainingAllowance) + ' left to spend this month without missing it.';
  }
  let scoreboard = null;
  if (plan && plan.streak > 0) scoreboard = plan.streak + (plan.streak === 1 ? ' month' : ' months') + ' on target.';else if (plan && plan.lastMiss) scoreboard = 'Missed last month by ' + plan.lastMiss.points + ' points.';
  const tones = {
    good: {
      bar: 'var(--positive)',
      color: 'var(--positive)'
    },
    warn: {
      bar: 'var(--warning)',
      color: 'var(--warning)'
    },
    bad: {
      bar: 'var(--negative)',
      color: 'var(--negative)'
    },
    neutral: {
      bar: 'var(--border)',
      color: 'var(--text-secondary)'
    }
  };
  const t = tones[tone];
  // Spend against the month's allowance, with the pace line marked.
  const fill = plan ? Math.min(1, plan.spend / plan.allowance) : 0;
  const pace = plan ? Math.min(1, plan.paceAllowance / plan.allowance) : 0;
  return /*#__PURE__*/React.createElement("div", {
    className: "fc-card",
    "data-testid": "savings-plan",
    style: Object.assign({
      padding: compact ? 16 : '18px 20px',
      display: 'flex',
      flexDirection: 'column',
      gap: 10,
      borderLeft: '3px solid ' + t.bar
    }, style)
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'baseline',
      gap: 12
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      color: 'var(--text-tertiary)',
      fontWeight: 600,
      letterSpacing: '0.5px',
      textTransform: 'uppercase'
    }
  }, "Savings target"), scoreboard && /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 12,
      color: 'var(--text-secondary)'
    }
  }, scoreboard)), monthClose && /*#__PURE__*/React.createElement("div", {
    "data-testid": "month-close",
    style: {
      fontSize: 13,
      fontWeight: 600,
      color: monthClose.hit ? 'var(--positive)' : 'var(--negative)'
    }
  }, monthName(monthClose.ym), " closed at ", pct(monthClose.rate), ". ", monthClose.hit ? 'Target met' + (plan.streak > 1 ? ', ' + plan.streak + ' in a row.' : '.') : 'Target was ' + pct(plan.target) + '. New month, same number.'), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: compact ? 15 : 17,
      fontWeight: 600,
      lineHeight: 1.3,
      letterSpacing: '-0.01em'
    }
  }, title), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 13,
      color: 'var(--text-secondary)',
      lineHeight: '19px'
    }
  }, detail), plan && /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'relative',
      height: 6,
      borderRadius: 3,
      background: 'var(--surface-sunken)',
      marginTop: 2
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      width: fill * 100 + '%',
      height: '100%',
      borderRadius: 3,
      background: t.bar,
      transition: 'width 300ms var(--ease)'
    }
  }), /*#__PURE__*/React.createElement("div", {
    title: "Where you should be today",
    style: {
      position: 'absolute',
      top: -3,
      left: 'calc(' + pace * 100 + '% - 1px)',
      width: 2,
      height: 12,
      background: 'var(--text-tertiary)',
      borderRadius: 1
    }
  })), plan && /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      justifyContent: 'space-between',
      fontSize: 11,
      color: 'var(--text-tertiary)',
      gap: 8,
      flexWrap: 'wrap'
    }
  }, /*#__PURE__*/React.createElement("span", null, "Spent ", money(plan.spend)), /*#__PURE__*/React.createElement("span", {
    title: "Where the income figure comes from"
  }, "Allowance ", money(plan.allowance), " at ", pct(plan.target), " of ", money(plan.incomeBase), ' ', "(", plan.incomeSource === 'rules' ? 'monthly income rule' : plan.incomeSource === 'history' ? '3-month median' : 'this month\'s ledger', ")", d.profile && d.profile.incomeProfile && d.profile.incomeProfile.grossMonthly > 0 ? ', net of a ' + money(d.profile.incomeProfile.grossMonthly) + ' gross' : '')), onNav && /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      gap: 8,
      alignItems: 'center',
      flexWrap: 'wrap'
    }
  }, plan && plan.status === 'behind' && plan.prescription && plan.prescription.fixable && (capped ? /*#__PURE__*/React.createElement("span", {
    "data-testid": "capped",
    style: {
      fontSize: 12,
      color: 'var(--positive)',
      fontWeight: 600
    }
  }, "Capped. ", /*#__PURE__*/React.createElement("a", {
    href: "budgets.html",
    onClick: e => {
      e.preventDefault();
      onNav('budgets');
    },
    style: {
      color: 'inherit'
    }
  }, "See budgets")) : /*#__PURE__*/React.createElement("button", {
    className: "fc-btn fc-btn-primary",
    style: {
      height: 28,
      fontSize: 12,
      padding: '0 10px'
    },
    onClick: capIt
  }, "Cap ", plan.prescription.name, " at ", money(plan.prescription.monthCap != null ? plan.prescription.monthCap : plan.prescription.currentSpend + plan.prescription.cap), " this month")), /*#__PURE__*/React.createElement("button", {
    className: "fc-btn fc-btn-ghost",
    style: {
      height: 28,
      fontSize: 12,
      padding: '0 10px'
    },
    onClick: () => onNav(plan && plan.status === 'behind' ? 'insights' : 'settings')
  }, plan && plan.status === 'behind' ? 'See where it went' : 'Change target')));
};
FC.ScreenNudge = function ScreenNudge({
  id,
  data,
  onNav,
  style
}) {
  const nudge = React.useMemo(function () {
    if (!window.FCInsights || !window.FCInsights.nudge) return null;
    const d = data || {};
    return window.FCInsights.nudge(id, {
      baseCurrency: d.profile && d.profile.baseCurrency || 'EUR',
      accounts: d.accounts,
      cards: d.cards,
      goals: d.goals,
      budgets: d.budgets,
      bills: d.bills,
      transactions: d.transactions,
      forecast: d.forecast
    });
  }, [id, data]);
  return /*#__PURE__*/React.createElement(FC.Nudge, {
    nudge: nudge,
    onNav: onNav,
    style: style
  });
};
