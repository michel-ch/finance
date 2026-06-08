import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const DESKTOP_PAGES = [
  'home', 'accounts', 'transactions', 'forecast', 'goals', 'budgets',
  'cards', 'recurring', 'investments', 'networth', 'import', 'simulator',
];

const MOBILE_PAGES = ['home', 'transactions', 'forecast', 'goals', 'more', 'add'];

const IMPL_BASE = process.env.FINCH_BASE_URL || 'http://127.0.0.1:8765';
const REF_BASE = process.env.FINCH_REF_URL || 'http://127.0.0.1:8766';
const ROOT = 'C:/Users/mtx/desktop/Finance/tests/screenshots';

const SEED_LS = `
  localStorage.setItem('fc.profiles.v1', JSON.stringify([{id:'p_t',name:'Test',email:'t@t.com',passwordHash:'0',initials:'T',baseCurrency:'EUR',activeCurrencies:['EUR','USD','GBP'],onboarded:true,theme:'dark',accent:'teal',householdId:'h'}]));
  localStorage.setItem('fc.session.v1', JSON.stringify({profileId:'p_t',loggedInAt:new Date().toISOString()}));
`;

const results = [];

test.describe.configure({ mode: 'serial' });

test.beforeAll(() => {
  for (const dir of ['impl', 'ref', 'impl-mobile', 'ref-mobile']) {
    fs.mkdirSync(path.join(ROOT, dir), { recursive: true });
  }
});

test.afterAll(() => {
  fs.writeFileSync(path.join(ROOT, '..', 'visual-results.json'), JSON.stringify(results, null, 2));
});

async function seedImpl(page) {
  await page.goto(IMPL_BASE + '/index.html', { waitUntil: 'domcontentloaded' });
  await page.evaluate(SEED_LS);
}

async function shoot(page, url, file, { isImpl = false } = {}) {
  if (isImpl) await seedImpl(page);
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => {
    const r = document.querySelector('#root') || document.querySelector('main') || document.body;
    return r && r.querySelectorAll('*').length > 20;
  }, { timeout: 8000 });
  await page.waitForTimeout(300);
  await page.screenshot({ path: file, fullPage: false });
}

async function tryShoot(page, url, file) {
  try {
    await shoot(page, url, file);
    return await countRoot(page);
  } catch (error) {
    return { error: error.message };
  }
}

async function countRoot(page) {
  return await page.evaluate(() => {
    const root = document.querySelector('#root') || document.querySelector('main') || document.body;
    if (!root) return 0;
    return root.querySelectorAll('*').length;
  });
}

for (const pageId of DESKTOP_PAGES) {
  test(`desktop ${pageId} renders and captures visual audit screenshot`, async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });

    await shoot(
      page,
      `${IMPL_BASE}/desktop/${pageId}.html`,
      path.join(ROOT, 'impl', `${pageId}.png`),
      { isImpl: true },
    );
    const implCount = await countRoot(page);
    const ref = await tryShoot(
      page,
      `${REF_BASE}/desktop/${pageId}.html`,
      path.join(ROOT, 'ref', `${pageId}.png`),
    );

    results.push({ surface: 'desktop', page: pageId, implCount, ref });
    expect(implCount, `${pageId} desktop should mount real content`).toBeGreaterThanOrEqual(5);
  });
}

for (const pageId of MOBILE_PAGES) {
  test(`mobile ${pageId} renders from mobile route and captures screenshot`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });

    await shoot(
      page,
      `${IMPL_BASE}/mobile/${pageId}.html`,
      path.join(ROOT, 'impl-mobile', `${pageId}.png`),
      { isImpl: true },
    );
    const mobileCount = await countRoot(page);
    const ref = await tryShoot(
      page,
      `${REF_BASE}/mobile/${pageId}.html`,
      path.join(ROOT, 'ref-mobile', `${pageId}.png`),
    );

    results.push({ surface: 'mobile', page: pageId, mobileCount, ref });
    expect(mobileCount, `${pageId} mobile should mount real content`).toBeGreaterThanOrEqual(5);
  });
}
