// Playwright config for the ONLINE version: builds online/dist, starts
// server/ on :8767 with an in-process PGlite database (fresh every run) and
// serves the bundle from it, so the whole stack runs with no Docker and no
// Postgres install. Opt-in via `npm run test:online`; the default `npm test`
// stays the offline matrix. Needs `npm install` in ../server once.
import { defineConfig } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = 8767;

export default defineConfig({
  testDir: './e2e',
  testMatch: 'online-flows.spec.mjs',
  fullyParallel: false,
  workers: 1,
  reporter: 'line',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    headless: true,
    viewport: { width: 1440, height: 900 },
    actionTimeout: 10_000,
    navigationTimeout: 20_000,
  },
  webServer: {
    command: 'node scripts/build-jsx.mjs && node scripts/build-web.mjs --online && node ../server/src/index.js',
    cwd: __dirname,
    url: `http://127.0.0.1:${PORT}/api/health`,
    reuseExistingServer: false,
    timeout: 180_000,
    env: {
      ...process.env,
      PORT: String(PORT),
      DATABASE_URL: 'pglite://memory',
      JWT_SECRET: 'playwright-only-secret-not-for-production-use-0000',
      COOKIE_SECURE: '0',
      NODE_ENV: 'test',
      PUBLIC_DIR: path.join(__dirname, '..', 'online', 'dist'),
    },
  },
});
