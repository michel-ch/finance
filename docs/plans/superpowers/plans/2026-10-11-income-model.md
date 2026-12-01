# Income model: gross, net, taxes, and what actually lands

Date: 2026-10-11. Status: done (phases 1-4; the mobile route falls back to the desktop Income page like Insights does).

## Why

Today the app knows one income number: whatever positive rows land in the ledger
(or a recurring `in` rule). For the goal (hit a savings rate every month) that is
the right denominator, but it leaves three questions the user keeps asking
elsewhere: how much do I earn before tax, where does the gap go, and is this
month's payslip normal. The LCL import made it concrete: the salary line from
ELECTRICITE DE FRANCE varies month to month (1,442 in Dec 2023, 1,681 in Jul 2024,
1,542 in Jul 2026) and nothing explains why.

## Decisions (assumed, say if wrong)

- **The savings rate stays on net-received income.** Gross and pre-tax figures are
  context on top of the ledger, never a second denominator. One scoreboard.
- **French payslip vocabulary** is the model: brut, cotisations salariales, net
  imposable, prélèvement à la source (PAS), net à payer. Other countries map onto
  the same five fields with different labels.
- **Payslips are entered or imported, not estimated.** No tax simulator in v1.
- **Offline, no network.** Payslip PDFs are parsed in the browser with the pdf.js
  path the import page already has.

## Data model

New table `payslips` (16th table), one row per pay period:

```js
{
  id, employer, periodYm: '2026-09', paidOn: '2026-09-29', currency: 'EUR',
  gross: 2410.00,            // brut
  employeeContrib: 540.12,   // cotisations salariales
  netTaxable: 1930.40,       // net imposable
  tax: 118.02,               // prélèvement à la source
  netPaid: 1812.38,          // net à payer, what the bank sees
  employerContrib: 1020.33,  // cotisations patronales (optional)
  hours: 151.67, bonuses: [{label, amount}], deductions: [{label, amount}],  // optional detail
  transactionId: 't_lcl_01234' | null,   // the ledger row it matched
  source: 'manual' | 'pdf', createdAt,
}
```

Profile gains `incomeProfile`: `{ employer, payday, grossMonthly, netMonthly,
taxRate }` as the "usual" figures, refreshed from the last three payslips.

Recurring income rule (already exists, `direction: 'in'`) stays the forecast
input; its amount is kept in step with `incomeProfile.netMonthly`.

## Where it shows

1. **Income screen** (new, desktop + mobile route `income`): the five-field waterfall
   for the latest payslip (brut -> cotisations -> net imposable -> PAS -> net
   payé), a 12-month table, and a "this payslip vs your usual" line in the
   Insights voice ("Net is 91 € under your usual. Cotisations rose, gross did not.").
2. **Home card**: the allowance line gains "net of a 2,410 € gross" when a payslip
   exists; nothing else changes.
3. **Insights**: a yearly block, "You earned 28,920 € gross, kept 21,748 € net, saved
   4,120 € of it (19%)". Taxes and contributions shown as what they are, not as spend.
4. **Transactions**: a salary row that matches a payslip gets a small "payslip"
   marker and a link to it.
5. **Onboarding step 3**: optional "gross" next to the monthly income field; writes
   `incomeProfile` and nothing else.

## Matching payslips to the ledger

`FCInsights.matchPayslip(payslip, txs)`: income-category credit, same amount
(+/- 1 €), paid date within 5 days of a positive row; else the closest positive row
from the employer's stem. Unmatched payslips are listed as "not seen in the bank
yet". A matched row's `incomeSource` in the plan becomes `'payslip'`.

## Payslip PDF import

Extend the import page with a third source type. `FCAnnotate.parsePayslipLines`
looks for the five labelled amounts (regexes per label family: `SALAIRE BRUT`,
`TOTAL COTISATIONS`, `NET IMPOSABLE`, `IMPOT SUR LE REVENU PRELEVE A LA SOURCE`,
`NET A PAYER`) and the period. Unrecognised layouts fall back to a five-field form
prefilled with whatever was found. Fixture: a synthetic French bulletin generated
like `tests/e2e/fixtures/statement.pdf`.

## Phases

1. Table + `incomeProfile` + unit-tested matcher and parser (`node:vm`).
2. Income screen (desktop first), manual entry form, Transactions marker.
3. PDF import path and the Insights yearly block.
4. Mobile route, onboarding field, docs, demo mirror.

## Out of scope for now

Tax simulation, multiple employers per month beyond a list, pension projections,
and anything that needs external rates. If employer contributions are entered, the
"total employer cost" line is shown, but nothing is computed from it.

## Open questions for the user

- Is the EDF line a salary or a pension or allowance? The matcher's employer stem
  will be set from the answer.
- Should the PEA cash account's dividends and "REMBT BOURSE" credits count as
  income on the Income screen? Today they are flagged as transfers.
