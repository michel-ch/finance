// End-to-end checks for the two new screens and the motivational layer.
//
// The unit suite already pins the engine maths; this spec covers what unit
// tests cannot: that the numbers actually reach the DOM, that the nudge shows
// up on an ordinary screen, and that the one write path (down payment -> goal)
// persists through FCStore.
//
// Run from C:\Users\mtx\desktop\Finance\tests:
//   npx playwright test --project=insights-rentbuy --reporter=line

import { test, expect } from './no-page-errors.mjs';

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
// Every test runs on the 15th at noon unless it pinned the clock itself
// (set page.__clockSet in that case). The fixture dates rows on the 1st-5th
// of the month; on those days they would be "future" rows and the pace
// assertions would depend on the calendar.
async function open(page, path, data) {
  if (!page.__clockSet) {
    const now = new Date();
    await page.clock.setFixedTime(new Date(now.getFullYear(), now.getMonth(), 15, 12));
    page.__clockSet = true;
  }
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
  // The Goals screen reads title/deadline/status; a goal without them rendered
  // "by Invalid Date" and "NaN per month".
  expect(goals[0].title).toMatch(/down payment|Apport/);
  expect(goals[0].deadline).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  expect(goals[0].status).toBe('on-track');
  expect(goals[0].contribMonthly).toBeGreaterThan(0);
  await expect(page.getByText(/Goal created for/)).toBeVisible();

  await page.goto('/desktop/goals.html');
  await page.waitForSelector('header', { timeout: 20_000 });
  await expect(page.getByText(/Invalid Date/)).toHaveCount(0);
  await expect(page.getByText(/NaN/)).toHaveCount(0);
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

  await expect(page.getByText(/Saving \d+% this month|Spending more than you earn this month/)).toBeVisible();
});

test('home: stays quiet when there is nothing honest to say', async ({ page }) => {
  await open(page, '/desktop/home.html');

  // No income, no months -> savingsMomentum returns null and nothing renders.
  await expect(page.getByText(/Saving \d+% this month|Spending more than you earn/)).toHaveCount(0);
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
  // A negative projected rate is said in words, not as "Saving -300%".
  await expect(card).toContainText(/(Saving \d+% this month|Spending more than you earn this month)\. You said 20%\./);
  await expect(card).toContainText(/behind pace, (\d+ days? left|today is the last day)/);
  await expect(card).toContainText(/Even zero on Shopping leaves you .* short/);
  await expect(card).toContainText(/Dining has to give too/);
});

test('home: Cap it turns the prescription into this month budget in one click', async ({ page }) => {
  const data = buildFixture();
  const now = new Date();
  const ym = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0');
  // Only dining this month, 1,500 by day 10: behind pace, and the cap that
  // lands exactly on target is allowance minus spend = 2,560 - 1,500 = 1,060.
  data.transactions = data.transactions.filter(t => !(t.date.startsWith(ym) && t.amount < 0));
  data.transactions.push({ id: 'tdin', date: ym + '-03', categoryId: 'cat_dining', amount: -1500, amountOriginal: -1500,
    currency: 'EUR', merchant: 'Restaurants', accountId: 'a1', tags: [] });
  await page.clock.setFixedTime(new Date(now.getFullYear(), now.getMonth(), 10, 12));
  page.__clockSet = true;
  await open(page, '/desktop/home.html', data);

  const card = page.getByTestId('savings-plan');
  await expect(card).toContainText(/Hold Dining under/);
  await expect(card).toContainText(/monthly income rule|3-month median|this month's ledger/);
  const cap = card.getByRole('button', { name: /Cap Dining at .* this month/ });
  await expect(cap).toBeVisible();
  await cap.click();
  await expect(card.getByTestId('capped')).toContainText('Capped');

  // The budget caps the whole month: 1,500 already spent + 1,060 still allowed.
  // A budget at 1,060 would be over cap the moment it was created.
  const budget = await page.evaluate(() => window.FCStore.list('budgets').find(b => b.categoryId === 'cat_dining'));
  expect(budget).toBeTruthy();
  expect(budget.month).toBe(ym);
  expect(budget.amount).toBe(2560);
  expect(budget.budget).toBe(2560);
  expect(budget.cat).toBe('Dining');
  expect(budget.spent).toBeLessThanOrEqual(budget.amount);
  await page.locator('[title$="notifications"], [title$="notification"]').first().click();
  await expect(page.getByText(/over cap/)).toHaveCount(0);
});

test('forecast: a transaction saved while the page is open moves the projection without a reload', async ({ page }) => {
  const data = buildFixture();
  // A seeded account without _recomputed has its opening balance derived on
  // the first recompute so the visible balance is preserved; mark it so the
  // new transaction actually moves the number.
  data.accounts[0]._recomputed = true;
  await open(page, '/desktop/forecast.html', data);
  const tile = page.locator('.fc-card', { hasText: "Today's liquid" }).first();
  const before = await tile.textContent();
  await page.evaluate(() => {
    window.FCStore.create('transactions', { date: window.FCStore.ymdLocal(new Date()), accountId: 'a1', categoryId: 'cat_shopping',
      amountOriginal: -5000, amount: -5000, currency: 'EUR', currencyOriginal: 'EUR', merchant: 'Sofa', tags: [] });
    window.dispatchEvent(new CustomEvent('fc:tx-saved'));
  });
  await expect(tile).not.toHaveText(before);
});

test('home: upcoming shows only rules due within 30 days, soonest first, income signed positive', async ({ page }) => {
  const data = buildFixture();
  // open() pins the browser clock to the 15th; date the rules from there so
  // tickRecurring does not roll them before the page renders.
  const d = (days) => { const x = new Date(); x.setDate(15); x.setDate(x.getDate() + days); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); };
  data.recurring = [
    { id: 'r_far', name: 'FarBill', amount: 10, currency: 'EUR', freq: 'monthly', nextDate: d(45), direction: 'out' },
    { id: 'r_pay', name: 'Payday', amount: 3200, currency: 'EUR', freq: 'monthly', nextDate: d(3), direction: 'in' },
    { id: 'r_soon', name: 'SoonBill', amount: 20, currency: 'EUR', freq: 'monthly', nextDate: d(1), direction: 'out' },
  ];
  await open(page, '/desktop/home.html', data);
  const section = page.locator('text=Next 30 days').locator('..').locator('..');
  await expect(section).toContainText('SoonBill');
  await expect(section).toContainText('Payday');
  await expect(section).not.toContainText('FarBill');
  const names = await section.locator('div[style*="text-overflow"]').allTextContents();
  expect(names.indexOf('SoonBill')).toBeLessThan(names.indexOf('Payday'));
  await expect(section).toContainText('+');
});

test('home: in the first days of a month the card and the bell open with last month result', async ({ page }) => {
  const data = buildFixture();
  const now = new Date();
  // Last month in the fixture: 3,200 in, 300 out -> closed at 91%, target met.
  await page.clock.setFixedTime(new Date(now.getFullYear(), now.getMonth(), 2, 12));
  page.__clockSet = true;
  await open(page, '/desktop/home.html', data);

  const close = page.getByTestId('month-close');
  await expect(close).toContainText(/closed at 91%/);
  await expect(close).toContainText(/Target met/);

  await page.locator('[title$="notifications"], [title$="notification"]').first().click();
  await expect(page.getByText(/Last month closed at 91%/)).toBeVisible();
});

// ---------------------------------------------------------------------------
// Income: gross to net, and whether the bank saw it
// ---------------------------------------------------------------------------

function payslips() {
  const now = new Date();
  const ym = (back) => { const d = new Date(now.getFullYear(), now.getMonth() - back, 1); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); };
  const slip = (b, over) => Object.assign({ id: 'ps' + b, employer: 'Electricite de France', periodYm: ym(b), paidOn: ym(b) + '-28', currency: 'EUR',
    gross: 2400, employeeContrib: 540, netTaxable: 1860, tax: 48, netPaid: 1812, source: 'manual' }, over || {});
  return [slip(3), slip(2), slip(1, { employeeContrib: 640, netTaxable: 1760, netPaid: 1712 })];
}

test('income: the latest payslip is explained against the usual one and matched to the bank', async ({ page }) => {
  const data = buildFixture();
  data.payslips = payslips();
  // the bank saw last month's net: a credit of 1,712 from the employer
  const last = data.payslips[2];
  data.transactions.push({ id: 'tpay', date: last.paidOn, categoryId: 'cat_income', amount: 1712, amountOriginal: 1712, currency: 'EUR', merchant: 'VIREMENT ELECTRICITE DE FRANCE', accountId: 'a1', tags: [] });
  await open(page, '/desktop/income.html', data);

  await expect(page.getByTestId('payslip-compare')).toContainText(/Net is 100 under your usual/);
  await expect(page.getByTestId('payslip-compare')).toContainText(/contributions rose by 100/);
  await expect(page.getByTestId('payslip-waterfall')).toContainText(/Landed in the bank on/);
  await expect(page.getByTestId('payslip-waterfall')).toContainText(/You keep 71% of gross/);
  await expect(page.getByTestId('payslip-table').locator('tbody tr')).toHaveCount(3);

  // the ledger row carries the marker on Transactions
  await page.goto('/desktop/transactions.html');
  await page.waitForSelector('header', { timeout: 20_000 });
  await expect(page.getByTestId('payslip-marker').first()).toBeVisible();
});

test('income: a payslip entered by hand derives the missing field and updates the profile', async ({ page }) => {
  await open(page, '/desktop/income.html', buildFixture());
  await expect(page.getByText('No payslip yet')).toBeVisible();
  await page.getByRole('button', { name: /Add payslip/ }).click();
  await page.getByLabel('Employer', { exact: true }).fill('Finch Energie');
  await page.getByLabel('Period (YYYY-MM)').fill('2026-09');
  await page.getByLabel('Gross').fill('2400');
  await page.getByLabel('Employee contributions').fill('540');
  await page.getByLabel('Tax at source').fill('48');
  await page.getByRole('button', { name: 'Save payslip' }).click();

  const stored = await page.evaluate(() => window.FCStore.list('payslips')[0]);
  expect(stored.netTaxable).toBe(1860);
  expect(stored.netPaid).toBe(1812);
  const profile = await page.evaluate(() => JSON.parse(localStorage.getItem('fc.profiles.v1'))[0].incomeProfile);
  expect(profile.grossMonthly).toBe(2400);
  expect(profile.netMonthly).toBe(1812);
  await expect(page.getByTestId('payslip-waterfall')).toContainText(/2026-09/);
});

test('insights: the year block appears once payslips exist', async ({ page }) => {
  const data = buildFixture();
  data.payslips = payslips();
  await open(page, '/desktop/insights.html', data);
  await expect(page.getByText('What you earned')).toBeVisible();
  await expect(page.getByTestId('income-year-' + new Date().getFullYear())).toContainText(/Gross earned/);
});

test('transactions: a long ledger renders the newest 200 rows and a show-more button, not 30,000 nodes', async ({ page }) => {
  const data = buildFixture();
  const now = new Date();
  // 450 rows spread over the last 15 months, newest first once grouped
  for (let i = 0; i < 450; i++) {
    const d = new Date(now.getFullYear(), now.getMonth(), 15 - Math.floor(i / 1));
    const date = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    data.transactions.push({ id: 'bulk' + i, date, categoryId: 'cat_dining', amount: -3, amountOriginal: -3, currency: 'EUR', merchant: 'Bulk ' + i, accountId: 'a1', tags: [] });
  }
  await open(page, '/desktop/transactions.html', data);
  const rows = page.locator('[data-testid="payslip-marker"], div[style*="grid-template-columns: 20px 28px"]');
  const before = await rows.count();
  expect(before).toBeLessThanOrEqual(210);
  const more = page.getByTestId('tx-show-more');
  await expect(more).toContainText(/older rows/);
  await more.click();
  await expect.poll(() => rows.count()).toBeGreaterThan(before);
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
  // open() pins the browser clock to the 15th; spend enough that the
  // projection from day 15 overshoots the cap.
  const spent = Math.ceil(300 * (15 / daysInMonth) * 1.5) + 10;
  data.budgets = [{
    id: 'b1', categoryId: 'cat_dining', cat: 'Dining', icon: 'D',
    month: cur, amount: 300, budget: 300, spent, spentBaseline: 0,
  }];

  await open(page, '/desktop/budgets.html', data);

  await expect(page.getByText(/On pace to blow Dining by/)).toBeVisible();
});

// ---------------------------------------------------------------------------
// Raw materials and the opt-in live chart
// ---------------------------------------------------------------------------

test('investments: typing a commodity ticker prefills price, currency and name from FCMarket', async ({ page }) => {
  await open(page, '/desktop/investments.html', buildFixture());
  await page.locator('button.fc-btn-primary', { hasText: 'Add holding' }).first().click();
  await page.locator('input[placeholder="VWCE"]').fill('gold');
  await page.waitForTimeout(200);

  const spot = await page.evaluate(() => window.FCMarket.commodity('XAU'));
  await expect(page.getByLabel('Current price per unit')).toHaveValue(String(spot.price));
  await expect(page.locator('input[placeholder="Vanguard FTSE All-World"]')).toHaveValue('Gold');
  await expect(page.getByText(/Gold spot .* USD\/oz as of/)).toBeVisible();

  await page.locator('input[type="number"]').nth(0).fill('2');
  await page.locator('input[type="number"]').nth(1).fill('3000');
  await page.locator('button.fc-btn-primary', { hasText: 'Save holding' }).click();
  await page.waitForTimeout(400);

  // The ticker is stored as typed (GOLD), the price as the XAU spot it resolved to.
  const saved = await page.evaluate(() => window.FCStore.list('holdings').find(h => h.ticker === 'GOLD'));
  expect(saved.price).toBe(spot.price);
  expect(saved.currency).toBe('USD');
  expect(saved.priceAsOf).toBe(spot.date);
});

test('investments: a typed price is never overwritten by the commodity prefill', async ({ page }) => {
  await open(page, '/desktop/investments.html', buildFixture());
  await page.locator('button.fc-btn-primary', { hasText: 'Add holding' }).first().click();
  await page.getByLabel('Current price per unit').fill('4000');
  await page.locator('input[placeholder="VWCE"]').fill('XAU');
  await page.waitForTimeout(200);
  await expect(page.getByLabel('Current price per unit')).toHaveValue('4000');
});

test('investments: the live chart is absent by default and appears only with the profile flag', async ({ page }) => {
  const data = buildFixture();
  data.holdings = [{ id: 'h1', ticker: 'VWCE.DE', name: 'All-World', qty: 1, price: 100, basis: 90, currency: 'EUR' }];
  await open(page, '/desktop/investments.html', data);
  await expect(page.getByTestId('live-chart')).toHaveCount(0);
  // Nothing from tradingview.com is even requested while the flag is off.
  const tv = await page.evaluate(() => Array.from(document.scripts).some(s => /tradingview/.test(s.src)));
  expect(tv).toBe(false);

  await page.addInitScript(() => {
    const profiles = JSON.parse(localStorage.getItem('fc.profiles.v1'));
    profiles[0].liveCharts = true;
    localStorage.setItem('fc.profiles.v1', JSON.stringify(profiles));
  });
  await page.goto('/desktop/investments.html');
  await page.waitForSelector('header', { timeout: 20_000 });
  const card = page.getByTestId('live-chart');
  await expect(card).toBeVisible();
  // The first holding seeds the symbol, mapped to TradingView's exchange prefix.
  await expect(card.getByLabel('Chart ticker')).toHaveValue('XETR:VWCE');
  expect(await page.evaluate(() => window.FC.toTvSymbol('XAU'))).toBe('TVC:GOLD');
  expect(await page.evaluate(() => window.FC.toTvSymbol('CSPX.L'))).toBe('LSE:CSPX');
});

test('settings: the live-charts toggle writes the profile flag', async ({ page }) => {
  await open(page, '/desktop/settings.html', buildFixture());
  await page.getByRole('button', { name: /Live market charts/ }).click();
  await page.waitForTimeout(200);
  const flag = await page.evaluate(() => JSON.parse(localStorage.getItem('fc.profiles.v1'))[0].liveCharts);
  expect(flag).toBe(true);
});
