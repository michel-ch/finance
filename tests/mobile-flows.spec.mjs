// Mobile regression guards (Phase 2 fixes in webapp/components/mobile-screens.jsx).
// Imports the fail-on-error fixture so a mobile render error also fails the test.
//
//   1. MobileAddForm.save FX conversion — a foreign-currency add must convert
//      amountBase via getFxRate, not store the raw figure (the identical-ternary bug).
//   2. MobileForecast event rows — must read ev.n / ev.a / ev.date (not name/amount/d).
import { test, expect } from './no-page-errors.mjs';

const PROD = 'http://127.0.0.1:8765';

function seed(extra) {
  return `
    localStorage.setItem('fc.profiles.v1', JSON.stringify([{id:'p_m',name:'M',email:'m@m',passwordHash:'0',initials:'M',baseCurrency:'EUR',activeCurrencies:['EUR','USD'],onboarded:true,theme:'dark',accent:'teal',householdId:'h'}]));
    localStorage.setItem('fc.session.v1', JSON.stringify({profileId:'p_m',loggedInAt:new Date().toISOString()}));
    localStorage.setItem('fc.data.p_m.accounts', JSON.stringify([{id:'a1',name:'Checking',currency:'EUR',balance:1000,openingBalance:1000,_recomputed:true}]));
    localStorage.setItem('fc.data.p_m.fxCache', JSON.stringify([{from:'USD',to:'EUR',rate:0.92}]));
    ${extra || ''}
  `;
}

async function boot(page, pageName, extra) {
  await page.goto(`${PROD}/login.html`);
  await page.evaluate(seed(extra));
  await page.goto(`${PROD}/mobile/${pageName}.html`);
  await page.waitForFunction(() => document.querySelector('#root')?.children?.length > 0, { timeout: 12_000 });
  await page.waitForTimeout(700);
}

test('mobile add: foreign-currency tx converts amountBase via getFxRate (not raw)', async ({ page }) => {
  await boot(page, 'add');
  await page.locator('input[type="number"]').first().fill('100');
  await page.locator('select').first().selectOption('USD'); // currency select sits in the amount row
  await page.getByRole('button', { name: 'Save transaction' }).click();
  await page.waitForURL(/\/mobile\/transactions\.html$/, { timeout: 8_000 });

  const tx = await page.evaluate(() => {
    const rows = JSON.parse(localStorage.getItem('fc.data.p_m.transactions') || '[]');
    return rows.find((t) => (t.currencyOriginal || t.currency) === 'USD') || null;
  });
  expect(tx, 'a USD transaction should have been created').toBeTruthy();
  expect(tx.fxRateSnapshot).toBeCloseTo(0.92, 5);   // would be 1 under the bug
  expect(tx.amountBase).toBeCloseTo(-92, 5);         // 100 USD * 0.92; would be -100 under the bug
  expect(tx.currencyConverted).toBeCloseTo(-92, 5);
});

test('mobile add: the Income toggle saves a positive amount', async ({ page }) => {
  await boot(page, 'add');
  await page.locator('input[type="number"]').first().fill('3000');
  await page.getByRole('button', { name: 'Income' }).click();
  await page.getByRole('button', { name: 'Save transaction' }).click();
  await page.waitForURL(/\/mobile\/transactions\.html$/, { timeout: 8_000 });
  const tx = await page.evaluate(() => JSON.parse(localStorage.getItem('fc.data.p_m.transactions') || '[]').find(t => Math.abs(t.amountOriginal) === 3000));
  expect(tx.amountOriginal).toBe(3000);   // was always negative
  expect(tx.categoryId).toBe('');          // no silent first-category default
});

test('mobile forecast: a recurring occurrence renders its name and days-out', async ({ page }) => {
  const extra = `
    var d = new Date(Date.now() + 10*86400000).toISOString().slice(0,10);
    localStorage.setItem('fc.data.p_m.recurring', JSON.stringify([{id:'r1',name:'GuardRent',amount:100,currency:'EUR',freq:'monthly',nextDate:d,direction:'out'}]));
  `;
  await boot(page, 'forecast', extra);
  await expect(page.getByText('Upcoming events')).toBeVisible();
  await expect(page.getByText('GuardRent')).toBeVisible();       // proves ev.n is read
  await expect(page.getByText(/in \d+d/).first()).toBeVisible(); // proves ev.date -> valid daysOut
});
