// Design pass (2026-11), planning screens: Goals, Insights, Investments,
// Income, Rent vs buy, plus the extra screens (Cards, Simulator, Onboarding
// copy). One check per rule a screen could quietly break again: status said
// once, one headline figure per screen, real data instead of a drawn shape,
// no native dialogs, no italics, icons on the 12/14/16/20/24 grid.
import { test, expect } from './no-page-errors.mjs';

const BASE = 'http://127.0.0.1:8765';
const PROFILE = {
  id: 'p_plan', name: 'Plan Test', email: 'p@p.com', passwordHash: '0', initials: 'PT',
  baseCurrency: 'EUR', activeCurrencies: ['EUR', 'USD'], onboarded: true,
  theme: 'dark', accent: 'teal', householdId: 'h_plan',
};

const ymBack = (back) => {
  const now = new Date();
  const d = new Date(now.getFullYear(), now.getMonth() - back, 1);
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
};

// Three steady months, then a current month where Shopping blows out.
function spendingFixture() {
  const rows = [];
  let n = 0;
  const add = (month, day, categoryId, amount, merchant) => rows.push({
    id: 't' + (++n), date: month + '-' + String(day).padStart(2, '0'),
    categoryId, amount, amountOriginal: amount, currency: 'EUR', merchant, accountId: 'a1', tags: [],
  });
  for (const back of [1, 2, 3]) {
    add(ymBack(back), 1, 'cat_income', 3200, 'Salary');
    add(ymBack(back), 3, 'cat_dining', -180, 'Restaurants');
    add(ymBack(back), 12, 'cat_shopping', -120, 'Uniqlo');
  }
  add(ymBack(0), 1, 'cat_income', 3200, 'Salary');
  add(ymBack(0), 2, 'cat_shopping', -899, 'Apple Store');
  add(ymBack(0), 4, 'cat_dining', -310, 'Le Petit Cambodge');
  return {
    categories: [
      { id: 'cat_dining', name: 'Dining', icon: 'D' },
      { id: 'cat_shopping', name: 'Shopping', icon: 'S' },
      { id: 'cat_income', name: 'Income', icon: 'I' },
    ],
    transactions: rows,
    accounts: [{ id: 'a1', name: 'Current', currency: 'EUR', balance: 9800, openingBalance: 9800, type: 'checking' }],
  };
}

function payslips() {
  const slip = (b, over) => Object.assign({
    id: 'ps' + b, employer: 'Electricite de France', periodYm: ymBack(b), paidOn: ymBack(b) + '-28', currency: 'EUR',
    gross: 2400, employeeContrib: 540, netTaxable: 1860, tax: 48, netPaid: 1812, source: 'manual',
  }, over || {});
  return [slip(3), slip(2), slip(1, { employeeContrib: 640, netTaxable: 1760, netPaid: 1712 })];
}

// Seed on login.html, then navigate: a guarded page bounces to login first.
// The clock is pinned to the 15th so pace maths never depends on the calendar.
async function open(page, path, tables) {
  const now = new Date();
  await page.clock.setFixedTime(new Date(now.getFullYear(), now.getMonth(), 15, 12));
  await page.goto(`${BASE}/login.html`);
  await page.evaluate(({ profile, tables }) => {
    localStorage.clear();
    localStorage.setItem('fc.profiles.v1', JSON.stringify([profile]));
    localStorage.setItem('fc.session.v1', JSON.stringify({ profileId: profile.id, loggedInAt: new Date().toISOString() }));
    for (const name of Object.keys(tables || {})) {
      localStorage.setItem('fc.data.' + profile.id + '.' + name, JSON.stringify(tables[name]));
    }
  }, { profile: PROFILE, tables: tables || {} });
  await page.goto(`${BASE}/${path}`);
  await page.waitForSelector('header', { timeout: 20_000 });
  await page.waitForFunction(() => document.querySelector('main')?.querySelectorAll('*').length > 10, { timeout: 8000 });
}

// Native dialogs block automation and are not part of this design system.
function failOnDialog(page) {
  const seen = [];
  page.on('dialog', async (d) => { seen.push(d.message()); await d.dismiss(); });
  return seen;
}

// ---------------------------------------------------------------------------
// Goals
// ---------------------------------------------------------------------------

const lateGoal = {
  id: 'g_late', title: 'Emergency fund', icon: 'G', current: 0, target: 1200, contribMonthly: 100,
  deadline: ymBack(-3) + '-01', currency: 'EUR', status: 'on-track',
};

test('goals: the detail says the status once - the ring and one pill, a neutral pace box', async ({ page }) => {
  await open(page, 'desktop/goals.html', { goals: [lateGoal] });
  const detail = page.getByTestId('goal-detail');
  await expect(detail).toBeVisible();
  await expect(detail.locator('.fc-pill')).toHaveCount(1);
  const pace = page.getByTestId('goal-pace');
  const colors = await pace.evaluate((el) => {
    const cs = getComputedStyle(el);
    const probe = document.createElement('span');
    probe.style.color = 'var(--text-primary)';
    el.appendChild(probe);
    const primary = getComputedStyle(probe).color;
    probe.remove();
    return { color: cs.color, primary };
  });
  expect(colors.color).toBe(colors.primary);
});

test('goals: the pace headline names the slip, not a generic label', async ({ page }) => {
  await open(page, 'desktop/goals.html', { goals: [lateGoal] });
  await expect(page.getByTestId('goal-pace-headline')).toHaveText(/\d+ months? late at .*\/month/);
  // The suggestions carry line icons, not emoji glyphs.
  await expect(page.getByText('Concrete actions')).toBeVisible();
  const glyphs = await page.locator('main').evaluate((m) => /[\u{1F4C5}↗◆✂]/u.test(m.innerText));
  expect(glyphs).toBe(false);
});

test('goals: no goals is an EmptyState whose action opens the goal form', async ({ page }) => {
  await open(page, 'desktop/goals.html');
  const empty = page.getByTestId('empty-state');
  await expect(empty).toContainText('Set your first savings goal');
  await empty.getByRole('button', { name: /New goal/ }).click();
  await expect(page.getByRole('dialog').filter({ hasText: /New goal/i })).toBeVisible();
});

// ---------------------------------------------------------------------------
// Insights
// ---------------------------------------------------------------------------

test('insights: leads with one headline figure, the top discretionary overspend', async ({ page }) => {
  await open(page, 'desktop/insights.html', spendingFixture());
  const head = page.getByTestId('insights-headline');
  await expect(head).toContainText('Shopping');
  // 899 this month against a 120 average: 779 over.
  await expect(head.getByTestId('insights-headline-figure')).toHaveText(/779/);
  const size = await head.getByTestId('insights-headline-figure').evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
  expect(size).toBeGreaterThanOrEqual(40);
});

test('insights: Cap it creates this month budget for that category', async ({ page }) => {
  await open(page, 'desktop/insights.html', spendingFixture());
  const head = page.getByTestId('insights-headline');
  const saved = page.evaluate(() => new Promise((res) => window.addEventListener('fc:budget-saved', () => res(true), { once: true })));
  await head.getByRole('button', { name: /Cap Shopping at/ }).click();
  expect(await saved).toBe(true);
  await expect(head.getByTestId('capped')).toContainText('Capped');
  const ym = ymBack(0);
  const budget = await page.evaluate(() => window.FCStore.list('budgets').find((b) => b.categoryId === 'cat_shopping'));
  expect(budget).toBeTruthy();
  expect(budget.month).toBe(ym);
  expect(budget.cat).toBe('Shopping');
  expect(budget.budget).toBe(budget.amount);
  // Never over cap the moment it is created: at least what is already spent.
  expect(budget.amount).toBeGreaterThanOrEqual(899);
});

test('insights: Cap it on an existing budget changes the amount and keeps its settings', async ({ page }) => {
  const fixture = spendingFixture();
  fixture.budgets = [{
    id: 'b_shop', categoryId: 'cat_shopping', month: ymBack(0), amount: 100, budget: 100, currency: 'EUR',
    isHard: true, hard: true, rollover: true, cat: 'Shopping', icon: 'S', spent: 899,
  }];
  await open(page, 'desktop/insights.html', fixture);
  const head = page.getByTestId('insights-headline');
  await head.getByRole('button', { name: /Cap Shopping at/ }).click();
  await expect(head.getByTestId('capped')).toContainText('Capped');
  const budgets = await page.evaluate(() => window.FCStore.list('budgets').filter((b) => b.categoryId === 'cat_shopping'));
  expect(budgets).toHaveLength(1);
  expect(budgets[0].id).toBe('b_shop');
  expect(budgets[0].amount).toBeGreaterThanOrEqual(899);
  expect(budgets[0].budget).toBe(budgets[0].amount);
  // A hard, rolling budget stays one: the button only moves the cap.
  expect(budgets[0].isHard).toBe(true);
  expect(budgets[0].hard).toBe(true);
  expect(budgets[0].rollover).toBe(true);
});

test('insights: no history is an EmptyState with an action', async ({ page }) => {
  await open(page, 'desktop/insights.html');
  const empty = page.getByTestId('empty-state');
  await expect(empty).toContainText('Nothing to look at yet');
  await expect(empty.getByRole('button')).toHaveCount(1);
});

// ---------------------------------------------------------------------------
// Investments
// ---------------------------------------------------------------------------

const holdings = [
  { id: 'h1', ticker: 'VWCE', name: 'All-World', qty: 10, price: 100, basis: 90, currency: 'EUR' },
  { id: 'h2', ticker: 'AGGH', name: 'Global Bonds', qty: 10, price: 50, basis: 50, currency: 'EUR' },
  { id: 'h3', ticker: 'XAU', name: 'Gold', qty: 1, price: 500, basis: 400, currency: 'EUR' },
];

test('investments: allocation bar built from holdings, no fake chart, no coming-soon card', async ({ page }) => {
  await open(page, 'desktop/investments.html', { holdings });
  const alloc = page.getByTestId('allocation');
  await expect(alloc).toBeVisible();
  const segs = alloc.getByTestId('allocation-segment');
  await expect(segs).toHaveCount(3);
  // 1000 / 500 / 500 of 2000: 50% / 25% / 25%, widest first.
  const widths = await segs.evaluateAll((els) => els.map((e) => e.style.width));
  expect(widths).toEqual(['50%', '25%', '25%']);
  await expect(alloc.getByTestId('allocation-legend')).toContainText('50.0%');
  await expect(page.getByText(/coming soon/i)).toHaveCount(0);
  await expect(page.getByText(/Illustrative curve/i)).toHaveCount(0);
});

test('investments: tickers are set in the code face, amounts are not', async ({ page }) => {
  await open(page, 'desktop/investments.html', { holdings });
  const ticker = page.locator('span.fc-code', { hasText: /^VWCE$/ });
  await expect(ticker).toHaveCount(1);
  const mono = await ticker.evaluate((el) => getComputedStyle(el).fontFamily);
  expect(mono).toMatch(/Mono/i);
});

test('investments: no holdings is an EmptyState whose action opens the holding form', async ({ page }) => {
  await open(page, 'desktop/investments.html');
  const empty = page.getByTestId('empty-state');
  await expect(empty).toContainText('Track your first holding');
  await empty.getByRole('button', { name: /holding/ }).click();
  await expect(page.getByRole('heading', { name: 'Add holding' })).toBeVisible();
});

// ---------------------------------------------------------------------------
// Income
// ---------------------------------------------------------------------------

test('income: net paid of the latest payslip is the hero figure, waterfall below', async ({ page }) => {
  await open(page, 'desktop/income.html', { payslips: payslips() });
  const net = page.getByTestId('payslip-net');
  await expect(net).toContainText('1,712');
  const size = await net.evaluate((el) => parseFloat(getComputedStyle(el.querySelector('span') || el).fontSize));
  expect(size).toBeGreaterThanOrEqual(40);
  const order = await page.evaluate(() => {
    const a = document.querySelector('[data-testid="payslip-net"]').getBoundingClientRect().top;
    const b = document.querySelector('[data-testid="payslip-rows"]').getBoundingClientRect().top;
    return a < b;
  });
  expect(order).toBe(true);
  // The period is a date, set in the UI face, not mono.
  const font = await page.getByTestId('payslip-table').locator('tbody td').first().evaluate((el) => getComputedStyle(el).fontFamily);
  expect(font).not.toMatch(/Mono/i);
});

test('income: deleting a payslip asks first, inline, and Keep it keeps it', async ({ page }) => {
  const dialogs = failOnDialog(page);
  await open(page, 'desktop/income.html', { payslips: payslips() });
  const count = () => page.evaluate(() => window.FCStore.list('payslips').length);
  await page.getByTestId('payslip-table').getByRole('button', { name: 'Edit' }).first().click();
  const form = page.getByTestId('payslip-form');
  await form.getByRole('button', { name: 'Delete' }).click();
  await expect(form.getByTestId('payslip-delete-confirm')).toBeVisible();
  expect(await count()).toBe(3);
  await form.getByRole('button', { name: 'Keep it' }).click();
  await expect(form.getByTestId('payslip-delete-confirm')).toHaveCount(0);
  expect(await count()).toBe(3);
  await form.getByRole('button', { name: 'Delete' }).click();
  await form.getByRole('button', { name: 'Delete payslip' }).click();
  await expect.poll(count).toBe(2);
  expect(dialogs).toEqual([]);
});

// ---------------------------------------------------------------------------
// Rent vs buy
// ---------------------------------------------------------------------------

test('rentbuy: the difference is the big number, the two net worths are secondary', async ({ page }) => {
  await open(page, 'desktop/rentbuy.html');
  const delta = page.getByTestId('rentbuy-delta');
  await expect(delta).toHaveText(/\d/);
  const sizes = await page.evaluate(() => {
    const d = document.querySelector('[data-testid="rentbuy-delta"]');
    const others = Array.from(document.querySelectorAll('[data-testid="rentbuy-side"]'));
    return { delta: parseFloat(getComputedStyle(d).fontSize), others: others.map((e) => parseFloat(getComputedStyle(e).fontSize)) };
  });
  expect(sizes.delta).toBeGreaterThanOrEqual(40);
  expect(sizes.others).toHaveLength(2);
  for (const s of sizes.others) expect(s).toBeLessThan(sizes.delta);
  await expect(page.getByTestId('rentbuy-verdict')).toContainText(/comes out ahead|Too close to call/);
});

// ---------------------------------------------------------------------------
// Extra screens
// ---------------------------------------------------------------------------

test('cards: no cards is an EmptyState with an Add card action', async ({ page }) => {
  await open(page, 'desktop/cards.html');
  const empty = page.getByTestId('empty-state');
  await expect(empty).toBeVisible();
  await expect(empty.getByRole('button', { name: /Add card/ })).toBeVisible();
});

test('simulator: no accounts is an EmptyState that still links to accounts', async ({ page }) => {
  await open(page, 'desktop/simulator.html');
  await expect(page.getByTestId('empty-state')).toBeVisible();
  await expect(page.locator('a[href="accounts.html"]').first()).toBeVisible();
});

// The app makes no network call, so the currency step must not name a rate feed.
test('onboarding copy: FX rates are described as stored on this device', async ({ page }) => {
  await open(page, 'desktop/cards.html');
  const text = await page.evaluate(() => new Promise((res) => {
    const el = document.createElement('div');
    document.body.appendChild(el);
    const root = ReactDOM.createRoot(el);
    root.render(React.createElement(window.FC.OnboardingScreen, { onNav() {} }));
    setTimeout(() => { const t = el.innerText; root.unmount(); el.remove(); res(t); }, 200);
  }));
  expect(text).not.toMatch(/frankfurter/i);
  expect(text).toMatch(/stored on this device/i);
});

// ---------------------------------------------------------------------------
// Rules every planning screen follows
// ---------------------------------------------------------------------------

const RULE_PAGES = [
  ['goals', { goals: [lateGoal] }],
  ['insights', spendingFixture()],
  ['income', { payslips: payslips() }],
  ['rentbuy', null],
  ['investments', { holdings }],
  ['cards', null],
  ['simulator', spendingFixture()],
];

for (const [id, tables] of RULE_PAGES) {
  test(`${id}: no italics, icons on the 12/14/16/20/24 grid`, async ({ page }) => {
    await open(page, `desktop/${id}.html`, tables);
    const bad = await page.evaluate(() => {
      const main = document.querySelector('main');
      const out = [];
      main.querySelectorAll('*').forEach((el) => {
        if (getComputedStyle(el).fontStyle === 'italic') out.push('italic: ' + el.textContent.slice(0, 40));
      });
      main.querySelectorAll('svg[viewBox="0 0 24 24"]').forEach((svg) => {
        const w = Number(svg.getAttribute('width'));
        if (![12, 14, 16, 20, 24].includes(w)) out.push('icon ' + w);
      });
      return out;
    });
    expect(bad).toEqual([]);
  });
}
