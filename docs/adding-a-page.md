# Adding a new page

A worked example: imagine you want to add a "Reports" screen at `desktop/reports.html`.

## 1. Create the screen component

If the screen is small, drop it into an existing screens file (e.g. `secondary-screens.jsx`).
For a substantial new screen, create `webapp/desktop/reports-screen.jsx`:

```js
(function () {
  const R = React;
  const FC = window.FC;
  const { Icon, MoneyDisplay } = FC;

  FC.ReportsScreen = function ReportsScreen({ blurred, data, onNav }) {
    return R.createElement('div', null, /* ... */);
  };
})();
```

Conventions:

- Self-IIFE so locals don't leak to globals.
- Expose the component on `window.FC.<Name>Screen`.
- Accept `{ blurred, density, displayFont, data, onNav }` — the same shape every screen
  receives.
- Read live data from `data.<table>`, not directly from `FCStore` (so `page.js` can
  refresh after a save).

## 2. Register the screen

Add an entry in `webapp/desktop/page.js`'s `screenMap`:

```js
var screenMap = {
  // ...
  reports: 'ReportsScreen',
};
```

The boot guard waits for `window.FC[screenMap[FC_ACTIVE]]` to exist before it renders.
A name that never appears - a typo, or a screen file missing from the page's script
chain - makes the page fall back to Home after a ~6s wait, with no error. If a new page
renders Home, check this mapping and the script tag first.

## 3. Register the nav item

Add an entry to `navItems` in `webapp/components/desktop-shell.jsx`:

```js
{ id: 'reports', label: 'Reports', icon: 'chart' },
```

The shell's `onNav` callback already handles the cross-page navigation — it will
`location.href = 'reports.html'` for any id.

## 4. Create the HTML page

Copy `webapp/desktop/_template.html` to `webapp/desktop/reports.html` and:

- Replace `__TITLE__` with `Finch — Reports`.
- Replace `__ACTIVE__` with `reports`.
- Replace `__SCREEN_FILE__` with your compiled screen file. A page loads only atoms,
  the shell, its own screen file and the four modal files, all from `webapp/build/`
  (run `npm run build:jsx` in `tests/` after writing the `.jsx`):

```html
<script src="../build/components/atoms.js"></script>
<script src="../build/components/desktop-shell.js"></script>
<script src="../build/components/reports-screen.js"></script>
<script src="../build/desktop/add-transaction.js"></script>
<script src="../build/desktop/crud-modals.js"></script>
<script src="../build/desktop/holding-form.js"></script>
<script src="../build/desktop/bulk-delete-tx.js"></script>
<script src="page.js"></script>
```

If your screen needs a component another screen file defines (Insights uses the
Income screen's year block), load that file too; `smoke-verify` fails a page whose
screen never registers.

Top of a screen file: `var { Icon, formatMoney } = window.FC;`, with `var`, not
`const`. Each compiled file is a separate script in the same global scope and the
React preset keeps `const` as `const`, so two files declaring `const Icon` throw
"Identifier 'Icon' has already been declared". `var` may be redeclared by the next
script.

The template already carries the engine chain. If you hand-roll a page instead of
copying `_template.html`, keep `market.js` **before** `insights.js` and `rentbuy.js` —
both read their default rates from `window.FCMarket` and quietly fall back to stale
literals when it is missing. Nothing crashes, so the only symptom is projections that
disagree with the Rent vs. buy screen.

## 5. Add a mobile entry (if applicable)

If the screen makes sense on mobile, mirror the desktop steps in `webapp/mobile/`:

- Create a `MobileReports` inner component in `mobile-screens.jsx`.
- Register it in `mobile/page.js`'s screen map.
- Create `mobile/reports.html` setting `FC_ACTIVE='reports'`.
- Add a row to the "More" mobile page or a new bottom-tab entry.

## 6. Need persistence?

If the screen reads data from a table that doesn't exist yet:

- Add the table name to the `TABLES` array in `webapp/store.js`.
- If it should be seeded from mock data, extend `FCStore.seedIfEmpty()`.
- Add it to `buildLiveData()` in `desktop/page.js`:

```js
var reports = fc.list('reports');
return { /* ... */, reports: reports.length ? reports : mock.reports || [] };
```

## 7. Need a CRUD form?

Reuse `crud-modals.jsx`'s pattern — see the `RecurringFormModal` for a clean reference.
Wire it to a new `fc:edit-report` event and add `fc:report-saved` to the
`buildLiveData` refresh listener in `page.js`.

## 8. Test it

Add a smoke case to `tests/e2e/smoke-verify.spec.mjs` (or run the existing one — it
auto-discovers from a list of pages, just add `reports` to the array).

```sh
cd tests
npx playwright test --project=smoke-verify
```

If the new page shows up in the spec output as "renders without crash", you're done.

## Anti-patterns

- **Don't import a JSX file from another JSX file** — there is no module system.
  Use `window.FC.*`.
- **Don't put auth checks in the screen.** The page guard runs in `page.js` before
  any screen mounts. If a screen needs profile data, read `data.profile`.
- **Don't read from `FCStore` directly inside a screen for data that should refresh.**
  Use the `data` prop. Direct reads bypass `page.js`'s refresh-on-save logic.
- **Don't introduce new monetary rendering.** Use `MoneyDisplay`. If you find yourself
  writing `'$' + amount.toFixed(2)`, stop and use the atom — privacy blur + tabular
  numerals + multi-currency conversion are all already handled.
- **Don't group transactions by `categoryId` alone.** Seed and demo rows carry a
  category *name* in `category` instead, so a `categoryId`-only screen renders empty on
  the demo build. Resolve the name against the `categories` table as well — see
  `readTx` in `webapp/insights.js`. The same applies to `account`/`accountId` and
  `amount`/`amountOriginal`, and transfers are flagged `t.transfer`, not `transferId`.
