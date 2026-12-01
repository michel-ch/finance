# Design principles (proposal, 2026-11-08)

Status: **proposed, not applied.** Four decisions at the end are open.

The first design pass (`docs/components.md` "Design system") fixed the mechanics:
contrast, scale, radii, states. It did not fix what makes a screen read as generated:
copy that could sit in any app, everything boxed at the same weight, decoration where
content should be, and figures shown without saying what they mean. Each rule below
says what to do, why, and how a test can catch a breach. A rule nobody can check
erodes with the next feature, so section 3 turns them into a spec.

## 0. General rules (any product)

The app-independent list. Section 1 applies it to Finch.

**Foundation**
1. Use a design system: one token set for colour, type, spacing, radius, elevation and motion. No one-off values.
2. Design from the content, not a style. Every screen should only make sense with its own data; if the layout would fit any app, redo it.
3. Show the actual product: real screens and real data, never illustrations or placeholder shapes standing in for them.
4. Pick the typeface for a reason, and avoid this year's defaults (Inter, Geist, Fraunces, Space Grotesk, Instrument Serif). A work tool can be all sans with strong weight contrast.
5. Use one accent colour, reserved for the primary action and the current selection.
6. Fit the density to the task. Repeated, high-volume decisions need fast scanning: less padding, more signal, and the key facts readable in about a second.

**Hierarchy and layout**
7. Enlarge the main feature: each screen has one subject, and it is visibly the biggest thing.
8. Emphasize the CTA: one primary action per region; everything else recedes.
9. Group with spacing before reaching for borders, boxes or dividers.
10. Don't box everything. No card inside a card; a card is a unit you act on.
11. Avoid rows of identical tiles unless they are a true like-for-like comparison.
12. Limit each screen to three or four type sizes; let weight and colour carry the rest.
13. Align by eye, not pixels: optical centring for icons, play glyphs, numerals and round shapes.

**Copy**
14. No landing page inside a tool. No heroes, taglines or selling copy after sign-up.
15. Make headlines specific: a number, a name or a state, not a category ("€312 left for 23 days", not "Budgets").
16. Write in the user's words: their domain terms, their own labels and their category names. No slogans.
17. Drop redundant labels: if the value or the context already says it, the label goes.
18. Cut filler: greetings, encouragement, "Welcome back", "Let's get started".
19. Ban empty vocabulary: unlock, seamless, effortless, supercharge, powerful, smart, journey, at a glance.
20. Use sentence case, no exclamation marks, and few em dashes.
21. Error messages say what happened and what to do next, in that order.
22. Empty states name the next step and offer the action that takes it.

**Type and numbers**
23. Unitalicize random words; emphasis comes from weight or position, not slant.
24. Use mono only where needed: code, IDs, raw machine text, file names.
25. Use tabular nums wherever figures are compared or stacked.
26. Wrap headlines properly: balanced lines, no orphans, no mid-phrase breaks.
27. Format numbers for the reader: the user's locale, the right precision for the job, units always shown.
28. Give every number context: a period, a comparison or a target. A bare figure means nothing.
29. Improve text contrast: 4.5:1 for body text, 3:1 for large text and UI edges, in every theme.

**Shape and detail**
30. Vary corner radius by role: small for controls, medium for cards, none for tables. Not one big radius everywhere.
31. Inner radius = outer radius minus the padding between them.
32. Keep icons consistent: one set, one stroke weight, a fixed size scale.
33. Delete filler badges. A badge marks an exception, not every row.
34. Remove embellishments. Each decoration must do a job (state, feedback or hierarchy); grain, glows, idle animation and tilted mockups don't.
35. Shadows mean elevation: two levels at most, used consistently.
36. Design dark mode as its own palette, not an inversion of light.

**Data display**
37. Charts carry data, not ink. Label lines directly instead of using a legend; no gradient fills, 3D or gridline clutter; annotate the point that matters.
38. Use colour for meaning only, and never colour alone: pair it with text, an icon or position.
39. Put tabular data in tables, with numbers right-aligned and units in the header.
40. Show state, not chrome: what's decided, what's left, what changed, what's unsaved.

**Feedback and states**
41. Add loading states: skeletons in the final layout, progress for anything longer than a second.
42. Animate useful feedback only: a change of state, 120-250 ms, never idle motion. Respect reduced motion.
43. Confirm every action where it happened: the changed value, a short toast, the new row.
44. Prevent double submits: busy and disabled while working.
45. Prefer undo to "Are you sure?"; confirm only what cannot be undone.
46. Disabled controls say why they are disabled.

**Interaction**
47. Make it keyboard-first, and visibly so: show the shortcuts once and well.
48. Design the focus states rather than leaving them to the browser.
49. Use hit targets of at least 24px with a mouse and 44px on touch.
50. Never hide a primary function behind hover.

**Identity and checks**
51. Add one memorable signature that comes from the domain, not from a trend.
52. Test at the extremes: empty, one item, thousands of items, long names, huge numbers, slow network.
53. Run the squint test (does the main thing still win?) and the one-second test (is the key fact readable?).
54. Make every rule checkable, and enforce what can be measured with a test.

## 1. Applied to Finch

### Copy

1. **No greeting, no filler.** Home opens with the date and the one number that
   matters today, not "Good evening, Alex" (`home-screen.jsx:28`,
   `mobile-screens.jsx:125`).
2. **Every headline holds a number or a proper noun.** "Budgets" is a nav label;
   "€312 left for 23 days" is a headline. Section titles name the thing, not the genre
   ("Groceries is €140 over", not "Spending insights").
3. **Banned words in visible text:** unlock, seamless, effortless(ly), supercharge,
   at a glance, journey, all-in-one, smart, powerful, insights (as a title),
   "Let's", "Oops". (One hit today: `transactions-screen.jsx:443`.)
4. **At most one em dash per screen.** There are ~110 `—` / `—` across 19 JSX
   files. Prefer a full stop or a colon.
5. **Sentence case, no exclamation marks, no emoji in copy.** Numbers come before
   adjectives: "€214 over on groceries", never "Great job!".
6. **Empty states name the user's own next step**: "Import your bank statement (CSV
   or PDF)", not "Nothing here yet".

### Hierarchy and layout

7. **Not everything is a card.** No `.fc-card` inside a `.fc-card`. A list of five rows
   sits on the page with spacing; a card is for a thing you can act on as a unit.
   (95 `fc-card` uses today.)
8. **One dominant region per screen.** No row of 3-4 identical tiles (icon + label +
   number) unless it is a true like-for-like comparison. Default layout: one wide
   column carrying the screen's subject, one narrow supporting column.
9. **Three type sizes per screen, at most.** Hero or h1, body, caption. Weight and
   colour carry the rest.
10. **Eyebrow budget: one per card, none on list rows.** Small uppercase tracked labels
    everywhere are themselves a tell; the first pass added 81 `.fc-eyebrow`. Most
    become sentence-case captions in `--text-secondary`.
11. **No icon in a tinted circle beside a heading.** Icons belong to navigation,
    actions and empty states. No `sparkles` icon outside a feature that is literally
    generated (three uses today: forecast, mobile, import).

### Numbers (the craft signal in a finance app)

12. **Overview figures drop decimals**: €12,430, not €12,430.00. Ledgers, payslips and
    anything reconciled keep cents.
13. **The digits carry the weight.** The currency sign and decimals sit lighter or one
    step smaller than the integer part in hero and display sizes.
14. **Colour means "act on this".** Negatives, overruns and alerts get an ink colour;
    income and balances stay neutral. A screen with green on every positive number has
    no signal left.
15. **Every figure carries its comparison**: "€1,840 · €210 less than October". A
    delta without history is never drawn (already true after pass one).
16. **Charts:**
    - no gradient fill under lines
    - a balance is a stepped line (it changes on dates, it does not glide)
    - a direct label at the line end replaces the legend
    - a baseline only, no gridlines
    - the lowest point is annotated on the chart
    - no sparkline under 6 real points

### Decoration and motion

17. **No blur, glow, gradient text or gradient frames.** Glass's backdrop blur and
    gradient frame are the strongest "AI dashboard" signal left (see decision 1).
18. **Motion marks a change of state only**: a save, a value change, a panel opening.
    120-200 ms. No hover lift, no staggered entrances, no bounce.
19. **A real mark or none.** The sidebar's placeholder glyph is replaced by a
    wordmark set in the UI font.

### Real content

20. **The demo seed looks like a real French ledger**: real merchant shapes
    (`CB CARREFOUR MARKET 12/09`, `PRLV SEPA EDF`), irregular amounts (€47.83, not
    €50), a rent that lands on the 5th, one forgotten subscription. No round numbers,
    no "Lorem", no "Acme".
21. **No "coming soon"**, no disabled placeholder features.

## 2. Where the app stands (2026-11-08)

| Signal | Count / place |
|---|---|
| Greeting on Home | `home-screen.jsx:28`, `mobile-screens.jsx:125` |
| Em dashes in JSX | ~110 across 19 files |
| `.fc-eyebrow` uses | 81 |
| `.fc-card` uses | 95 |
| `sparkles` icon | `forecast-screen.jsx:93`, `mobile-screens.jsx:425`, `import-flow.jsx:1002` |
| Inline `textTransform: 'uppercase'` left | 8, mostly `extra-screens.jsx` |
| Banned words | `transactions-screen.jsx:443` ("at a glance") |
| Money format | `1,234.56 €` (US grouping, euro suffix) everywhere |
| Typefaces on the avoid list (rule 4) | Glass and Mono use Geist; Vault uses Space Grotesk (`tokens.css`) |
| One radius everywhere (rule 30) | tables and list rows inherit card radii |

## 3. Enforcement: `tests/e2e/ui-slop.spec.mjs`

One Playwright project that loads every desktop and mobile page on the demo seed and
fails on any of these, reporting page and element:

| Check | Rule |
|---|---|
| A `.fc-card` with a `.fc-card` ancestor | 7 |
| Visible text matching the banned-word list | 3 |
| More than one `—` in visible text per page | 4 |
| `!` at the end of visible text | 5 |
| Emoji outside elements marked `data-user-content` (category icons) | 5 |
| More than one `.fc-btn-primary` inside one `main > section` / card | (primary rule) |
| Computed `font-style: italic` on any visible element | pass one |
| Distinct computed font sizes on a page above 5 | 9 |
| More than one `.fc-eyebrow` inside one card | 10 |
| `background-image` gradient or `backdrop-filter` outside `tokens.css` frames | 17 |
| `svg` icon width outside 12/14/16/20/24 | pass one |
| Text "coming soon" | 21 |
| Hero/display money with `.00` | 12 |

This keeps the repo's rule of no linter: it is a test over the rendered page.
Category emoji need one attribute (`data-user-content`) on the element that renders
them, which also documents why they are allowed.

## 4. Rollout

1. Settle the four decisions below.
2. Write `ui-slop.spec.mjs` red against today's build; the failures are the work list.
3. One agent round, same ownership split as pass one (home+shell, ledger, planning,
   mobile, flows), each turning its pages green without weakening a check.
4. Demo seed rewrite (rule 20) as its own change, so seed tests move once.
5. Mirror, full matrix, refresh visual baselines (they will all change).

## 5. Open decisions

1. **Default style.** Keep Glass as the default but flat (no blur, no gradient
   frame), or make Vault or Mono the default.
2. **Money format.** Keep `1,234.56 €`, or follow the profile's locale
   (`fr-FR`: `1 234,56 €`).
3. **Home greeting.** Remove it, or keep a short date line only.
4. **Timing.** This as a second pass after pass one is verified (recommended), or
   folded in now.
5. **Typefaces.** Geist and Space Grotesk are both on rule 4's avoid list. Replace
   them (fonts are self-hosted, so a swap is `webapp/fonts/` + `fonts.css`), or keep
   them and accept the rule's exception.
