// End-to-end checks for the two new screens and the motivational layer.
//
// The unit suite already pins the engine maths; this spec covers what unit
// tests cannot: that the numbers actually reach the DOM, that the nudge shows
// up on an ordinary screen, and that the one write path (down payment -> goal)
// persists through FCStore.
//
// Run from C:\Users\mtx\desktop\Finance\tests:
//   npx playwright test --project=insights-rentbuy --reporter=line

import { test, expect } from '@playwright/test';

const PROFILE = {
  id: 'p_test',
  name: 'Test',
  email: 't@t.com',
  passwordHash: '2087887214',
  initials: 'T',
  baseCurrency: 'EUR',
  activeCurrencies: ['EUR'],
  onboarded: true,
  theme: 'dark',
  accent: 'teal',
  householdId: 'h_test',
};

// Four months: three steady, then a blowout in the current month. Built
// relative to "now" so the fixture never goes stale.
function buildFixture() {
  const now = new Date();
  const ym = (back) => {
    const d = new Date(now.getFullYear(), now.getMonth() - back, 1);
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
  };
  const rows = [];
  let n = 0;
  const add = (month, day, categoryId, amount, merchant, extra) => rows.push(Object.assign({
    id: 't' + (++n),
    date: month + '-' + String(day).padStart(2, '0'),
    categoryId, amount, amountOriginal: amount,
    currency: 'EUR', merchant, accountId: 'a1', tags: [],
  }, extra || {}));

  for (const back of [1, 2, 3]) {
    add(ym(back), 1, 'cat_income', 3200, 'Salary');
    add(ym(back), 3, 'cat_dining', -180, 'Restaurants');
    add(ym(back), 12, 'cat_shopping', -120, 'Uniqlo');
  }
  const cur = ym(0);
  add(cur, 1, 'cat_income', 3200, 'Salary');
  add(cur, 2, 'cat_shopping', -899, 'Apple Store');
  add(cur, 4, 'cat_dining', -310, 'Le Petit Cambodge');
  // A transfer must never surface as spending. Regression guard: the README
  // erDiagram claims a `transferId` field, and filtering on it matches nothing.
  add(cur, 5, null, -1500, 'Transfer to savings', { transfer: true });

  return {
    categories: [
      { id: 'cat_dining', name: 'Dining', icon: 'D' },
      { id: 'cat_shopping', name: 'Shopping', icon: 'S' },
      { id: 'cat_income', name: 'Income', icon: 'I' },
    ],
    transactions: rows,
    accounts: [{ id: 'a1', name: 'Current', currency: 'EUR', balance: 9800, openingBalance: 9800, type: 'checking' }],
    goals: [{ id: 'g1', name: 'Emergency fund', type: 'save', target: 9000, current: 3400, currency: 'EUR' }],
  };
}

// Seed through addInitScript rather than a separate visit to login.html:
// it runs before the page's own scripts, so one navigation per test is enough.
// Each page pulls ~20 scripts, so halving navigations halves the load.
async function open(page, path, data) {
  await page.addInitScript(({ profile, tables }) => {
    localStorage.clear();
    localStorage.setItem('fc.profiles.v1', JSON.stringify([profile]));
    localStorage.setItem('fc.session.v1', JSON.stringify({
      profileId: profile.id, loggedInAt: new Date().toISOString(),
    }));
    if (tables) {
      for (const name of Object.keys(tables)) {
        localStorage.setItem('fc.data.' + profile.id + '.' + name, JSON.stringify(tables[name]));
      }
    }
  }, { profile: PROFILE, tables: data || null });

  await page.goto(path);
  await page.waitForSelector('header', { timeout: 20_000 });
  await page.waitForTimeout(500);
}

// ---------------------------------------------------------------------------
// Rent vs. buy
// ---------------------------------------------------------------------------

test('rentbuy: renders a verdict and both net-worth figures', async ({ page }) => {
  await open(page, '/desktop/rentbuy.html');

  await expect(page.getByRole('heading', { name: 'Rent vs. buy' })).toBeVisible();
  await expect(page.getByText('Buy', { exact: true }).first()).toBeVisible();
  await expect(page.getByText('Rent + invest', { exact: true }).first()).toBeVisible();
  await expect(page.getByText(/Monthly mortgage payment/)).toBeVisible();
});

test('rentbuy: the France preset re-finances the loan on notaire + agency', async ({ page }) => {
  await open(page, '/desktop/rentbuy.html');

  const genericLoan = await page.evaluate(() =>
    window.FCRentBuy.simulate(window.FCRentBuy.PRESETS.generic).loan);

  await page.getByRole('button', { name: /France/ }).click();
  await page.waitForTimeout(300);

  // 350k x 1.12 x 0.85 = 333,200 -- higher than the generic 280k despite a
  // smaller apport, because the fees ride on the loan.
  await expect(page.getByText(/333,200/)).toBeVisible();
  expect(genericLoan).toBe(280000);
});

test('rentbuy: the defaults come from FCMarket and the screen says so', async ({ page }) => {
  await open(page, '/desktop/rentbuy.html');

  const wired = await page.evaluate(() => ({
    presetRate: window.FCRentBuy.PRESETS.generic.rate,
    marketRate: window.FCMarket.rate('mortgageUS30'),
    presetReturn: window.FCRentBuy.PRESETS.generic.investReturn,
    marketReturn: window.FCMarket.rate('equityGlobal'),
    stale: window.FCMarket.isStale(),
  }));
  expect(wired.presetRate).toBe(wired.marketRate);
  expect(wired.presetReturn).toBe(wired.marketReturn);

  await expect(page.getByText(/Market today:/).first()).toBeVisible();
  await expect(page.getByText(/Long-run outlook:/).first()).toBeVisible();
  // Derived from the page rather than hardcoded: this line flips wording once
  // the checked-in figures age past the staleness threshold.
  await expect(page.getByText(
    wired.stale ? /Last checked \d+ months ago/ : /Last checked \d{4}-\d{2}-\d{2}\./
  )).toBeVisible();
});

test('rentbuy: France shows the latest print without compounding it', async ({ page }) => {
  await open(page, '/desktop/rentbuy.html');
  await page.getByRole('button', { name: /France/ }).click();
  await page.waitForTimeout(300);

  // House prices last printed negative. That belongs on screen as a contrast,
  // never as the default -- compounding one quarter for ten years would swing
  // the verdict on noise.
  const observed = await page.evaluate(() => window.FCMarket.series('housePriceFR').value);
  expect(observed).toBeLessThan(0);
  await expect(page.getByText(/Latest actual:/).first()).toBeVisible();

  const homeGrowth = await page.evaluate(() => window.FCRentBuy.PRESETS.france.homeGrowth);
  expect(homeGrowth).toBeGreaterThan(0);
});

test('rentbuy: turning the up-front cash into a goal persists it', async ({ page }) => {
  await open(page, '/desktop/rentbuy.html');

  const before = await page.evaluate(() => window.FCStore.list('goals').length);
  await page.getByRole('button', { name: /Turn the up-front cash into a goal/ }).click();
  await page.waitForTimeout(400);

  const goals = await page.evaluate(() => window.FCStore.list('goals'));
  expect(goals.length).toBe(before + 1);
  expect(goals[0].target).toBeGreaterThan(0);
  await expect(page.getByText(/Goal created for/)).toBeVisible();
});

// ---------------------------------------------------------------------------
// Insights
// ---------------------------------------------------------------------------

test('insights: shows the biggest expenses and excludes transfers', async ({ page }) => {
  await open(page, '/desktop/insights.html', buildFixture());

  await expect(page.getByText('Apple Store')).toBeVisible();
  // The 1500 transfer is the largest outflow in the month but is not spending.
  await expect(page.getByText('Transfer to savings')).toHaveCount(0);
});

test('insights: compares categories against the trailing baseline', async ({ page }) => {
  await open(page, '/desktop/insights.html', buildFixture());

  await expect(page.getByText('Against your usual')).toBeVisible();
  await expect(page.getByText(/What that habit actually costs/)).toBeVisible();
});

test('insights: a profile with no history gets the empty state, not fake deltas', async ({ page }) => {
  await open(page, '/desktop/insights.html');

  await expect(page.getByText(/Nothing to look at yet/)).toBeVisible();
  await expect(page.getByText('Against your usual')).toHaveCount(0);
});

// ---------------------------------------------------------------------------
// The motivational layer on an ordinary screen
// ---------------------------------------------------------------------------

test('home: surfaces a savings-rate nudge once there is history', async ({ page }) => {
  await open(page, '/desktop/home.html', buildFixture());

  await expect(page.getByText(/Saving -?\d+% this month/)).toBeVisible();
});

test('home: stays quiet when there is nothing honest to say', async ({ page }) => {
  await open(page, '/desktop/home.html');

  // No income, no months -> savingsMomentum returns null and nothing renders.
  await expect(page.getByText(/Saving -?\d+% this month/)).toHaveCount(0);
  await expect(page.getByTestId('savings-plan')).toContainText('Nothing to measure yet');
});

test('home: behind pace, the plan card names the cut and admits when one cut is not enough', async ({ page }) => {
  const data = buildFixture();
  const now = new Date();
  const cur = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0');
  // 2,500 on shopping this month blows the 2,560 allowance (20% of 3,200)
  // whatever day it is. Zero on shopping from here still cannot close the
  // projected gap, so the card must say so and name the next lever.
  data.transactions.push({
    id: 'tbig', date: cur + '-01', categoryId: 'cat_shopping', amount: -2500, amountOriginal: -2500,
    currency: 'EUR', merchant: 'Furniture', accountId: 'a1', tags: [],
  });
  await open(page, '/desktop/home.html', data);

  const card = page.getByTestId('savings-plan');
  await expect(card).toContainText(/Saving -?\d+% this month\. You said 20%\./);
  await expect(card).toContainText(/behind pace with \d+ days? left/);
  await expect(card).toContainText(/Even zero on Shopping leaves you .* short/);
  await expect(card).toContainText(/Dining has to give too/);
});

test('settings: the savings target persists and Home is held to the new number', async ({ page }) => {
  await open(page, '/desktop/settings.html', buildFixture());
  const input = page.getByLabel('Savings target percent');
  await input.fill('35');
  await page.waitForTimeout(300);

  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('fc.profiles.v1'))[0].savingsTarget);
  expect(stored).toBe(0.35);

  // open() seeds through addInitScript, which re-runs on every navigation and
  // would wipe what Settings just wrote. A second init script, registered
  // after the first, re-applies the saved target so Home sees the profile the
  // way a real reload would.
  await page.addInitScript(() => {
    const profiles = JSON.parse(localStorage.getItem('fc.profiles.v1'));
    profiles[0].savingsTarget = 0.35;
    localStorage.setItem('fc.profiles.v1', JSON.stringify(profiles));
  });
  await page.goto('/desktop/home.html');
  await page.waitForSelector('header', { timeout: 20_000 });
  await expect(page.getByTestId('savings-plan')).toContainText('35%');
});

test('budgets: warns from pace before the cap is actually breached', async ({ page }) => {
  const data = buildFixture();
  const now = new Date();
  const cur = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0');
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  // Spend enough that the projection overshoots, whatever day the suite runs on.
  const spent = Math.ceil(300 * (now.getDate() / daysInMonth) * 1.5) + 10;
  data.budgets = [{
    id: 'b1', categoryId: 'cat_dining', cat: 'Dining', icon: 'D',
    month: cur, amount: 300, budget: 300, spent, spentBaseline: 0,
  }];

  await open(page, '/desktop/budgets.html', data);

  await expect(page.getByText(/On pace to blow Dining by/)).toBeVisible();
});
