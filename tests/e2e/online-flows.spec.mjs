// End-to-end for the online version (online/dist served by server/ on :8767,
// see online.config.mjs). One account flows through the whole file: sign up on
// device A, write, see it on device B, queue offline, collide, sign out.
import { test, expect } from '@playwright/test';

const PASSWORD = 'correct horse battery staple';
const EMAIL = `e2e-${Date.now()}@example.com`;
const ready = (page) => page.waitForFunction(() => document.querySelector('#root')?.children?.length > 0, null, { timeout: 15_000 });

async function login(page) {
  await page.goto('/login.html');
  await page.fill('#email', EMAIL);
  await page.fill('#password', PASSWORD);
  await page.click('button[type=submit]');
  await page.waitForURL(/desktop\/home\.html/);
  await ready(page);
}

test.describe.serial('online version', () => {
  let uid;

  test('sign up creates the account and the copy no longer promises local-only', async ({ page }) => {
    await page.goto('/signup.html');
    await expect(page.locator('.sub')).toContainText('Finch account');
    await expect(page.locator('#password')).toHaveAttribute('minlength', '12');
    await page.fill('#name', 'Online Tester');
    await page.fill('#email', EMAIL);
    await page.fill('#password', PASSWORD);
    await page.click('button[type=submit]');
    await page.waitForURL(/onboarding\.html/);
    await ready(page);
    // Skip the onboarding tour: it is the same shared screen the offline suite already covers.
    await page.evaluate(() => { FCAuth.updateProfile({ onboarded: true }); return FCCloud.flush(); });

    const me = await (await page.request.get('/api/auth/me')).json();
    expect(me.user.email).toBe(EMAIL);
    expect(me.profile).toMatchObject({ name: 'Online Tester', onboarded: true, baseCurrency: 'EUR' });
    uid = me.user.id;
  });

  test('a write on device A lands on the server under the account namespace', async ({ page }) => {
    await login(page);
    expect(await page.evaluate(() => FCStore.profileId())).toBe(uid);
    await page.evaluate(() => {
      FCStore.create('accounts', { id: 'acc_e2e', name: 'Checking', type: 'checking', currency: 'EUR', balance: 100 });
      FCStore.create('transactions', { id: 'tx_e2e', date: '2026-11-01', description: 'Coffee', amount: -3.5, amountOriginal: -3.5, currency: 'EUR', accountId: 'acc_e2e', categoryId: 'cat_food' });
      return FCCloud.flush();
    });
    expect(await page.evaluate(() => FCCloud.hasPending())).toBe(false);
    const data = await (await page.request.get('/api/data')).json();
    expect(data.items[`fc.data.${uid}.transactions`].value.map((t) => t.id)).toContain('tx_e2e');
    expect(data.items[`fc.data.${uid}.accounts`].value[0].name).toBe('Checking');
    expect(Object.keys(data.items).every((k) => k.startsWith(`fc.data.${uid}.`))).toBe(true);
  });

  test('device B (fresh browser) signs in and is hydrated from the server', async ({ browser }) => {
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    await login(page);
    expect(await page.evaluate(() => FCStore.list('transactions').map((t) => t.id))).toContain('tx_e2e');
    await expect(page.locator('#root')).toContainText('Checking');
    await ctx.close();
  });

  test('writes made while the server is unreachable are queued, survive a reload, then sync', async ({ page }) => {
    await login(page);
    await page.route('**/api/data/bulk', (route) => route.abort());
    await page.evaluate(() => { FCStore.create('goals', { id: 'goal_offline', name: 'Offline goal', target: 300, current: 0 }); });
    await expect(page.locator('#fc-cloud-banner[data-state="offline"]')).toBeVisible();
    expect(await page.evaluate(() => FCCloud.hasPending())).toBe(true);
    const serverGoals = async () => ((await (await page.request.get('/api/data')).json()).items[`fc.data.${uid}.goals`]?.value || []).map((g) => g.id);
    expect(await serverGoals()).not.toContain('goal_offline');

    await page.unroute('**/api/data/bulk');
    await page.reload();
    await ready(page);
    await page.evaluate(() => FCCloud.flush());
    expect(await page.evaluate(() => FCCloud.hasPending())).toBe(false);
    expect(await page.evaluate(() => FCStore.list('goals').map((g) => g.id))).toContain('goal_offline');
    expect(await serverGoals()).toContain('goal_offline');
  });

  test('the sync banner rises in, leaves room for the content, can be dismissed and says Synced on recovery', async ({ page }) => {
    await login(page);
    const banner = page.locator('#fc-cloud-banner');
    await page.route('**/api/data/bulk', (route) => route.abort());
    await page.evaluate(() => { FCStore.create('goals', { id: 'goal_banner', name: 'Banner goal', target: 10, current: 0 }); });
    await expect(banner).toHaveAttribute('data-state', 'offline');
    await expect(banner).toHaveClass(/fc-rise/);
    // Desktop: the page gets room underneath, so the banner never sits on the last row.
    expect(await page.evaluate(() => document.body.style.paddingBottom)).toBe('96px');
    const box = await banner.boundingBox();
    expect(box.x + box.width).toBeLessThanOrEqual(page.viewportSize().width - 16);

    // Dismissed, it stays away while the state is unchanged.
    await banner.getByRole('button', { name: 'Dismiss' }).click();
    await expect(banner).toHaveCount(0);
    await page.evaluate(() => FCCloud.flush());
    await expect(banner).toHaveCount(0);
    expect(await page.evaluate(() => document.body.style.paddingBottom)).toBe('');

    // A fresh offline spell shows it again; recovery says Synced, then it goes.
    await page.reload();
    await ready(page);
    await expect(banner).toHaveAttribute('data-state', 'offline');
    await page.unroute('**/api/data/bulk');
    await page.evaluate(() => FCCloud.flush());
    await expect(banner).toHaveAttribute('data-state', 'synced');
    await expect(banner).toContainText('Synced');
    await expect(banner).toHaveCount(0, { timeout: 5_000 });
    expect(await page.evaluate(() => FCCloud.hasPending())).toBe(false);
  });

  test('on mobile the sync banner sits above the tab bar', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await login(page);
    await page.goto('/mobile/home.html');
    await ready(page);
    await page.route('**/api/data/bulk', (route) => route.abort());
    await page.evaluate(() => { FCStore.create('goals', { id: 'goal_mobile', name: 'Mobile goal', target: 10, current: 0 }); });
    const banner = page.locator('#fc-cloud-banner[data-state="offline"]');
    await expect(banner).toBeVisible();
    const b = await banner.boundingBox();
    const nav = await page.locator('nav[aria-label="Mobile navigation"]').boundingBox();
    expect(b.y + b.height).toBeLessThanOrEqual(nav.y);
    await page.unroute('**/api/data/bulk');
    await page.evaluate(() => FCCloud.flush());
    expect(await page.evaluate(() => FCCloud.hasPending())).toBe(false);
  });

  test('a key changed on another device is a conflict: server wins, banner shown, nothing silently lost', async ({ page, browser }) => {
    await login(page);
    const other = await browser.newContext();
    const pageB = await other.newPage();
    await login(pageB);
    await pageB.evaluate(() => { FCStore.create('goals', { id: 'goal_B', name: 'From B', target: 50, current: 0 }); return FCCloud.flush(); });
    await other.close();

    await page.evaluate(() => { FCStore.create('goals', { id: 'goal_A', name: 'From A', target: 60, current: 0 }); return FCCloud.flush(); });
    await expect(page.locator('#fc-cloud-banner[data-state="conflict"]')).toContainText('another device');
    const local = await page.evaluate(() => JSON.parse(localStorage.getItem(`fc.data.${FCStore.profileId()}.goals`)).map((g) => g.id));
    expect(local).toContain('goal_B');
    expect(local).not.toContain('goal_A');
    const data = await (await page.request.get('/api/data')).json();
    expect(data.items[`fc.data.${uid}.goals`].value.map((g) => g.id)).toContain('goal_B');
  });

  test('the main pages render on the online build without console or page errors', async ({ page }) => {
    await login(page);
    for (const url of ['/desktop/transactions.html', '/desktop/settings.html', '/desktop/investments.html', '/mobile/home.html']) {
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
      await page.goto(url);
      await ready(page);
      await page.waitForTimeout(300);
      expect(errors.filter((e) => !/adguard/i.test(e)), url).toEqual([]);
    }
  });

  test('a session revoked elsewhere sends the device back to login instead of writing into the void', async ({ page }) => {
    await login(page);
    const revoke = await page.request.post('/api/auth/logout', { data: {}, headers: { 'x-requested-with': 'FinchOnline' } });
    expect(revoke.ok()).toBe(true);
    await page.evaluate(() => { FCStore.create('goals', { id: 'goal_401', name: 'Never lands', target: 1, current: 0 }); });
    await page.waitForURL(/login\.html/);
    expect(await page.evaluate(() => localStorage.getItem('fc.session.v1'))).toBeNull();
  });

  test('sign out ends the server session and leaves no account data on the device', async ({ page }) => {
    await login(page);
    await page.evaluate(() => FCAuth.logout());
    await page.waitForTimeout(300);
    const left = await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('fc.data.')));
    expect(left).toEqual([]);
    expect((await page.request.get('/api/auth/me')).status()).toBe(401);
    await page.goto('/desktop/home.html');
    await page.waitForURL(/login\.html/);
  });
});
