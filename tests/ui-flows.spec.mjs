// Flows behind the auth pages, Settings, Import and the modals: the look is
// right on the first frame, a save runs once however often it is clicked,
// the busy states show, and the copy only promises what the build does.
import { test, expect } from './no-page-errors.mjs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const BASE = 'http://127.0.0.1:8765';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const PASSWORD = 'hunter22';
const sha = (s) => createHash('sha256').update(s).digest('hex');

const profile = (over = {}) => Object.assign({
  id: 'p_ui', name: 'Ui Flows', email: 'ui@example.com', passwordHash: sha(PASSWORD), initials: 'UF',
  baseCurrency: 'EUR', activeCurrencies: ['EUR', 'USD'], onboarded: true,
  theme: 'dark', accent: 'teal', householdId: 'h_ui',
}, over);

async function seed(page, p, { session = true, extra = {} } = {}) {
  await page.goto(`${BASE}/login.html`);
  await page.evaluate(({ p, session, extra }) => {
    localStorage.clear();
    localStorage.setItem('fc.profiles.v1', JSON.stringify([p]));
    if (session) localStorage.setItem('fc.session.v1', JSON.stringify({ profileId: p.id, loggedInAt: new Date().toISOString() }));
    Object.keys(extra).forEach((k) => localStorage.setItem(k, JSON.stringify(extra[k])));
  }, { p, session, extra });
}

async function open(page, pagePath, p = profile(), opts) {
  await seed(page, p, opts);
  await page.goto(`${BASE}/${pagePath}`);
  await page.waitForSelector('header', { timeout: 15_000 });
  await page.waitForTimeout(500);
}

// ── 1. Early theme ─────────────────────────────────────────────────

test('a light-theme profile is light before the first script after auth.js runs', async ({ page }) => {
  await seed(page, profile({ theme: 'light', accent: 'amber', style: 'mono' }));
  // store.js is the script right after auth.js on every desktop page: what
  // <html> says when it starts is what the first frame was painted with.
  await page.route('**/store.js', async (route) => {
    const res = await route.fetch();
    const head = 'window.__look = [document.documentElement.dataset.theme, document.documentElement.dataset.accent, document.documentElement.dataset.style].join("/");\n';
    await route.fulfill({ response: res, body: head + (await res.text()) });
  });
  await page.addInitScript(() => {
    document.addEventListener('DOMContentLoaded', () => { window.__themeAtDcl = document.documentElement.dataset.theme; });
  });
  await page.goto(`${BASE}/desktop/home.html`);
  await page.waitForSelector('header');
  expect(await page.evaluate(() => window.__look)).toBe('light/amber/mono');
  expect(await page.evaluate(() => window.__themeAtDcl)).toBe('light');
});

test('the PIN page paints in the profile theme, not the shipped dark default', async ({ page }) => {
  await seed(page, profile({ theme: 'light', pin: sha('1234') }), { extra: { 'fc.pinLocked.v1': true } });
  await page.addInitScript(() => {
    document.addEventListener('DOMContentLoaded', () => { window.__themeAtDcl = document.documentElement.dataset.theme; });
  });
  await page.goto(`${BASE}/pin.html`);
  expect(await page.evaluate(() => window.__themeAtDcl)).toBe('light');
});

// ── 2. Double submits ─────────────────────────────────────────────

test('sign in: a double click makes one attempt and the button says it is working', async ({ page }) => {
  await seed(page, profile(), { session: false });
  await page.goto(`${BASE}/login.html`);
  await page.evaluate(() => {
    window.__logins = 0;
    const real = FCAuth.login.bind(FCAuth);
    FCAuth.login = function (e, p) {
      window.__logins++;
      return new Promise((r) => setTimeout(r, 600)).then(() => real(e, p));
    };
  });
  await page.fill('#email', 'ui@example.com');
  await page.fill('#password', PASSWORD);
  const btn = page.locator('button[type=submit]');
  await btn.dblclick();
  expect(await page.evaluate(() => window.__logins)).toBe(1);
  await expect(btn).toBeDisabled();
  await expect(btn).toHaveAttribute('aria-busy', 'true');
  await expect(btn).toContainText('Signing in');
  await expect(btn.locator('.fc-spinner')).toHaveCount(1);
  await page.waitForURL(/desktop\/home\.html/);
});

test('sign in: a wrong password re-enables the button with its label back', async ({ page }) => {
  await seed(page, profile(), { session: false });
  await page.goto(`${BASE}/login.html`);
  await page.evaluate(() => {
    window.__logins = 0;
    const real = FCAuth.login.bind(FCAuth);
    FCAuth.login = function (e, p) { window.__logins++; return real(e, p); };
  });
  await page.fill('#email', 'ui@example.com');
  await page.fill('#password', 'wrong-password');
  const btn = page.locator('button[type=submit]');
  await btn.click();
  await expect(page.locator('#err')).toContainText('Wrong email or password');
  await expect(btn).toBeEnabled();
  await expect(btn).not.toHaveAttribute('aria-busy', 'true');
  await expect(btn).toHaveText('Sign in');
  expect(await page.evaluate(() => window.__logins)).toBe(1);
});

test('sign up: a double click creates one account', async ({ page }) => {
  await page.goto(`${BASE}/login.html`);
  await page.evaluate(() => localStorage.clear());
  await page.goto(`${BASE}/signup.html`);
  await page.evaluate(() => {
    window.__signups = 0;
    const real = FCAuth.signup.bind(FCAuth);
    FCAuth.signup = function (d) { window.__signups++; return new Promise((r) => setTimeout(r, 400)).then(() => real(d)); };
  });
  await page.fill('#name', 'Double Click');
  await page.fill('#email', 'double@example.com');
  await page.fill('#password', 'long-enough-password');
  const btn = page.locator('button[type=submit]');
  await btn.dblclick();
  await expect(btn).toHaveAttribute('aria-busy', 'true');
  await expect(btn).toContainText('Creating account');
  expect(await page.evaluate(() => window.__signups)).toBe(1);
  await page.waitForURL(/onboarding\.html/);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('fc.profiles.v1')).length)).toBe(1);
});

test('add transaction: two submits in the same frame save one row', async ({ page }) => {
  await open(page, 'desktop/transactions.html');
  await page.evaluate(() => FCStore.create('accounts', { id: 'acc_ui', name: 'Checking', type: 'checking', currency: 'EUR', balance: 0, openingBalance: 0, archived: false }));
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('fc:add-transaction')));
  const modal = page.getByRole('dialog', { name: 'Add transaction' });
  await modal.getByPlaceholder('0.00').fill('12.50');
  await modal.getByPlaceholder('e.g. Monoprix').fill('Double tap');
  const saved = [];
  await page.exposeFunction('__onSaved', (m) => saved.push(m));
  await page.evaluate(() => window.addEventListener('fc:tx-saved', (e) => window.__onSaved((e.detail && e.detail.message) || null)));
  // Enter and a click landing in the same frame: both reach the handler
  // before React has re-rendered the closed modal.
  await page.evaluate(() => {
    const b = document.querySelector('[role=dialog] button[type=submit]');
    b.click(); b.click();
  });
  await expect(modal).toHaveCount(0);
  const rows = await page.evaluate(() => FCStore.list('transactions').filter((t) => t.merchant === 'Double tap').length);
  expect(rows).toBe(1);
  expect(saved).toEqual(['Transaction added']);
});

test('CRUD modal: two clicks on Create in the same frame save one goal', async ({ page }) => {
  await open(page, 'desktop/goals.html');
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('fc:edit-goal')));
  const modal = page.getByRole('dialog', { name: 'New goal' });
  await modal.getByPlaceholder('Tokyo trip').fill('Twice');
  await modal.getByPlaceholder('4000').fill('500');
  await modal.locator('input[type=date]').fill('2027-06-01');
  await page.evaluate(() => {
    const b = [...document.querySelectorAll('[role=dialog] button')].find((x) => /Create goal/.test(x.textContent));
    b.click(); b.click();
  });
  await expect(modal).toHaveCount(0);
  expect(await page.evaluate(() => FCStore.list('goals').filter((g) => g.title === 'Twice').length)).toBe(1);
});

test('onboarding: a double click on Finish creates one account', async ({ page }) => {
  await seed(page, profile({ onboarded: false }));
  await page.goto(`${BASE}/desktop/onboarding.html`);
  for (let i = 0; i < 3; i++) await page.getByRole('button', { name: /Continue/ }).click();
  await page.getByPlaceholder('e.g. Main checking').fill('Only once');
  await page.evaluate(() => {
    const b = [...document.querySelectorAll('button')].find((x) => /Finish/.test(x.textContent));
    b.click(); b.click();
  });
  await page.waitForURL(/home\.html/);
  expect(await page.evaluate(() => FCStore.list('accounts').filter((a) => a.name === 'Only once').length)).toBe(1);
});

// A save that throws (the device store is full) must hand the form back.
const failNextWrite = (page, table) => page.evaluate((table) => {
  const real = Storage.prototype.setItem;
  let armed = true;
  Storage.prototype.setItem = function (k, v) {
    if (armed && k.endsWith('.' + table)) {
      armed = false;
      throw new DOMException('The quota has been exceeded.', 'QuotaExceededError');
    }
    return real.call(this, k, v);
  };
}, table);

test('add transaction: a failed write says so and the form can be submitted again', async ({ page }) => {
  await open(page, 'desktop/transactions.html');
  await page.evaluate(() => FCStore.create('accounts', { id: 'acc_ui', name: 'Checking', type: 'checking', currency: 'EUR', balance: 0, openingBalance: 0, archived: false }));
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('fc:add-transaction')));
  const modal = page.getByRole('dialog', { name: 'Add transaction' });
  await modal.getByPlaceholder('0.00').fill('7.25');
  await modal.getByPlaceholder('e.g. Monoprix').fill('Second try');
  await failNextWrite(page, 'transactions');
  const submit = modal.locator('button[type=submit]');
  await submit.click();
  await expect(modal).toContainText('Could not save');
  await expect(submit).toBeEnabled();
  await submit.click();
  await expect(modal).toHaveCount(0);
  expect(await page.evaluate(() => FCStore.list('transactions').filter((t) => t.merchant === 'Second try').length)).toBe(1);
});

test('CRUD modal: a failed write says so and Create works on the next click', async ({ page }) => {
  await open(page, 'desktop/goals.html');
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('fc:edit-goal')));
  const modal = page.getByRole('dialog', { name: 'New goal' });
  await modal.getByPlaceholder('Tokyo trip').fill('Retry');
  await modal.getByPlaceholder('4000').fill('500');
  await modal.locator('input[type=date]').fill('2027-06-01');
  await failNextWrite(page, 'goals');
  const create = modal.getByRole('button', { name: /Create goal/ });
  await create.click();
  await expect(page.getByTestId('toast').filter({ hasText: 'Could not save' })).toBeVisible();
  await expect(modal).toBeVisible();
  await expect(create).toBeEnabled();
  await create.click();
  await expect(modal).toHaveCount(0);
  expect(await page.evaluate(() => FCStore.list('goals').filter((g) => g.title === 'Retry').length)).toBe(1);
});

test('onboarding: a failed write says so and Finish works on the next click', async ({ page }) => {
  await seed(page, profile({ onboarded: false }));
  await page.goto(`${BASE}/desktop/onboarding.html`);
  for (let i = 0; i < 3; i++) await page.getByRole('button', { name: /Continue/ }).click();
  await page.getByPlaceholder('e.g. Main checking').fill('After a retry');
  await failNextWrite(page, 'accounts');
  const finish = page.getByRole('button', { name: /Finish/ });
  await finish.click();
  await expect(page.getByRole('alert')).toContainText('Could not save');
  await expect(page).toHaveURL(/onboarding\.html/);
  await finish.click();
  await page.waitForURL(/home\.html/);
  expect(await page.evaluate(() => FCStore.list('accounts').filter((a) => a.name === 'After a retry').length)).toBe(1);
});

test('import: a failed commit says so and the button works again', async ({ page }) => {
  await open(page, 'desktop/import.html');
  await page.evaluate(() => {
    FCStore.set('importStaging', []);
    FCStore.create('accounts', { id: 'acc_imp', name: 'Checking', type: 'checking', currency: 'EUR', balance: 0, openingBalance: 0, archived: false });
  });
  await page.reload();
  await page.waitForSelector('header');
  await stageCsv(page, 'Date,Description,Amount\n2026-10-03,CB UI FLOWS RETRY,-4.20\n');
  await failNextWrite(page, 'transactions');
  const commit = page.locator('button.fc-btn-primary', { hasText: 'Commit 1 transaction' });
  await commit.click();
  await expect(page.getByTestId('toast').filter({ hasText: 'Could not save' })).toBeVisible();
  await expect(commit).toBeEnabled();
  await commit.click();
  await expect(page.getByRole('heading', { name: '1. Pick a source' })).toBeVisible();
  expect(await page.evaluate(() => FCStore.list('transactions').filter((t) => t.description === 'CB UI FLOWS RETRY').length)).toBe(1);
});

// ── 3. Copy ─────────────────────────────────────────────────────────

test('sign in and sign up copy comes from auth.js and promises nothing the build does not do', async ({ page }) => {
  await page.goto(`${BASE}/signup.html`);
  const sub = page.locator('.sub');
  await expect(sub).not.toContainText('never leaves');
  expect(await sub.textContent()).toBe(await page.evaluate(() => FCAuth.copy.signup));
  await expect(page.locator('#password')).toHaveAttribute('minlength', String(await page.evaluate(() => FCAuth.copy.passwordMin)));
  await page.goto(`${BASE}/login.html`);
  expect(await page.locator('.sub').textContent()).toBe(await page.evaluate(() => FCAuth.copy.login));
});

// ── 4. Settings ─────────────────────────────────────────────────────

test('settings: one primary button, appearance pickers are segmented controls', async ({ page }) => {
  await open(page, 'desktop/settings.html');
  await expect(page.getByTestId('settings-screen').locator('.fc-btn-primary')).toHaveCount(1);
  for (const name of ['Style', 'Theme', 'Accent color', 'Density']) {
    const group = page.getByRole('group', { name });
    await expect(group, name).toHaveClass(/fc-seg/);
    await expect(group.locator('[aria-pressed=true]'), name + ' has one selected item').toHaveCount(1);
  }
});

test('settings: no "Last saved" claim until a change is saved, then the real time', async ({ page }) => {
  await open(page, 'desktop/settings.html');
  const screen = page.getByTestId('settings-screen');
  await expect(screen).not.toContainText('Last saved');
  await expect(page.getByTestId('settings-saved')).toHaveCount(0);
  await page.getByRole('group', { name: 'Theme' }).getByRole('button', { name: 'Light' }).click();
  await expect(page.getByTestId('settings-saved')).toHaveText(/^Saved at \d{1,2}:\d{2}/);
  await expect(screen).not.toContainText('saved saved');
});

test('settings: the accent picker hides under Vault and Mono, whose accent is fixed', async ({ page }) => {
  await open(page, 'desktop/settings.html');
  const style = page.getByRole('group', { name: 'Style' });
  await expect(page.getByRole('group', { name: 'Accent color' })).toBeVisible();
  await style.getByRole('button', { name: 'Vault' }).click();
  await expect(page.getByRole('group', { name: 'Accent color' })).toHaveCount(0);
  await style.getByRole('button', { name: 'Mono' }).click();
  await expect(page.getByRole('group', { name: 'Accent color' })).toHaveCount(0);
  await style.getByRole('button', { name: 'Glass' }).click();
  await expect(page.getByRole('group', { name: 'Accent color' })).toBeVisible();
});

// ── 5. Import ───────────────────────────────────────────────────────

async function stageCsv(page, csv, name = 'bank.csv') {
  await page.locator('input[type="file"]').setInputFiles({ name, mimeType: 'text/csv', buffer: Buffer.from(csv, 'utf8') });
  await page.locator('button.fc-btn-primary', { hasText: 'Continue to review' }).click();
  await expect(page.getByRole('heading', { name: '3. Review staging' })).toBeVisible();
}

test('import: the commit button goes busy and two clicks commit once', async ({ page }) => {
  await open(page, 'desktop/import.html');
  await page.evaluate(() => {
    FCStore.set('importStaging', []);
    FCStore.create('accounts', { id: 'acc_imp', name: 'Checking', type: 'checking', currency: 'EUR', balance: 0, openingBalance: 0, archived: false });
  });
  await page.reload();
  await page.waitForSelector('header');
  await stageCsv(page, 'Date,Description,Amount\n2026-10-03,CB UI FLOWS ONCE,-9.99\n');
  await expect(page.locator('td.fc-code', { hasText: 'CB UI FLOWS ONCE' }).first()).toBeVisible();
  await page.evaluate(() => {
    window.__busySeen = false;
    // Read the mutation records, not the live DOM: the button is gone by the
    // time the observer runs, but the node it recorded keeps its attributes.
    new MutationObserver((records) => {
      records.forEach((r) => {
        const b = r.target;
        if (r.type === 'attributes' && b.tagName === 'BUTTON' && /Commit/.test(b.textContent)
          && b.getAttribute('aria-busy') === 'true' && b.disabled) window.__busySeen = true;
      });
    }).observe(document.body, { subtree: true, attributes: true, attributeOldValue: true });
    const b = [...document.querySelectorAll('button.fc-btn-primary')].find((x) => /Commit 1 transaction/.test(x.textContent));
    b.click(); b.click();
  });
  await expect(page.getByRole('heading', { name: '1. Pick a source' })).toBeVisible();
  expect(await page.evaluate(() => window.__busySeen)).toBe(true);
  expect(await page.evaluate(() => FCStore.list('transactions').filter((t) => t.description === 'CB UI FLOWS ONCE').length)).toBe(1);
});

test('import: the file name in the map step is set in the code face', async ({ page }) => {
  await open(page, 'desktop/import.html');
  await page.evaluate(() => FCStore.set('importStaging', []));
  await page.reload();
  await page.waitForSelector('header');
  await page.locator('input[type="file"]').setInputFiles({ name: 'october.csv', mimeType: 'text/csv', buffer: Buffer.from('Date,Description,Amount\n2026-10-03,X,-1\n') });
  await expect(page.locator('.fc-code', { hasText: 'october.csv' })).toBeVisible();
});

test('import: a PDF shows which page it is reading while pdf.js works', async ({ page }) => {
  await open(page, 'desktop/import.html');
  await page.evaluate(() => {
    FCStore.set('importStaging', []);
    // Slow each page down so the progress line is observable. The UMD
    // export is a frozen namespace, so swap the global for a copy.
    const lib = window.pdfjsLib;
    window.pdfjsLib = Object.assign({}, lib, {
      getDocument(src) {
        const task = lib.getDocument(src);
        return { promise: task.promise.then((doc) => {
          const getPage = doc.getPage.bind(doc);
          doc.getPage = (n) => new Promise((r) => setTimeout(r, 1500)).then(() => getPage(n));
          return doc;
        }) };
      },
    });
  });
  await page.locator('input[type="file"]').setInputFiles(path.join(HERE, 'fixtures', 'statement.pdf'));
  const progress = page.getByTestId('import-progress');
  await expect(progress).toContainText(/Reading page 1 of \d+/);
  await expect(progress.locator('.fc-spinner')).toHaveCount(1);
  await expect(page.getByRole('heading', { name: '3. Review staging' })).toBeVisible({ timeout: 15_000 });
  await expect(progress).toHaveCount(0);
});

// ── 8. Modals ───────────────────────────────────────────────────────

test('modals: the add-transaction close button is an X, labels are eyebrows', async ({ page }) => {
  await open(page, 'desktop/transactions.html');
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('fc:add-transaction')));
  const modal = page.getByRole('dialog', { name: 'Add transaction' });
  await expect(modal.getByRole('button', { name: 'Close' }).locator('path')).toHaveCount(1);   // x is one path; plus is two
  await expect(modal.locator('.fc-eyebrow', { hasText: 'Amount' })).toHaveCount(1);
  await expect(modal.locator('.fc-btn-primary')).toHaveCount(1);
});

test('modals: a CRUD save says what it saved', async ({ page }) => {
  await open(page, 'desktop/accounts.html');
  const saved = [];
  await page.exposeFunction('__onAcct', (m) => saved.push(m));
  await page.evaluate(() => window.addEventListener('fc:account-saved', (e) => window.__onAcct(e.detail && e.detail.message)));
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('fc:edit-account')));
  const modal = page.getByRole('dialog', { name: 'New account' });
  await expect(modal.locator('.fc-eyebrow', { hasText: 'Name' })).toHaveCount(1);
  await modal.locator('input').first().fill('Named');
  await modal.getByPlaceholder('0.00').fill('10');
  await modal.getByRole('button', { name: 'Create account' }).click();
  await expect(modal).toHaveCount(0);
  expect(saved).toEqual(['Account added']);
});

test('onboarding: the savings presets are a segmented control, not primary buttons', async ({ page }) => {
  await seed(page, profile({ onboarded: false }));
  await page.goto(`${BASE}/desktop/onboarding.html`);
  for (let i = 0; i < 2; i++) await page.getByRole('button', { name: /Continue/ }).click();
  const presets = page.getByRole('group', { name: 'Savings target presets' });
  await expect(presets).toHaveClass(/fc-seg/);
  await expect(page.getByTestId('onboarding').locator('.fc-btn-primary')).toHaveCount(1);
});
