// Design pass on the ledger screens: Transactions, Budgets, Forecast, Accounts,
// Recurring, Investments, Net worth. One check per rule the screen applies:
// quiet row metadata, one primary action, mono only for machine text, the
// headline figure the screen is about, nested radii, empty states with an action.
import { test, expect } from './no-page-errors.mjs';

const BASE = 'http://127.0.0.1:8765';
const PID = 'p_l';

// Seed on login.html, then navigate: a guarded page would bounce to login
// first, and login forwards a live session to Home, not back to the page.
// `tables` is { tableName: rows } written under fc.data.{pid}.{table}.
async function open(page, path, tables = {}) {
  await page.goto(`${BASE}/login.html`);
  await page.evaluate(({ pid, tables }) => {
    localStorage.clear();
    localStorage.setItem('fc.profiles.v1', JSON.stringify([{ id: pid, name: 'Lee Doe', email: 'l@l.com', passwordHash: '0', initials: 'LD', baseCurrency: 'EUR', activeCurrencies: ['EUR'], onboarded: true, theme: 'dark', accent: 'teal', householdId: 'h' }]));
    localStorage.setItem('fc.session.v1', JSON.stringify({ profileId: pid, loggedInAt: new Date().toISOString() }));
    for (const [t, rows] of Object.entries(tables)) localStorage.setItem(`fc.data.${pid}.${t}`, JSON.stringify(rows));
  }, { pid: PID, tables });
  await page.goto(`${BASE}/${path}`);
  await page.locator('main h1').first().waitFor({ timeout: 10_000 });
}

function ymd(offsetDays = 0) {
  const d = new Date(); d.setDate(d.getDate() + offsetDays);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// Resolve a CSS colour expression to the computed rgb() string on this page.
async function resolveColor(page, expr) {
  return page.evaluate((expr) => {
    const s = document.createElement('span');
    s.style.color = expr;
    document.body.appendChild(s);
    const c = getComputedStyle(s).color;
    s.remove();
    return c;
  }, expr);
}

const ACCOUNTS = [
  { id: 'a_chk', name: 'Daily Checking', type: 'checking', currency: 'EUR', balance: 2400, openingBalance: 2400, archived: false, spark: [2000, 2400] },
  { id: 'a_sav', name: 'Rainy Savings', type: 'savings', currency: 'EUR', balance: 8000, openingBalance: 8000, archived: false, spark: [7000, 8000] },
];
const TXS = [
  { id: 't1', accountId: 'a_chk', account: 'Daily Checking', date: ymd(0), amount: -42.5, currency: 'EUR', merchant: 'Corner Grocer', category: 'Groceries', cat_icon: '🛒', tags: [] },
  { id: 't2', accountId: 'a_chk', account: 'Daily Checking', date: ymd(0), amount: -300, currency: 'EUR', merchant: 'Move to savings', category: 'Transfer', categoryId: 'cat_transfer', cat_icon: '⇆', transfer: true, tags: [] },
];

// ─── Transactions ─────────────────────────────────────────

test.describe('transactions', () => {
  test('account and category are secondary caption text behind a 6px dot, no badges', async ({ page }) => {
    await open(page, 'desktop/transactions.html', { accounts: ACCOUNTS, transactions: TXS });
    const acct = page.getByTestId('tx-account').first();
    const cat = page.getByTestId('tx-category').first();
    await expect(acct).toContainText('Daily Checking');
    const secondary = await resolveColor(page, 'var(--text-secondary)');
    for (const el of [acct, cat]) {
      const st = await el.evaluate(e => { const cs = getComputedStyle(e); return { color: cs.color, size: cs.fontSize, bg: cs.backgroundColor }; });
      expect(st.color).toBe(secondary);
      expect(st.size).toBe('12px');
      expect(st.bg).toBe('rgba(0, 0, 0, 0)');
      await expect(el.locator('.fc-dot')).toHaveCount(1);
    }
    // The account-type colour survives on the dot only.
    const info = await resolveColor(page, 'var(--info)');
    expect(await acct.locator('.fc-dot').evaluate(e => getComputedStyle(e).backgroundColor)).toBe(info);
    // Category emoji are user data and stay.
    await expect(page.locator('main', { hasText: '🛒' })).toHaveCount(1);
  });

  test('a filter chip option can be picked with the mouse', async ({ page }) => {
    await open(page, 'desktop/transactions.html', { accounts: ACCOUNTS, transactions: TXS });
    const chip = page.getByRole('button', { name: /^Category:/ });
    await chip.click();
    // The click-outside layer must sit under the options, not over them.
    await page.getByRole('button', { name: 'Groceries', exact: true }).click({ timeout: 3000 });
    await expect(chip).toContainText('Groceries');
    await expect(page.getByText('Corner Grocer')).toBeVisible();
    await expect(page.getByText('Move to savings')).toHaveCount(0);
    // Clicking elsewhere still closes an open chip.
    await chip.click();
    await page.mouse.click(5, 5);
    await expect(page.getByRole('button', { name: 'Transfer', exact: true })).toHaveCount(0);
  });

  test('the Transfer pill is gone; the category text says it', async ({ page }) => {
    await open(page, 'desktop/transactions.html', { accounts: ACCOUNTS, transactions: TXS });
    await expect(page.locator('main .fc-pill', { hasText: 'Transfer' })).toHaveCount(0);
    await expect(page.getByTestId('tx-category').filter({ hasText: 'Transfer' })).toHaveCount(1);
  });

  test('no duplicate Add button; Export CSV and Delete by filter live in a portaled overflow menu', async ({ page }) => {
    await open(page, 'desktop/transactions.html', { accounts: ACCOUNTS, transactions: TXS });
    await expect(page.locator('main button', { hasText: /^Add$/ })).toHaveCount(0);
    await expect(page.locator('main button', { hasText: 'Export CSV' })).toHaveCount(0);
    await expect(page.locator('main button', { hasText: 'Delete by filter' })).toHaveCount(0);

    const more = page.locator('main button[aria-label="More actions"]');
    await expect(more).toHaveClass(/fc-btn-ghost/);
    await more.click();
    const menu = page.getByRole('menu');
    await expect(menu).toBeVisible();
    expect(await menu.evaluate(e => e.parentElement === document.body || !document.querySelector('main').contains(e))).toBe(true);

    const download = page.waitForEvent('download');
    await menu.getByRole('menuitem', { name: 'Export CSV' }).click();
    // Named by the LOCAL date: toISOString() is yesterday before 02:00 in Paris.
    const localToday = await page.evaluate(() => window.FCStore.ymdLocal(new Date()));
    expect((await download).suggestedFilename()).toBe(`finch-transactions-${localToday}.csv`);
    await expect(menu).toHaveCount(0);

    await more.click();
    await page.getByRole('menuitem', { name: 'Delete by filter' }).click();
    await expect(page.locator('[role="dialog"]').first()).toBeVisible();
  });

  test('the overflow menu closes on Escape', async ({ page }) => {
    await open(page, 'desktop/transactions.html', { accounts: ACCOUNTS, transactions: TXS });
    await page.locator('main button[aria-label="More actions"]').click();
    await expect(page.getByRole('menu')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('menu')).toHaveCount(0);
  });

  test('dates and amounts use the UI font, not mono; page sections 24 apart', async ({ page }) => {
    await open(page, 'desktop/transactions.html', { accounts: ACCOUNTS, transactions: TXS });
    const bodyFont = await page.evaluate(() => getComputedStyle(document.body).fontFamily);
    const date = page.getByTestId('tx-date').first();
    expect(await date.evaluate(e => getComputedStyle(e).fontFamily)).toBe(bodyFont);
    const gap = await page.getByTestId('tx-screen').evaluate(e => getComputedStyle(e).rowGap);
    expect(gap).toBe('24px');
  });
});

// ─── Budgets ──────────────────────────────────────────────

const BUDGETS = [
  { id: 'b1', categoryId: 'cat_x', cat: 'Groceries', icon: '🛒', amount: 400, budget: 400, spent: 100, isHard: true, hard: true },
];

test.describe('budgets', () => {
  test('headline is the amount remaining, with a per-day figure', async ({ page }) => {
    await open(page, 'desktop/budgets.html', { budgets: BUDGETS });
    const head = page.getByTestId('budget-remaining');
    await expect(head).toContainText(/remaining/);
    await expect(page.getByTestId('budget-per-day')).toContainText(/per day for \d+ days?/);
  });

  test('one primary "Add budget" opens the budget modal', async ({ page }) => {
    await open(page, 'desktop/budgets.html', { budgets: BUDGETS });
    await expect(page.locator('main .fc-btn-primary')).toHaveCount(1);
    await page.locator('main button.fc-btn-primary', { hasText: 'Add budget' }).click();
    await expect(page.locator('[role="dialog"]').filter({ hasText: /budget/i }).first()).toBeVisible();
  });

  test('the Hard cap pill is neutral, not an off-track red', async ({ page }) => {
    await open(page, 'desktop/budgets.html', { budgets: BUDGETS });
    const pill = page.locator('main', { hasText: 'Hard cap' }).getByText('Hard cap', { exact: true });
    await expect(pill).toBeVisible();
    const color = await pill.evaluate(e => getComputedStyle(e).color);
    expect(color).toBe(await resolveColor(page, 'var(--text-secondary)'));
    expect(color).not.toBe(await resolveColor(page, 'var(--negative-ink)'));
  });

  test('an empty month shows an EmptyState with an action', async ({ page }) => {
    await open(page, 'desktop/budgets.html', {});
    await expect(page.getByTestId('empty-state')).toBeVisible();
    await page.getByTestId('empty-state').getByRole('button').click();
    await expect(page.locator('[role="dialog"]').first()).toBeVisible();
  });
});

// ─── Forecast ─────────────────────────────────────────────

test.describe('forecast', () => {
  test('chart takes 2fr of the row; Lowest point is the biggest tile', async ({ page }) => {
    await open(page, 'desktop/forecast.html', { accounts: ACCOUNTS });
    const chart = page.getByTestId('forecast-chart-card');
    const rail = page.getByTestId('forecast-rail');
    const cw = (await chart.boundingBox()).width;
    const rw = (await rail.boundingBox()).width;
    expect(Math.abs(cw / rw - 2)).toBeLessThan(0.05);

    const tiles = page.getByTestId('forecast-stat');
    await expect(tiles).toHaveCount(4);
    const widths = await tiles.evaluateAll(els => els.map(e => ({ label: e.textContent, w: e.getBoundingClientRect().width })));
    const lowest = widths.find(t => t.label.includes('Lowest point'));
    for (const t of widths) if (t !== lowest) expect(lowest.w).toBeGreaterThan(t.w);
  });

  test('no Layer jargon; the one primary action is "Simulate a purchase" to the simulator', async ({ page }) => {
    await open(page, 'desktop/forecast.html', { accounts: ACCOUNTS });
    await expect(page.locator('main')).not.toContainText('Layer');
    const primary = page.locator('main .fc-btn-primary');
    await expect(primary).toHaveCount(1);
    await expect(primary).toHaveText(/Simulate a purchase/);
    await expect(primary).toHaveAttribute('href', 'simulator.html');
  });

  test('the inline chart preview is a secondary toggle that still opens the inputs', async ({ page }) => {
    await open(page, 'desktop/forecast.html', { accounts: ACCOUNTS });
    const toggle = page.getByRole('button', { name: /Preview on chart/i });
    await expect(toggle).toHaveClass(/fc-btn-secondary/);
    await toggle.click();
    await expect(page.locator('main input[type="number"]')).toBeVisible();
    await expect(page.locator('main input[type="range"]')).toBeVisible();
    await expect(page.getByRole('button', { name: /Stop simulation/i })).toBeVisible();
  });

  test('empty forecast uses EmptyState, no emoji decoration', async ({ page }) => {
    await open(page, 'desktop/forecast.html', {});
    await expect(page.getByTestId('empty-state')).toBeVisible();
    await expect(page.locator('main')).not.toContainText('📈');
  });
});

// ─── Accounts, Recurring, Investments, Net worth ──────────

test.describe('secondary screens', () => {
  test('account card: eyebrow class, nested radius, ink for the trend text', async ({ page }) => {
    await open(page, 'desktop/accounts.html', { accounts: ACCOUNTS });
    const card = page.locator('main .fc-card', { hasText: 'Daily Checking' }).first();
    await expect(card.locator('.fc-eyebrow')).toHaveCount(1);
    const tileRadius = await card.getByTestId('account-icon').evaluate(e => getComputedStyle(e).borderTopLeftRadius);
    const expected = await page.evaluate(() => {
      const s = document.createElement('div'); s.style.borderRadius = 'var(--r-card-in-16)';
      document.body.appendChild(s); const r = getComputedStyle(s).borderTopLeftRadius; s.remove(); return r;
    });
    expect(tileRadius).toBe(expected);
    const trend = card.getByTestId('account-trend');
    expect(await trend.evaluate(e => getComputedStyle(e).color)).toBe(await resolveColor(page, 'var(--positive-ink)'));
  });

  test('recurring empty state is an EmptyState whose action opens the rule modal', async ({ page }) => {
    await open(page, 'desktop/recurring.html', {});
    const empty = page.getByTestId('empty-state');
    await expect(empty).toContainText('No recurring rules yet');
    await expect(page.locator('main')).not.toContainText('🔁');
    await empty.getByRole('button').click();
    await expect(page.locator('[role="dialog"]').first()).toBeVisible();
  });

  test('investments: empty state has an action; tickers use fc-code', async ({ page }) => {
    await open(page, 'desktop/investments.html', {});
    await expect(page.getByTestId('empty-state')).toContainText('Track your first holding');
    await expect(page.locator('main')).not.toContainText('📊');

    await open(page, 'desktop/investments.html', { holdings: [{ id: 'h1', ticker: 'VWCE', name: 'World ETF', qty: 2, price: 110, basis: 100, currency: 'EUR' }] });
    const tickers = page.locator('main .fc-code', { hasText: 'VWCE' });
    await expect(tickers.first()).toBeVisible();
    // Accent is for the primary action only; the ticker is plain text.
    const bgs = await tickers.evaluateAll(els => els.map(e => getComputedStyle(e).backgroundColor));
    for (const bg of bgs) expect(bg).toBe('rgba(0, 0, 0, 0)');
  });

  test('net worth: no divider in the short liabilities list; cards 16 apart', async ({ page }) => {
    await open(page, 'desktop/networth.html', { accounts: ACCOUNTS });
    await expect(page.locator('main hr')).toHaveCount(0);
    const grid = page.getByTestId('networth-grid');
    expect(await grid.evaluate(e => getComputedStyle(e).columnGap)).toBe('16px');
    await expect(page.locator('main .fc-eyebrow', { hasText: 'Liabilities' })).toHaveCount(1);
  });

  test('net worth empty state keeps the accounts link, no emoji', async ({ page }) => {
    await open(page, 'desktop/networth.html', {});
    await expect(page.getByTestId('empty-state')).toBeVisible();
    await expect(page.locator('main')).not.toContainText('💼');
    await expect(page.locator('a[href="accounts.html"]', { hasText: 'Add account' })).toBeVisible();
  });
});

// ─── Hostile data ─────────────────────────────────────────
// Imported bank text and synced data are untrusted: markup in any name must
// render as the literal text, never as an element or a running script.
test.describe('script markup in user data', () => {
  const XSS = '<img src=x onerror="window.__xss=1"><script>window.__xss=1</script>';
  const tables = {
    accounts: [{ id: 'a_x', name: `Acct ${XSS}`, type: 'checking', currency: 'EUR', balance: 100, openingBalance: 100, archived: false, spark: [90, 100] }],
    transactions: [{ id: 'tx', accountId: 'a_x', account: `Acct ${XSS}`, date: ymd(0), amount: -9, currency: 'EUR', merchant: `Shop ${XSS}`, description: `Shop ${XSS}`, category: `Cat ${XSS}`, tags: [XSS] }],
    goals: [{ id: 'g_x', name: `Goal ${XSS}`, target: 1000, current: 100, currency: 'EUR' }],
    budgets: [{ id: 'b_x', category: `Cat ${XSS}`, amount: 200, spent: 9, currency: 'EUR' }],
  };
  for (const path of ['desktop/transactions.html', 'desktop/home.html', 'desktop/accounts.html', 'desktop/goals.html', 'desktop/budgets.html', 'mobile/home.html', 'mobile/transactions.html']) {
    test(`${path} shows it as text and runs nothing`, async ({ page }) => {
      await page.goto(`${BASE}/login.html`);
      await page.evaluate(({ pid, tables }) => {
        localStorage.clear();
        localStorage.setItem('fc.profiles.v1', JSON.stringify([{ id: pid, name: 'Lee <img src=x onerror="window.__xss=1">', email: 'l@l.com', passwordHash: '0', initials: 'LD', baseCurrency: 'EUR', activeCurrencies: ['EUR'], onboarded: true, theme: 'dark', accent: 'teal', householdId: 'h' }]));
        localStorage.setItem('fc.session.v1', JSON.stringify({ profileId: pid, loggedInAt: new Date().toISOString() }));
        for (const [t, rows] of Object.entries(tables)) localStorage.setItem(`fc.data.${pid}.${t}`, JSON.stringify(rows));
      }, { pid: PID, tables });
      await page.goto(`${BASE}/${path}`);
      await expect(page.locator('#root')).toContainText('onerror=', { timeout: 10_000 });
      await page.waitForTimeout(300);
      expect(await page.evaluate(() => window.__xss)).toBeUndefined();
      expect(await page.locator('img[src="x"]').count()).toBe(0);
    });
  }
});
