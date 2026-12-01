// Home and the desktop shell after the design pass: one hero, honest figures,
// truthful labels, a quiet header, a toast on save, a boot skeleton and no
// theme flash. Runs against production (empty unless a test seeds it).
import { test, expect } from './no-page-errors.mjs';

const BASE = 'http://127.0.0.1:8765';
const PID = 'p_ui';

const PAGES = ['home', 'accounts', 'transactions', 'forecast', 'goals', 'budgets', 'cards', 'recurring',
  'investments', 'networth', 'import', 'simulator', 'rentbuy', 'insights', 'income', 'settings', 'onboarding'];

function seedScript(theme, tables) {
  const profile = { id: PID, name: 'Alex Doe', email: 'a@a.com', passwordHash: '0', initials: 'AD', baseCurrency: 'EUR',
    activeCurrencies: ['EUR'], onboarded: true, theme, accent: 'teal', householdId: 'h' };
  const writes = Object.entries(tables || {}).map(([t, rows]) =>
    `localStorage.setItem('fc.data.${PID}.${t}', ${JSON.stringify(JSON.stringify(rows))});`).join('\n');
  return `
    localStorage.clear();
    localStorage.setItem('fc.profiles.v1', ${JSON.stringify(JSON.stringify([profile]))});
    localStorage.setItem('fc.session.v1', JSON.stringify({profileId:'${PID}',loggedInAt:new Date().toISOString()}));
    ${writes}
  `;
}

// Seed on login.html, then navigate: a guarded page would bounce to login
// first, and login forwards a live session to Home, not back to the page.
async function open(page, path, { theme = 'dark', tables } = {}) {
  await page.goto(`${BASE}/login.html`);
  await page.evaluate(seedScript(theme, tables));
  await page.goto(`${BASE}/${path}`);
  await page.waitForFunction(() => document.querySelector('#root')?.querySelectorAll('*').length > 20, { timeout: 8000 });
}

const ymd = (back) => { const d = new Date(); d.setDate(d.getDate() - back); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };

// Eight rows, deliberately stored oldest first: "Latest 5" must sort.
function eightTransactions() {
  const rows = [];
  for (let i = 8; i >= 1; i--) {
    rows.push({ id: 't' + i, date: ymd(i * 3), merchant: 'Shop ' + i, category: 'Shopping', account: 'Main',
      amount: -10 * i, currency: 'EUR', tags: [] });
  }
  return rows;
}

// ---------------------------------------------------------------- Home

test('home: the savings plan is the single hero, full width and first', async ({ page }) => {
  await open(page, 'desktop/home.html');
  const plan = page.getByTestId('savings-plan');
  const kpis = page.getByTestId('home-kpis');
  await expect(plan).toBeVisible();
  await expect(kpis).toBeVisible();
  const r = await page.evaluate(() => {
    const plan = document.querySelector('[data-testid="savings-plan"]');
    const kpis = document.querySelector('[data-testid="home-kpis"]');
    const screen = plan.parentElement;
    const cards = [...screen.querySelectorAll('.fc-card')];
    return {
      planW: plan.getBoundingClientRect().width,
      screenW: screen.getBoundingClientRect().width,
      planFirstCard: cards[0] === plan,
      kpisAfterPlan: !!(plan.compareDocumentPosition(kpis) & Node.DOCUMENT_POSITION_FOLLOWING),
    };
  });
  expect(Math.abs(r.planW - r.screenW)).toBeLessThan(1);
  expect(r.planFirstCard).toBe(true);
  expect(r.kpisAfterPlan).toBe(true);
});

test('home: net worth and the forecast low are equal KPI tiles with no gradients', async ({ page }) => {
  await open(page, 'desktop/home.html');
  const tiles = page.getByTestId('home-kpis').locator(':scope > *');
  await expect(tiles).toHaveCount(2);
  await expect(tiles.nth(0)).toContainText(/Net worth/i);
  await expect(tiles.nth(1)).toContainText(/30-day forecast/i);
  const boxes = [await tiles.nth(0).boundingBox(), await tiles.nth(1).boundingBox()];
  expect(Math.abs(boxes[0].width - boxes[1].width)).toBeLessThan(1);
  expect(Math.abs(boxes[0].height - boxes[1].height)).toBeLessThan(1);
  for (let i = 0; i < 2; i++) {
    await expect(tiles.nth(i).locator('.fc-eyebrow')).toHaveCount(1);
    expect(await tiles.nth(i).evaluate(el => getComputedStyle(el).backgroundImage)).toBe('none');
  }
  await expect(page.locator('main [style*="gradient"]')).toHaveCount(0);
});

test('home: with no balance history there is no delta and no invented sparkline', async ({ page }) => {
  await open(page, 'desktop/home.html');
  const tile = page.getByTestId('kpi-networth');
  await expect(tile).toContainText('No history yet');
  await expect(tile).not.toContainText('vs last month');
  await expect(tile.locator('svg')).toHaveCount(0);
  await expect(page.locator('main')).not.toContainText('vs last month');
});

test('home: the recent transactions card says what it shows, newest first', async ({ page }) => {
  await open(page, 'desktop/home.html', { tables: { transactions: eightTransactions() } });
  const section = page.locator('section', { has: page.locator('h2', { hasText: 'Recent transactions' }) });
  await expect(section).toContainText('Latest 5');
  await expect(page.locator('main')).not.toContainText('Last 7 days');
  const rows = section.getByTestId('home-tx-row');
  await expect(rows).toHaveCount(5);
  await expect(rows.first()).toContainText('Shop 1');
  await expect(rows.last()).toContainText('Shop 5');
});

test('home: short lists carry no row dividers', async ({ page }) => {
  await open(page, 'desktop/home.html', { tables: { transactions: eightTransactions() } });
  const widths = await page.getByTestId('home-tx-row').evaluateAll(els => els.map(el => getComputedStyle(el).borderBottomWidth));
  expect(widths.length).toBe(5);
  expect(widths.every(w => w === '0px')).toBe(true);
});

test('home: page sections sit 24px apart and sibling cards 16px', async ({ page }) => {
  await open(page, 'desktop/home.html');
  const gaps = await page.evaluate(() => {
    const plan = document.querySelector('[data-testid="savings-plan"]');
    const kpis = document.querySelector('[data-testid="home-kpis"]');
    return { page: getComputedStyle(plan.parentElement).rowGap, cards: getComputedStyle(kpis).columnGap };
  });
  expect(gaps).toEqual({ page: '24px', cards: '16px' });
});

// ---------------------------------------------------------------- Shell

test('shell: Add transaction is a secondary button; the header holds no primary', async ({ page }) => {
  await open(page, 'desktop/home.html');
  const add = page.locator('header button', { hasText: 'Add transaction' });
  await expect(add).toHaveClass(/fc-btn-secondary/);
  await expect(page.locator('header .fc-btn-primary')).toHaveCount(0);
});

test('shell: no header blur, and the notification overlay covers the viewport', async ({ page }) => {
  await open(page, 'desktop/home.html');
  expect(await page.locator('header').evaluate(el => getComputedStyle(el).backdropFilter)).toBe('none');
  await page.locator('header button[title*="otification"]').click();
  const panel = page.getByTestId('notif-panel');
  await expect(panel).toBeVisible();
  const overlay = await page.getByTestId('notif-overlay').boundingBox();
  const vp = page.viewportSize();
  expect(overlay.height).toBeGreaterThanOrEqual(vp.height - 1);
  expect(overlay.width).toBeGreaterThanOrEqual(vp.width - 1);
  // A click in the middle of the page, well below the header, closes it.
  await page.mouse.click(vp.width / 2, vp.height - 100);
  await expect(panel).toHaveCount(0);
});

test('shell: the profile avatar carries no accent glow', async ({ page }) => {
  await open(page, 'desktop/home.html');
  const avatar = page.locator('aside button[title="Switch profile"] > div').first();
  const s = await avatar.evaluate(el => ({ shadow: getComputedStyle(el).boxShadow, bg: getComputedStyle(el).backgroundColor }));
  const accent = await page.evaluate(() => { const p = document.createElement('div'); p.style.background = 'var(--accent)'; document.body.appendChild(p); const c = getComputedStyle(p).backgroundColor; p.remove(); return c; });
  expect(s.shadow).toBe('none');
  expect(s.bg).not.toBe(accent);
});

test('shell: icon-only buttons are named and nav icons use an allowed size', async ({ page }) => {
  await open(page, 'desktop/home.html');
  await expect(page.locator('aside button[aria-label="Settings"]')).toHaveCount(1);
  await expect(page.locator('header button[aria-label*="theme"]')).toHaveCount(1);
  const sizes = await page.locator('aside nav svg').evaluateAll(els => [...new Set(els.map(e => e.getAttribute('width')))]);
  expect(sizes).toEqual(['16']);
  // The brand block holds no hard-coded currency label.
  await expect(page.locator('aside')).not.toContainText('Personal');
});

test('shell: a budget save confirms with a toast', async ({ page }) => {
  await open(page, 'desktop/home.html');
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('fc:budget-saved')));
  await expect(page.getByTestId('toast')).toContainText('Budgets updated');
});

// ---------------------------------------------------------------- Boot

test('boot: every desktop page ships a skeleton that shows until React renders', async ({ page }) => {
  for (const p of PAGES.concat('_template')) {
    const html = await (await page.request.get(`${BASE}/desktop/${p}.html`)).text();
    expect(html, p).toMatch(/class="fc-boot"[\s\S]*fc-skeleton/);
  }
  // page.js blocked: nothing mounts, so the skeleton is what the user sees.
  await page.goto(`${BASE}/login.html`);
  await page.evaluate(seedScript('dark'));
  await page.route('**/desktop/page.js', r => r.abort());
  await page.goto(`${BASE}/desktop/home.html`);
  await expect(page.locator('.fc-boot')).toBeVisible();
  await expect(page.locator('.fc-boot .fc-skeleton').first()).toBeVisible();
  await page.unroute('**/desktop/page.js');
  // Rendered: the skeleton gets out of the way.
  await page.goto(`${BASE}/desktop/home.html`);
  await expect(page.getByTestId('savings-plan')).toBeVisible();
  await expect(page.locator('.fc-boot')).toBeHidden();
});

test('boot: a light-theme profile is light before the first element paints', async ({ page }) => {
  await page.goto(`${BASE}/login.html`);
  await page.evaluate(seedScript('light'));
  // Record the theme at the moment #root is parsed, i.e. what the first paint can show.
  await page.addInitScript(() => {
    new MutationObserver((list, obs) => {
      if (document.getElementById('root')) { window.__themeAtRoot = document.documentElement.dataset.theme || '(none)'; obs.disconnect(); }
    }).observe(document, { childList: true, subtree: true });
  });
  await page.goto(`${BASE}/desktop/home.html`);
  expect(await page.evaluate(() => window.__themeAtRoot)).toBe('light');
  const html = await (await page.request.get(`${BASE}/desktop/home.html`)).text();
  expect(html).not.toMatch(/<html[^>]*data-theme=/);
});
