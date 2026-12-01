// Generated from webapp/desktop/import-flow.jsx by tests/scripts/build-jsx.mjs. Edit the .jsx, then run `npm run build:jsx` in tests/.
// Import flow — 3-step CSV → staging → commit pipeline.
// Per master-spec §18.5 + §6: Source select → Column map → Review staging.
// Overrides window.FC.ImportScreen (load AFTER extra-screens.jsx).
//
// Sources: a CSV (mapped by column) or a text PDF statement (parsed by
// FCAnnotate from pdf.js text positions, straight to review). Either way the
// rows pass through the annotation rules in `importRules` first: whatever the
// user remembered about a merchant last time is applied before the
// history-based suggestion gets a say.

(function () {
  const {
    Icon,
    MoneyDisplay,
    formatMoney
  } = window.FC;

  // ─── CSV parsing (vanilla, supports quoted fields) ───────────
  // Sniff the field separator from the first few non-empty lines so semicolon
  // and tab-separated bank exports work without a UI choice.
  function detectDelim(sample) {
    const lines = sample.split(/\r?\n/).filter(l => l.length).slice(0, 10);
    if (!lines.length) return ',';
    const cands = [';', '\t', ',', '|'];
    let best = ',',
      bestScore = 0;
    for (const d of cands) {
      const counts = lines.map(l => l.split(d).length);
      const max = Math.max.apply(null, counts);
      if (max < 2) continue;
      const consistent = counts.filter(c => c === max).length;
      const score = max * consistent;
      if (score > bestScore) {
        bestScore = score;
        best = d;
      }
    }
    return best;
  }
  function parseCsv(text) {
    const sep = detectDelim(text.slice(0, 4096));
    const rows = [];
    let row = [],
      field = '',
      inQuotes = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i],
        n = text[i + 1];
      if (inQuotes) {
        if (c === '"' && n === '"') {
          field += '"';
          i++;
        } else if (c === '"') {
          inQuotes = false;
        } else {
          field += c;
        }
      } else {
        if (c === '"') {
          inQuotes = true;
        } else if (c === sep) {
          row.push(field);
          field = '';
        } else if (c === '\n' || c === '\r') {
          if (c === '\r' && n === '\n') i++;
          row.push(field);
          field = '';
          if (row.some(v => v.length)) rows.push(row);
          row = [];
        } else {
          field += c;
        }
      }
    }
    if (field.length || row.length) {
      row.push(field);
      if (row.some(v => v.length)) rows.push(row);
    }
    return rows;
  }

  // Try to coerce a string into a number (handles "1.234,56", "1,234.56", "-12.50")
  function parseAmount(raw) {
    if (raw == null) return NaN;
    let s = String(raw).trim().replace(/[€$£¥\s]/g, '');
    // If both . and , are present, the rightmost is the decimal sep
    if (s.includes('.') && s.includes(',')) {
      const lastDot = s.lastIndexOf('.'),
        lastComma = s.lastIndexOf(',');
      if (lastComma > lastDot) s = s.replace(/\./g, '').replace(',', '.');else s = s.replace(/,/g, '');
    } else if (s.includes(',')) {
      // single comma — treat as decimal (EU style)
      s = s.replace(',', '.');
    }
    return parseFloat(s);
  }
  function parseMappedAmount(row, amountIdxs, headers) {
    for (const idx of amountIdxs) {
      const raw = row[idx];
      if (raw == null || String(raw).trim() === '') continue;
      const n = parseAmount(raw);
      if (isNaN(n)) continue;
      const h = String(headers && headers[idx] || '').toLowerCase();
      if (/debit|withdraw|paid\s*out|outflow|charge/.test(h)) return -Math.abs(n);
      if (/credit|deposit|paid\s*in|inflow/.test(h)) return Math.abs(n);
      return n;
    }
    return NaN;
  }

  // Try to coerce a string into ISO date YYYY-MM-DD.
  // `order` is 'DMY' (default) or 'MDY'; resolves ambiguous "01/02/2026" cases.
  // Pure DD/MM/YYYY exports (most EU bank CSVs) keep working with the default.
  function parseDate(raw, order) {
    if (!raw) return null;
    const s = String(raw).trim();
    if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
    let m = s.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})/);
    if (m) {
      const a = parseInt(m[1], 10),
        b = parseInt(m[2], 10);
      let d, mo;
      if (order === 'MDY') {
        mo = a;
        d = b;
      } else {
        d = a;
        mo = b;
      }
      if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
      const yr = m[3].length === 2 ? '20' + m[3] : m[3];
      return yr + '-' + String(mo).padStart(2, '0') + '-' + String(d).padStart(2, '0');
    }
    return null;
  }

  // Scan a date column to decide DMY vs MDY. Any first-segment > 12 proves DMY;
  // any second-segment > 12 proves MDY. If both or neither, defaults to DMY
  // (the existing behavior and the dominant EU bank format).
  function detectDateOrder(rows, dateColIdx, start) {
    let sawDmy = 0,
      sawMdy = 0;
    for (let i = start; i < rows.length; i++) {
      const cell = rows[i] && rows[i][dateColIdx];
      if (!cell) continue;
      const m = String(cell).trim().match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})/);
      if (!m) continue;
      const a = parseInt(m[1], 10),
        b = parseInt(m[2], 10);
      if (a > 12) sawDmy++;else if (b > 12) sawMdy++;
    }
    return sawMdy > sawDmy ? 'MDY' : 'DMY';
  }

  // Detect rows whose column count is an outlier vs the modal — these are usually
  // opening/closing balance summary rows in bank exports. Returns the indices to skip
  // (relative to the full rows[] array including a possible header row) along with the
  // dropped balance rows so the UI can show them as context.
  function detectSkipRows(rows, hasHeader) {
    const start = hasHeader ? 1 : 0;
    const data = rows.slice(start);
    const skip = new Set();
    if (data.length < 3) return {
      skip,
      modal: 0
    };
    const freq = {};
    data.forEach(r => {
      freq[r.length] = (freq[r.length] || 0) + 1;
    });
    let modal = data[0].length,
      maxCount = 0;
    Object.keys(freq).forEach(k => {
      const n = parseInt(k, 10);
      if (freq[k] > maxCount) {
        maxCount = freq[k];
        modal = n;
      }
    });
    data.forEach((r, i) => {
      if (r.length < modal * 0.7) skip.add(start + i);
    });
    return {
      skip,
      modal
    };
  }

  // Normalize a transaction description for fuzzy matching: drop the bank's
  // "CB " prefix, strip trailing/embedded dates ("17/03/26"), collapse symbols
  // and whitespace, lowercase. So "CB MP*CARREFOUR     30/04/26" and
  // "CB MP*CARREFOUR 22/04/26" both reduce to "mp carrefour".
  function descKey(s) {
    if (!s) return '';
    return String(s).toLowerCase().replace(/\bcb\b\s*/g, '').replace(/\d{1,2}[\/.\-]\d{1,2}[\/.\-]\d{2,4}/g, '').replace(/[*]/g, ' ').replace(/\s+/g, ' ').trim();
  }

  // Build category recommendation index from already-saved transactions.
  // Returns { byDesc: {key: catId}, byTag: {tag: catId} } picking the most
  // common categoryId for each key. Used to auto-prefill new staging rows.
  function buildCategoryIndex(txs) {
    const accDesc = {};
    const accTag = {};
    (txs || []).forEach(t => {
      if (!t || !t.categoryId) return;
      const key = descKey(t.description || t.merchant || '');
      if (key) {
        if (!accDesc[key]) accDesc[key] = {};
        accDesc[key][t.categoryId] = (accDesc[key][t.categoryId] || 0) + 1;
      }
      (t.tags || []).forEach(tag => {
        if (!tag) return;
        if (!accTag[tag]) accTag[tag] = {};
        accTag[tag][t.categoryId] = (accTag[tag][t.categoryId] || 0) + 1;
      });
    });
    function dominant(m) {
      const out = {};
      Object.keys(m).forEach(k => {
        const counts = m[k];
        let best = null,
          bestN = 0;
        Object.keys(counts).forEach(c => {
          if (counts[c] > bestN) {
            bestN = counts[c];
            best = c;
          }
        });
        if (best) out[k] = best;
      });
      return out;
    }
    return {
      byDesc: dominant(accDesc),
      byTag: dominant(accTag)
    };
  }

  // The worker lives next to whichever pdf.min.js this page loaded: the CDN
  // in the repo, ../vendor/ in the web and Android bundles. CDN as fallback.
  const PDFJS_WORKER = function () {
    const tag = document.querySelector('script[src*="pdf.min.js"]');
    return tag ? tag.src.replace(/pdf\.min\.js(\?.*)?$/, 'pdf.worker.min.js') : 'https://unpkg.com/pdfjs-dist@3.11.174/build/pdf.worker.min.js';
  }();

  // Read every page's positioned text once, as FCAnnotate lines per page.
  // onProgress(page, total) runs before each page so the drop zone can say
  // how far pdf.js has got. The payslip check and the statement parser both
  // work from these lines.
  async function readPdfPages(buffer, onProgress) {
    const lib = window.pdfjsLib;
    if (!lib || !window.FCAnnotate) throw new Error('PDF support did not load');
    if (lib.GlobalWorkerOptions && !lib.GlobalWorkerOptions.workerSrc) lib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER;
    // isEvalSupported: false closes the font-program eval path (CVE-2024-4367
    // class) in 3.x; text extraction does not need it.
    const doc = await lib.getDocument({
      data: buffer,
      isEvalSupported: false
    }).promise;
    const pages = [];
    for (let p = 1; p <= doc.numPages; p++) {
      if (onProgress) onProgress(p, doc.numPages);
      const tc = await (await doc.getPage(p)).getTextContent();
      pages.push(window.FCAnnotate.linesFromTextItems(tc.items));
    }
    return pages;
  }

  // Statement rows from the page lines. [] for a PDF with no parseable lines
  // (scanned image, or a layout the heuristics do not understand).
  function statementRows(pages) {
    return pages.reduce((rows, lines) => rows.concat(window.FCAnnotate.parseStatementLines(lines)), []);
  }

  // Multi-value chip input with native datalist autocomplete. Used for tags.
  // Enter or comma commits a tag; Backspace on empty input removes the last chip.
  function TagInput({
    value,
    onChange,
    listId,
    placeholder
  }) {
    const [text, setText] = React.useState('');
    const tags = value || [];
    function add(raw) {
      const v = (raw || '').trim();
      if (!v || tags.indexOf(v) >= 0) return;
      onChange(tags.concat([v]));
      setText('');
    }
    function remove(t) {
      onChange(tags.filter(x => x !== t));
    }
    return /*#__PURE__*/React.createElement("div", {
      style: {
        display: 'flex',
        flexWrap: 'wrap',
        gap: 4,
        alignItems: 'center',
        minHeight: 26,
        padding: '2px 4px',
        background: 'var(--surface)',
        border: '1px solid var(--border)',
        borderRadius: 6,
        minWidth: 0
      }
    }, tags.map(t => /*#__PURE__*/React.createElement("span", {
      key: t,
      style: {
        display: 'inline-flex',
        alignItems: 'center',
        gap: 3,
        padding: '1px 4px 1px 6px',
        borderRadius: 999,
        background: 'var(--accent-tint)',
        color: 'var(--accent-ink)',
        fontSize: 11,
        fontWeight: 600,
        whiteSpace: 'nowrap'
      }
    }, t, /*#__PURE__*/React.createElement("button", {
      type: "button",
      onClick: () => remove(t),
      style: {
        background: 'transparent',
        border: 'none',
        cursor: 'pointer',
        color: 'inherit',
        padding: 0,
        lineHeight: 1,
        display: 'inline-flex'
      },
      "aria-label": 'Remove ' + t
    }, /*#__PURE__*/React.createElement(Icon, {
      name: "x",
      size: 12
    })))), /*#__PURE__*/React.createElement("input", {
      list: listId,
      type: "text",
      value: text,
      onChange: e => setText(e.target.value),
      onKeyDown: e => {
        if (e.key === 'Enter' || e.key === ',') {
          e.preventDefault();
          add(text);
        } else if (e.key === 'Backspace' && !text && tags.length) {
          remove(tags[tags.length - 1]);
        }
      },
      onBlur: () => {
        if (text.trim()) add(text);
      },
      placeholder: tags.length ? '' : placeholder || 'add tag…',
      style: {
        flex: 1,
        minWidth: 70,
        height: 20,
        padding: '0 4px',
        border: 'none',
        outline: 'none',
        background: 'transparent',
        fontSize: 11,
        fontFamily: 'inherit',
        color: 'var(--text-primary)'
      }
    }));
  }

  // ─── Step 1: Source select ───────────────────────────────────
  function SourceStep({
    templates,
    onPick,
    onFile,
    onPdf,
    rules,
    categories,
    onForgetRule,
    error,
    progress
  }) {
    const fileRef = React.useRef(null);
    const [hover, setHover] = React.useState(false);
    function handleFiles(files) {
      if (!files || !files.length) return;
      const f = files[0];
      const reader = new FileReader();
      if (/\.pdf$/i.test(f.name) || f.type === 'application/pdf') {
        reader.onload = e => onPdf(f.name, e.target.result);
        reader.readAsArrayBuffer(f);
        return;
      }
      reader.onload = e => onFile(f.name, e.target.result);
      reader.readAsText(f);
    }
    const catName = id => {
      const c = (categories || []).find(x => x.id === id);
      return c ? c.name : null;
    };
    return /*#__PURE__*/React.createElement("div", {
      style: {
        display: 'flex',
        flexDirection: 'column',
        gap: 24
      }
    }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("h2", {
      style: {
        margin: 0,
        fontSize: 18,
        fontWeight: 600,
        letterSpacing: '-0.01em'
      }
    }, "1. Pick a source"), /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: 13,
        color: 'var(--text-secondary)',
        marginTop: 4
      }
    }, "Choose a saved template, drop a CSV, or drop the PDF statement your bank sends. Everything lands in staging first.")), /*#__PURE__*/React.createElement("div", {
      className: "fc-card",
      style: {
        padding: 16
      }
    }, /*#__PURE__*/React.createElement("div", {
      className: "fc-eyebrow",
      style: {
        marginBottom: 10
      }
    }, "Saved templates"), templates.length === 0 ? /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: 13,
        color: 'var(--text-tertiary)'
      }
    }, "No templates yet \u2014 your first import will offer to save one.") : /*#__PURE__*/React.createElement("div", {
      style: {
        display: 'flex',
        flexDirection: 'column',
        gap: 6
      }
    }, templates.map(t => /*#__PURE__*/React.createElement("button", {
      key: t.id,
      onClick: () => onPick(t),
      style: {
        display: 'flex',
        alignItems: 'center',
        gap: 10,
        padding: '10px 12px',
        borderRadius: 8,
        background: 'var(--surface)',
        border: '1px solid var(--border)',
        textAlign: 'left',
        cursor: 'pointer'
      }
    }, /*#__PURE__*/React.createElement(Icon, {
      name: "box",
      size: 14,
      color: "var(--accent)"
    }), /*#__PURE__*/React.createElement("span", {
      style: {
        fontSize: 13,
        fontWeight: 500,
        flex: 1
      }
    }, t.name), /*#__PURE__*/React.createElement("span", {
      style: {
        fontSize: 11,
        color: 'var(--text-tertiary)'
      }
    }, (t.mapping || []).filter(m => m !== 'ignore').length, " mapped cols"))))), /*#__PURE__*/React.createElement("div", {
      onDragOver: e => {
        e.preventDefault();
        setHover(true);
      },
      onDragLeave: () => setHover(false),
      onDrop: e => {
        e.preventDefault();
        setHover(false);
        handleFiles(e.dataTransfer.files);
      },
      onClick: () => fileRef.current && fileRef.current.click(),
      style: {
        border: '2px dashed ' + (hover ? 'var(--accent)' : 'var(--border)'),
        background: hover ? 'var(--accent-tint)' : 'var(--surface-sunken)',
        borderRadius: 12,
        padding: 40,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 10,
        cursor: 'pointer',
        transition: 'all 120ms var(--ease)'
      }
    }, /*#__PURE__*/React.createElement(Icon, {
      name: "upload",
      size: 24,
      color: hover ? 'var(--accent)' : 'var(--text-tertiary)'
    }), /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: 15,
        fontWeight: 600
      }
    }, "Drop a CSV or PDF statement here, or click to choose"), /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: 12,
        color: 'var(--text-tertiary)'
      }
    }, "CSV: you map the columns next. PDF statements go straight to review; a payslip PDF lands on the Income page."), /*#__PURE__*/React.createElement("input", {
      ref: fileRef,
      type: "file",
      accept: ".csv,text/csv,.pdf,application/pdf",
      style: {
        display: 'none'
      },
      onChange: e => handleFiles(e.target.files)
    })), progress && /*#__PURE__*/React.createElement("div", {
      className: "fc-card",
      "data-testid": "import-progress",
      "aria-live": "polite",
      style: {
        padding: 12,
        display: 'flex',
        alignItems: 'center',
        gap: 10,
        fontSize: 13,
        color: 'var(--text-secondary)'
      }
    }, /*#__PURE__*/React.createElement(window.FC.Spinner, {
      label: 'Reading ' + progress.name
    }), /*#__PURE__*/React.createElement("span", null, progress.total ? 'Reading page ' + progress.page + ' of ' + progress.total : 'Opening', ' · ', /*#__PURE__*/React.createElement("span", {
      className: "fc-code"
    }, progress.name))), error && /*#__PURE__*/React.createElement("div", {
      className: "fc-card",
      "data-testid": "import-error",
      style: {
        padding: 12,
        borderColor: 'var(--warning)',
        fontSize: 13,
        color: 'var(--text-secondary)'
      }
    }, error), /*#__PURE__*/React.createElement("div", {
      className: "fc-card",
      "data-testid": "import-rules",
      style: {
        padding: 16
      }
    }, /*#__PURE__*/React.createElement("div", {
      className: "fc-eyebrow",
      style: {
        marginBottom: 10
      }
    }, "Remembered annotations"), !rules || rules.length === 0 ? /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: 13,
        color: 'var(--text-tertiary)'
      }
    }, "None yet. Tick \"Remember\" on a row while reviewing and the next statement labels itself.") : /*#__PURE__*/React.createElement("div", {
      style: {
        display: 'flex',
        flexDirection: 'column',
        gap: 4
      }
    }, rules.map(r => /*#__PURE__*/React.createElement("div", {
      key: r.id,
      style: {
        display: 'flex',
        alignItems: 'center',
        gap: 10,
        padding: '6px 8px',
        borderRadius: 6,
        fontSize: 13
      }
    }, /*#__PURE__*/React.createElement("span", {
      className: "fc-code",
      style: {
        fontWeight: 600
      }
    }, r.match), /*#__PURE__*/React.createElement("span", {
      style: {
        color: 'var(--text-tertiary)'
      }
    }, "\u2192"), /*#__PURE__*/React.createElement("span", {
      style: {
        flex: 1,
        color: 'var(--text-secondary)'
      }
    }, [catName(r.categoryId), r.description, (r.tags || []).length ? '#' + r.tags.join(' #') : null].filter(Boolean).join(' · ') || 'no change'), r.hits > 0 && /*#__PURE__*/React.createElement("span", {
      style: {
        fontSize: 11,
        color: 'var(--text-tertiary)'
      }
    }, "used ", r.hits, "\xD7"), /*#__PURE__*/React.createElement("button", {
      className: "fc-btn fc-btn-ghost",
      style: {
        height: 24,
        fontSize: 11,
        padding: '0 8px'
      },
      "aria-label": 'Forget ' + r.match,
      onClick: () => onForgetRule(r.id)
    }, "Forget"))))));
  }

  // ─── Step 2: Column map ──────────────────────────────────────
  const FIELD_OPTIONS = [['ignore', 'Ignore'], ['date', 'Date'], ['amount', 'Amount'], ['description', 'Description'], ['category', 'Category'], ['account', 'Account']];

  // Heuristic: a row is a header iff none of its cells parses as a date.
  function looksLikeHeader(row) {
    if (!row || !row.length) return false;
    return !row.some(c => parseDate(c));
  }

  // Content-based field inference for headerless or oddly-named CSVs.
  function inferTypes(dataRows, numCols) {
    const out = new Array(numCols).fill('ignore');
    const seenSingle = new Set();
    const SINGLE = ['date', 'amount', 'category', 'account'];
    for (let idx = 0; idx < numCols; idx++) {
      const samples = dataRows.slice(0, 20).map(r => (r[idx] || '').trim()).filter(Boolean);
      if (!samples.length) continue;
      const dateRatio = samples.filter(s => parseDate(s)).length / samples.length;
      const numRatio = samples.filter(s => !isNaN(parseAmount(s))).length / samples.length;
      const avgLen = samples.reduce((s, x) => s + x.length, 0) / samples.length;
      const uniq = new Set(samples).size;
      let t = 'ignore';
      if (dateRatio > 0.7) t = 'date';else if (numRatio > 0.7) t = 'amount';else if (avgLen > 12) t = 'description';else if (avgLen >= 3 && uniq <= Math.max(3, samples.length / 3)) t = 'category';
      if (SINGLE.indexOf(t) >= 0) {
        if (seenSingle.has(t)) t = 'ignore';else seenSingle.add(t);
      }
      out[idx] = t;
    }
    return out;
  }
  function MapStep({
    rows,
    fileName,
    initialMapping,
    onBack,
    onConfirm
  }) {
    // Use max width across rows — bank exports often bookend transactions with shorter
    // balance summary rows, so rows[0].length under-counts columns.
    const numCols = rows.reduce((m, r) => Math.max(m, (r || []).length), 0);
    const [hasHeader, setHasHeader] = React.useState(() => looksLikeHeader(rows[0]));
    const headerRow = rows[0] || [];
    const headers = Array.from({
      length: numCols
    }, (_, i) => hasHeader ? headerRow[i] || `Col ${i + 1}` : `Col ${i + 1}`);
    const previewRows = hasHeader ? rows.slice(1, 6) : rows.slice(0, 5);
    const [mapping, setMapping] = React.useState(() => {
      if (initialMapping && initialMapping.length === numCols) return initialMapping.slice();
      const dataRows = hasHeader ? rows.slice(1) : rows;
      // Header-name regex first when present, falling back to content inference.
      if (hasHeader) {
        const headerMap = (rows[0] || []).map(h => {
          const lc = (h || '').toLowerCase();
          if (/date|jour/.test(lc)) return 'date';
          if (/amount|montant|debit|credit|value/.test(lc)) return 'amount';
          if (/desc|libell|merchant|details|narr/.test(lc)) return 'description';
          if (/categ/.test(lc)) return 'category';
          if (/account|compte/.test(lc)) return 'account';
          return null;
        });
        const inferred = inferTypes(dataRows, numCols);
        return headerMap.map((h, i) => h || inferred[i] || 'ignore');
      }
      return inferTypes(dataRows, numCols);
    });

    // Re-infer when the user toggles the header switch.
    const headerToggleRef = React.useRef(hasHeader);
    React.useEffect(() => {
      if (headerToggleRef.current === hasHeader) return;
      headerToggleRef.current = hasHeader;
      const dataRows = hasHeader ? rows.slice(1) : rows;
      setMapping(inferTypes(dataRows, numCols));
    }, [hasHeader, rows, numCols]);
    const [saveTpl, setSaveTpl] = React.useState(false);
    const [tplName, setTplName] = React.useState(fileName.replace(/\.csv$/i, ''));
    const dateIdx = mapping.indexOf('date');
    const amountIdxs = mapping.map((m, i) => m === 'amount' ? i : -1).filter(i => i >= 0);
    const canContinue = dateIdx >= 0 && amountIdxs.length > 0;
    return /*#__PURE__*/React.createElement("div", {
      style: {
        display: 'flex',
        flexDirection: 'column',
        gap: 20
      }
    }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("h2", {
      style: {
        margin: 0,
        fontSize: 18,
        fontWeight: 600,
        letterSpacing: '-0.01em'
      }
    }, "2. Map columns"), /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: 13,
        color: 'var(--text-secondary)',
        marginTop: 4
      }
    }, /*#__PURE__*/React.createElement("span", {
      className: "fc-code"
    }, fileName), " \xB7 ", hasHeader ? rows.length - 1 : rows.length, " rows \xB7 pick what each column means. Map two columns to ", /*#__PURE__*/React.createElement("strong", null, "Description"), " to merge debit/credit labels.")), /*#__PURE__*/React.createElement("div", {
      className: "fc-card",
      style: {
        padding: 12,
        display: 'flex',
        alignItems: 'center',
        gap: 12
      }
    }, /*#__PURE__*/React.createElement("input", {
      id: "has-header",
      type: "checkbox",
      checked: hasHeader,
      onChange: e => setHasHeader(e.target.checked),
      style: {
        accentColor: 'var(--accent)'
      }
    }), /*#__PURE__*/React.createElement("label", {
      htmlFor: "has-header",
      style: {
        fontSize: 13,
        color: 'var(--text-primary)',
        cursor: 'pointer'
      }
    }, "First row is a header", /*#__PURE__*/React.createElement("span", {
      style: {
        color: 'var(--text-tertiary)',
        marginLeft: 6,
        fontSize: 12
      }
    }, "(uncheck for headerless bank exports \u2014 auto-detected)"))), /*#__PURE__*/React.createElement("div", {
      className: "fc-card",
      style: {
        padding: 0,
        overflow: 'auto'
      }
    }, /*#__PURE__*/React.createElement("table", {
      style: {
        width: '100%',
        borderCollapse: 'collapse',
        fontSize: 12
      }
    }, /*#__PURE__*/React.createElement("thead", null, /*#__PURE__*/React.createElement("tr", {
      style: {
        background: 'var(--surface-sunken)'
      }
    }, headers.map((h, i) => /*#__PURE__*/React.createElement("th", {
      key: i,
      style: {
        padding: '10px 12px',
        textAlign: 'left',
        borderBottom: '1px solid var(--border)',
        minWidth: 120
      }
    }, /*#__PURE__*/React.createElement("select", {
      value: mapping[i],
      onChange: e => {
        const v = e.target.value;
        setMapping(m => m.map((x, j) => j === i ? v : x));
      },
      className: "fc-input",
      style: {
        height: 28,
        fontSize: 12,
        padding: '0 6px',
        width: '100%'
      }
    }, FIELD_OPTIONS.map(([v, l]) => /*#__PURE__*/React.createElement("option", {
      key: v,
      value: v
    }, l))), /*#__PURE__*/React.createElement("div", {
      style: {
        marginTop: 6,
        fontSize: 10,
        color: 'var(--text-tertiary)',
        fontWeight: 700,
        letterSpacing: '0.5px',
        textTransform: 'uppercase',
        whiteSpace: 'nowrap',
        overflow: 'hidden',
        textOverflow: 'ellipsis'
      }
    }, h || `Col ${i + 1}`))))), /*#__PURE__*/React.createElement("tbody", null, previewRows.map((r, ri) => /*#__PURE__*/React.createElement("tr", {
      key: ri
    }, headers.map((_, ci) => /*#__PURE__*/React.createElement("td", {
      key: ci,
      className: "fc-code",
      style: {
        padding: '8px 12px',
        borderBottom: ri === previewRows.length - 1 ? 'none' : '1px solid var(--border)',
        color: mapping[ci] === 'ignore' ? 'var(--text-tertiary)' : 'var(--text-primary)',
        whiteSpace: 'nowrap',
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        maxWidth: 240
      }
    }, r[ci] || ''))))))), /*#__PURE__*/React.createElement("div", {
      className: "fc-card",
      style: {
        padding: 14,
        display: 'flex',
        alignItems: 'center',
        gap: 12
      }
    }, /*#__PURE__*/React.createElement("input", {
      id: "save-tpl",
      type: "checkbox",
      checked: saveTpl,
      onChange: e => setSaveTpl(e.target.checked),
      style: {
        accentColor: 'var(--accent)'
      }
    }), /*#__PURE__*/React.createElement("label", {
      htmlFor: "save-tpl",
      style: {
        fontSize: 13,
        color: 'var(--text-primary)',
        cursor: 'pointer'
      }
    }, "Save this mapping as a template"), saveTpl && /*#__PURE__*/React.createElement("input", {
      value: tplName,
      onChange: e => setTplName(e.target.value),
      placeholder: "Template name (e.g. BNP Paribas)",
      className: "fc-input",
      style: {
        height: 30,
        fontSize: 12,
        flex: 1,
        maxWidth: 280
      }
    })), /*#__PURE__*/React.createElement("div", {
      style: {
        display: 'flex',
        gap: 8
      }
    }, /*#__PURE__*/React.createElement("button", {
      className: "fc-btn fc-btn-ghost",
      style: {
        height: 36
      },
      onClick: onBack
    }, "Back"), /*#__PURE__*/React.createElement("div", {
      style: {
        flex: 1
      }
    }), !canContinue && /*#__PURE__*/React.createElement("span", {
      style: {
        fontSize: 12,
        color: 'var(--warning-ink)',
        alignSelf: 'center'
      }
    }, "Map at least Date and Amount."), /*#__PURE__*/React.createElement("button", {
      className: "fc-btn fc-btn-primary",
      style: {
        height: 36
      },
      disabled: !canContinue,
      onClick: () => onConfirm(mapping, saveTpl ? tplName : null, hasHeader)
    }, "Continue to review")));
  }

  // ─── Step 3: Review staging ──────────────────────────────────
  function ReviewStep({
    staging,
    categories,
    accounts,
    csvHeaders,
    mapping,
    meta,
    tagSuggestions,
    catIndex,
    onBack,
    onCommit,
    blurred
  }) {
    const [rows, setRows] = React.useState(staging);
    const [showIgnored, setShowIgnored] = React.useState(false);
    // Default account for every imported row that doesn't carry one already.
    // Prefer a row that already has an accountId (from CSV mapping); otherwise
    // first non-archived account.
    const [defaultAccountId, setDefaultAccountId] = React.useState(() => {
      const fromRow = (staging || []).find(r => r.accountId);
      if (fromRow) return fromRow.accountId;
      return accounts && accounts[0] && accounts[0].id || '';
    });

    // Editing an annotation on a row no rule covers ticks "Remember" for it;
    // the user can untick before commit. Rows a rule already labelled stay as
    // they are unless the user changes them, which re-learns the rule.
    const ANNOTATION_KEYS = ['categoryId', 'description', 'tags'];
    function withRemember(r, patch) {
      const annotated = ANNOTATION_KEYS.some(k => Object.prototype.hasOwnProperty.call(patch, k));
      const next = Object.assign({}, r, patch);
      if (annotated && patch._remember === undefined) next._remember = true;
      return next;
    }
    function patchRow(id, patch) {
      setRows(rs => rs.map(r => r.id === id ? withRemember(r, patch) : r));
    }
    function selectAll(v) {
      setRows(rs => rs.map(r => Object.assign({}, r, {
        _sel: v
      })));
    }
    function excludeDupes() {
      setRows(rs => rs.map(r => r.duplicate ? Object.assign({}, r, {
        _sel: false
      }) : r));
    }
    function categorizeSelected(catId) {
      setRows(rs => rs.map(r => r._sel ? withRemember(r, {
        categoryId: catId,
        _suggestedCategory: false
      }) : r));
    }
    function tagSelected(tag) {
      const t = (tag || '').trim();
      if (!t) return;
      setRows(rs => rs.map(r => r._sel ? withRemember(r, {
        tags: (r.tags || []).indexOf(t) >= 0 ? r.tags : (r.tags || []).concat([t])
      }) : r));
    }
    const rememberCount = rows.filter(r => r._sel && r._remember).length;
    // The commit is synchronous, but a second click in the same frame still
    // reaches the handler before the reset re-renders: the ref stops it, and
    // flushSync paints the busy state before the writes start.
    const committingRef = React.useRef(false);
    const [committing, setCommitting] = React.useState(false);
    function commit() {
      if (committingRef.current) return;
      committingRef.current = true;
      ReactDOM.flushSync(() => setCommitting(true));
      try {
        onCommit(rows.filter(r => r._sel).map(r => Object.assign({}, r, {
          accountId: r.accountId || defaultAccountId || null
        })));
      } catch (e) {
        // The store refused a write: hand the button back instead of leaving it dead.
        committingRef.current = false;
        setCommitting(false);
        window.dispatchEvent(new CustomEvent('fc:toast', {
          detail: {
            message: window.FC.SAVE_FAILED
          }
        }));
      }
    }
    const selectedCount = rows.filter(r => r._sel).length;
    const dupeCount = rows.filter(r => r.duplicate).length;
    const headers = csvHeaders || [];
    const map = mapping || [];
    // Locate the Transfer category so we can exclude internal account moves
    // from the inflow / outflow totals — they shouldn't be counted as income or expense.
    const transferCatId = React.useMemo(() => {
      const c = (categories || []).find(c => /transfer/i.test(c.name || '') || c.id === 'cat_transfer');
      return c ? c.id : null;
    }, [categories]);
    // Period spans start-of-month-of-first-row → last date seen (in rows or balance banner).
    const period = React.useMemo(() => {
      const ds = [];
      rows.forEach(r => {
        if (r.date) ds.push(r.date);
      });
      if (meta && meta.opening) ds.push(meta.opening.date);
      if (meta && meta.closing) ds.push(meta.closing.date);
      if (!ds.length) return null;
      ds.sort();
      const first = ds[0],
        last = ds[ds.length - 1];
      return {
        start: first.slice(0, 7) + '-01',
        end: last
      };
    }, [rows, meta]);
    // Live inflow / outflow / net across non-transfer rows.
    const totals = React.useMemo(() => {
      let inflow = 0,
        outflow = 0,
        count = 0;
      rows.forEach(r => {
        if (transferCatId && r.categoryId === transferCatId) return;
        const a = Number(r.amount) || 0;
        if (a > 0) inflow += a;else outflow += a;
        count++;
      });
      return {
        inflow,
        outflow: Math.abs(outflow),
        net: inflow + outflow,
        count
      };
    }, [rows, transferCatId]);
    const transferCount = transferCatId ? rows.filter(r => r.categoryId === transferCatId).length : 0;
    // Visible CSV column indices: drop ignored cols unless the user toggled them on.
    const visibleCols = headers.map((_, i) => ({
      i,
      m: map[i] || 'ignore'
    })).filter(x => showIgnored || x.m !== 'ignore').map(x => x.i);
    const ignoredCount = headers.length - visibleCols.length;
    // Datalist for tag autocomplete: existing suggestions ∪ tags currently in staging.
    const allTags = React.useMemo(() => {
      const set = new Set(tagSuggestions || []);
      rows.forEach(r => (r.tags || []).forEach(t => set.add(t)));
      return Array.from(set).sort();
    }, [tagSuggestions, rows]);
    const tagsListId = 'fc-import-tags';
    const thStyle = {
      padding: '8px 10px',
      textAlign: 'left',
      borderBottom: '1px solid var(--border)',
      background: 'var(--surface-sunken)',
      position: 'sticky',
      top: 0,
      zIndex: 1,
      fontSize: 10,
      color: 'var(--text-tertiary)',
      fontWeight: 700,
      letterSpacing: '0.5px',
      textTransform: 'uppercase',
      whiteSpace: 'nowrap'
    };
    const tdStyle = {
      padding: '6px 10px',
      borderBottom: '1px solid var(--border)',
      verticalAlign: 'middle',
      fontSize: 12,
      whiteSpace: 'nowrap',
      maxWidth: 240,
      overflow: 'hidden',
      textOverflow: 'ellipsis'
    };
    const editColBg = 'var(--surface-sunken)';
    return /*#__PURE__*/React.createElement("div", {
      style: {
        display: 'flex',
        flexDirection: 'column',
        gap: 16
      }
    }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("h2", {
      style: {
        margin: 0,
        fontSize: 18,
        fontWeight: 600,
        letterSpacing: '-0.01em'
      }
    }, "3. Review staging"), /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: 13,
        color: 'var(--text-secondary)',
        marginTop: 4
      }
    }, rows.length, " parsed rows \xB7 ", dupeCount, " already in the ledger (same date and amount; committing such a row renames the existing transaction to the bank's wording and never adds a second one \u2014 untick it, or Exclude, to leave it alone). Each row keeps the bank's ", /*#__PURE__*/React.createElement("strong", null, "Description"), " read-only on the left. Edit ", /*#__PURE__*/React.createElement("strong", null, "Custom description"), ", ", /*#__PURE__*/React.createElement("strong", null, "Category"), ", and ", /*#__PURE__*/React.createElement("strong", null, "Tags"), " per row before commit (\u21BA restores the original; the sparkle marks a category auto-suggested from a similar past transaction; \u25CF marks one filled from a remembered annotation). Tick ", /*#__PURE__*/React.createElement("strong", null, "Remember"), " and the same merchant is labelled for you on every future statement.")), /*#__PURE__*/React.createElement("div", {
      className: "fc-card",
      style: {
        padding: '12px 16px',
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        flexWrap: 'wrap'
      }
    }, /*#__PURE__*/React.createElement("label", {
      htmlFor: "fc-import-account",
      className: "fc-eyebrow",
      style: {
        whiteSpace: 'nowrap'
      }
    }, "Account"), /*#__PURE__*/React.createElement("select", {
      id: "fc-import-account",
      value: defaultAccountId,
      onChange: e => setDefaultAccountId(e.target.value),
      className: "fc-input",
      style: {
        height: 32,
        fontSize: 13,
        minWidth: 240
      },
      disabled: !accounts || accounts.length === 0
    }, (!accounts || accounts.length === 0) && /*#__PURE__*/React.createElement("option", {
      value: ""
    }, "No accounts \u2014 create one first"), (accounts || []).map(a => /*#__PURE__*/React.createElement("option", {
      key: a.id,
      value: a.id
    }, a.name, a.currency ? ' · ' + a.currency : ''))), /*#__PURE__*/React.createElement("span", {
      style: {
        fontSize: 11,
        color: 'var(--text-tertiary)'
      }
    }, "Every committed row goes to this account. After import, change individual rows on the Transactions page if needed.")), meta && (meta.opening || meta.closing) && /*#__PURE__*/React.createElement("div", {
      className: "fc-card",
      style: {
        padding: '10px 14px',
        display: 'flex',
        alignItems: 'center',
        gap: 16,
        background: 'var(--surface-sunken)',
        fontSize: 12
      }
    }, /*#__PURE__*/React.createElement(Icon, {
      name: "info",
      size: 14,
      color: "var(--text-secondary)"
    }), /*#__PURE__*/React.createElement("span", {
      style: {
        color: 'var(--text-secondary)'
      }
    }, "Skipped ", meta.skipped, " balance row", meta.skipped === 1 ? '' : 's', " (not transactions):"), meta.opening && /*#__PURE__*/React.createElement("span", null, /*#__PURE__*/React.createElement("span", {
      style: {
        color: 'var(--text-tertiary)'
      }
    }, "Opening"), ' ', /*#__PURE__*/React.createElement("strong", null, /*#__PURE__*/React.createElement(MoneyDisplay, {
      amount: meta.opening.amount,
      currency: "EUR",
      size: "small",
      blurred: blurred
    })), ' ', /*#__PURE__*/React.createElement("span", {
      style: {
        color: 'var(--text-tertiary)'
      }
    }, "on ", meta.opening.date)), meta.closing && meta.closing !== meta.opening && /*#__PURE__*/React.createElement("span", null, /*#__PURE__*/React.createElement("span", {
      style: {
        color: 'var(--text-tertiary)'
      }
    }, "\xB7 Closing"), ' ', /*#__PURE__*/React.createElement("strong", null, /*#__PURE__*/React.createElement(MoneyDisplay, {
      amount: meta.closing.amount,
      currency: "EUR",
      size: "small",
      blurred: blurred
    })), ' ', /*#__PURE__*/React.createElement("span", {
      style: {
        color: 'var(--text-tertiary)'
      }
    }, "on ", meta.closing.date))), rows.length > 0 && /*#__PURE__*/React.createElement("div", {
      className: "fc-card",
      style: {
        padding: '12px 16px',
        display: 'flex',
        alignItems: 'center',
        gap: 24,
        flexWrap: 'wrap',
        fontSize: 12
      }
    }, /*#__PURE__*/React.createElement("div", {
      style: {
        display: 'flex',
        flexDirection: 'column',
        gap: 2,
        minWidth: 0
      }
    }, /*#__PURE__*/React.createElement("span", {
      className: "fc-eyebrow"
    }, "Period"), /*#__PURE__*/React.createElement("span", {
      style: {
        color: 'var(--text-primary)'
      }
    }, period ? period.start + ' → ' + period.end : '—')), /*#__PURE__*/React.createElement("div", {
      style: {
        display: 'flex',
        flexDirection: 'column',
        gap: 2
      }
    }, /*#__PURE__*/React.createElement("span", {
      className: "fc-eyebrow"
    }, "Inflow"), /*#__PURE__*/React.createElement(MoneyDisplay, {
      amount: totals.inflow,
      currency: "EUR",
      size: "body",
      colorize: true,
      signed: true,
      blurred: blurred
    })), /*#__PURE__*/React.createElement("div", {
      style: {
        display: 'flex',
        flexDirection: 'column',
        gap: 2
      }
    }, /*#__PURE__*/React.createElement("span", {
      className: "fc-eyebrow"
    }, "Outflow"), /*#__PURE__*/React.createElement(MoneyDisplay, {
      amount: -totals.outflow,
      currency: "EUR",
      size: "body",
      colorize: true,
      signed: true,
      blurred: blurred
    })), /*#__PURE__*/React.createElement("div", {
      style: {
        display: 'flex',
        flexDirection: 'column',
        gap: 2
      }
    }, /*#__PURE__*/React.createElement("span", {
      className: "fc-eyebrow"
    }, "Net"), /*#__PURE__*/React.createElement(MoneyDisplay, {
      amount: totals.net,
      currency: "EUR",
      size: "body",
      colorize: true,
      signed: true,
      blurred: blurred
    })), /*#__PURE__*/React.createElement("div", {
      style: {
        flex: 1
      }
    }), /*#__PURE__*/React.createElement("span", {
      style: {
        color: 'var(--text-tertiary)',
        fontSize: 11
      }
    }, totals.count, " non-transfer row", totals.count === 1 ? '' : 's', transferCount > 0 ? ' · ' + transferCount + ' transfer' + (transferCount === 1 ? '' : 's') + ' excluded' : '', !transferCatId && ' · no Transfer category found')), /*#__PURE__*/React.createElement("div", {
      className: "fc-card",
      style: {
        padding: 8,
        display: 'flex',
        alignItems: 'center',
        gap: 8,
        flexWrap: 'wrap'
      }
    }, /*#__PURE__*/React.createElement("button", {
      className: "fc-btn fc-btn-ghost",
      style: {
        height: 30,
        fontSize: 12
      },
      onClick: () => selectAll(true)
    }, "Select all"), /*#__PURE__*/React.createElement("button", {
      className: "fc-btn fc-btn-ghost",
      style: {
        height: 30,
        fontSize: 12
      },
      onClick: () => selectAll(false)
    }, "Clear"), /*#__PURE__*/React.createElement("select", {
      className: "fc-input",
      style: {
        height: 30,
        fontSize: 12
      },
      disabled: selectedCount === 0,
      value: "",
      onChange: e => {
        if (e.target.value) categorizeSelected(e.target.value);
      }
    }, /*#__PURE__*/React.createElement("option", {
      value: ""
    }, "Categorize selected (", selectedCount, ")\u2026"), categories.map(c => /*#__PURE__*/React.createElement("option", {
      key: c.id,
      value: c.id
    }, c.icon || '·', " ", c.name))), /*#__PURE__*/React.createElement("input", {
      list: tagsListId,
      type: "text",
      placeholder: selectedCount ? `Tag selected (${selectedCount}) — type then Enter` : 'Tag selected…',
      disabled: selectedCount === 0,
      onKeyDown: e => {
        if (e.key === 'Enter') {
          e.preventDefault();
          tagSelected(e.currentTarget.value);
          e.currentTarget.value = '';
        }
      },
      className: "fc-input",
      style: {
        height: 30,
        fontSize: 12,
        minWidth: 220
      }
    }), /*#__PURE__*/React.createElement("button", {
      className: "fc-btn fc-btn-ghost",
      style: {
        height: 30,
        fontSize: 12
      },
      disabled: dupeCount === 0,
      onClick: excludeDupes
    }, "Exclude duplicates (", dupeCount, ")"), ignoredCount > 0 && /*#__PURE__*/React.createElement("label", {
      style: {
        display: 'flex',
        alignItems: 'center',
        gap: 6,
        fontSize: 12,
        color: 'var(--text-secondary)',
        marginLeft: 'auto'
      }
    }, /*#__PURE__*/React.createElement("input", {
      type: "checkbox",
      checked: showIgnored,
      onChange: e => setShowIgnored(e.target.checked),
      style: {
        accentColor: 'var(--accent)'
      }
    }), "Show ", ignoredCount, " ignored col", ignoredCount === 1 ? '' : 's')), /*#__PURE__*/React.createElement("datalist", {
      id: tagsListId
    }, allTags.map(t => /*#__PURE__*/React.createElement("option", {
      key: t,
      value: t
    }))), /*#__PURE__*/React.createElement("div", {
      className: "fc-card",
      style: {
        padding: 0,
        overflow: 'auto',
        maxHeight: '65vh'
      }
    }, /*#__PURE__*/React.createElement("table", {
      style: {
        width: '100%',
        borderCollapse: 'collapse',
        fontSize: 12
      }
    }, /*#__PURE__*/React.createElement("thead", null, /*#__PURE__*/React.createElement("tr", null, /*#__PURE__*/React.createElement("th", {
      style: Object.assign({}, thStyle, {
        width: 32
      })
    }), visibleCols.map(i => /*#__PURE__*/React.createElement("th", {
      key: 'h' + i,
      style: thStyle
    }, /*#__PURE__*/React.createElement("div", {
      style: {
        display: 'flex',
        flexDirection: 'column',
        gap: 2
      }
    }, /*#__PURE__*/React.createElement("span", {
      style: {
        color: 'var(--text-secondary)'
      }
    }, headers[i] || 'Col ' + (i + 1)), /*#__PURE__*/React.createElement("span", {
      style: {
        fontSize: 9,
        color: map[i] && map[i] !== 'ignore' ? 'var(--accent-ink)' : 'var(--text-tertiary)',
        fontWeight: 600
      }
    }, (map[i] || 'ignore') === 'ignore' ? '—' : map[i])))), /*#__PURE__*/React.createElement("th", {
      style: Object.assign({}, thStyle, {
        borderLeft: '2px solid var(--accent)',
        minWidth: 200
      })
    }, "Description"), /*#__PURE__*/React.createElement("th", {
      style: Object.assign({}, thStyle, {
        background: editColBg,
        minWidth: 220
      })
    }, /*#__PURE__*/React.createElement("span", {
      style: {
        color: 'var(--accent-ink)'
      }
    }, "Custom description (edit)")), /*#__PURE__*/React.createElement("th", {
      style: Object.assign({}, thStyle, {
        background: editColBg,
        minWidth: 180
      })
    }, /*#__PURE__*/React.createElement("span", {
      style: {
        color: 'var(--accent-ink)'
      }
    }, "Category (edit)")), /*#__PURE__*/React.createElement("th", {
      style: Object.assign({}, thStyle, {
        background: editColBg,
        minWidth: 200
      })
    }, /*#__PURE__*/React.createElement("span", {
      style: {
        color: 'var(--accent-ink)'
      }
    }, "Tags (multi)")), /*#__PURE__*/React.createElement("th", {
      style: Object.assign({}, thStyle, {
        textAlign: 'right',
        background: editColBg,
        minWidth: 110
      })
    }, "Amount"), /*#__PURE__*/React.createElement("th", {
      style: Object.assign({}, thStyle, {
        background: editColBg,
        textAlign: 'center'
      }),
      title: "Reuse this row's annotation on future statements"
    }, "Remember"))), /*#__PURE__*/React.createElement("tbody", null, rows.map(r => /*#__PURE__*/React.createElement("tr", {
      key: r.id,
      style: {
        background: r.duplicate ? 'var(--warning-soft)' : 'transparent'
      }
    }, /*#__PURE__*/React.createElement("td", {
      style: Object.assign({}, tdStyle, {
        textAlign: 'center'
      })
    }, /*#__PURE__*/React.createElement("input", {
      type: "checkbox",
      checked: !!r._sel,
      onChange: e => patchRow(r.id, {
        _sel: e.target.checked
      }),
      style: {
        accentColor: 'var(--accent)'
      }
    }), r.duplicate && /*#__PURE__*/React.createElement("span", {
      title: "Same date and amount as a transaction already in the ledger. Committing this row renames that transaction to the bank's wording; it does not add a second one.",
      style: {
        fontSize: 9,
        fontWeight: 700,
        color: 'var(--warning-ink)',
        padding: '1px 4px',
        borderRadius: 'var(--r-xs)',
        marginTop: 2,
        display: 'inline-block'
      }
    }, "DUP")), visibleCols.map(ci => /*#__PURE__*/React.createElement("td", {
      key: 'c' + ci,
      className: "fc-code",
      title: blurred ? undefined : r._raw && r._raw[ci] || '',
      style: Object.assign({}, tdStyle, {
        color: map[ci] === 'ignore' ? 'var(--text-tertiary)' : 'var(--text-primary)'
      })
    }, r._raw && r._raw[ci] || '')), /*#__PURE__*/React.createElement("td", {
      className: "fc-code",
      title: blurred ? undefined : r.descriptionOriginal || '',
      style: Object.assign({}, tdStyle, {
        borderLeft: '2px solid var(--accent)',
        color: r.descriptionOriginal ? 'var(--text-primary)' : 'var(--text-tertiary)',
        maxWidth: 280
      })
    }, r.descriptionOriginal || '—'), /*#__PURE__*/React.createElement("td", {
      style: Object.assign({}, tdStyle, {
        background: editColBg,
        maxWidth: 320
      })
    }, /*#__PURE__*/React.createElement("div", {
      style: {
        display: 'flex',
        alignItems: 'center',
        gap: 4
      }
    }, /*#__PURE__*/React.createElement("input", {
      type: "text",
      value: r.description || '',
      onChange: e => patchRow(r.id, {
        description: e.target.value
      }),
      placeholder: r.descriptionOriginal ? '(empty — will save blank)' : '(no description)',
      className: "fc-input",
      style: {
        height: 26,
        fontSize: 12,
        width: '100%',
        minWidth: 180
      }
    }), r.descriptionOriginal && r.description !== r.descriptionOriginal && /*#__PURE__*/React.createElement("button", {
      type: "button",
      title: "Restore the bank's original description",
      onClick: () => patchRow(r.id, {
        description: r.descriptionOriginal
      }),
      style: {
        background: 'transparent',
        border: '1px solid var(--border)',
        borderRadius: 4,
        cursor: 'pointer',
        color: 'var(--text-secondary)',
        padding: '0 6px',
        height: 26,
        fontSize: 12,
        lineHeight: 1,
        flexShrink: 0
      }
    }, "\u21BA"))), /*#__PURE__*/React.createElement("td", {
      style: Object.assign({}, tdStyle, {
        background: editColBg
      })
    }, /*#__PURE__*/React.createElement("div", {
      style: {
        display: 'flex',
        alignItems: 'center',
        gap: 4
      }
    }, /*#__PURE__*/React.createElement("select", {
      value: r.categoryId || '',
      onChange: e => patchRow(r.id, {
        categoryId: e.target.value || null,
        _suggestedCategory: false
      }),
      className: "fc-input",
      style: {
        height: 26,
        fontSize: 12,
        width: '100%',
        minWidth: 140,
        borderColor: r._suggestedCategory ? 'var(--accent)' : undefined
      }
    }, /*#__PURE__*/React.createElement("option", {
      value: ""
    }, "Uncategorized"), categories.map(c => /*#__PURE__*/React.createElement("option", {
      key: c.id,
      value: c.id
    }, c.icon || '·', " ", c.name))), r._suggestedCategory && /*#__PURE__*/React.createElement("span", {
      title: "Auto-suggested from a similar past transaction \u2014 change to confirm",
      style: {
        color: 'var(--accent-ink)',
        flexShrink: 0,
        display: 'inline-flex'
      }
    }, /*#__PURE__*/React.createElement(Icon, {
      name: "sparkles",
      size: 12
    })), r._rule && !r._suggestedCategory && /*#__PURE__*/React.createElement("span", {
      "data-testid": "rule-marker",
      title: "Filled from a remembered annotation",
      style: {
        fontSize: 10,
        color: 'var(--positive)',
        flexShrink: 0
      }
    }, "\u25CF"))), /*#__PURE__*/React.createElement("td", {
      style: Object.assign({}, tdStyle, {
        background: editColBg,
        maxWidth: 320
      })
    }, /*#__PURE__*/React.createElement(TagInput, {
      value: r.tags || [],
      onChange: tags => {
        // If the row has no category yet (or only an auto-suggestion), check
        // whether any newly-added tag has a known dominant category.
        const patch = {
          tags
        };
        if (catIndex && (!r.categoryId || r._suggestedCategory)) {
          const prev = r.tags || [];
          const added = tags.filter(t => prev.indexOf(t) < 0);
          for (let k = 0; k < added.length; k++) {
            const sug = catIndex.byTag[added[k]];
            if (sug) {
              patch.categoryId = sug;
              patch._suggestedCategory = true;
              break;
            }
          }
        }
        patchRow(r.id, patch);
      },
      listId: tagsListId,
      placeholder: "add tag\u2026"
    })), /*#__PURE__*/React.createElement("td", {
      style: Object.assign({}, tdStyle, {
        background: editColBg,
        textAlign: 'right'
      })
    }, /*#__PURE__*/React.createElement(MoneyDisplay, {
      amount: r.amount || 0,
      currency: r.currency || 'EUR',
      size: "body",
      colorize: true,
      signed: true,
      blurred: blurred
    })), /*#__PURE__*/React.createElement("td", {
      style: Object.assign({}, tdStyle, {
        background: editColBg,
        textAlign: 'center'
      })
    }, /*#__PURE__*/React.createElement("input", {
      type: "checkbox",
      "aria-label": 'Remember annotation for ' + (r.descriptionOriginal || r.description || 'row'),
      checked: !!r._remember,
      onChange: e => patchRow(r.id, {
        _remember: e.target.checked
      }),
      style: {
        accentColor: 'var(--accent)'
      }
    })))), rows.length === 0 && /*#__PURE__*/React.createElement("tr", null, /*#__PURE__*/React.createElement("td", {
      colSpan: visibleCols.length + 7,
      style: {
        padding: 28,
        textAlign: 'center',
        color: 'var(--text-tertiary)',
        fontSize: 13
      }
    }, "No rows parsed from this file."))))), /*#__PURE__*/React.createElement("div", {
      style: {
        display: 'flex',
        gap: 8,
        alignItems: 'center'
      }
    }, /*#__PURE__*/React.createElement("button", {
      className: "fc-btn fc-btn-ghost",
      style: {
        height: 36
      },
      onClick: onBack
    }, "Back"), /*#__PURE__*/React.createElement("div", {
      style: {
        flex: 1
      }
    }), /*#__PURE__*/React.createElement("span", {
      style: {
        fontSize: 12,
        color: 'var(--text-tertiary)'
      }
    }, selectedCount, " of ", rows.length, " selected", rememberCount > 0 ? ' · ' + rememberCount + ' to remember' : ''), /*#__PURE__*/React.createElement("button", {
      className: "fc-btn fc-btn-primary",
      style: {
        height: 36
      },
      disabled: selectedCount === 0 || committing,
      "aria-busy": committing || undefined,
      onClick: commit
    }, committing ? /*#__PURE__*/React.createElement("span", {
      className: "fc-spinner",
      "aria-hidden": "true"
    }) : /*#__PURE__*/React.createElement(Icon, {
      name: "check",
      size: 14
    }), " Commit ", selectedCount, " transaction", selectedCount === 1 ? '' : 's')));
  }

  // ─── Container component ─────────────────────────────────────
  window.FC.ImportScreen = function ImportScreen({
    data,
    blurred
  }) {
    const FCStore = window.FCStore;
    const storedStaging = FCStore ? FCStore.list('importStaging') : [];
    const recoveredStaging = storedStaging.length > 0;
    const [step, setStep] = React.useState(recoveredStaging ? 3 : 1);
    const [fileName, setFileName] = React.useState('');
    const [csvRows, setCsvRows] = React.useState([]);
    const [mapping, setMapping] = React.useState(recoveredStaging ? storedStaging[0]._mapping || null : null);
    const [hasHeader, setHasHeader] = React.useState(recoveredStaging ? storedStaging[0]._hasHeader !== false : true);
    const [staging, setStaging] = React.useState(storedStaging);
    const [stagingMeta, setStagingMeta] = React.useState(null);
    const [savedTplName, setSavedTplName] = React.useState(null);
    const [committedMsg, setCommittedMsg] = React.useState(null);
    const [sourceError, setSourceError] = React.useState(null);
    // { name, page, total } while pdf.js reads a dropped PDF, else null.
    const [pdfProgress, setPdfProgress] = React.useState(null);
    const [rules, setRules] = React.useState(() => FCStore ? FCStore.list('importRules') : []);
    function forgetRule(id) {
      if (!FCStore) return;
      FCStore.remove('importRules', id);
      setRules(FCStore.list('importRules'));
    }
    const templates = FCStore ? FCStore.list('importTemplates') : [];
    const categories = data && data.categories || (FCStore ? FCStore.list('categories') : []);
    const accounts = data && data.accounts && data.accounts.length ? data.accounts : FCStore ? FCStore.list('accounts') : [];
    const existingTx = data && data.transactions && data.transactions.length ? data.transactions : FCStore ? FCStore.list('transactions') : [];

    // Category recommendation index built from already-categorized transactions.
    // Drives auto-prefill in buildStaging (description match) and in the per-row
    // TagInput (when a freshly added tag has a known dominant category).
    const catIndex = React.useMemo(() => buildCategoryIndex(existingTx), [existingTx]);

    // Tag suggestions: union of tags on existing transactions + the tags table.
    const tagSuggestions = React.useMemo(() => {
      const set = new Set();
      existingTx.forEach(t => (t.tags || []).forEach(tag => tag && set.add(tag)));
      if (FCStore) {
        try {
          FCStore.list('tags').forEach(t => {
            const name = typeof t === 'string' ? t : t.name;
            if (name) set.add(name);
          });
        } catch (e) {/* ignore */}
      }
      return Array.from(set).sort();
    }, [existingTx]);

    // Build mapped staging rows
    function buildStaging(rows, mapping, hasHeader) {
      const out = [];
      const meta = {
        opening: null,
        closing: null,
        skipped: 0
      };
      const dateIdx = mapping.indexOf('date');
      const amountIdxs = mapping.map((m, i) => m === 'amount' ? i : -1).filter(i => i >= 0);
      // Allow multiple description columns (e.g. split debit/credit labels) — concat with space.
      const descIdxs = mapping.map((m, i) => m === 'description' ? i : -1).filter(i => i >= 0);
      const catIdx = mapping.indexOf('category');
      const acctIdx = mapping.indexOf('account');
      // Same real-world transaction as one already in the ledger: same date,
      // same exact amount, regardless of wording — a transaction added by
      // hand ahead of the statement rarely carries the bank's exact title.
      // Keyed on date+amount only (not description, unlike the rule-learning
      // match above); first existing row wins a collision. A flagged row is
      // never created again on commit — its naming is updated in place, see
      // handleCommit.
      const existByDateAmount = new Map();
      existingTx.forEach(t => {
        const a = t.amountOriginal != null ? t.amountOriginal : t.amount;
        const key = [t.date, a].join('|');
        if (!existByDateAmount.has(key)) existByDateAmount.set(key, t.id);
      });
      const skipInfo = detectSkipRows(rows, hasHeader);
      const start = hasHeader ? 1 : 0;
      const dateOrder = detectDateOrder(rows, dateIdx, start);
      const headers = hasHeader ? rows[0] || [] : [];
      for (let i = start; i < rows.length; i++) {
        const r = rows[i];
        if (!r || !r.length) continue;
        if (skipInfo.skip.has(i)) {
          // Capture as opening / closing balance for the banner.
          const d = parseDate(r[dateIdx], dateOrder);
          const a = parseMappedAmount(r, amountIdxs, headers);
          if (d && !isNaN(a)) {
            const entry = {
              date: d,
              amount: a,
              raw: r.slice()
            };
            if (!meta.opening) meta.opening = entry;
            meta.closing = entry;
            meta.skipped++;
          }
          continue;
        }
        const date = parseDate(r[dateIdx], dateOrder);
        const amount = parseMappedAmount(r, amountIdxs, headers);
        const description = descIdxs.map(idx => (r[idx] || '').trim()).filter(Boolean).join(' ');
        const catName = catIdx >= 0 ? (r[catIdx] || '').trim() : '';
        const acctName = acctIdx >= 0 ? (r[acctIdx] || '').trim() : '';
        if (!date || isNaN(amount)) continue;
        const catId = catName ? (categories.find(c => c.name.toLowerCase() === catName.toLowerCase()) || {}).id || null : null;
        const acctId = acctName ? (accounts.find(a => (a.name || '').toLowerCase() === acctName.toLowerCase()) || {}).id || null : null;
        // If the CSV didn't supply a usable category, look up a recommendation
        // based on the description stem of similar past transactions.
        let finalCatId = catId;
        let suggested = false;
        if (!finalCatId) {
          const k = descKey(description);
          if (k && catIndex.byDesc[k]) {
            finalCatId = catIndex.byDesc[k];
            suggested = true;
          }
        }
        const matchedTxId = existByDateAmount.get([date, amount].join('|')) || null;
        const duplicate = !!matchedTxId;
        out.push({
          id: 's_' + i + '_' + Math.random().toString(36).slice(2, 6),
          date,
          amount,
          description,
          // editable, persisted on commit; starts as the original
          descriptionOriginal: description,
          // read-only reference to what came from the CSV
          currency: 'EUR',
          categoryId: finalCatId,
          _suggestedCategory: suggested,
          accountId: acctId,
          tags: [],
          duplicate,
          matchedTxId,
          _sel: true,
          _raw: r.slice()
        });
      }
      const annotated = window.FCAnnotate ? window.FCAnnotate.applyRules(out, rules) : out;
      return {
        staging: annotated,
        meta
      };
    }
    function handleFile(name, text) {
      const parsed = parseCsv(text);
      setSourceError(null);
      setFileName(name);
      setCsvRows(parsed);
      setStep(2);
    }
    // PDF: no column mapping to do. Parsed rows become a three-column table
    // and go straight to review with a fixed mapping.
    // A payslip is not a statement: five labelled totals, no table of rows.
    function tryPayslip(pages) {
      if (!window.FCPayroll) return null;
      const lines = [].concat.apply([], pages);
      const text = lines.map(l => l.text).join('\n');
      if (!/bulletin de paie|bulletin de salaire|fiche de paie|payslip|net [àa] payer/i.test(text)) return null;
      return window.FCPayroll.parsePayslip(lines);
    }
    function handlePdf(name, buffer) {
      setSourceError(null);
      setPdfProgress({
        name,
        page: 0,
        total: 0
      });
      readPdfPages(buffer, (page, total) => setPdfProgress({
        name,
        page,
        total
      })).then(pages => {
        setPdfProgress(null);
        const ps = tryPayslip(pages);
        if (!ps) return handleStatementRows(name, statementRows(pages));
        if (!ps.complete) {
          setSourceError('This looks like a payslip but only ' + ps.found.length + ' of its totals were readable. Enter it on the Income page.');
          return;
        }
        const f = ps.fields;
        const today = window.FC.todayIso();
        const row = {
          employer: ps.employer || '',
          periodYm: ps.periodYm || today.slice(0, 7),
          paidOn: (ps.periodYm || today.slice(0, 7)) + '-28',
          currency: baseCurrencyOf(),
          gross: f.gross,
          employeeContrib: f.employeeContrib || 0,
          netTaxable: f.netTaxable,
          tax: f.tax || 0,
          netPaid: f.netPaid,
          employerContrib: f.employerContrib,
          source: 'pdf',
          file: name
        };
        const dup = FCStore.list('payslips').find(p => p.periodYm === row.periodYm && Math.abs((p.netPaid || 0) - row.netPaid) < 0.01);
        if (dup) {
          setSourceError('That payslip (' + row.periodYm + ') is already on the Income page.');
          return;
        }
        FCStore.create('payslips', row);
        window.dispatchEvent(new CustomEvent('fc:payslip-saved'));
        setCommittedMsg('Payslip ' + row.periodYm + ' added: gross ' + Math.round(row.gross) + ', net paid ' + Math.round(row.netPaid) + '. See the Income page.');
      }).catch(err => {
        setPdfProgress(null);
        setSourceError('Could not read ' + name + ': ' + (err && err.message ? err.message : 'unknown error') + '.');
      });
    }
    function baseCurrencyOf() {
      const p = window.FCAuth && window.FCAuth.currentProfile() || {};
      return p.baseCurrency || 'EUR';
    }
    function handleStatementRows(name, rows) {
      (() => {
        if (!rows.length) {
          setSourceError('No transactions found in ' + name + '. Finch reads text statements only; a scanned PDF has no text to read.');
          return;
        }
        const table = [['Date', 'Description', 'Amount']].concat(rows.map(r => [r.date, r.description, r.amount.toFixed(2)]));
        setFileName(name);
        setCsvRows(table);
        confirmMapping(table, ['date', 'description', 'amount'], null, true);
      })();
    }
    function handlePickTemplate(t) {
      // Templates store mapping; user still needs a CSV.
      setMapping(t.mapping || null);
      // Also drop into the file picker — re-using step 1 dropzone is fine,
      // but if a template is selected we keep the mapping and require a file.
      const ev = document.createElement('input');
      ev.type = 'file';
      ev.accept = '.csv,text/csv';
      ev.onchange = function () {
        if (ev.files && ev.files[0]) {
          const reader = new FileReader();
          reader.onload = e => handleFile(ev.files[0].name, e.target.result);
          reader.readAsText(ev.files[0]);
        }
      };
      ev.click();
    }
    function handleMapConfirm(map, tplName, hh) {
      confirmMapping(csvRows, map, tplName, hh);
    }
    function confirmMapping(csvRows, map, tplName, hh) {
      setMapping(map);
      setHasHeader(hh);
      const {
        staging: built,
        meta
      } = buildStaging(csvRows, map, hh);
      const maxCols = csvRows.reduce((m, r) => Math.max(m, (r || []).length), 0);
      const headerRow = csvRows[0] || [];
      const headers = Array.from({
        length: maxCols
      }, (_, i) => hh ? headerRow[i] || 'Col ' + (i + 1) : 'Col ' + (i + 1));
      const persisted = built.map(r => Object.assign({}, r, {
        _mapping: map.slice(),
        _headers: headers,
        _hasHeader: hh
      }));
      setStaging(persisted);
      setStagingMeta(meta);
      // Persist to importStaging so the review survives a refresh.
      if (FCStore) {
        try {
          FCStore.set('importStaging', persisted);
        } catch (e) {}
      }
      if (tplName && FCStore) {
        FCStore.create('importTemplates', {
          name: tplName,
          mapping: map,
          headers: csvRows[0] || []
        });
        setSavedTplName(tplName);
      }
      setStep(3);
    }
    function handleCommit(selectedRows) {
      if (!FCStore) return;
      const nowIso = new Date().toISOString();
      const commitProfile = window.FCAuth && window.FCAuth.currentProfile() || {};
      const baseCurrency = commitProfile.baseCurrency || 'EUR';
      // Newly-introduced tags get added to the tags table so future suggestions include them.
      const knownTags = new Set();
      try {
        FCStore.list('tags').forEach(t => knownTags.add(typeof t === 'string' ? t : t.name));
      } catch (e) {}
      const transferCat = categories.find(c => c.id === 'cat_transfer' || /^transfers?$/i.test(c.name || ''));
      selectedRows.forEach(r => {
        // The same real-world transaction is already in the ledger (same date,
        // same amount — typically one added by hand ahead of the statement,
        // under a looser title). Adopt the bank's wording on that row and stop:
        // never a second row, so the amount is neither doubled nor removed,
        // and its category, tags, account and date are left exactly as filed.
        if (r.duplicate && r.matchedTxId && FCStore.get('transactions', r.matchedTxId)) {
          FCStore.update('transactions', r.matchedTxId, {
            description: r.description,
            merchant: r.description,
            descriptionOriginal: r.descriptionOriginal
          });
          return;
        }
        const tags = (r.tags || []).map(t => t.trim()).filter(Boolean);
        const isTransfer = !!(transferCat && r.categoryId === transferCat.id);
        // Resolve the account properly: ReviewStep already merged the per-import default
        // into r.accountId, so we just look the row up.
        const acctId = r.accountId || accounts[0] && accounts[0].id || null;
        const acct = accounts.find(a => a.id === acctId);
        const acctCurrency = acct && acct.currency ? acct.currency : r.currency || 'EUR';
        // Bank CSV amounts are in the destination account's currency; convert to base.
        const txCurrency = acctCurrency;
        const fxRate = window.FCStore.getFxRate(txCurrency, baseCurrency);
        const amountBase = txCurrency === baseCurrency ? r.amount : r.amount * fxRate;
        const cat = r.categoryId ? categories.find(c => c.id === r.categoryId) : null;
        const tx = {
          date: r.date,
          amount: r.amount,
          amountOriginal: r.amount,
          currencyOriginal: txCurrency,
          amountBase: Math.round(amountBase * 100) / 100,
          fxRateSnapshot: fxRate,
          description: r.description,
          merchant: r.description,
          categoryId: r.categoryId || null,
          category: cat ? cat.name : '',
          cat_icon: cat ? cat.icon || '•' : '•',
          accountId: acctId,
          // Legacy display field used by Transactions screen filters (matched by name).
          account: acct ? acct.name : '',
          currency: txCurrency,
          currencyConverted: txCurrency === baseCurrency ? null : Math.round(amountBase * 100) / 100,
          tags,
          // The engines key on this flag; the category alone would count the
          // move to savings as spend here and as income on the other statement.
          transfer: isTransfer || undefined,
          source: 'import',
          createdAt: nowIso
        };
        FCStore.create('transactions', tx);
        tags.forEach(t => {
          if (!knownTags.has(t)) {
            try {
              FCStore.create('tags', {
                name: t
              });
              knownTags.add(t);
            } catch (e) {}
          }
        });
      });
      // Learn: rows ticked "Remember" become (or refresh) a rule keyed on the
      // bank's text; rows a rule filled count as a hit for it.
      if (window.FCAnnotate) {
        const existing = FCStore.list('importRules');
        const byMatch = {};
        existing.forEach(r => {
          byMatch[r.match] = r;
        });
        const used = {};
        selectedRows.forEach(r => {
          if (r._rule) used[r._rule] = (used[r._rule] || 0) + 1;
          if (!r._remember) return;
          const rule = window.FCAnnotate.ruleFromRow(r);
          if (!rule) return;
          const prev = byMatch[rule.match];
          if (prev) FCStore.update('importRules', prev.id, Object.assign({}, rule, {
            lastUsed: nowIso
          }));else {
            const created = FCStore.create('importRules', Object.assign({}, rule, {
              hits: 0,
              createdAt: nowIso,
              lastUsed: nowIso
            }));
            if (created) byMatch[rule.match] = created;
          }
        });
        Object.keys(used).forEach(id => {
          const r = FCStore.list('importRules').find(x => x.id === id);
          if (r) FCStore.update('importRules', id, {
            hits: (r.hits || 0) + used[id],
            lastUsed: nowIso
          });
        });
        setRules(FCStore.list('importRules'));
      }
      // Clear any leftover importStaging
      try {
        FCStore.set('importStaging', []);
      } catch (e) {}
      // Notify other screens to refresh.
      window.dispatchEvent(new CustomEvent('fc:tx-saved', {
        detail: {
          message: 'Imported ' + selectedRows.length + ' transaction' + (selectedRows.length === 1 ? '' : 's')
        }
      }));
      setCommittedMsg(`Committed ${selectedRows.length} transaction${selectedRows.length === 1 ? '' : 's'}.`);
      // Reset flow
      setStep(1);
      setCsvRows([]);
      setMapping(null);
      setStaging([]);
      setStagingMeta(null);
      setFileName('');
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
    }, "Import"), /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: 13,
        color: 'var(--text-secondary)',
        marginTop: 4
      }
    }, "CSV or PDF statement \u2192 staging \u2192 commit. Nothing is written until you confirm.")), /*#__PURE__*/React.createElement("div", {
      style: {
        flex: 1
      }
    }), /*#__PURE__*/React.createElement(Stepper, {
      step: step
    })), committedMsg && /*#__PURE__*/React.createElement("div", {
      className: "fc-card",
      style: {
        padding: 14,
        background: 'var(--positive-soft)',
        borderColor: 'var(--positive)',
        display: 'flex',
        alignItems: 'center',
        gap: 10
      }
    }, /*#__PURE__*/React.createElement(Icon, {
      name: "check",
      size: 16,
      color: "var(--positive-ink)"
    }), /*#__PURE__*/React.createElement("span", {
      style: {
        fontSize: 13,
        color: 'var(--positive-ink)',
        fontWeight: 600
      }
    }, committedMsg), savedTplName && /*#__PURE__*/React.createElement("span", {
      style: {
        fontSize: 12,
        color: 'var(--text-secondary)'
      }
    }, "Template \"", savedTplName, "\" saved."), /*#__PURE__*/React.createElement("div", {
      style: {
        flex: 1
      }
    }), /*#__PURE__*/React.createElement("button", {
      className: "fc-btn fc-btn-ghost",
      style: {
        height: 28,
        fontSize: 12
      },
      onClick: () => setCommittedMsg(null)
    }, "Dismiss")), step === 1 && /*#__PURE__*/React.createElement(SourceStep, {
      templates: templates,
      onPick: handlePickTemplate,
      onFile: handleFile,
      onPdf: handlePdf,
      rules: rules,
      categories: categories,
      onForgetRule: forgetRule,
      error: sourceError,
      progress: pdfProgress
    }), step === 2 && /*#__PURE__*/React.createElement(MapStep, {
      rows: csvRows,
      fileName: fileName,
      initialMapping: mapping,
      onBack: () => setStep(1),
      onConfirm: handleMapConfirm
    }), step === 3 && (() => {
      const maxCols = csvRows.length ? csvRows.reduce((m, r) => Math.max(m, (r || []).length), 0) : staging[0] && staging[0]._headers && staging[0]._headers.length || staging.reduce((m, r) => Math.max(m, (r._raw || []).length), 0);
      const headerRow = csvRows[0] || [];
      const csvHeaders = Array.from({
        length: maxCols
      }, (_, i) => staging[0] && staging[0]._headers && staging[0]._headers[i] || (hasHeader ? headerRow[i] || 'Col ' + (i + 1) : 'Col ' + (i + 1)));
      return /*#__PURE__*/React.createElement(ReviewStep, {
        staging: staging,
        categories: categories,
        accounts: accounts,
        csvHeaders: csvHeaders,
        mapping: mapping || [],
        meta: stagingMeta,
        tagSuggestions: tagSuggestions,
        catIndex: catIndex,
        blurred: blurred,
        onBack: () => setStep(2),
        onCommit: handleCommit
      });
    })());
  };
  function Stepper({
    step
  }) {
    const steps = ['Source', 'Map', 'Review'];
    return /*#__PURE__*/React.createElement("div", {
      style: {
        display: 'flex',
        alignItems: 'center',
        gap: 6
      }
    }, steps.map((label, i) => {
      const n = i + 1;
      const active = n === step,
        done = n < step;
      return /*#__PURE__*/React.createElement(React.Fragment, {
        key: n
      }, /*#__PURE__*/React.createElement("div", {
        style: {
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          padding: '6px 10px',
          borderRadius: 999,
          background: active ? 'var(--accent-tint)' : 'transparent',
          color: active ? 'var(--accent-ink)' : done ? 'var(--text-secondary)' : 'var(--text-tertiary)',
          fontSize: 12,
          fontWeight: 600
        }
      }, /*#__PURE__*/React.createElement("span", {
        style: {
          width: 18,
          height: 18,
          borderRadius: 9,
          background: active ? 'var(--accent)' : done ? 'var(--positive-soft)' : 'var(--surface-sunken)',
          color: active ? 'var(--accent-fg)' : done ? 'var(--positive-ink)' : 'var(--text-tertiary)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: 10,
          fontWeight: 700
        }
      }, done ? /*#__PURE__*/React.createElement(Icon, {
        name: "check",
        size: 12
      }) : n), /*#__PURE__*/React.createElement("span", null, label)), n < steps.length && /*#__PURE__*/React.createElement("span", {
        style: {
          width: 12,
          height: 1,
          background: 'var(--border)'
        }
      }));
    }));
  }
})();
