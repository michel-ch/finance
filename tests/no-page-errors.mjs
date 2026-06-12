// Extends Playwright's `test` so any UNCAUGHT page error fails the test.
// Babel-transform noise is ignored (same filter smoke-verify.spec.mjs uses), so
// only real runtime errors bite. This converts the qa-pages packs from
// "record the error in JSON but still pass" into actual regression guards —
// e.g. a ReferenceError during render now fails the run instead of going green.
//
// Usage: import { test, expect } from './no-page-errors.mjs';
import { test as base, expect } from '@playwright/test';

export const test = base.extend({
  _failOnPageError: [async ({ page }, use, testInfo) => {
    const errors = [];
    page.on('pageerror', (e) => { if (!/babel/i.test(e.message)) errors.push(e.message); });
    await use();
    if (errors.length) {
      throw new Error(
        `Uncaught page error(s) in "${testInfo.title}":\n  - ` + errors.join('\n  - ')
      );
    }
  }, { auto: true }],
});

export { expect };
