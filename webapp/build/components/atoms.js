// Generated from webapp/components/atoms.jsx by tests/scripts/build-jsx.mjs. Edit the .jsx, then run `npm run build:jsx` in tests/.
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
    hero: {
      fontSize: 'clamp(36px, 10vw, var(--fs-hero))',
      lineHeight: 1.08,
      fontWeight: 600,
      letterSpacing: '-0.02em'
    },
    display: {
      fontSize: 'clamp(32px, 10vw, var(--fs-display))',
      lineHeight: 1.15,
      fontWeight: 600,
      letterSpacing: '-0.02em'
    },
    h1: {
      fontSize: 'var(--fs-h1)',
      lineHeight: 'var(--lh-h1)',
      fontWeight: 600,
      letterSpacing: '-0.01em'
    },
    h2: {
      fontSize: 'var(--fs-h2)',
      lineHeight: 'var(--lh-h2)',
      fontWeight: 600
    },
    body: {
      fontSize: 'var(--fs-body)',
      lineHeight: 'var(--lh-body)',
      fontWeight: 500
    },
    small: {
      fontSize: 'var(--fs-small)',
      lineHeight: 'var(--lh-small)',
      fontWeight: 500
    },
    micro: {
      fontSize: 'var(--fs-micro)',
      lineHeight: 'var(--lh-micro)',
      fontWeight: 600
    }
  };
  const sty = Object.assign({}, sizeMap[size] || sizeMap.body);
  if (weight) sty.fontWeight = weight;
  let color;
  if (colorize) {
    if (amount > 0) color = 'var(--positive-ink)';else if (amount < 0) color = 'var(--negative-ink)';else color = 'var(--text-primary)';
  }
  const formatted = FC.formatMoney(amount, currency, {
    signed
  });

  // A figure that changes while on screen flashes once, so a save is visible
  // where it landed. The first render does not flash.
  const prev = React.useRef(formatted);
  const [flash, setFlash] = React.useState(0);
  React.useEffect(function () {
    if (prev.current !== formatted) {
      prev.current = formatted;
      setFlash(n => n + 1);
    }
  }, [formatted]);
  const flashClass = flash ? ' fc-flash' : '';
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
    key: flash,
    className: 'tabular' + flashClass,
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
          fontSize: 'var(--fs-micro)',
          lineHeight: 'var(--lh-micro)',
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
      key: flash,
      className: 'tabular' + flashClass,
      style: {
        ...sty,
        color
      }
    }, FC.formatMoney(originalAmount, originalCurrency, {
      signed
    })), /*#__PURE__*/React.createElement("span", {
      className: "tabular",
      style: {
        fontSize: 'var(--fs-micro)',
        lineHeight: 'var(--lh-micro)',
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

// The status reads from the word and a 6px dot; the tint stays faint so a row
// of pills does not shout louder than the figures beside it.
FC.StatusPill = function StatusPill({
  status = 'on-track',
  label
}) {
  const map = {
    'on-track': {
      bg: 'var(--positive-soft)',
      fg: 'var(--positive-ink)',
      dot: 'var(--positive)',
      text: label || 'On track'
    },
    'slipping': {
      bg: 'var(--warning-soft)',
      fg: 'var(--warning-ink)',
      dot: 'var(--warning)',
      text: label || 'Slipping'
    },
    'off-track': {
      bg: 'var(--negative-soft)',
      fg: 'var(--negative-ink)',
      dot: 'var(--negative)',
      text: label || 'Off track'
    },
    'pending': {
      bg: 'var(--surface-sunken)',
      fg: 'var(--text-secondary)',
      dot: 'var(--text-tertiary)',
      text: label || 'Pending'
    },
    'forecast': {
      bg: 'var(--accent-tint)',
      fg: 'var(--accent-ink)',
      dot: 'var(--accent)',
      text: label || 'Forecast'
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
    className: "fc-dot",
    style: {
      background: s.dot
    }
  }), s.text);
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
// Lucide-ish icons, one stroke weight. Sizes in use: 12, 14, 16, 20, 24.

FC.Icon = function Icon({
  name,
  size = 20,
  color = 'currentColor',
  strokeWidth = 1.75,
  style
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
    'chevron-left': /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("path", {
      d: "m15 6-6 6 6 6"
    })),
    'chevron-down': /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("path", {
      d: "m6 9 6 6 6-6"
    })),
    'arrow-up-right': /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("path", {
      d: "M7 17 17 7"
    }), /*#__PURE__*/React.createElement("path", {
      d: "M8 7h9v9"
    })),
    clock: /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("circle", {
      cx: "12",
      cy: "12",
      r: "9"
    }), /*#__PURE__*/React.createElement("path", {
      d: "M12 7v5l3 2"
    })),
    inbox: /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("path", {
      d: "M3 13h5l1.5 3h5L16 13h5"
    }), /*#__PURE__*/React.createElement("path", {
      d: "M5.5 5h13L21 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-6l2.5-8Z"
    })),
    scissors: /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("circle", {
      cx: "6",
      cy: "6",
      r: "3"
    }), /*#__PURE__*/React.createElement("circle", {
      cx: "6",
      cy: "18",
      r: "3"
    }), /*#__PURE__*/React.createElement("path", {
      d: "M20 4 8.1 15.9M14.5 14.5 20 20M8.1 8.1 12 12"
    })),
    file: /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("path", {
      d: "M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5Z"
    }), /*#__PURE__*/React.createElement("path", {
      d: "M14 3v5h5"
    })),
    refresh: /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("path", {
      d: "M21 12a9 9 0 0 1-15.5 6.3L3 16"
    }), /*#__PURE__*/React.createElement("path", {
      d: "M3 21v-5h5"
    }), /*#__PURE__*/React.createElement("path", {
      d: "M3 12a9 9 0 0 1 15.5-6.3L21 8"
    }), /*#__PURE__*/React.createElement("path", {
      d: "M21 3v5h-5"
    })),
    flag: /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("path", {
      d: "M5 21V4"
    }), /*#__PURE__*/React.createElement("path", {
      d: "M5 4h11l-2 4 2 4H5"
    })),
    more: /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("circle", {
      cx: "5",
      cy: "12",
      r: "1.2"
    }), /*#__PURE__*/React.createElement("circle", {
      cx: "12",
      cy: "12",
      r: "1.2"
    }), /*#__PURE__*/React.createElement("circle", {
      cx: "19",
      cy: "12",
      r: "1.2"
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
    "aria-hidden": "true",
    style: Object.assign({
      display: 'block',
      flex: 'none'
    }, style)
  }, paths[name] || null);
};

// ──────────────────────────────────────────────────────────
// Avatar (initials)

// Neutral by default: the accent is kept for the one action a screen asks for.
FC.Avatar = function Avatar({
  initials,
  size = 32,
  color
}) {
  return /*#__PURE__*/React.createElement("div", {
    style: {
      width: size,
      height: size,
      borderRadius: '50%',
      background: color || 'var(--surface-sunken)',
      color: color ? 'var(--accent-fg)' : 'var(--text-primary)',
      border: color ? undefined : '1px solid var(--border)',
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

// A nudge links to a screen by id; its button names the screen as the sidebar does.
const SCREEN_LABELS = {
  home: 'Home',
  accounts: 'Accounts',
  cards: 'Cards',
  transactions: 'Transactions',
  forecast: 'Forecast',
  simulator: 'Can I afford?',
  rentbuy: 'Rent vs. buy',
  goals: 'Goals',
  budgets: 'Budgets',
  insights: 'Insights',
  income: 'Income',
  recurring: 'Recurring',
  investments: 'Investments',
  networth: 'Net Worth',
  import: 'Import',
  settings: 'Settings'
};
FC.Nudge = function Nudge({
  nudge,
  onNav,
  style
}) {
  if (!nudge || !nudge.title) return null;
  const tones = {
    good: {
      tint: 'var(--positive-soft)',
      icon: 'check',
      color: 'var(--positive-ink)'
    },
    warn: {
      tint: 'var(--warning-soft)',
      icon: 'alert',
      color: 'var(--warning-ink)'
    },
    bad: {
      tint: 'var(--negative-soft)',
      icon: 'alert',
      color: 'var(--negative-ink)'
    },
    neutral: {
      tint: 'var(--surface-sunken)',
      icon: 'info',
      color: 'var(--text-secondary)'
    }
  };
  const t = tones[nudge.tone] || tones.neutral;

  // The 16px icon's glyph is centred on a 20px first line: 2px down.
  return /*#__PURE__*/React.createElement("div", {
    style: Object.assign({
      display: 'flex',
      alignItems: 'flex-start',
      gap: 12,
      padding: '14px 16px',
      borderRadius: 'var(--r-card)',
      minWidth: 0,
      background: t.tint
    }, style)
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      color: t.color,
      flex: 'none',
      marginTop: 2
    }
  }, /*#__PURE__*/React.createElement(FC.Icon, {
    name: t.icon,
    size: 16
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1,
      minWidth: 0
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 'var(--fs-label)',
      fontWeight: 600,
      lineHeight: 'var(--lh-label)'
    }
  }, nudge.title), nudge.detail && /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 'var(--fs-caption)',
      color: 'var(--text-secondary)',
      marginTop: 2,
      lineHeight: '18px'
    }
  }, nudge.detail)), nudge.action && onNav && /*#__PURE__*/React.createElement("button", {
    className: "fc-btn fc-btn-ghost",
    style: {
      height: 28,
      flex: 'none',
      fontSize: 'var(--fs-caption)'
    },
    onClick: () => onNav(nudge.action)
  }, nudge.actionLabel || 'Open ' + (SCREEN_LABELS[nudge.action] || nudge.action)));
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

  // Status reads from the pill, not from a colored edge (hierarchy by weight
  // and size, per the design handoff's "Flow" savings card).
  const pillStatus = {
    good: 'on-track',
    warn: 'slipping',
    bad: 'off-track'
  }[tone];
  const pillLabel = {
    good: 'On track',
    warn: 'Slipping',
    bad: 'Off track'
  }[tone];

  // The month as one 28px bar: what is spent, what the projection adds, and
  // the rest saved; a 2px line marks the target, a tick where spend should be
  // today. Shares of income, so the saved part is literally the savings rate.
  const income = plan && plan.incomeBase > 0 ? plan.incomeBase : 0;
  const projectedSpend = income ? income * (1 - plan.projectedRate) : 0;
  const spentShare = income ? Math.min(1, plan.spend / income) : 0;
  const projectedShare = income ? Math.min(1, projectedSpend / income) : 0;
  const targetAt = plan ? 1 - plan.target : 0;
  const paceAt = income ? Math.min(1, plan.paceAllowance / income) : 0;
  const figures = plan && income ? [['Income', money(income)], ['Projected spend', money(projectedSpend)], ['Saved', money(income - projectedSpend)], plan.status === 'behind' ? ['Gap', money(plan.gap)] : ['Room left', money(plan.remainingAllowance)]] : null;
  return /*#__PURE__*/React.createElement("div", {
    className: "fc-card",
    "data-testid": "savings-plan",
    style: Object.assign({
      padding: compact ? 16 : '18px 22px',
      display: 'flex',
      flexDirection: 'column',
      gap: compact ? 10 : 14
    }, style)
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      gap: 12,
      flexWrap: 'wrap'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 10
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "fc-eyebrow"
  }, "Savings plan", plan ? ' · ' + monthName(plan.ym) : ''), pillStatus && /*#__PURE__*/React.createElement(FC.StatusPill, {
    status: pillStatus,
    label: pillLabel
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 12,
      color: 'var(--text-secondary)'
    }
  }, plan && income ? 'Target ' + pct(plan.target) + ' · ' + money(income * plan.target) : 'Target ' + pct(target), scoreboard ? ' · ' + scoreboard : '')), monthClose && /*#__PURE__*/React.createElement("div", {
    "data-testid": "month-close",
    style: {
      fontSize: 13,
      fontWeight: 600,
      color: monthClose.hit ? 'var(--positive-ink)' : 'var(--negative-ink)'
    }
  }, monthName(monthClose.ym), " closed at ", pct(monthClose.rate), ". ", monthClose.hit ? 'Target met' + (plan.streak > 1 ? ', ' + plan.streak + ' in a row.' : '.') : 'Target was ' + pct(plan.target) + '. New month, same number.'), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'flex-start',
      gap: compact ? 14 : 20,
      flexWrap: 'wrap'
    }
  }, plan && /*#__PURE__*/React.createElement("div", {
    className: "display-font tabular",
    "data-testid": "savings-rate",
    style: {
      fontSize: compact ? 36 : 'var(--fs-hero)',
      lineHeight: compact ? '40px' : 'var(--lh-hero)',
      flex: 'none',
      color: plan.projectedRate < 0 ? 'var(--negative-ink)' : 'var(--text-primary)'
    }
  }, pct(plan.projectedRate)), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1,
      minWidth: 220,
      display: 'flex',
      flexDirection: 'column',
      gap: 4
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 15,
      fontWeight: 600,
      lineHeight: '22px',
      letterSpacing: '-0.01em'
    }
  }, title), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 13,
      color: 'var(--text-secondary)',
      lineHeight: '19px'
    }
  }, detail))), plan && income > 0 && /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'relative',
      height: 28,
      borderRadius: 'var(--r-btn)',
      background: 'var(--surface-sunken)',
      overflow: 'visible'
    }
  }, /*#__PURE__*/React.createElement("div", {
    title: "Spent so far",
    style: {
      position: 'absolute',
      top: 0,
      bottom: 0,
      left: 0,
      width: spentShare * 100 + '%',
      borderRadius: 'inherit',
      background: 'var(--text-tertiary)',
      opacity: 0.55,
      transition: 'width 300ms var(--ease)'
    }
  }), /*#__PURE__*/React.createElement("div", {
    title: "Projected spend",
    style: {
      position: 'absolute',
      top: 0,
      bottom: 0,
      left: spentShare * 100 + '%',
      width: Math.max(0, projectedShare - spentShare) * 100 + '%',
      background: 'var(--text-tertiary)',
      opacity: 0.3,
      transition: 'width 300ms var(--ease)'
    }
  }), /*#__PURE__*/React.createElement("div", {
    title: "Saved",
    style: {
      position: 'absolute',
      top: 0,
      bottom: 0,
      left: projectedShare * 100 + '%',
      right: 0,
      borderRadius: 'inherit',
      background: 'var(--accent)',
      opacity: 0.9,
      transition: 'left 300ms var(--ease)'
    }
  }), /*#__PURE__*/React.createElement("div", {
    title: 'Target: keep spend under ' + pct(targetAt) + ' of income',
    style: {
      position: 'absolute',
      top: -3,
      bottom: -3,
      left: 'calc(' + targetAt * 100 + '% - 1px)',
      width: 2,
      background: 'var(--text-primary)',
      borderRadius: 1
    }
  }), /*#__PURE__*/React.createElement("div", {
    title: "Where spend should be today",
    style: {
      position: 'absolute',
      top: 8,
      bottom: 8,
      left: 'calc(' + paceAt * 100 + '% - 1px)',
      width: 2,
      background: 'var(--text-primary)',
      opacity: 0.35,
      borderRadius: 1
    }
  })), figures && /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'grid',
      gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))',
      gap: 12
    }
  }, figures.map(f => /*#__PURE__*/React.createElement("div", {
    key: f[0]
  }, /*#__PURE__*/React.createElement("div", {
    className: "fc-eyebrow"
  }, f[0]), /*#__PURE__*/React.createElement("div", {
    className: "tabular",
    style: {
      fontSize: 16,
      fontWeight: 600,
      lineHeight: '22px'
    }
  }, f[1])))), plan && /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      color: 'var(--text-tertiary)'
    },
    title: "Where the income figure comes from"
  }, "Spent ", money(plan.spend), " of a ", money(plan.allowance), " allowance (", pct(plan.target), " of ", money(plan.incomeBase), ', ', plan.incomeSource === 'rules' ? 'monthly income rule' : plan.incomeSource === 'history' ? '3-month median' : 'this month\'s ledger', d.profile && d.profile.incomeProfile && d.profile.incomeProfile.grossMonthly > 0 ? ', net of a ' + money(d.profile.incomeProfile.grossMonthly) + ' gross' : '', ")."), onNav && /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      gap: 8,
      alignItems: 'center',
      flexWrap: 'wrap'
    }
  }, plan && plan.status === 'behind' && plan.prescription && plan.prescription.fixable && (capped ? /*#__PURE__*/React.createElement("span", {
    "data-testid": "capped",
    className: "fc-rise",
    style: {
      fontSize: 12,
      color: 'var(--positive-ink)',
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
      height: 32,
      fontSize: 13,
      padding: '0 14px'
    },
    onClick: capIt
  }, "Cap ", plan.prescription.name, " at ", money(plan.prescription.monthCap != null ? plan.prescription.monthCap : plan.prescription.currentSpend + plan.prescription.cap), " this month")), /*#__PURE__*/React.createElement("button", {
    className: "fc-btn fc-btn-ghost",
    style: {
      height: 32,
      fontSize: 13,
      padding: '0 12px'
    },
    onClick: () => onNav(plan && plan.status === 'behind' ? 'insights' : 'settings')
  }, plan && plan.status === 'behind' ? 'See where it went' : 'Change target')));
};

// ──────────────────────────────────────────────────────────
// Loading and empty states

FC.Spinner = function Spinner({
  size = 14,
  label
}) {
  return /*#__PURE__*/React.createElement("span", {
    className: "fc-spinner",
    role: "status",
    "aria-label": label || 'Loading',
    style: {
      width: size,
      height: size
    }
  });
};
FC.Skeleton = function Skeleton({
  width = '100%',
  height = 14,
  radius,
  style
}) {
  return /*#__PURE__*/React.createElement("span", {
    className: "fc-skeleton",
    "aria-hidden": "true",
    style: Object.assign({
      width,
      height,
      borderRadius: radius
    }, style)
  });
};

// What the screen would hold, why it is empty, and the one thing that fills it.
// `action` is { label, onClick }.
FC.EmptyState = function EmptyState({
  icon = 'inbox',
  title,
  detail,
  action,
  style
}) {
  return /*#__PURE__*/React.createElement("div", {
    "data-testid": "empty-state",
    style: Object.assign({
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      textAlign: 'center',
      gap: 8,
      padding: '32px 16px',
      color: 'var(--text-secondary)'
    }, style)
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      width: 40,
      height: 40,
      borderRadius: '50%',
      background: 'var(--surface-sunken)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      color: 'var(--text-tertiary)'
    }
  }, /*#__PURE__*/React.createElement(FC.Icon, {
    name: icon,
    size: 20
  })), title && /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 'var(--fs-label)',
      fontWeight: 600,
      color: 'var(--text-primary)'
    }
  }, title), detail && /*#__PURE__*/React.createElement("p", {
    style: {
      margin: 0,
      fontSize: 'var(--fs-small)',
      lineHeight: 'var(--lh-small)',
      maxWidth: 340
    }
  }, detail), action && /*#__PURE__*/React.createElement("button", {
    className: "fc-btn fc-btn-secondary",
    style: {
      height: 32,
      fontSize: 'var(--fs-small)',
      marginTop: 4
    },
    onClick: action.onClick
  }, action.label));
};

// options: [{ value, label }]. aria-pressed marks the selected one.
FC.Segmented = function Segmented({
  options,
  value,
  onChange,
  label,
  style
}) {
  return /*#__PURE__*/React.createElement("div", {
    className: "fc-seg",
    role: "group",
    "aria-label": label,
    style: style
  }, options.map(o => /*#__PURE__*/React.createElement("button", {
    key: o.value,
    type: "button",
    className: "fc-seg-item",
    "aria-pressed": o.value === value,
    onClick: () => onChange && onChange(o.value)
  }, o.label)));
};

// ──────────────────────────────────────────────────────────
// Toasts — one line confirming a save, near where the eye already is.
// Listens to the fc:*-saved events every modal already dispatches, so no
// screen has to call it. A specific message wins: dispatch
// fc:toast with { detail: { message } }, or put `message` on a save event.

// What a form says when the store refused the write (localStorage is full).
FC.SAVE_FAILED = 'Could not save. The device storage may be full: free some space and try again.';
const SAVE_MESSAGES = {
  'fc:tx-saved': 'Ledger updated',
  'fc:account-saved': 'Accounts updated',
  'fc:goal-saved': 'Goals updated',
  'fc:budget-saved': 'Budgets updated',
  'fc:recurring-saved': 'Recurring updated',
  'fc:card-saved': 'Cards updated',
  'fc:holdings-changed': 'Holdings updated',
  'fc:payslip-saved': 'Payslips updated'
};
FC.Toasts = function Toasts() {
  const [items, setItems] = React.useState([]);
  React.useEffect(function () {
    let seq = 0;
    const last = {};
    function push(message) {
      if (!message) return;
      const now = Date.now();
      if (last[message] && now - last[message] < 1500) return; // one save can fire several events
      last[message] = now;
      const id = ++seq;
      setItems(list => list.concat({
        id,
        message
      }).slice(-3));
      setTimeout(() => setItems(list => list.filter(t => t.id !== id)), 2600);
    }
    const handlers = Object.keys(SAVE_MESSAGES).map(name => {
      const h = e => push(e.detail && e.detail.message || SAVE_MESSAGES[name]);
      window.addEventListener(name, h);
      return [name, h];
    });
    const onToast = e => push(e.detail && e.detail.message);
    window.addEventListener('fc:toast', onToast);
    return function () {
      handlers.forEach(([n, h]) => window.removeEventListener(n, h));
      window.removeEventListener('fc:toast', onToast);
    };
  }, []);
  if (!items.length) return null;
  return ReactDOM.createPortal(/*#__PURE__*/React.createElement("div", {
    className: "fc-toasts",
    role: "status",
    "aria-live": "polite"
  }, items.map(t => /*#__PURE__*/React.createElement("div", {
    key: t.id,
    className: "fc-toast",
    "data-testid": "toast"
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      color: 'var(--positive-ink)'
    }
  }, /*#__PURE__*/React.createElement(FC.Icon, {
    name: "check",
    size: 14
  })), t.message))), document.body);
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
