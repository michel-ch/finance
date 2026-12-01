// Mobile design pass: the shell (webapp/mobile/page.js + mobile/*.html) and the
// screens in webapp/components/mobile-screens.jsx. Bugs first, then the
// design-system rules a mobile screen cannot opt out of.
import { test, expect } from './no-page-errors.mjs';

const PROD = 'http://127.0.0.1:8765';
const MOBILE_PAGES = ['home', 'transactions', 'forecast', 'goals', 'more', 'add'];

const isoIn = (days) => `(function(){var d=new Date();d.setDate(d.getDate()+${days});return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');})()`;

function seed(extra) {
  return `
    localStorage.setItem('fc.profiles.v1', JSON.stringify([{id:'p_u',name:'Uma Lee',email:'u@u',passwordHash:'0',initials:'UL',baseCurrency:'EUR',activeCurrencies:['EUR'],onboarded:true,theme:'dark',accent:'teal',householdId:'h'}]));
    localStorage.setItem('fc.session.v1', JSON.stringify({profileId:'p_u',loggedInAt:new Date().toISOString()}));
    localStorage.setItem('fc.data.p_u.accounts', JSON.stringify([
      {id:'a1',name:'Checking',type:'checking',currency:'EUR',balance:1000,openingBalance:1000,_recomputed:true},
      {id:'a2',name:'Livret',type:'savings',currency:'EUR',balance:5000,openingBalance:5000,_recomputed:true}
    ]));
    ${extra || ''}
  `;
}

async function boot(page, pageName, extra) {
  await page.goto(`${PROD}/login.html`);
  await page.evaluate(seed(extra));
  await page.goto(`${PROD}/mobile/${pageName}.html`);
  await page.waitForFunction(() => document.querySelector('#root')?.querySelectorAll('*').length > 20, { timeout: 12_000 });
}

// Resolve a CSS custom property to the colour a probe element computes for it.
const tokenColor = (page, token) => page.evaluate((t) => {
  const p = document.createElement('span');
  p.style.color = `var(${t})`;
  document.body.appendChild(p);
  const c = getComputedStyle(p).color;
  p.remove();
  return c;
}, token);

// ── Bugs ─────────────────────────────────────────────────

test('home: no net-worth change is shown when there is no history', async ({ page }) => {
  await boot(page, 'home');
  await expect(page.getByText('Net worth')).toBeVisible();
  await expect(page.getByText('vs last month')).toHaveCount(0);
  await expect(page.getByTestId('nw-delta')).toHaveCount(0);
});

test('home: the net-worth change arrow and colour follow its sign', async ({ page }) => {
  await boot(page, 'home');
  const render = (delta) => page.evaluate((d) => new Promise((resolve) => {
    const host = document.createElement('div');
    document.body.appendChild(host);
    const data = {
      profile: { name: 'T', initials: 'T', baseCurrency: 'EUR' },
      accounts: [], goals: [], bills: [], transactions: [], categories: [],
      forecast: { projection: [], history: [], events: [] },
      netWorthBase: 1000, netWorthDelta: d, netWorthSpark: [1200, 1000], today: new Date(),
    };
    ReactDOM.createRoot(host).render(React.createElement(window.FC.MobileHome, { data, onNav() {}, chrome: false }));
    setTimeout(() => {
      const el = host.querySelector('[data-testid="nw-delta"]');
      const out = el ? { dir: el.dataset.direction, color: getComputedStyle(el).color, text: el.textContent } : null;
      host.remove();
      resolve(out);
    }, 100);
  }), delta);

  const down = await render(-250);
  expect(down, 'a change with history renders').not.toBeNull();
  expect(down.dir).toBe('down');
  expect(down.color).toBe(await tokenColor(page, '--negative-ink'));

  const up = await render(300);
  expect(up.dir).toBe('up');
  expect(up.color).toBe(await tokenColor(page, '--positive-ink'));
});

test('forecast: picking 60d extends the projection and retitles the event list', async ({ page }) => {
  const extra = `
    localStorage.setItem('fc.data.p_u.recurring', JSON.stringify([
      {id:'r1',name:'SoonBill',amount:50,currency:'EUR',freq:'yearly',nextDate:${isoIn(10)},direction:'out'},
      {id:'r2',name:'FarBill',amount:80,currency:'EUR',freq:'yearly',nextDate:${isoIn(45)},direction:'out'}
    ]));
  `;
  await boot(page, 'forecast', extra);
  await expect(page.getByText('SoonBill')).toBeVisible();
  await expect(page.getByText('FarBill')).toHaveCount(0);
  await expect(page.getByText(/next 30 days/i)).toBeVisible();

  const horizon = page.getByRole('group', { name: 'Forecast horizon' });
  await horizon.getByRole('button', { name: '60d' }).click();
  await expect(horizon.getByRole('button', { name: '60d' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByText('FarBill')).toBeVisible();
  await expect(page.getByText(/next 60 days/i)).toBeVisible();

  await horizon.getByRole('button', { name: '1y' }).click();
  await expect(page.getByText(/next 12 months/i)).toBeVisible();
});

test('home: the bills card names the window it actually shows', async ({ page }) => {
  const extra = `
    localStorage.setItem('fc.data.p_u.recurring', JSON.stringify([
      {id:'r1',name:'Gym20',amount:30,currency:'EUR',freq:'monthly',nextDate:${isoIn(20)},direction:'out'}
    ]));
  `;
  await boot(page, 'home', extra);
  await expect(page.getByText('Gym20')).toBeVisible();
  await expect(page.getByText('Next 5 days')).toHaveCount(0);
  await expect(page.getByText('Next 30 days', { exact: true })).toBeVisible();
});

test('add: a double tap on Save creates one transaction', async ({ page }) => {
  await boot(page, 'add');
  await page.locator('input[type="number"]').first().fill('12.5');
  await page.getByRole('button', { name: 'Save transaction' }).dblclick();
  await page.waitForURL(/\/mobile\/transactions\.html$/, { timeout: 8_000 });
  const n = await page.evaluate(() => JSON.parse(localStorage.getItem('fc.data.p_u.transactions') || '[]').filter(t => Math.abs(t.amountOriginal) === 12.5).length);
  expect(n).toBe(1);
});

test('add: Save turns busy and disabled while it saves', async ({ page }) => {
  await boot(page, 'add');
  await page.locator('input[type="number"]').first().fill('7');
  // Hold the next page's response so the old page stays up long enough to look at.
  await page.route('**/mobile/transactions.html', async (route) => {
    await new Promise(r => setTimeout(r, 2000));
    await route.continue();
  });
  // Record the button right after the save renders; localStorage outlives the navigation.
  await page.evaluate(() => {
    const btn = [...document.querySelectorAll('button')].find(b => b.textContent.trim() === 'Save transaction');
    window.addEventListener('fc:tx-saved', () => setTimeout(() => {
      localStorage.setItem('probe.saveBtn', JSON.stringify({ busy: btn.getAttribute('aria-busy'), disabled: btn.disabled }));
    }, 0));
  });
  await page.getByRole('button', { name: 'Save transaction' }).click();
  await page.waitForURL(/\/mobile\/transactions\.html$/, { timeout: 8_000 });
  const state = await page.evaluate(() => JSON.parse(localStorage.getItem('probe.saveBtn') || 'null'));
  expect(state).toEqual({ busy: 'true', disabled: true });
});

test('FAB shadow is the --shadow-fab token, not a hard-coded teal', async ({ page }) => {
  await boot(page, 'home');
  const [fab, token] = await page.evaluate(() => {
    const b = document.querySelector('button[aria-label="Add transaction"]');
    const p = document.createElement('div');
    p.style.boxShadow = 'var(--shadow-fab)';
    document.body.appendChild(p);
    const t = getComputedStyle(p).boxShadow;
    p.remove();
    return [getComputedStyle(b).boxShadow, t];
  });
  expect(fab).toBe(token);
});

test('a toast mounts once in the shell and sits above the tab bar', async ({ page }) => {
  await boot(page, 'home');
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('fc:toast', { detail: { message: 'Probe toast' } })));
  const toast = page.getByTestId('toast');
  await expect(toast).toHaveCount(1);
  await expect(toast).toHaveText(/Probe toast/);
  const t = await toast.boundingBox();
  const nav = await page.locator('nav[aria-label="Mobile navigation"]').boundingBox();
  expect(t.y + t.height).toBeLessThanOrEqual(nav.y);
});

test('every mobile page ships a boot skeleton inside #root and replaces it on mount', async ({ page, request }) => {
  for (const p of MOBILE_PAGES) {
    const html = await (await request.get(`${PROD}/mobile/${p}.html`)).text();
    const root = html.match(/<div id="root">([\s\S]*?)<\/div>\s*<script/);
    expect(root, `${p}: #root block`).not.toBeNull();
    expect(root[1], `${p}: skeleton inside #root`).toContain('fc-skeleton');
  }
  await boot(page, 'home');
  await expect(page.locator('#root .fc-boot')).toHaveCount(0);
});

test('mobile pages leave the theme to the profile: no hard-coded dark, auth.js in <head>', async ({ page, request }) => {
  for (const p of MOBILE_PAGES) {
    const html = await (await request.get(`${PROD}/mobile/${p}.html`)).text();
    expect(html.match(/<html[^>]*>/)[0], `${p}: <html> tag`).not.toContain('data-theme');
    const head = html.slice(0, html.indexOf('</head>'));
    expect(head, `${p}: auth.js applies the theme before first paint`).toContain('src="../auth.js"');
  }
  // A light profile gets light.
  await page.goto(`${PROD}/login.html`);
  await page.evaluate(seed().replace("theme:'dark'", "theme:'light'"));
  await page.goto(`${PROD}/mobile/home.html`);
  await page.waitForFunction(() => document.querySelector('#root')?.querySelectorAll('*').length > 20);
  expect(await page.evaluate(() => document.documentElement.dataset.theme)).toBe('light');
});

// ── Design-system rules ──────────────────────────────────

test('transaction rows are quiet: secondary text with a type dot, no pills', async ({ page }) => {
  const extra = `
    localStorage.setItem('fc.data.p_u.transactions', JSON.stringify([
      {id:'t1',date:${isoIn(0)},merchant:'Move to savings',category:'Transfer',account:'Livret',accountId:'a2',amount:-200,currency:'EUR',transfer:true},
      {id:'t2',date:${isoIn(0)},merchant:'Bakery',category:'Food',account:'Checking',accountId:'a1',amount:-4.2,currency:'EUR',pending:true}
    ]));
  `;
  await boot(page, 'transactions', extra);
  const list = page.locator('main');
  await expect(list.getByText('Bakery')).toBeVisible();
  await expect(list.locator('.fc-pill')).toHaveCount(0);
  const meta = page.getByTestId('tx-meta');
  await expect(meta).toHaveCount(2);
  await expect(meta.first().locator('.fc-dot')).toHaveCount(1);
  await expect(meta.filter({ hasText: 'Livret' })).toBeVisible();
  // Pending reads as quiet text in the meta line, not an uppercase chip.
  const pending = meta.filter({ hasText: 'Pending' });
  await expect(pending).toHaveCount(1);
  expect(await pending.evaluate(el => getComputedStyle(el).textTransform)).toBe('none');
  // Date headers use the shared eyebrow class.
  await expect(list.locator('.fc-eyebrow').first()).toBeVisible();
});

test('an empty ledger offers the one action that fills it', async ({ page }) => {
  await boot(page, 'transactions');
  const empty = page.getByTestId('empty-state');
  await expect(empty).toBeVisible();
  await empty.getByRole('button', { name: 'Add a transaction' }).click();
  await page.waitForURL(/\/mobile\/add\.html$/);
});

test('add: exactly one primary button, and errors use the negative ink', async ({ page }) => {
  await boot(page, 'add');
  await expect(page.locator('.fc-btn-primary')).toHaveCount(1);
  await page.getByRole('button', { name: 'Save transaction' }).click();
  const err = page.getByText('Enter an amount.');
  await expect(err).toBeVisible();
  expect(await err.evaluate(el => getComputedStyle(el).color)).toBe(await tokenColor(page, '--negative-ink'));
});

test('more: Log out reads in the negative ink', async ({ page }) => {
  await boot(page, 'more');
  const btn = page.getByRole('button', { name: 'Log out' });
  expect(await btn.evaluate(el => getComputedStyle(el).color)).toBe(await tokenColor(page, '--negative-ink'));
});

for (const p of MOBILE_PAGES) {
  test(`mobile ${p}: icons use the 12/14/16/20/24 scale`, async ({ page }) => {
    await boot(page, p);
    const bad = await page.evaluate(() => [...document.querySelectorAll('svg[viewBox="0 0 24 24"]')]
      .map(s => s.getAttribute('width'))
      .filter(w => !['12', '14', '16', '20', '24'].includes(w)));
    expect(bad).toEqual([]);
  });
}
