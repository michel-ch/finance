import { test, expect } from '@playwright/test';

const PROD = 'http://127.0.0.1:8765';
const DEMO = 'http://127.0.0.1:8766';

const seedSession = `
  localStorage.setItem('fc.profiles.v1', JSON.stringify([{id:'p_t',name:'Test User',email:'t@t.com',passwordHash:'0',initials:'TU',baseCurrency:'EUR',activeCurrencies:['EUR','USD','GBP'],onboarded:true,theme:'dark',accent:'teal',householdId:'h'}]));
  localStorage.setItem('fc.session.v1', JSON.stringify({profileId:'p_t',loggedInAt:new Date().toISOString()}));
`;

test('production: new profile starts with no accounts/transactions/goals', async ({ page }) => {
  await page.goto(`${PROD}/desktop/home.html`);
  await page.evaluate(seedSession);
  await page.reload();
  await page.waitForFunction(() => document.querySelector('#root')?.children?.length > 0, { timeout: 8000 });
  await page.waitForTimeout(800);
  const counts = await page.evaluate(() => ({
    accounts: JSON.parse(localStorage.getItem('fc.data.p_t.accounts') || '[]').length,
    transactions: JSON.parse(localStorage.getItem('fc.data.p_t.transactions') || '[]').length,
    goals: JSON.parse(localStorage.getItem('fc.data.p_t.goals') || '[]').length,
    budgets: JSON.parse(localStorage.getItem('fc.data.p_t.budgets') || '[]').length,
    recurring: JSON.parse(localStorage.getItem('fc.data.p_t.recurring') || '[]').length,
    categories: JSON.parse(localStorage.getItem('fc.data.p_t.categories') || '[]').length,
  }));
  expect(counts.accounts, 'prod accounts should be 0').toBe(0);
  expect(counts.transactions, 'prod tx should be 0').toBe(0);
  expect(counts.goals, 'prod goals should be 0').toBe(0);
  expect(counts.budgets, 'prod budgets should be 0').toBe(0);
  expect(counts.recurring, 'prod recurring should be 0').toBe(0);
  expect(counts.categories, 'prod categories should be 12').toBe(12);
});

test('demo: new profile auto-seeds the mock data', async ({ page }) => {
  await page.goto(`${DEMO}/desktop/home.html`);
  await page.evaluate(seedSession);
  await page.reload();
  await page.waitForFunction(() => document.querySelector('#root')?.children?.length > 0, { timeout: 8000 });
  await page.waitForTimeout(800);
  const counts = await page.evaluate(() => ({
    accounts: JSON.parse(localStorage.getItem('fc.data.p_t.accounts') || '[]').length,
    transactions: JSON.parse(localStorage.getItem('fc.data.p_t.transactions') || '[]').length,
    goals: JSON.parse(localStorage.getItem('fc.data.p_t.goals') || '[]').length,
    categories: JSON.parse(localStorage.getItem('fc.data.p_t.categories') || '[]').length,
  }));
  expect(counts.accounts, 'demo accounts should be > 0').toBeGreaterThan(0);
  expect(counts.transactions, 'demo tx should be > 0').toBeGreaterThan(0);
  expect(counts.goals, 'demo goals should be > 0').toBeGreaterThan(0);
  expect(counts.categories, 'demo categories should be 12').toBe(12);
});

test('store: demo seed preserves fixture account balances after recompute', async ({ page }) => {
  await page.goto(`${PROD}/desktop/home.html`);
  await page.evaluate(seedSession);
  await page.reload();
  await page.waitForFunction(() => window.FCStore && window.FCData, { timeout: 8000 });
  const result = await page.evaluate(() => {
    window.FCStore.seedDemoData();
    return {
      seeded: window.FCStore.list('accounts').map((a) => ({
        id: a.id,
        balance: a.balance,
        openingBalance: a.openingBalance,
      })),
      fixture: window.FCData.accounts.map((a) => ({ id: a.id, balance: a.balance })),
    };
  });
  for (const expected of result.fixture) {
    const actual = result.seeded.find((a) => a.id === expected.id);
    expect(actual?.balance, `${expected.id} balance should match fixture`).toBe(expected.balance);
  }
});

test('store: restore clears tables omitted from the backup', async ({ page }) => {
  await page.goto(`${PROD}/desktop/home.html`);
  await page.evaluate(seedSession);
  await page.reload();
  await page.waitForFunction(() => window.FCStore, { timeout: 8000 });
  const after = await page.evaluate(() => {
    window.FCStore.set('categories', [{ id: 'cat_old', name: 'Old' }]);
    window.FCStore.set('transactions', [{ id: 't_old', accountId: 'a1', amountOriginal: 50 }]);
    window.FCStore.restore({ tables: { accounts: [{ id: 'a_new', name: 'Restored', balance: 10, openingBalance: 10, _recomputed: true }] } });
    return {
      accounts: window.FCStore.list('accounts'),
      categories: window.FCStore.list('categories'),
      transactions: window.FCStore.list('transactions'),
    };
  });
  expect(after.accounts).toHaveLength(1);
  expect(after.categories, 'omitted categories table should be overwritten empty').toEqual([]);
  expect(after.transactions, 'omitted transactions table should be overwritten empty').toEqual([]);
});

test('store: recompute matches legacy transaction account id in t.account', async ({ page }) => {
  await page.goto(`${PROD}/desktop/home.html`);
  await page.evaluate(seedSession);
  await page.reload();
  await page.waitForFunction(() => window.FCStore, { timeout: 8000 });
  const account = await page.evaluate(() => {
    window.FCStore.set('accounts', [{ id: 'a_legacy', name: 'Legacy Account', balance: 0, openingBalance: 0, _recomputed: true }]);
    window.FCStore.set('transactions', [{ id: 't_legacy', account: 'a_legacy', amountOriginal: 25, currencyOriginal: 'EUR' }]);
    return window.FCStore.get('accounts', 'a_legacy');
  });
  expect(account.balance).toBe(25);
});

test('store: create and remove do not write without an active profile', async ({ page }) => {
  await page.goto(`${PROD}/desktop/home.html`);
  await page.evaluate(seedSession);
  await page.reload();
  await page.waitForFunction(() => window.FCStore, { timeout: 8000 });
  await page.evaluate(() => {
    localStorage.clear();
    window.FCStore.create('tags', { name: 'orphan' });
    window.FCStore.remove('tags', 'missing');
  });
  const nullKeys = await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('fc.data.null.')));
  expect(nullKeys).toEqual([]);
});
