# Architecture Fluxes (master list)

This file is the single source of truth for Finch's architecture "flux" diagrams.
Every diagram under `docs/diagrams/` is a filtered view of the tables below. The
component ids and the `F#` flux ids are stable and identical across every view --
never renumber per diagram.

Finch is an **offline, local-only** static React app: HTML pages plus screens
compiled offline from JSX, with all state in `localStorage`. There is **no backend,
no network, and no external integration**. There is therefore **no network
flux** in this model -- this is deliberate, not an omission.

## Perimeters

| id | Perimeter | What lives here |
|----|-----------|-----------------|
| P1 | Browser Runtime | HTML pages, boot scripts, the React shell + screens + modals |
| P2 | App Logic | `window.FCStore` engine (FX, forecast, recompute, recurring), `window.FCAuth`, mock seed |
| P3 | Local Storage | `localStorage` tables (auth keys + the 14 per-profile data tables) |
| -- | External / Network | None. Fully offline. No flux crosses this boundary. |

## Components

| id | Name | Perimeter |
|----|------|-----------|
| user | User | Browser Runtime |
| dpages | Desktop HTML pages | Browser Runtime |
| mpages | Mobile HTML pages | Browser Runtime |
| login | login.html | Browser Runtime |
| signup | signup.html | Browser Runtime |
| pin | pin.html | Browser Runtime |
| dpage | desktop/page.js (boot + router) | Browser Runtime |
| mpage | mobile/page.js (boot) | Browser Runtime |
| shell | DesktopShell / MobileTabs | Browser Runtime |
| screens | React screens on window.FC | Browser Runtime |
| modals | Add / CRUD / Holding / BulkDelete modals | Browser Runtime |
| auth | window.FCAuth | App Logic |
| store | window.FCStore | App Logic |
| engine_fx | getFxRate | App Logic |
| engine_forecast | buildForecast | App Logic |
| engine_recompute | recompute | App Logic |
| engine_recurring | tickRecurring | App Logic |
| data | window.FCData (mock seed) | App Logic |
| market | window.FCMarket (dated, sourced market constants) | App Logic |
| insights | window.FCInsights (retrospective + nudge helpers) | App Logic |
| rentbuy | window.FCRentBuy (rent-vs-buy simulation) | App Logic |
| ls_auth | fc.profiles / session / pinLocked keys | Local Storage |
| ls_data | fc.data.{profileId}.{table} (16 tables) | Local Storage |
| none | No network / fully offline (offline version; the online version's `/api` fluxes live in `docs/plans/server-plan.md`) | External |

## Fluxes (F1..F24)

Solid edges = runtime / auth (the request and authentication path). Dotted edges
= data / ops (persistence, money engine, import/export). Categories: `runtime`,
`auth`, `data`.

| F# | Name | Category | Trigger | Source -> ... -> Target | Mechanism | Evidence |
|----|------|----------|---------|-------------------------|-----------|----------|
| F1 | Page load + session guard | runtime | Page open | user -> dpage/mpage -> auth.requireSession (redirect login/pin if needed) | requireSession gate | dpage:14-15, mpage:14-15 |
| F2 | Signup | auth | Submit signup form | signup -> auth.signup -> ls_auth -> login -> home | SHA-256 password hash | auth.js:62-94 |
| F3 | Login | auth | Submit login form | login -> auth.login -> ls_auth(session) -> first route | verify hash, write session | auth.js:97-118 |
| F4 | PIN set / verify | auth | Settings PIN action | settings -> auth.setPin/verifyPin -> ls_auth | PIN hash store/verify | auth.js:147-173 |
| F5 | PIN unlock gate | auth | App locked, PIN entered | pin -> auth.verifyPin -> setPinLocked(false) -> home/onboarding | unlock + clear lock flag | pin.html:47-82 |
| F6 | Idle auto-lock | runtime | Idle timer / tab hidden | timer/visibility -> auth.setPinLocked(true) -> pin.html | set lock flag, redirect | dpage:96-129 |
| F7 | Seed-if-empty | data | First boot | dpage -> store.seedIfEmpty -> ls_data(categories) | seed default categories | store.js:286-291 |
| F8 | Seed FX | data | First boot | dpage -> store.seedFxIfEmpty -> ls_data(fxCache) | seed FX cache | store.js:359-369 |
| F9 | Tick recurring on boot | data | Boot | dpage -> tickRecurring -> ls_data(recurring) | post due recurring rules | store.js:488-513 |
| F10 | Build live snapshot | data | Boot / after save | dpage -> buildLiveData -> store.list(tables) + engine_forecast + engine_fx -> screens | assemble view model | dpage:30-79 |
| F11 | Screen render | runtime | After snapshot | dpage -> window.FC[screenMap] -> shell + screen mounts with data prop | React mount | dpage:176-184 |
| F12 | Add / edit transaction | data | Save tx modal | modals -> store.create/update('transactions') -> engine_recompute -> ls_data -> fc:tx-saved -> refresh | write + recompute + event | add-transaction.jsx; store.js:148-259 |
| F13 | CRUD entity save | data | Save entity modal | modals -> store.create/update -> engine_recompute -> ls_data -> fc:*-saved -> refresh | account/card/goal/budget/recurring/holding | crud-modals.jsx, holding-form.jsx |
| F14 | Bulk delete tx | data | Bulk delete action | screens -> store.remove(many) -> engine_recompute -> ls_data | mass remove + recompute | bulk-delete-tx.jsx |
| F15 | Forecast build | data | Snapshot build | engine_forecast (uses recurring direction + engine_fx) -> projection/events | projection math | store.js:410-480 |
| F16 | FX conversion | data | Forecast / snapshot | engine_forecast/buildLiveData -> engine_fx -> ls_data(fxCache) | rate lookup + cache | store.js:377-396 |
| F17 | Import CSV | data | Import screen confirm | screens -> parse -> staging -> store.create('transactions') -> fc:tx-saved | parse + bulk create | import-flow.jsx |
| F18 | Export snapshot | data | Settings export | settings -> store.snapshot -> JSON download | serialize all tables | store.js:262-269 |
| F19 | Restore backup | data | Settings restore | settings -> store.restore -> ls_data(all) -> engine_recompute | replace all + recompute | store.js:271-279 |
| F20 | Cross-page nav | runtime | Nav click | shell.onNav -> location.href id+'.html' | full page navigation | dpage:24-28 |
| F21 | Settings change | runtime | Settings edit | settings -> auth.updateProfile -> ls_auth | base currency / density / theme / accent / idle / privacy | settings-screen.jsx, dpage:193-203 |
| F22 | Insights retrospective | data | Insights screen render | screens -> insights.buildInsights -> store.list(transactions/categories/budgets/goals) + engine_fx -> retrospective view model | normalize rows, baseline vs current month, compound the leak | insights.js:123-330 |
| F23 | Screen nudge | data | Any money screen render | screens -> FC.ScreenNudge -> insights.nudge(screenId) -> one message, or null | picks the most actionable fact; returns null rather than guess | atoms.jsx:339; insights.js:602-780 |
| F27 | Commodity prefill | data | Holding form ticker change | holding-form -> FCMarket.commodity(ticker) -> price/currency/name prefilled into empty fields; `priceAsOf` stamped on save | never overwrites a typed value | holding-form.jsx; market.js |
| F28 | Live chart (opt-in) | external | Investments render with profile.liveCharts | LiveChartCard -> inject s3.tradingview.com/tv.js -> TradingView.widget(symbol) | the only network edge; renders nothing when the flag is off | secondary-screens.jsx |
| F29 | Annotation memory | data | Import staging build; commit with "Remember" ticked | buildStaging -> FCAnnotate.applyRules(rows, importRules) -> labelled rows; commit -> FCAnnotate.ruleFromRow -> FCStore.create/update('importRules'); hits bumped on rules that fired | rule beats history suggestion, never an explicit CSV category; Forget on the source step removes the rule | annotate.js; import-flow.jsx |
| F30 | PDF statement | data | PDF dropped on Import | FileReader(ArrayBuffer) -> pdfjsLib.getDocument -> getTextContent per page -> FCAnnotate.linesFromTextItems -> parseStatementLines -> 3-column table -> confirmMapping(date, description, amount) -> review (F29 applies) | text PDFs only; pdf.js UMD from unpkg on import.html, same class of load as React | import-flow.jsx (extractPdfRows, handlePdf); annotate.js |
| F31 | Cap it | data | Home card button when behind and the prescription is fixable | SavingsPlanCard.capIt -> FCStore.create/update('budgets', {categoryId, month, amount: cap}) -> fc:budget-saved | one click from prescription to budget; source: 'savings-plan' | atoms.jsx |
| F32 | Month close | data | Home render and bell, days 1-5 of a month | insights.savingsPlan.lastMonth {ym, rate, saved, hit} -> card lead line + buildNotifications item (behind-pace item on other days) | silent when on pace mid-month | insights.js; atoms.jsx; desktop-shell.jsx |
| F34 | Payslip entry | data | Income page form save | PayslipForm -> FCPayroll.complete -> FCStore.create/update('payslips') -> FCAuth.updateProfile({incomeProfile}) -> fc:payslip-saved | five fields, the rest derived; the usual is the median of the last three | income-screen.jsx; payroll.js |
| F35 | Payslip PDF | data | PDF dropped on Import that reads as a bulletin de paie | pdf.js text -> FCAnnotate.linesFromTextItems -> FCPayroll.parsePayslip -> FCStore.create('payslips') (duplicate by period+net refused) -> fc:payslip-saved | never enters import staging | import-flow.jsx (tryPayslip); payroll.js |
| F36 | Payslip in context | data | Income, Transactions, Insights, Home render | FCPayroll.match(payslip, txs) -> "seen" / marker; FCPayroll.year -> Insights "What you earned"; profile.incomeProfile.grossMonthly -> Home allowance line | the savings rate is unchanged by any of it | income-screen.jsx; transactions-screen.jsx; insights-screen.jsx; atoms.jsx |
| F33 | Income at onboarding | data | Onboarding step 3 income + payday, written at Finish | FCStore.create('recurring', {direction: 'in', freq: 'monthly', nextDate: next payday, accountId}) | optional; makes savingsPlan.incomeSource 'rules' from day one | onboarding-flow.jsx |
| F38 | Import matches an existing row | data | Import staging build, then commit | buildStaging keys the ledger on date+amount (not wording) -> row.duplicate + row.matchedTxId, selected by default -> commit: FCStore.update(matchedTxId, {description, merchant, descriptionOriginal}) and no create | a transaction added by hand ahead of the statement keeps its amount, category, account and date and takes the bank's title; untick or Exclude to leave it alone | import-flow.jsx |
| F39 | Visual style | ui | Boot (`loadOpts`) and Settings -> Appearance -> Style | `profile.style` -> `document.documentElement.dataset.style` (glass when absent) -> `tokens.css` resolves the palette by `data-style` x `data-theme` x `data-accent`; the Style chip writes `FCAuth.updateProfile({style})` | components never read the style; they use the same token names under every style | desktop/page.js; mobile/page.js; settings-screen.jsx; tokens.css |
| F40 | Delete from the Edit sheet | data | Edit Transaction modal footer, Delete (edit only) | confirm -> `FCStore.remove(editId)`; a `transferPairId` removes the paired leg first -> `fc:tx-saved` | never offered on a new transaction | add-transaction.jsx |
| F37 | Apply to similar transactions | data | Edit Transaction modal, category changed on a row with a merchant stem shared by others | FCAnnotate.similarTransactions(descriptionOriginal, ledger, excludeId, categoryId) -> live count -> checkbox -> on save, FCStore.update per match (categoryId/category/cat_icon only) | never touches amount, date, account or tags of a matched row; never on a brand-new transaction | add-transaction.jsx; annotate.js |
| F26 | Savings plan | data | Home render; Settings/onboarding write `profile.savingsTarget` | FC.SavingsPlanCard -> insights.savingsPlan(target, bills) -> status + prescription + streak | allowance = income x (1 - target); pace by day; fixed categories (housing regex, recurring rules) never prescribed | atoms.jsx (SavingsPlanCard); insights.js (savingsPlan) |
| F25 | Market assumptions | data | Page load | market.js -> window.FCMarket -> insights.PROJECTION_RATE + rentbuy.PRESETS defaults, and the provenance card on the Rent vs. buy screen | no I/O; `observed` series are displayed as a contrast, never compounded | market.js:1-110; rentbuy.js:73-98; insights.js:26-32 |
| F24 | Rent-vs-buy simulation | data | Rent vs. buy screen input change | rentbuy screen -> rentbuy.simulate -> yearly trajectories + verdict | pure monthly-step model, no storage read | rentbuy.js:106-238 |

## Which fluxes appear in each view

| View (file) | Fluxes shown |
|-------------|--------------|
| Context (architecture-context.mmd) | F1, F10, F12/F13 (as "CRUD"), F19 |
| Runtime + Auth (architecture-runtime.mmd) | F1, F2, F3, F4, F5, F6, F10, F11, F12, F13, F14, F20, F21 |
| Data / Storage (architecture-data.mmd) | F7, F8, F9, F10, F12, F13, F15, F16, F17, F18, F19 |

## Glossary

- **FX** -- foreign-exchange conversion. Balances in non-base currencies are
  converted to the base currency using cached rates (`fxCache`).
- **OIDC** -- not applicable. The offline Finch has no identity provider and no network auth (the online version uses its own email + password accounts, cookie sessions, no third-party provider);
  authentication is a local SHA-256 password hash plus an optional PIN.
- **PIN** -- short numeric code that re-locks the app on idle and gates re-entry
  without a full logout.
- **recompute** -- `FCStore.recompute`, which re-derives cached/aggregate fields
  (account balances, totals) after any data mutation.
- **forecast** -- `buildForecast`, a forward projection of balances over time
  built from current data plus due recurring rules, FX-normalized.
- **recurring direction** -- the sign of a recurring rule (income vs expense /
  inflow vs outflow) that the forecast applies when projecting each occurrence.
- **base currency** -- the profile's reporting currency; every amount is shown
  converted to it via FX.
- **fxCache** -- `localStorage` table of exchange rates used by the FX engine so
  conversion stays offline and deterministic.
- **transfer pair** -- a transfer is stored as two linked transaction rows (out
  of one account, into another) so both accounts reconcile.

## Diagram sync status

F22-F36 and the `market` / `insights` / `rentbuy` / `annotate` / `payroll` components are **in this master list but not yet
in the rendered diagrams** under `docs/diagrams/`. The `.mmd`, `.drawio` and `.svg` forms
still show the F1-F21 model. Regenerate all three together when updating them - a partial
update is worse than a stale one, because the three forms are supposed to agree.

## Offline note

Finch never makes a network request at runtime. All authentication, money math,
and persistence happen in the browser against `localStorage`. The "External /
Network" perimeter exists only to make that boundary explicit -- no flux ever
crosses it.
