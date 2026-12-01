// Consolidated Playwright config for the Finch functional E2E suite.
//
// One config, one command: `npx playwright test` (or `npm test`) runs every
// functional spec as a named project and AUTO-STARTS both static servers —
// prod :8765 from ../webapp and demo :8766 from ../../Finance-demo/webapp.
// Run a single suite with `--project=<name>` (e.g. `--project=crud-flows`).
//
// Replaces the previous 12 near-identical per-spec config files. Visual
// screenshot diffing stays in visual.config.mjs (it needs curated baselines)
// and is opt-in via `npm run test:visual`.
import { defineConfig } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const desktop = { width: 1440, height: 900 };
const wide = { width: 1280, height: 800 };
const mobile = { width: 390, height: 844 };

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  reporter: 'line',
  expect: { timeout: 10_000 },
  // qa-pages-1 logs to an ndjson it expects wiped before and after the run.
  globalSetup: path.join(__dirname, 'e2e', 'qa-pages-1.global-setup.mjs'),
  globalTeardown: path.join(__dirname, 'e2e', 'qa-pages-1.global-teardown.mjs'),
  use: {
    baseURL: 'http://127.0.0.1:8765',
    headless: true,
    actionTimeout: 10_000,
    navigationTimeout: 20_000,
  },
  webServer: [
    {
      // serve.py, not `python -m http.server`: the latter is single-threaded and
      // resets connections when a page opens its ~17 script tags at once.
      // --cache because the dev default is no-store, which would make every
      // navigation re-download and re-transpile all of them.
      command: 'python serve.py 8765 --cache',
      cwd: '../webapp',
      url: 'http://127.0.0.1:8765/login.html',
      reuseExistingServer: true,
      timeout: 30_000,
      stdout: 'ignore',
      stderr: 'ignore',
    },
    {
      command: 'python serve.py 8766 --cache',
      cwd: '../../Finance-demo/webapp',
      url: 'http://127.0.0.1:8766/login.html',
      reuseExistingServer: true,
      timeout: 30_000,
      stdout: 'ignore',
      stderr: 'ignore',
    },
  ],
  projects: [
    { name: 'auth-nav',     testMatch: 'auth-nav.spec.mjs',     timeout: 90_000, use: { viewport: desktop } },
    { name: 'qa-auth',      testMatch: 'qa-auth.spec.mjs',      timeout: 60_000, use: { viewport: desktop } },
    { name: 'qa-settings',  testMatch: 'qa-settings.spec.mjs',  timeout: 90_000, use: { viewport: desktop } },
    { name: 'crud-flows',   testMatch: 'crud-flows.spec.mjs',   timeout: 60_000, use: { viewport: desktop } },
    { name: 'qa-pages-1',   testMatch: 'qa-pages-1.spec.mjs',   timeout: 45_000, use: { viewport: wide } },
    { name: 'qa-pages-2',   testMatch: 'qa-pages-2.spec.mjs',   timeout: 30_000, use: { viewport: wide } },
    { name: 'qa-pages-3',   testMatch: 'qa-pages-3.spec.mjs',   timeout: 30_000, use: { viewport: wide } },
    { name: 'insights-rentbuy', testMatch: 'insights-rentbuy.spec.mjs', timeout: 60_000, use: { viewport: desktop } },
    { name: 'smoke-verify', testMatch: 'smoke-verify.spec.mjs', timeout: 30_000, use: { viewport: wide } },
    { name: 'seed-verify',  testMatch: 'seed-verify.spec.mjs',  timeout: 30_000, use: { viewport: wide } },
    { name: 'demo-seed',    testMatch: 'demo-seed.spec.mjs',    timeout: 30_000, use: { viewport: wide } },
    { name: 'empty-prod',   testMatch: 'empty-prod.spec.mjs',   timeout: 30_000, use: { viewport: wide } },
    { name: 'width-check',  testMatch: 'width-check.spec.mjs',  timeout: 30_000 },
    { name: 'mobile-flows', testMatch: 'mobile-flows.spec.mjs', timeout: 45_000, use: { viewport: mobile } },
    // Design-system pass (2026-11): one spec per area of the app.
    { name: 'ui-system',     testMatch: 'ui-system.spec.mjs',     timeout: 45_000, use: { viewport: desktop } },
    { name: 'ui-home-shell', testMatch: 'ui-home-shell.spec.mjs', timeout: 45_000, use: { viewport: desktop } },
    { name: 'ui-ledger',     testMatch: 'ui-ledger.spec.mjs',     timeout: 45_000, use: { viewport: desktop } },
    { name: 'ui-planning',   testMatch: 'ui-planning.spec.mjs',   timeout: 45_000, use: { viewport: desktop } },
    { name: 'ui-mobile',     testMatch: 'ui-mobile.spec.mjs',     timeout: 45_000, use: { viewport: mobile } },
    { name: 'ui-flows',      testMatch: 'ui-flows.spec.mjs',      timeout: 60_000, use: { viewport: desktop } },
  ],
});
