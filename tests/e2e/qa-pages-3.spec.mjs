// QA test pack 3 — investments.html, networth.html, import.html
// Run from C:\Users\mtx\desktop\Finance\tests:
//   npx playwright test --config=qa-pages-3.config.mjs
//
// Asserts the same behaviours described in the QA brief:
//   - investments: empty/populated, columns, modal, CSV export, benchmark btn
//   - networth: empty/populated, treemap, liabilities, SVG export
//   - import: 3-step flow with file upload, mapping, commit
//
// Issues / failures are aggregated into qa-pages-3-report.json.

import { test, expect } from './no-page-errors.mjs';
import { writeFileSync, readFileSync, existsSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PROD = 'http://127.0.0.1:8765';
const DEMO = 'http://127.0.0.1:8766';

const SCREENSHOT_DIR = path.join(__dirname, '..', 'screenshots', 'qa-pages-3');
if (!existsSync(SCREENSHOT_DIR)) mkdirSync(SCREENSHOT_DIR, { recursive: true });

const REPORT_PATH = path.join(__dirname, '..', 'qa-pages-3-report.json');

// Issue collector — written out in afterAll.
const issues = [];
let totalTests = 0, passed = 0, failed = 0;

function recordIssue(o) { issues.push(o); }

const seedQA = `
  localStorage.setItem('fc.profiles.v1', JSON.stringify([{id:'p_q',name:'QA',email:'q@q',passwordHash:'0',initials:'Q',baseCurrency:'EUR',activeCurrencies:['EUR','USD','GBP'],onboarded:true,theme:'dark',accent:'teal',householdId:'h'}]));
  localStorage.setItem('fc.session.v1', JSON.stringify({profileId:'p_q',loggedInAt:new Date().toISOString()}));
`;

async function bootstrap(page, baseUrl, pageName) {
  // login.html is unguarded — seed storage on the right origin first, then navigate.
  await page.goto(`${baseUrl}/login.html`);
  await page.evaluate(seedQA);
  await page.goto(`${baseUrl}/desktop/${pageName}.html`);
  await page.waitForFunction(
    () => document.querySelector('#root')?.children?.length > 0,
    { timeout: 12_000 }
  );
  // Babel + JSX listeners take a moment after first paint.
  await page.waitForTimeout(900);
}

async function snapshotOnFail(page, name) {
  try {
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, name + '.png'), fullPage: true });
  } catch {}
}

test.beforeEach(async ({ page }) => {
  totalTests++;
  page.on('pageerror', e => {
    recordIssue({
      test: test.info().title,
      page: test.info().titlePath.join(' > '),
      expected: 'no page error',
      actual: 'pageerror: ' + e.message,
      filePath: 'webapp/desktop',
      severity: 'high',
    });
  });
});

test.afterEach(async ({ page }, info) => {
  if (info.status === 'passed') passed++;
  else {
    failed++;
    await snapshotOnFail(page, info.title.replace(/[^a-z0-9]+/gi, '_').toLowerCase());
    recordIssue({
      test: info.title,
      page: info.titlePath.join(' > '),
      expected: info.expectedStatus,
      actual: info.error?.message || info.status,
      filePath: 'webapp/desktop',
      severity: 'high',
    });
  }
});

test.afterAll(async () => {
  const report = {
    agent: 'investments/networth/import',
    totalTests,
    passed,
    failed,
    issues,
  };
  writeFileSync(REPORT_PATH, JSON.stringify(report, null, 2));
});

// ─────────────────────────────────────────────────────────────────
// INVESTMENTS
// ─────────────────────────────────────────────────────────────────

test.describe('investments.html', () => {
  test('empty state on prod shows "Track your first holding"', async ({ page }) => {
    await bootstrap(page, PROD, 'investments');
    await expect(page.getByText('Track your first holding')).toBeVisible();
    // No holdings list rows
    const tickerLabels = page.locator('span', { hasText: /^[A-Z]{2,5}(\.[A-Z]{1,3})?$/ });
    // Heuristic: empty state shouldn't have a 7-column grid header for holdings.
    const headerRow = page.getByText('Avg buy', { exact: false });
    await expect(headerRow).toHaveCount(0);
  });

  test('demo: holdings list shows ≥4 rows with required columns', async ({ page }) => {
    await bootstrap(page, DEMO, 'investments');
    // Verify column headers
    const expectedCols = ['Ticker', 'Holding', 'Qty', 'Avg buy', 'Price', 'Value', 'P/L'];
    for (const col of expectedCols) {
      // Headers are uppercase with letter-spacing styling — use case-insensitive.
      const re = new RegExp('^\\s*' + col.replace('/', '\\/') + '\\s*$', 'i');
      const hits = await page.locator('span').filter({ hasText: re }).count();
      if (hits === 0) {
        recordIssue({
          test: 'demo holdings columns',
          page: 'investments.html',
          expected: `column "${col}" present in header row`,
          actual: 'not found',
          filePath: 'webapp/components/secondary-screens.jsx:441-448',
          severity: 'high',
        });
      }
      expect(hits, `column "${col}" should be present`).toBeGreaterThan(0);
    }
    // Read holdings count from store directly
    const count = await page.evaluate(() => (window.FCStore?.list('holdings') || []).length);
    expect(count, 'demo seeds ≥4 holdings').toBeGreaterThanOrEqual(4);
  });

  test('demo: clicking a holding row opens HoldingFormModal with prefilled values', async ({ page }) => {
    await bootstrap(page, DEMO, 'investments');
    // First holding row — has the ticker pill and a click handler
    const firstTicker = await page.evaluate(() => {
      const list = window.FCStore?.list('holdings') || [];
      return list[0]?.ticker;
    });
    expect(firstTicker).toBeTruthy();
    // Click on the row containing the first ticker label
    const tickerPill = page.locator('span').filter({ hasText: new RegExp(`^${firstTicker.replace('.', '\\.')}$`) }).first();
    await tickerPill.click();
    // Modal should appear with "Edit holding"
    const modalTitle = page.getByRole('heading', { name: 'Edit holding' });
    await expect(modalTitle).toBeVisible({ timeout: 4000 });
    // Ticker input should be prefilled
    const tickerInput = page.locator('input[placeholder="VWCE"]');
    await expect(tickerInput).toHaveValue(firstTicker);
    // Save button should read "Save changes" (not duplicate of "Add holding")
    const saveBtn = page.locator('button.fc-btn-primary', { hasText: 'Save changes' });
    await expect(saveBtn).toBeVisible();
  });

  test('demo: modal Save button label is "Save holding" in create mode (not duplicate)', async ({ page }) => {
    await bootstrap(page, DEMO, 'investments');
    const addBtn = page.locator('button.fc-btn-primary', { hasText: 'Add holding' }).first();
    await addBtn.click();
    // New modal should show "Add holding" title and "Save holding" button (different text).
    await expect(page.getByRole('heading', { name: 'Add holding' })).toBeVisible({ timeout: 4000 });
    const saveBtn = page.locator('button.fc-btn-primary', { hasText: 'Save holding' });
    await expect(saveBtn).toBeVisible();
    // Cancel out
    await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  });

  test('investments: Add holding writes a new row + persists to localStorage', async ({ page }) => {
    await bootstrap(page, DEMO, 'investments');
    const beforeCount = await page.evaluate(() => (window.FCStore?.list('holdings') || []).length);

    await page.locator('button.fc-btn-primary', { hasText: 'Add holding' }).first().click();
    await expect(page.getByRole('heading', { name: 'Add holding' })).toBeVisible();
    await page.locator('input[placeholder="VWCE"]').fill('QATEST');
    await page.locator('input[placeholder="Vanguard FTSE All-World"]').fill('QA Test Fund');
    await page.locator('input[type="number"]').nth(0).fill('10');
    await page.locator('input[type="number"]').nth(1).fill('25.50');
    await page.locator('button.fc-btn-primary', { hasText: 'Save holding' }).click();

    // Modal should close; FakeChart and list should still render
    await expect(page.getByRole('heading', { name: 'Add holding' })).toHaveCount(0, { timeout: 4000 });
    await page.waitForTimeout(400);

    const after = await page.evaluate(() => {
      const list = window.FCStore?.list('holdings') || [];
      return { count: list.length, hasQA: list.some(h => h.ticker === 'QATEST') };
    });
    expect(after.count, 'holdings count grew').toBeGreaterThan(beforeCount);
    expect(after.hasQA, 'QATEST holding persisted').toBe(true);

    // localStorage check
    const storage = await page.evaluate(() => {
      const raw = localStorage.getItem('fc.data.p_q.holdings');
      return raw ? JSON.parse(raw) : [];
    });
    expect(storage.some(h => h.ticker === 'QATEST'), 'QATEST in fc.data.p_q.holdings').toBe(true);

    // Row also rendered in DOM
    const pill = page.locator('span').filter({ hasText: /^QATEST$/ });
    await expect(pill).toBeVisible();
  });

  test('investments: invalid quantity or average cost is not saved as zero', async ({ page }) => {
    await bootstrap(page, PROD, 'investments');
    const before = await page.evaluate(() => (window.FCStore?.list('holdings') || []).length);
    const dialogs = [];
    page.on('dialog', async d => {
      dialogs.push(d.message());
      await d.accept();
    });

    await page.locator('button.fc-btn-primary', { hasText: 'Add holding' }).first().click();
    await expect(page.getByRole('heading', { name: 'Add holding' })).toBeVisible();
    await page.locator('input[placeholder="VWCE"]').fill('BADLOT');
    await page.locator('input[placeholder="Vanguard FTSE All-World"]').fill('Bad Lot');
    await page.locator('input[type="number"]').nth(0).fill('-5');
    await page.locator('input[type="number"]').nth(1).fill('-10');
    await page.locator('button.fc-btn-primary', { hasText: 'Save holding' }).click();

    await expect(page.getByRole('heading', { name: 'Add holding' })).toBeVisible();
    const after = await page.evaluate(() => {
      const list = window.FCStore?.list('holdings') || [];
      return { count: list.length, hasBadLot: list.some(h => h.ticker === 'BADLOT') };
    });
    expect(after.count).toBe(before);
    expect(after.hasBadLot).toBe(false);
    expect(dialogs.join('\n')).toMatch(/positive|valid/i);
  });

  test('investments: deleting one legacy id-less ticker lot preserves duplicate lots', async ({ page }) => {
    await bootstrap(page, PROD, 'investments');
    await page.evaluate(() => {
      window.FCStore.set('holdings', [
        { ticker: 'DUPL', name: 'Duplicate Lot A', qty: 1, avgCost: 10, basis: 10, currency: 'EUR' },
        { ticker: 'DUPL', name: 'Duplicate Lot B', qty: 2, avgCost: 20, basis: 20, currency: 'EUR' },
      ]);
      window.dispatchEvent(new CustomEvent('fc:edit-holding', { detail: window.FCStore.list('holdings')[0] }));
    });

    page.on('dialog', async d => await d.accept());
    await expect(page.getByRole('heading', { name: 'Edit holding' })).toBeVisible();
    await page.locator('button.fc-btn-ghost', { hasText: 'Delete' }).click();
    await expect(page.getByRole('heading', { name: 'Edit holding' })).toHaveCount(0, { timeout: 4000 });

    const remaining = await page.evaluate(() => (window.FCStore?.list('holdings') || []).filter(h => h.ticker === 'DUPL'));
    expect(remaining).toHaveLength(1);
    expect(remaining[0].name).toBe('Duplicate Lot B');
  });

  test('investments: Export CSV triggers download with expected filename + headers', async ({ page }) => {
    await bootstrap(page, DEMO, 'investments');
    // A ticker that is a spreadsheet formula must come out neutralised.
    await page.evaluate(() => {
      window.FCStore.create('holdings', { ticker: '=HYPERLINK("http://evil")', name: 'QA Formula', currency: 'EUR', qty: 1, avgCost: 1, price: 1 });
      window.dispatchEvent(new CustomEvent('fc:holdings-changed'));
    });
    await page.waitForTimeout(300);
    const downloadPromise = page.waitForEvent('download', { timeout: 8000 });
    await page.locator('button.fc-btn-secondary', { hasText: 'Export CSV' }).click();
    const download = await downloadPromise;
    const fname = download.suggestedFilename();
    expect(fname.startsWith('finch-holdings-'), `filename starts with finch-holdings-: got ${fname}`).toBe(true);
    expect(fname.endsWith('.csv'), `filename ends with .csv: got ${fname}`).toBe(true);
    const tmpPath = await download.path();
    expect(tmpPath).toBeTruthy();
    const buf = readFileSync(tmpPath, 'utf8');
    const expectedHeader = 'Ticker,Name,Quantity,Currency,Average buy price,Current price,Cost basis,Current value,Unrealized P/L,P/L %';
    expect(buf.split(/\r?\n/)[0], 'header row matches spec').toBe(expectedHeader);
    const formulaLine = buf.split(/\r?\n/).find(l => l.includes('HYPERLINK'));
    expect(formulaLine, 'the formula ticker is in the file').toBeTruthy();
    expect(formulaLine.startsWith('"\'=HYPERLINK'), 'leading = is escaped with an apostrophe and quoted: ' + formulaLine).toBe(true);
  });

  // The disabled "Choose benchmark" placeholder card is gone (design pass
  // 2026-11): the portfolio card shows a real allocation bar instead.
  test('investments: no benchmark placeholder, allocation bar instead', async ({ page }) => {
    await bootstrap(page, DEMO, 'investments');
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await expect(page.getByTestId('allocation')).toBeVisible();
    await expect(page.locator('button', { hasText: /Choose benchmark/ })).toHaveCount(0);
    expect(errors, 'no pageerror on the investments page').toEqual([]);
  });
});

// ─────────────────────────────────────────────────────────────────
// NETWORTH
// ─────────────────────────────────────────────────────────────────

test.describe('networth.html', () => {
  test('empty state on prod shows "Add an account" with link', async ({ page }) => {
    await bootstrap(page, PROD, 'networth');
    await expect(page.getByText('Add an account to see your net worth')).toBeVisible();
    const addLink = page.locator('a[href="accounts.html"]', { hasText: 'Add account' });
    await expect(addLink).toBeVisible();
  });

  test('prod: holdings-only portfolio does not show the account empty state', async ({ page }) => {
    await page.goto(`${PROD}/login.html`);
    await page.evaluate(() => {
      localStorage.clear();
      localStorage.setItem('fc.profiles.v1', JSON.stringify([{id:'p_q',name:'QA',email:'q@q',passwordHash:'0',initials:'Q',baseCurrency:'EUR',activeCurrencies:['EUR'],onboarded:true,theme:'dark',accent:'teal',householdId:'h'}]));
      localStorage.setItem('fc.session.v1', JSON.stringify({profileId:'p_q',loggedInAt:new Date().toISOString()}));
      localStorage.setItem('fc.data.p_q.holdings', JSON.stringify([
        { id: 'h_only', ticker: 'ONLY', name: 'Only Holding', qty: 3, price: 50, avgCost: 40, basis: 40, currency: 'EUR' },
      ]));
    });
    await page.goto(`${PROD}/desktop/networth.html`);
    await page.waitForFunction(() => document.querySelector('#root')?.children?.length > 0, { timeout: 12_000 });
    await page.waitForTimeout(900);

    await expect(page.getByText('Add an account to see your net worth')).toHaveCount(0);
    await expect(page.getByRole('heading', { name: 'Net worth' })).toBeVisible();
    await expect(page.getByText(/Only Holding|ONLY/)).toBeVisible();
  });

  test('demo: hero shows derived net-worth amount + delta + chart', async ({ page }) => {
    await bootstrap(page, DEMO, 'networth');
    // Hero header
    await expect(page.getByRole('heading', { name: 'Net worth' })).toBeVisible();
    // Sum of accounts in store = expected netWorthBase
    const expectedBase = await page.evaluate(() => {
      const accs = window.FCStore?.list('accounts') || [];
      return accs.reduce((s, a) => s + (a.balance || 0), 0);
    });
    expect(expectedBase, 'demo seeds non-zero accounts').toBeGreaterThan(0);
    // Delta pill: in production page.js, netWorthDelta = 0 → pill should NOT render.
    // We don't assert presence either way; we just verify the page rendered without crash.
    const svgCount = await page.locator('main svg, #root svg').count();
    expect(svgCount, 'at least one svg (FakeChart) rendered').toBeGreaterThan(0);
  });

  test('demo: Treemap shows real account names from the store, not hardcoded', async ({ page }) => {
    await bootstrap(page, DEMO, 'networth');
    const accountNames = await page.evaluate(() => (window.FCStore?.list('accounts') || []).map(a => a.name));
    expect(accountNames.length).toBeGreaterThan(0);
    // Treemap displays "<Account name> · <pct>%" — assert at least one real name appears.
    const visibleNames = [];
    for (const n of accountNames) {
      const has = await page.getByText(new RegExp(n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ' · \\d+%')).count();
      if (has > 0) visibleNames.push(n);
    }
    expect(visibleNames.length, 'at least one real account name shown in Treemap').toBeGreaterThan(0);
  });

  test('demo: Liabilities panel sums credit cards.cycleSpend', async ({ page }) => {
    await bootstrap(page, DEMO, 'networth');
    const expected = await page.evaluate(() => {
      const cards = window.FCStore?.list('cards') || [];
      return cards.filter(c => c.kind === 'credit').reduce((s, c) => s + (c.cycleSpend || 0), 0);
    });
    // The total liabilities should be -expected (negative). We verify the Liabilities card renders
    // and at least one row with a credit-card cycle balance is shown when expected > 0.
    const liabHeader = page.locator('div', { hasText: /^Liabilities$/ }).first();
    await expect(liabHeader).toBeVisible();
    if (expected > 0) {
      // There should be at least one row with "current cycle"
      const cycleRows = await page.getByText(/current cycle/).count();
      expect(cycleRows, 'shows credit-card cycle row').toBeGreaterThan(0);
    }
  });

  test('networth: Export PNG triggers a real .png download', async ({ page }) => {
    await bootstrap(page, DEMO, 'networth');
    const downloadPromise = page.waitForEvent('download', { timeout: 10000 });
    await page.locator('button.fc-btn-secondary', { hasText: 'Export PNG' }).click();
    const download = await downloadPromise;
    const fname = download.suggestedFilename();
    expect(fname.startsWith('finch-networth-'), `filename: ${fname}`).toBe(true);
    expect(fname.endsWith('.png'), `extension: ${fname}`).toBe(true);
    const tmpPath = await download.path();
    // PNG magic bytes: 89 50 4E 47 0D 0A 1A 0A
    const buf = readFileSync(tmpPath);
    expect(buf[0]).toBe(0x89);
    expect(buf[1]).toBe(0x50);
    expect(buf[2]).toBe(0x4E);
    expect(buf[3]).toBe(0x47);
  });

  test('networth: Export PNG serializes the net-worth chart, not an unrelated first SVG', async ({ page }) => {
    await page.goto(`${PROD}/login.html`);
    await page.evaluate(() => {
      localStorage.clear();
      localStorage.setItem('fc.profiles.v1', JSON.stringify([{id:'p_q',name:'QA',email:'q@q',passwordHash:'0',initials:'Q',baseCurrency:'EUR',activeCurrencies:['EUR'],onboarded:true,theme:'dark',accent:'teal',householdId:'h'}]));
      localStorage.setItem('fc.session.v1', JSON.stringify({profileId:'p_q',loggedInAt:new Date().toISOString()}));
      localStorage.setItem('fc.data.p_q.accounts', JSON.stringify([
        { id: 'a_export', name: 'Export Account', type: 'checking', balance: 1000, currency: 'EUR' },
      ]));
    });
    await page.goto(`${PROD}/desktop/networth.html`);
    await page.waitForFunction(() => document.querySelector('#root')?.children?.length > 0, { timeout: 12_000 });
    await page.waitForTimeout(900);
    await page.evaluate(() => {
      const fake = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      fake.setAttribute('viewBox', '0 0 1 1');
      fake.setAttribute('data-test-fake-export-svg', 'true');
      fake.innerHTML = '<rect width="1" height="1" fill="red"></rect>';
      document.querySelector('main')?.prepend(fake);

      const Orig = window.XMLSerializer;
      window.XMLSerializer = function () {
        const serializer = new Orig();
        const origSerialize = serializer.serializeToString.bind(serializer);
        serializer.serializeToString = function (node) {
          window.__netWorthExportViewBox = node && node.getAttribute && node.getAttribute('viewBox');
          return origSerialize(node);
        };
        return serializer;
      };
    });

    await page.locator('button.fc-btn-secondary', { hasText: 'Export PNG' }).click();
    await page.waitForFunction(() => window.__netWorthExportViewBox, null, { timeout: 4000 });
    const viewBox = await page.evaluate(() => window.__netWorthExportViewBox);
    expect(viewBox).not.toBe('0 0 1 1');
    expect(viewBox).toBe('0 0 480 140');
  });
});

// ─────────────────────────────────────────────────────────────────
// IMPORT
// ─────────────────────────────────────────────────────────────────

test.describe('import.html', () => {
  test('Step 1: source select with templates dropdown + drop zone visible', async ({ page }) => {
    await bootstrap(page, DEMO, 'import');
    await expect(page.getByRole('heading', { name: '1. Pick a source' })).toBeVisible();
    await expect(page.getByText('Saved templates')).toBeVisible();
    await expect(page.getByText('Drop a CSV or PDF statement here, or click to choose')).toBeVisible();
  });

  test('import: full 3-step flow — upload CSV, map cols, commit grows tx count', async ({ page }) => {
    await bootstrap(page, DEMO, 'import');
    const before = await page.evaluate(() => (window.FCStore?.list('transactions') || []).length);

    // Build a tiny CSV in-memory and feed via setInputFiles (file input is hidden).
    const csv = [
      'Date,Description,Amount',
      '2026-04-10,QA Coffee Shop,-3.50',
      '2026-04-11,QA Bookstore,-22.00',
      '2026-04-12,QA Salary,1000.00',
    ].join('\n');
    const buf = Buffer.from(csv, 'utf8');
    const fileInput = page.locator('input[type="file"]');
    await fileInput.setInputFiles({ name: 'qa-test.csv', mimeType: 'text/csv', buffer: buf });

    // Step 2 should appear.
    await expect(page.getByRole('heading', { name: '2. Map columns' })).toBeVisible({ timeout: 6000 });
    // Verify 3 preview rows shown (header + 3 data rows).
    const tableRows = page.locator('table tbody tr');
    const rowCount = await tableRows.count();
    expect(rowCount, 'preview rows shown').toBe(3);
    // Auto-mapping should set Date / Amount / Description.
    // "Save as template" toggle — locate the checkbox.
    const tplCheckbox = page.locator('#save-tpl');
    await expect(tplCheckbox).toBeVisible();
    await tplCheckbox.check();
    await expect(tplCheckbox).toBeChecked();
    await tplCheckbox.uncheck();

    await page.locator('button.fc-btn-primary', { hasText: 'Continue to review' }).click();

    // Step 3: should show "Commit X transactions" button. With 3 selected by default
    // (no duplicates since these are fresh QA rows).
    await expect(page.getByRole('heading', { name: '3. Review staging' })).toBeVisible({ timeout: 5000 });
    // Bulk action buttons visible
    await expect(page.locator('button.fc-btn-ghost', { hasText: 'Select all' })).toBeVisible();
    await expect(page.locator('button.fc-btn-ghost', { hasText: /Exclude duplicates/ })).toBeVisible();

    // Click Select all (should keep at 3 since none selected by default depends — but staging defaults to !duplicate selected).
    await page.locator('button.fc-btn-ghost', { hasText: 'Select all' }).click();
    await page.waitForTimeout(150);

    const commitBtn = page.locator('button.fc-btn-primary', { hasText: /Commit \d+ transaction/ });
    await expect(commitBtn).toBeVisible();
    await commitBtn.click();

    await page.waitForTimeout(400);
    const after = await page.evaluate(() => (window.FCStore?.list('transactions') || []).length);
    expect(after, 'transactions count grew after commit').toBeGreaterThan(before);
  });

  test('import: split debit and credit amount columns both stage and commit', async ({ page }) => {
    await bootstrap(page, PROD, 'import');

    const csv = [
      'Date,Description,Debit,Credit',
      '2026-05-01,QA Split Debit,12.34,',
      '2026-05-02,QA Split Credit,,100.00',
    ].join('\n');
    await page.locator('input[type="file"]').setInputFiles({
      name: 'split-amounts.csv',
      mimeType: 'text/csv',
      buffer: Buffer.from(csv, 'utf8'),
    });

    await expect(page.getByRole('heading', { name: '2. Map columns' })).toBeVisible({ timeout: 6000 });
    await page.locator('button.fc-btn-primary', { hasText: 'Continue to review' }).click();
    await expect(page.getByRole('heading', { name: '3. Review staging' })).toBeVisible({ timeout: 5000 });
    const staged = await page.evaluate(() => {
      return (window.FCStore?.list('importStaging') || [])
        .filter((r) => /^QA Split/.test(r.description || ''))
        .map((r) => ({ description: r.description, amount: r.amount }));
    });
    expect(staged).toEqual(expect.arrayContaining([
      { description: 'QA Split Debit', amount: -12.34 },
      { description: 'QA Split Credit', amount: 100 },
    ]));

    await page.locator('button.fc-btn-primary', { hasText: /Commit \d+ transaction/ }).click();
    const imported = await page.evaluate(() => {
      return (window.FCStore?.list('transactions') || [])
        .filter((t) => /^QA Split/.test(t.description || t.merchant || ''))
        .map((t) => ({ description: t.description, amount: t.amount }));
    });
    expect(imported).toEqual(expect.arrayContaining([
      { description: 'QA Split Debit', amount: -12.34 },
      { description: 'QA Split Credit', amount: 100 },
    ]));
  });

  test('import: review staging survives a page refresh', async ({ page }) => {
    await bootstrap(page, PROD, 'import');

    const csv = [
      'Date,Description,Amount',
      '2026-05-03,QA Refresh Staging,-7.50',
    ].join('\n');
    await page.locator('input[type="file"]').setInputFiles({
      name: 'refresh-staging.csv',
      mimeType: 'text/csv',
      buffer: Buffer.from(csv, 'utf8'),
    });

    await expect(page.getByRole('heading', { name: '2. Map columns' })).toBeVisible({ timeout: 6000 });
    await page.locator('button.fc-btn-primary', { hasText: 'Continue to review' }).click();
    await expect(page.getByRole('heading', { name: '3. Review staging' })).toBeVisible({ timeout: 5000 });

    await page.reload();
    await page.waitForFunction(() => document.querySelector('#root')?.children?.length > 0, { timeout: 12_000 });
    await page.waitForTimeout(900);

    await expect(page.getByRole('heading', { name: '3. Review staging' })).toBeVisible();
    await expect(page.getByText('QA Refresh Staging').first()).toBeVisible();
  });

  test('import: categorized committed transactions include category icon', async ({ page }) => {
    await bootstrap(page, PROD, 'import');

    const diningIcon = await page.evaluate(() => {
      return (window.FCStore?.list('categories') || []).find((c) => c.name === 'Dining')?.icon;
    });
    expect(diningIcon).toBeTruthy();

    const csv = [
      'Date,Description,Category,Amount',
      '2026-05-04,QA Categorized Import,Dining,-18.00',
    ].join('\n');
    await page.locator('input[type="file"]').setInputFiles({
      name: 'categorized.csv',
      mimeType: 'text/csv',
      buffer: Buffer.from(csv, 'utf8'),
    });

    await expect(page.getByRole('heading', { name: '2. Map columns' })).toBeVisible({ timeout: 6000 });
    await page.locator('button.fc-btn-primary', { hasText: 'Continue to review' }).click();
    await expect(page.getByRole('heading', { name: '3. Review staging' })).toBeVisible({ timeout: 5000 });
    await page.locator('button.fc-btn-primary', { hasText: /Commit \d+ transaction/ }).click();

    const tx = await page.evaluate(() => {
      return (window.FCStore?.list('transactions') || []).find((t) => t.description === 'QA Categorized Import');
    });
    expect(tx.category).toBe('Dining');
    expect(tx.cat_icon).toBe(diningIcon);
  });

  test('import: bulk action — exclude duplicates button works', async ({ page }) => {
    // Seed dup target via login.html FIRST so it's in the data prop when import.html renders.
    await page.goto(`${PROD}/login.html`);
    await page.evaluate(seedQA);
    // Hit a desktop page so demo seedDemoData runs and FCStore is populated, then add our dup target.
    await page.goto(`${PROD}/desktop/home.html`);
    await page.waitForFunction(() => document.querySelector('#root')?.children?.length > 0, { timeout: 12_000 });
    await page.waitForTimeout(800);
    await page.evaluate(() => {
      window.FCStore.create('transactions', {
        date: '2026-04-13',
        amount: -9.99,
        amountOriginal: -9.99,
        currencyOriginal: 'EUR',
        amountBase: -9.99,
        fxRateSnapshot: 1,
        description: 'QA dup target',
        merchant: 'QA dup target',
        currency: 'EUR',
        source: 'manual',
        createdAt: new Date().toISOString(),
      });
    });
    // Now navigate to import — buildLiveData will include our dup target.
    await page.goto(`${PROD}/desktop/import.html`);
    await page.waitForFunction(() => document.querySelector('#root')?.children?.length > 0, { timeout: 12_000 });
    await page.waitForTimeout(800);

    const csv = [
      'Date,Description,Amount',
      '2026-04-13,QA dup target,-9.99',
      '2026-04-14,QA fresh row,-1.00',
    ].join('\n');
    const buf = Buffer.from(csv, 'utf8');
    await page.locator('input[type="file"]').setInputFiles({ name: 'dup.csv', mimeType: 'text/csv', buffer: buf });

    await expect(page.getByRole('heading', { name: '2. Map columns' })).toBeVisible({ timeout: 6000 });
    await page.locator('button.fc-btn-primary', { hasText: 'Continue to review' }).click();
    await expect(page.getByRole('heading', { name: '3. Review staging' })).toBeVisible({ timeout: 5000 });

    // Should see at least one DUP badge.
    const dupBadge = page.locator('span', { hasText: /^DUP$/ });
    await expect(dupBadge).toHaveCount(1);

    // Exclude duplicates button should be enabled
    const excludeBtn = page.locator('button.fc-btn-ghost', { hasText: /Exclude duplicates \(1\)/ });
    await expect(excludeBtn).toBeVisible();
    await excludeBtn.click();
    // The duplicate row is deselected and stays out of the commit.
    const dupRow = page.locator('tbody tr', { hasText: 'QA dup target' });
    await expect(dupRow.getByRole('checkbox').first()).not.toBeChecked();
    await expect(page.getByText(/1 of 2 selected/)).toBeVisible();
    await page.locator('button.fc-btn-primary', { hasText: /Commit 1 transaction/ }).click();
    await expect(page.getByRole('heading', { name: '1. Pick a source' })).toBeVisible();
    const copies = await page.evaluate(() => window.FCStore.list('transactions').filter(t => (t.description || '') === 'QA dup target').length);
    expect(copies).toBe(1);
  });

  test('import: a row matching an existing transaction by date+amount renames it instead of adding a second one', async ({ page }) => {
    // A transaction entered by hand ahead of the statement, under a looser
    // title than the bank's. Importing the statement must adopt the bank's
    // wording on THAT row and must not create a duplicate (amount neither
    // doubled nor removed; category and account left as filed).
    await page.goto(`${PROD}/login.html`);
    await page.evaluate(seedQA);
    await page.goto(`${PROD}/desktop/home.html`);
    await page.waitForFunction(() => document.querySelector('#root')?.children?.length > 0, { timeout: 12_000 });
    await page.waitForTimeout(800);
    const manualId = await page.evaluate(() => {
      const created = window.FCStore.create('transactions', {
        date: '2026-04-22',
        amount: -10.99,
        amountOriginal: -10.99,
        currencyOriginal: 'EUR',
        amountBase: -10.99,
        fxRateSnapshot: 1,
        description: 'Phone bill',           // the user's own loose title
        merchant: 'Phone bill',
        categoryId: 'cat_subs',
        category: 'Subscriptions',
        cat_icon: '▶',
        currency: 'EUR',
        source: 'manual',
        createdAt: new Date().toISOString(),
      });
      return created.id;
    });
    const before = await page.evaluate(() => window.FCStore.list('transactions').length);

    await page.goto(`${PROD}/desktop/import.html`);
    await page.waitForFunction(() => document.querySelector('#root')?.children?.length > 0, { timeout: 12_000 });
    await page.waitForTimeout(800);

    const csv = [
      'Date,Description,Amount',
      '2026-04-22,PRLV SEPA ORANGE SA-ORANGE,-10.99',   // same date+amount, bank's wording
      '2026-04-23,QA fresh row,-1.00',
    ].join('\n');
    await page.locator('input[type="file"]').setInputFiles({ name: 'merge.csv', mimeType: 'text/csv', buffer: Buffer.from(csv, 'utf8') });
    await expect(page.getByRole('heading', { name: '2. Map columns' })).toBeVisible({ timeout: 6000 });
    await page.locator('button.fc-btn-primary', { hasText: 'Continue to review' }).click();
    await expect(page.getByRole('heading', { name: '3. Review staging' })).toBeVisible({ timeout: 5000 });

    // Flagged despite the different title, and selected by default.
    await expect(page.locator('span', { hasText: /^DUP$/ })).toHaveCount(1);
    const dupRow = page.locator('tbody tr', { hasText: 'ORANGE' });
    await expect(dupRow.getByRole('checkbox').first()).toBeChecked();

    // Both rows committed: one new row, one rename.
    await page.locator('button.fc-btn-primary', { hasText: /Commit 2 transaction/ }).click();
    await expect(page.getByRole('heading', { name: '1. Pick a source' })).toBeVisible();

    const after = await page.evaluate((id) => {
      const all = window.FCStore.list('transactions');
      return { count: all.length, row: all.find((t) => t.id === id) };
    }, manualId);
    expect(after.count, 'exactly one new row (the fresh one), none for the match').toBe(before + 1);
    expect(after.row.description).toBe('PRLV SEPA ORANGE SA-ORANGE');
    expect(after.row.merchant).toBe('PRLV SEPA ORANGE SA-ORANGE');
    expect(after.row.amountOriginal, 'amount untouched').toBe(-10.99);
    expect(after.row.categoryId, 'category untouched').toBe('cat_subs');
  });

  test('import: a row in the Transfer category commits flagged and stays out of the savings plan', async ({ page }) => {
    await bootstrap(page, PROD, 'import');
    await page.evaluate(() => { window.FCStore.set('importStaging', []); window.FCStore.set('importRules', []); });
    const ym = new Date().getFullYear() + '-' + String(new Date().getMonth() + 1).padStart(2, '0');
    const csv = ['Date,Description,Amount,Category', `${ym}-01,QA Salary,3000,Income`, `${ym}-02,QA Move to savings,-1500,Transfer`].join('\n');
    await page.locator('input[type="file"]').setInputFiles({ name: 'transfer.csv', mimeType: 'text/csv', buffer: Buffer.from(csv, 'utf8') });
    await expect(page.getByRole('heading', { name: '2. Map columns' })).toBeVisible({ timeout: 6000 });
    await page.locator('button.fc-btn-primary', { hasText: 'Continue to review' }).click();
    await expect(page.getByRole('heading', { name: '3. Review staging' })).toBeVisible({ timeout: 5000 });
    await page.locator('button.fc-btn-primary', { hasText: /Commit \d+ transaction/ }).click();
    await expect(page.getByRole('heading', { name: '1. Pick a source' })).toBeVisible();

    const result = await page.evaluate(() => {
      const move = window.FCStore.list('transactions').find(t => t.merchant === 'QA Move to savings');
      const plan = window.FCInsights.savingsPlan({ baseCurrency: 'EUR', target: 0.2 });
      return { transfer: move && move.transfer, spend: plan && plan.spend, income: plan && plan.incomeBase };
    });
    expect(result.transfer).toBe(true);
    expect(result.spend).toBe(0);        // the 1,500 move is not spending
    expect(result.income).toBe(3000);
  });
  // ── Annotation memory ──────────────────────────────────────────────
  // Annotate a merchant once; the next statement with that merchant is
  // labelled before the user touches it. The rule survives in importRules.
  test('import: an annotation is remembered and applied to the next statement', async ({ page }) => {
    await bootstrap(page, PROD, 'import');
    await page.evaluate(() => { window.FCStore.set('importRules', []); window.FCStore.set('importStaging', []); });
    await page.reload();
    await page.waitForFunction(() => document.querySelector('#root')?.children?.length > 0, { timeout: 12_000 });
    await page.waitForTimeout(600);
    await expect(page.getByTestId('import-rules')).toContainText('None yet');

    async function stage(csv, name) {
      await page.locator('input[type="file"]').setInputFiles({ name, mimeType: 'text/csv', buffer: Buffer.from(csv, 'utf8') });
      await expect(page.getByRole('heading', { name: '2. Map columns' })).toBeVisible({ timeout: 6000 });
      await page.locator('button.fc-btn-primary', { hasText: 'Continue to review' }).click();
      await expect(page.getByRole('heading', { name: '3. Review staging' })).toBeVisible({ timeout: 5000 });
    }

    // First statement: the user categorises Carrefour and renames it.
    await stage('Date,Description,Amount\n2026-09-03,CB CARREFOUR MARKET PARIS 03/09,-45.20\n2026-09-04,QA Unrelated,-1.00', 'sept.csv');
    const row = page.locator('tbody tr', { hasText: 'CB CARREFOUR MARKET' });
    const select = row.locator('select');
    const catId = await select.locator('option').nth(1).getAttribute('value');
    await select.selectOption(catId);
    await row.locator('input[type="text"]').first().fill('Weekly shop');
    const remember = row.getByLabel(/Remember annotation/);
    await expect(remember, 'editing a row ticks Remember by itself').toBeChecked();
    await expect(page.getByText(/1 to remember/)).toBeVisible();
    await page.locator('button.fc-btn-primary', { hasText: /Commit \d+ transaction/ }).click();
    await expect(page.getByRole('heading', { name: '1. Pick a source' })).toBeVisible();

    const rules = await page.evaluate(() => window.FCStore.list('importRules'));
    expect(rules).toHaveLength(1);
    expect(rules[0]).toMatchObject({ match: 'carrefour market', categoryId: catId, description: 'Weekly shop' });
    await expect(page.getByTestId('import-rules')).toContainText('carrefour market');
    await expect(page.getByTestId('import-rules')).toContainText('Weekly shop');

    // Second statement, new amount and date, same merchant: labelled on arrival.
    await stage('Date,Description,Amount\n2026-10-02,CB CARREFOUR MARKET LYON 02/10,-61.90', 'oct.csv');
    const row2 = page.locator('tbody tr', { hasText: 'CB CARREFOUR MARKET LYON' });
    await expect(row2.locator('select')).toHaveValue(catId);
    await expect(row2.locator('input[type="text"]').first()).toHaveValue('Weekly shop');
    await expect(row2.getByTestId('rule-marker')).toBeVisible();
    await expect(row2.getByLabel(/Remember annotation/), 'a rule-filled row is not re-learned unless edited').not.toBeChecked();
    await page.locator('button.fc-btn-primary', { hasText: /Commit \d+ transaction/ }).click();
    await expect(page.getByRole('heading', { name: '1. Pick a source' })).toBeVisible();

    const committed = await page.evaluate(() => window.FCStore.list('transactions').find(t => /LYON/.test(t.merchant || '') || t.description === 'Weekly shop' && t.amount === -61.9));
    expect(committed.categoryId).toBe(catId);
    const after = await page.evaluate(() => window.FCStore.list('importRules')[0]);
    expect(after.hits).toBe(1);

    // Forget it from the source step.
    await page.getByRole('button', { name: 'Forget carrefour market' }).click();
    await expect(page.getByTestId('import-rules')).toContainText('None yet');
    expect(await page.evaluate(() => window.FCStore.list('importRules').length)).toBe(0);
  });

  // ── PDF statements ─────────────────────────────────────────────────
  // A text PDF goes straight to review; the rules apply to it like a CSV.
  test('import: a payslip PDF lands on the Income page, not in staging', async ({ page }) => {
    test.setTimeout(60_000);
    await bootstrap(page, PROD, 'import');
    await page.evaluate(() => { window.FCStore.set('importStaging', []); window.FCStore.set('payslips', []); });
    await page.locator('input[type="file"]').setInputFiles(path.join(__dirname, 'fixtures', 'payslip.pdf'));
    await expect(page.getByText(/Payslip 2026-09 added/)).toBeVisible({ timeout: 30_000 });
    const slips = await page.evaluate(() => window.FCStore.list('payslips'));
    expect(slips).toHaveLength(1);
    expect(slips[0]).toMatchObject({ periodYm: '2026-09', gross: 2400, employeeContrib: 540, netTaxable: 1860, tax: 48, netPaid: 1812, employerContrib: 1020.33, source: 'pdf' });
    expect(slips[0].employer).toMatch(/FINCH ENERGIE/);
    const staging = await page.evaluate(() => window.FCStore.list('importStaging').length);
    expect(staging).toBe(0);
    // the same payslip again (under another name, so the input fires) is refused as a duplicate
    await page.locator('input[type="file"]').setInputFiles({ name: 'payslip-again.pdf', mimeType: 'application/pdf', buffer: readFileSync(path.join(__dirname, 'fixtures', 'payslip.pdf')) });
    await expect(page.getByTestId('import-error')).toContainText(/already on the Income page/);
  });

  test('import: a PDF statement parses straight to review with rules applied', async ({ page }) => {
    test.setTimeout(60_000); // pdf.js comes from unpkg on first use
    await bootstrap(page, PROD, 'import');
    const catId = await page.evaluate(() => {
      window.FCStore.set('importStaging', []);
      const cat = window.FCStore.list('categories')[0];
      window.FCStore.set('importRules', [{ id: 'ir_test', match: 'netflix', categoryId: cat.id, description: 'Netflix', tags: ['sub'], hits: 0 }]);
      return cat.id;
    });
    await page.reload();
    await page.waitForFunction(() => document.querySelector('#root')?.children?.length > 0, { timeout: 12_000 });
    await page.waitForTimeout(600);

    await page.locator('input[type="file"]').setInputFiles(path.join(__dirname, 'fixtures', 'statement.pdf'));
    await expect(page.getByRole('heading', { name: '3. Review staging' })).toBeVisible({ timeout: 30_000 });

    const staged = await page.evaluate(() => (window.FCStore.list('importStaging') || [])
      .map(r => ({ date: r.date, description: r.descriptionOriginal, amount: r.amount, categoryId: r.categoryId, custom: r.description, tags: r.tags })));
    expect(staged.map(r => [r.date, r.description, r.amount])).toEqual([
      ['2026-09-03', 'CB CARREFOUR MARKET PARIS', -45.2],
      ['2026-09-05', 'VIR SEPA EMPLOYEUR SALAIRE', 3200],
      ['2026-09-07', 'PRLV SEPA NETFLIX.COM', -17.99],
      ['2026-09-12', 'CB AMAZON EU SARL', -32.5],
    ]);
    const netflix = staged.find(r => /NETFLIX/.test(r.description));
    expect(netflix).toMatchObject({ categoryId: catId, custom: 'Netflix', tags: ['sub'] });
    await expect(page.locator('tbody tr', { hasText: 'NETFLIX' }).getByTestId('rule-marker')).toBeVisible();
  });
});
