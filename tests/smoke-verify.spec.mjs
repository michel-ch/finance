import { test, expect } from '@playwright/test';

const BASE = 'http://127.0.0.1:8765';
const seed = `
  localStorage.setItem('fc.profiles.v1', JSON.stringify([{id:'p_t',name:'Alex Doe',email:'a@a.com',passwordHash:'0',initials:'AD',baseCurrency:'EUR',activeCurrencies:['EUR','USD','GBP'],onboarded:true,theme:'dark',accent:'teal',householdId:'h'}]));
  localStorage.setItem('fc.session.v1', JSON.stringify({profileId:'p_t',loggedInAt:new Date().toISOString()}));
`;

const PAGES = ['home','accounts','transactions','forecast','goals','budgets','cards','recurring','investments','networth','import','simulator','rentbuy','insights','income','settings'];
const MOBILE_PAGES = ['home','transactions','forecast','goals','add','more'];

// The offline contract, enforced: the only hosts a page may talk to are the
// local server and the pinned CDN libraries. Fonts used to go to Google on
// every navigation; this is what catches the next such regression.
const ALLOWED_HOSTS = new Set(['127.0.0.1', 'localhost', 'unpkg.com']);

const ALL = PAGES.map(p => ['desktop', p]).concat(MOBILE_PAGES.map(p => ['mobile', p]));
for (const [shell, p] of ALL) {
  test(`${shell}/${p} renders without crash and talks only to allowed hosts`, async ({ page }) => {
    const errors = [];
    const hosts = new Set();
    page.on('pageerror', e => errors.push(e.message));
    page.on('request', r => { try { hosts.add(new URL(r.url()).hostname); } catch (e) {} });
    await page.goto(`${BASE}/${shell}/${p}.html`);
    await page.evaluate(seed);
    await page.reload();
    await page.waitForFunction(() => document.querySelector('#root')?.children?.length > 0, { timeout: 8000 });
    await page.waitForTimeout(500);
    const childrenCount = await page.evaluate(() => document.querySelector('#root').querySelectorAll('*').length);
    expect(childrenCount, 'page should render substantial content').toBeGreaterThan(20);
    expect(errors.filter(e => !/babel/i.test(e)), `console errors on ${p}`).toEqual([]);
    // local.adguard.org is the AdGuard desktop proxy injecting its assistant into
    // every page on this machine; it resolves to loopback and is not the app's doing.
    const foreign = Array.from(hosts).filter(h => !ALLOWED_HOSTS.has(h) && !/\.adguard\.org$/.test(h));
    expect(foreign, `${shell}/${p} reached hosts outside the offline contract`).toEqual([]);
  });
}
