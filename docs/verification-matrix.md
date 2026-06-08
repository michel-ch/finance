# Verification matrix

Use this matrix to choose the smallest meaningful check after a change.

## Server prerequisites

- Production app: `http://127.0.0.1:8765`
- Demo app: `http://127.0.0.1:8766`
- Start production from repo root with `rtk .\start.bat`, or run
  `rtk py -3 serve.py 8765` from `C:/Users/mtx/Desktop/Finance/webapp` if
  you only need the static server.
- Some demo tests hit the sibling `C:/Users/mtx/Desktop/Finance-demo`; it may be
  stale relative to this checkout.

## Commands

Run npm scripts from `C:/Users/mtx/Desktop/Finance/tests`.

| Change type | Command |
|---|---|
| Auth, signup, login, PIN, onboarding | `rtk npm run test:qa-auth` |
| Auth navigation, sidebar, privacy, logout | `rtk npm run test:auth-nav` |
| Store seed, restore, recompute | `rtk npx playwright test -c seed.config.mjs` |
| Production empty state | `rtk npx playwright test -c empty.config.mjs` |
| Manual CRUD and modal flows | `rtk npm run test:crud` |
| Forecast, goals, budgets, recurring, simulator | `rtk npx playwright test -c qa-pages-2.config.mjs` |
| Import, investments, net worth | `rtk npx playwright test -c qa-pages-3.config.mjs` |
| Desktop/mobile render smoke and screenshots | `rtk npm run test:visual` |
| Width and mobile overflow | `rtk npm run test:width` |
| Settings | `rtk npm run test:qa-settings` |
| Default Playwright config | `rtk npm test` |

## When not to run Playwright

Documentation-only changes do not need runtime verification. Use link and path
checks instead:

```powershell
rtk rg "codex-map|context-scopes|codex-workflows|verification-matrix" docs/README.md
rtk rg "webapp/|tests/|docs/" docs/codex-map.md docs/context-scopes.md docs/codex-workflows.md docs/verification-matrix.md
```

Check that routing docs stay compact:

```powershell
rtk powershell -NoProfile -Command '$files="docs/codex-map.md","docs/context-scopes.md","docs/codex-workflows.md","docs/verification-matrix.md"; foreach ($f in $files) { $n=(Get-Content $f | Measure-Object -Line).Lines; "$f $n" }'
```

## Interpreting failures

- `ERR_CONNECTION_REFUSED` means the app server is down; restart it and rerun.
- A demo failure may be caused by stale `Finance-demo`; verify the sibling copy
  before editing this checkout.
- A screenshot diff or changed PNG is not proof of a logic bug. Inspect the page
  and assertions before changing source.
