# Finch documentation

Finch is a local-first personal finance cockpit. Multi-account, multi-currency,
with a forecasting engine and a privacy-blur toggle. The checked-in developer
reference lives in `docs/`; the running implementation lives in `webapp/`, and
design mockups live in `docs/design/export_UI/`.

This folder is the developer reference. Start with `getting-started.md`, then
jump to whichever topic you need.

## For Codex / AI agents

If the `codex-docs-router` skill is available, use it before changing these
agent-routing docs.

Read [`codex-map.md`](codex-map.md) before scanning source. It points agents to
the smallest useful doc/source/test set for a task and lists paths that should
not be opened unless explicitly needed.

| File | Use it for |
|---|---|
| [`codex-map.md`](codex-map.md) | First-read repo map and context exclusions |
| [`context-scopes.md`](context-scopes.md) | Task-to-files routing table |
| [`codex-workflows.md`](codex-workflows.md) | Finch-specific agent workflow rules |
| [`verification-matrix.md`](verification-matrix.md) | Focused verification commands |

The rest of this index is the deeper human/developer reference.

## Two builds

Finch ships in two parallel builds that share the same source tree:

- **Production** - `C:\Users\mtx\desktop\Finance\` on port `8765`. New profiles
  start empty (just the 12 default categories). The app is for the user's real
  data.
- **Demo** - `C:\Users\mtx\desktop\Finance-demo\` on port `8766`. New profiles
  auto-seed the design mock data (5 accounts, 13 transactions, goals, budgets,
  recurring rules, holdings) so the UI looks alive immediately. Visually
  distinguished by a "DEMO" chip in the sidebar.

See [`demo-vs-production.md`](demo-vs-production.md) for the full contrast.

## Index

| File | What's in it |
|---|---|
| [`getting-started.md`](getting-started.md) | Run the app, system requirements, first-launch flow |
| [`demo-vs-production.md`](demo-vs-production.md) | Difference between the two builds and how to maintain both |
| [`architecture.md`](architecture.md) | Directory layout, runtime composition, how the pages boot |
| [`auth.md`](auth.md) | Profiles, login / signup / PIN, session lifecycle, settings persistence |
| [`data-model.md`](data-model.md) | The schema in `store.js`, seed behavior, and persistence rules |
| [`components.md`](components.md) | Atoms, screens, modals including the bulk-delete modal, how to use them, and what they expect |
| [`plans/design-principles.md`](plans/design-principles.md) | The 54 general design rules, how they apply to Finch, the planned `ui-slop` spec and the open decisions (proposal) |
| [`audits/fly-audit-plan.md`](audits/fly-audit-plan.md) | Security audit plan for the Fly.io deployment: image, secrets, edge, client address, per-user isolation, database |
| [`audits/fly-audit-2026-11-11.md`](audits/fly-audit-2026-11-11.md) | First run of that plan: local results, findings fixed, and the live checks still to do |
| [`adding-a-page.md`](adding-a-page.md) | Step-by-step recipe for landing a new desktop or mobile page |
| [`testing.md`](testing.md) | The Playwright suites, how to run them, and what they cover |
| [`codex-map.md`](codex-map.md) | First-read map for Codex and agentic workers |
| [`context-scopes.md`](context-scopes.md) | Minimal doc/source/test scope by task type |
| [`codex-workflows.md`](codex-workflows.md) | Repo-specific working rules for agents |
| [`verification-matrix.md`](verification-matrix.md) | Focused verification command matrix |
| [`plans/roadmap.md`](plans/roadmap.md) | What ships in v1, what's deferred, open questions |

For a visual tour, see [`design/screenshots/README.md`](design/screenshots/README.md) for
full-page captures of every desktop and mobile page in the app.

## One-paragraph summary

The app loads in any modern browser. Nothing is built at run time: pages are plain
HTML that pull React from a CDN and load the screens compiled offline from
`webapp/components/` and `webapp/desktop/*.jsx` into `webapp/build/`
(`npm run build:jsx` in `tests/`). Persistence is `localStorage`
only, namespaced per profile. The schema is multi-user-ready (every row has
`profileId` + `householdId`) but the v1 UX is single-profile; there is no
profile picker. Run `start.bat` from the project root and you'll land on the
signup screen on first launch, then the dashboard from then on.

## When in doubt

- Product contradiction -> treat `docs/` plus the current `webapp/` behavior as
  the source of truth. If docs disagree with shipped behavior, update the stale
  doc or open a tracked implementation gap.
- Visual contradiction -> `docs/design/export_UI/` shows the intended look. Implementation
  matches it closely; differences are noted in `plans/roadmap.md`.
- Anything else -> `architecture.md` is the map.
