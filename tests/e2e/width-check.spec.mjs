import { test, expect } from '@playwright/test';

const seed = `
  localStorage.setItem('fc.profiles.v1', JSON.stringify([{id:'p_w',name:'W',email:'w@w',passwordHash:'0',initials:'W',baseCurrency:'EUR',activeCurrencies:['EUR'],onboarded:true,theme:'dark',accent:'teal',householdId:'h'}]));
  localStorage.setItem('fc.session.v1', JSON.stringify({profileId:'p_w',loggedInAt:new Date().toISOString()}));
`;

const BASE = 'http://127.0.0.1:8765';
const MOBILE_PAGES = ['home', 'transactions', 'forecast', 'goals', 'more', 'add'];

async function seedSession(page) {
  await page.goto(`${BASE}/index.html`);
  await page.evaluate(seed);
}

test('main fills viewport at 2560', async ({ page }) => {
  await page.setViewportSize({ width: 2560, height: 1440 });
  await seedSession(page);
  await page.goto(`${BASE}/desktop/transactions.html`);
  await page.waitForFunction(() => document.querySelector('main'), { timeout: 8000 });
  const dim = await page.evaluate(() => {
    const m = document.querySelector('main');
    const r = m.getBoundingClientRect();
    return { w: r.width, maxWidth: getComputedStyle(m).maxWidth, viewport: window.innerWidth };
  });
  console.log('VIEWPORT', dim.viewport, 'MAIN', dim.w, 'MAXWIDTH', dim.maxWidth);
  expect(dim.w).toBeGreaterThan(2000);
});

for (const pageId of MOBILE_PAGES) {
  test(`mobile ${pageId} has no document-level horizontal overflow`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await seedSession(page);
    await page.goto(`${BASE}/mobile/${pageId}.html`);
    await page.waitForFunction(() => document.querySelector('#root')?.children.length > 0, { timeout: 8000 });

    const overflow = await page.evaluate(() => {
      const doc = document.documentElement;
      const body = document.body;
      const viewport = window.innerWidth;
      const offenders = Array.from(document.querySelectorAll('body *'))
        .map((el) => {
          const rect = el.getBoundingClientRect();
          return { tag: el.tagName, text: (el.textContent || '').trim().slice(0, 60), right: rect.right, left: rect.left };
        })
        .filter((el) => el.right > viewport + 1 || el.left < -1)
        .slice(0, 8);
      return {
        viewport,
        docScrollWidth: doc.scrollWidth,
        bodyScrollWidth: body.scrollWidth,
        offenders,
      };
    });

    expect(overflow.docScrollWidth, JSON.stringify(overflow.offenders)).toBeLessThanOrEqual(overflow.viewport + 1);
    expect(overflow.bodyScrollWidth, JSON.stringify(overflow.offenders)).toBeLessThanOrEqual(overflow.viewport + 1);
  });
}
