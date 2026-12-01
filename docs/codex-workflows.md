# Codex workflows

These are Finch-specific working rules for Codex and other agentic engineers.
They adapt the generic context-scope guidance in `AGENTS.md` to this repository.

## Start small

- If the `codex-docs-router` skill is available, use it for docs-routing or
  context-optimization tasks.
- Read `docs/codex-map.md` first.
- Pick the matching row in `docs/context-scopes.md`.
- Open only that row's docs, source files, and tests.
- Use broad `rg` only when the docs do not identify the owner file.
- Do not scan screenshots, generated reports, or `docs/design/export_UI/` by default.

Before opening source, answer:

1. What area of the repo owns this task?
2. Which docs and files are the minimum useful context?
3. Which focused command verifies the work?

## Finch facts that shape implementation

- The only build is `npm run build:jsx` in `tests/`, which compiles the `.jsx` into
  committed `webapp/build/**/*.js`; run it after any screen edit.
- Pages are static HTML files that load React UMD and the compiled scripts.
- JSX files register screens and helpers on `window.FC`.
- `webapp/auth.js` exposes `window.FCAuth`.
- `webapp/store.js` exposes `window.FCStore`.
- Persistence is `localStorage`, namespaced per profile.
- Desktop pages boot through `webapp/desktop/page.js`.
- Mobile pages boot through `webapp/mobile/page.js`.
- Production runs on `127.0.0.1:8765`; demo usually runs on `127.0.0.1:8766`.
- The sibling `Finance-demo` copy can be stale relative to this checkout.

## Source-of-truth rules

- `webapp/` is the shipped implementation.
- `docs/` is the developer contract and should be updated when behavior changes.
- `docs/design/export_UI/` is a reference/mockup area, not a source file owner.
- Screenshots show what was captured, not what business logic should be.
- If docs and code disagree, verify behavior and either update stale docs or
  make the implementation gap explicit.

## Editing rules

- Keep changes surgical.
- Do not refactor adjacent files just because they look messy.
- For desktop changes, check whether mobile needs a matching behavior.
- For store changes, add focused seed/empty/regression coverage.
- For UI changes, prefer accessible names and stable locators.
- Do not leave debug `console.log` statements in source or tests.

## Command rules

Always prefix commands with `rtk`.

Useful examples:

```powershell
rtk git status --short
rtk rg "buildForecast" webapp docs tests
rtk npx playwright test --project=qa-auth
rtk npm run test:visual
```

Run commands from `C:/Users/mtx/Desktop/Finance` unless the command is an npm
script in `tests/package.json`; those scripts run from
`C:/Users/mtx/Desktop/Finance/tests`.

## Verification rules

- Use `docs/verification-matrix.md` to choose the focused suite.
- Do not run all Playwright configs when one focused config proves the change.
- Restart the static server if Playwright reports `ERR_CONNECTION_REFUSED`.
- Treat demo-only failures carefully: confirm whether `Finance-demo` is current
  before changing production code.

For documentation-only routing changes, prefer link, path, and line-count checks
over runtime Playwright suites.
