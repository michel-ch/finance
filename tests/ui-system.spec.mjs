// The design system's shared guarantees: tokens.css and atoms.jsx. One check
// per rule that a screen cannot opt out of: readable contrast in every
// style x theme, tabular figures everywhere, icons that honour their style.
import { test, expect } from './no-page-errors.mjs';

const BASE = 'http://127.0.0.1:8765';
const seed = (theme) => `
  localStorage.setItem('fc.profiles.v1', JSON.stringify([{id:'p_t',name:'Alex Doe',email:'a@a.com',passwordHash:'0',initials:'AD',baseCurrency:'EUR',activeCurrencies:['EUR'],onboarded:true,theme:'${theme}',accent:'teal',householdId:'h'}]));
  localStorage.setItem('fc.session.v1', JSON.stringify({profileId:'p_t',loggedInAt:new Date().toISOString()}));
`;

// Seed on login.html, then navigate: a guarded page would bounce to login
// first, and login forwards a live session to Home, not back to the page.
async function open(page, path, theme = 'dark') {
  await page.goto(`${BASE}/login.html`);
  await page.evaluate(seed(theme));
  await page.goto(`${BASE}/${path}`);
  await page.waitForFunction(() => document.querySelector('#root')?.querySelectorAll('*').length > 20, { timeout: 8000 });
}

test('a rotated Icon keeps its style: the previous-month chevron points left', async ({ page }) => {
  await open(page, 'desktop/budgets.html');
  const transform = await page.locator('button[aria-label="Previous month"] svg').evaluate(el => getComputedStyle(el).transform);
  expect(transform).not.toBe('none');
});

test('every figure is tabular, not only the ones wrapped in .tabular', async ({ page }) => {
  await open(page, 'desktop/home.html');
  expect(await page.evaluate(() => getComputedStyle(document.body).fontVariantNumeric)).toContain('tabular-nums');
});

// WCAG AA: 4.5:1 for body text. Translucent Glass surfaces are composited over
// --bg, the colour they sit on. The tertiary text and the status inks (the
// colours used for text, not fills) must clear it on every surface.
test('text tokens clear 4.5:1 in every style and theme', async ({ page }) => {
  await open(page, 'desktop/home.html');
  const failures = await page.evaluate(() => {
    const probe = document.createElement('div');
    document.body.appendChild(probe);
    const rgba = (v) => { probe.style.color = ''; probe.style.color = v; const m = getComputedStyle(probe).color.match(/[\d.]+/g).map(Number); return { r: m[0], g: m[1], b: m[2], a: m[3] == null ? 1 : m[3] }; };
    const over = (top, under) => ({ r: top.r * top.a + under.r * (1 - top.a), g: top.g * top.a + under.g * (1 - top.a), b: top.b * top.a + under.b * (1 - top.a), a: 1 });
    const lum = (c) => { const f = (x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
    const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
    const html = document.documentElement;
    const out = [];
    const combos = [['glass', 'light'], ['glass', 'dark'], ['vault', 'light'], ['vault', 'dark'], ['mono', 'light'], ['mono', 'dark']];
    for (const [style, theme] of combos) {
      html.setAttribute('data-style', style); html.setAttribute('data-theme', theme); html.setAttribute('data-accent', 'teal');
      const cs = getComputedStyle(html);
      const tok = (n) => cs.getPropertyValue(n).trim();
      const bg = rgba(tok('--bg'));
      const surfaces = { bg, surface: over(rgba(tok('--surface')), bg), sunken: over(rgba(tok('--surface-sunken')), over(rgba(tok('--surface')), bg)) };
      for (const t of ['--text-primary', '--text-secondary', '--text-tertiary', '--positive-ink', '--negative-ink', '--warning-ink', '--info-ink', '--accent-ink']) {
        if (!tok(t)) { out.push(`${style}/${theme} ${t} is not defined`); continue; }
        for (const [name, s] of Object.entries(surfaces)) {
          const r = ratio(rgba(tok(t)), s);
          if (r < 4.5) out.push(`${style}/${theme} ${t} on ${name}: ${r.toFixed(2)}`);
        }
      }
    }
    probe.remove();
    return out;
  });
  expect(failures).toEqual([]);
});

test('a nudge button names the screen it opens, not its id', async ({ page }) => {
  await open(page, 'desktop/home.html');
  const labels = await page.evaluate(() => {
    const host = document.createElement('div');
    document.body.appendChild(host);
    const read = (nudge) => {
      ReactDOM.flushSync(() => ReactDOM.render(React.createElement(window.FC.Nudge, { nudge, onNav() {} }), host));
      return host.querySelector('button').textContent;
    };
    const out = [
      read({ tone: 'info', title: 't', action: 'networth' }),
      read({ tone: 'info', title: 't', action: 'rentbuy' }),
      read({ tone: 'info', title: 't', action: 'goals', actionLabel: 'See goals' }),
    ];
    ReactDOM.unmountComponentAtNode(host);
    host.remove();
    return out;
  });
  expect(labels).toEqual(['Open Net Worth', 'Open Rent vs. buy', 'See goals']);
});
