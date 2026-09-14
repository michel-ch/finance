// Rent vs. buy simulation engine — window.FCRentBuy.
//
// Pure math. No localStorage, no React, no DOM. Kept out of store.js because
// store.js is loaded by every page and this is needed by two screens.
//
// Implements the monthly-time-step model: amortize, appreciate, compare the
// owner's monthly cost against rent, invest the difference, snapshot yearly.
// A `france` preset adds the real 2026 French fee and tax lines (frais de
// notaire, ADI, taxe fonciere, copro, wrapper tax on the renter's gains).
//
// Three deliberate deviations from the source spec's reference implementation,
// each marked DEVIATION below.

(function () {
  'use strict';

  // Verdict band. The spec hardcodes +/-5000 currency units, which was chosen
  // against a 350k price; at a 90k price that band is a 6% swing reported as
  // "roughly even". We floor at the spec value and scale above it.
  // Set evenBandPct to 0 for the literal spec rule.
  var EVEN_BAND_ABS = 5000;
  var EVEN_BAND_PCT = 0.02;

  var DIAGNOSTICS_FLAT = 500;   // Annex A.3, seller-side, EUR
  var OWNER_MRH_MONTHLY = 25;   // Annex A.2, owner home insurance
  var RENTER_MRH_MONTHLY = 18;  // Annex A.4, tenant home insurance (mandatory)
  var TAXE_FONCIERE_GROWTH = 1.03;
  var COPRO_GROWTH = 1.02;

  var FRANCE_NOT_MODELED = [
    'PTZ (zero-interest first-time-buyer loan)',
    'DMTO first-time-buyer rebates (budget 2026, department-dependent)',
    'IFI (only above 1.3M of net taxable real estate)',
    'Courtier / mortgage-broker fees (~1% of loan or ~2,000 EUR)',
    'The refundable portion of the caution (Credit Logement etc.)',
    'Mainlevee d\'hypotheque on an early sale (~0.3-0.5% of loan)',
    'Moving costs, and rental agency fees at move-in',
    'Rent-control zones (encadrement des loyers) and vacancy tax',
    'Assurance-vie annual abatement (4,600 / 9,200 EUR) and the PEA 150k cap',
  ];

  var GENERIC_NOT_MODELED = [
    'Mortgage-interest deduction, imputed-rent tax, and capital-gains tax',
    'Savings the owner could invest once owning is cheaper than renting',
    'HOA / condo fees, insurance, PMI, and refinancing',
    'Moving costs beyond the round-trip transaction percentage',
    'Rate volatility and rate resets (fixed-rate assumption)',
  ];

  /**
   * Fixed monthly annuity payment.
   * Zero-rate loans are a straight division — the annuity formula divides by 0.
   */
  function annuity(principal, monthlyRate, months) {
    if (!months) return 0;
    if (monthlyRate === 0) return principal / months;
    return principal * monthlyRate / (1 - Math.pow(1 + monthlyRate, -months));
  }

  // DEVIATION 1 (spec section 7): the spec's widget uses r_i/12, which compounds
  // to more than r_i over a year. We default to the exact-annual form the spec
  // offers as the alternative; `nominalMonthly` restores the widget behaviour.
  function monthlyToRate(annualRate, nominalMonthly) {
    if (!annualRate) return 0;
    return nominalMonthly ? annualRate / 12 : Math.pow(1 + annualRate, 1 / 12) - 1;
  }

  function num(v, fallback) {
    var n = typeof v === 'number' ? v : parseFloat(v);
    return isFinite(n) ? n : fallback;
  }

  // Market-driven defaults live in market.js (window.FCMarket) so there is a
  // single dated, sourced place to refresh them. The literal fallbacks keep
  // this engine runnable on its own - rentbuy-engine.test.mjs pins them to the
  // FCMarket values so the mirror cannot drift.
  function mkt(key, fallback) {
    var m = window.FCMarket;
    return m && m.rate ? m.rate(key, fallback) : fallback;
  }

  var PRESETS = {
    generic: {
      preset: 'generic',
      // The generic model is country-agnostic, so it anchors on the most widely
      // published series there is - the US 30-year fixed. Applied to a 25-year
      // term, which is a small approximation the slider lets you correct.
      price: 350000, downPct: 0.20, rate: mkt('mortgageUS30', 0.0676), termYears: 25,
      propertyTaxPct: 0.005, maintenancePct: 0.01, homeGrowth: 0.03,
      transactionPct: 0.10, rent0: 1200, rentGrowth: 0.025,
      investReturn: mkt('equityGlobal', 0.07), horizonYears: 10,
    },
    france: {
      preset: 'france',
      price: 350000, downPct: 0.15, rate: mkt('mortgageFR25', 0.0355), termYears: 25,
      notairePct: 0.08, agencyPct: 0.04, garantiePct: 0.012, dossierFlat: 1000,
      adiPct: 0.003, taxeFonciere: 1500, coproMonthly: 150,
      maintenancePct: 0.008, homeGrowth: 0.025,
      rent0: 1200, rentGrowth: 0.025, investReturn: mkt('equityGlobal', 0.07),
      wrapperTaxRate: 0.314, horizonYears: 10,
    },
  };

  // Annex A.5 — effective tax on the renter's gains, by wrapper, 2026 rates.
  var WRAPPERS = {
    cto: { label: 'Compte-titres (CTO)', rate: 0.314 },
    av:  { label: 'Assurance-vie > 8 ans', rate: 0.247 },
    pea: { label: 'PEA > 5 ans', rate: 0.172 },
  };

  /**
   * Run the simulation.
   *
   * Returns the yearly trajectories for both strategies plus the inputs the UI
   * needs to explain the verdict. `buy[i].netWorth` is a liquidation value:
   * what the owner would walk away with after selling.
   */
  function simulate(input) {
    var inp = input || {};
    var isFrance = inp.preset === 'france';
    var defaults = isFrance ? PRESETS.france : PRESETS.generic;
    var o = Object.assign({}, defaults, inp);

    var price = num(o.price, 0);
    var termYears = num(o.termYears, 25);
    var horizonYears = Math.max(1, Math.round(num(o.horizonYears, 10)));
    var N = Math.round(termYears * 12);
    var months = horizonYears * 12;
    var r = num(o.rate, 0) / 12;

    // Financed base and upfront cash differ between the two models.
    // France (Annex A.1) lets notaire + agency ride on the loan; the generic
    // model (section 3) puts half the round-trip cost in the buyer's pocket.
    var loan, upfront, sellCostPct;
    if (isFrance) {
      var base = price * (1 + num(o.notairePct, 0) + num(o.agencyPct, 0));
      loan = base * (1 - num(o.downPct, 0));
      upfront = base * num(o.downPct, 0) + loan * num(o.garantiePct, 0) + num(o.dossierFlat, 0);
      sellCostPct = 0; // Annex A.3: exit cost is the flat diagnostics fee.
    } else {
      var c = num(o.transactionPct, 0);
      loan = price * (1 - num(o.downPct, 0));
      upfront = price * num(o.downPct, 0) + price * (c / 2);
      sellCostPct = c / 2;
    }

    var M = annuity(loan, r, N);

    var balance = loan;
    var homeValue = price;
    var rent = num(o.rent0, 0);
    var portfolio = upfront;
    // Annex A.5 taxes `portfolio - contributions`. The upfront cash the renter
    // invests is a contribution, not a gain — seeding this at 0 would tax the
    // whole down payment as profit.
    var contributions = upfront;

    var rm = monthlyToRate(num(o.investReturn, 0), !!o.nominalMonthly);
    var fh = Math.pow(1 + num(o.homeGrowth, 0), 1 / 12);
    var fr = Math.pow(1 + num(o.rentGrowth, 0), 1 / 12);

    var adiMonthly = isFrance ? loan * num(o.adiPct, 0) / 12 : 0;
    var taxeFonciere = num(o.taxeFonciere, 0);
    var copro = num(o.coproMonthly, 0);
    var carryPct = isFrance
      ? num(o.maintenancePct, 0)
      : num(o.propertyTaxPct, 0) + num(o.maintenancePct, 0);

    var wrapperRate = num(o.wrapperTaxRate, 0);

    var buy = [];
    var rentRows = [];
    var monthsPaid = 0;

    for (var k = 1; k <= months; k++) {
      // 1) Amortize. DEVIATION 2 (spec section 9): the reference gates the
      // payment on `k <= N`; we gate on an outstanding balance, which is what
      // the full-amortization check actually asserts.
      var paying = balance > 0 && k <= N;
      if (paying) {
        var interest = balance * r;
        var principal = Math.min(M - interest, balance);
        balance -= principal;
        monthsPaid++;
      }

      // 2) Appreciate.
      homeValue *= fh;

      // 3) Owner's monthly cost.
      var ownMonthly = (paying ? M : 0) + homeValue * carryPct / 12;
      if (isFrance) {
        ownMonthly += (balance > 0 ? adiMonthly : 0)
          + (taxeFonciere + copro * 12) / 12
          + OWNER_MRH_MONTHLY;
      }

      // 4) Renter invests the difference. When renting costs more, the model
      // contributes 0 rather than withdrawing (documented simplification).
      var rentMonthly = rent + (isFrance ? RENTER_MRH_MONTHLY : 0);
      var diff = Math.max(ownMonthly - rentMonthly, 0);
      portfolio = portfolio * (1 + rm) + diff;
      contributions += diff;

      // 5) Grow the rent.
      rent *= fr;

      // 6) Yearly snapshot.
      if (k % 12 === 0) {
        var year = k / 12;
        var buyNW = isFrance
          ? homeValue - balance - DIAGNOSTICS_FLAT
          : homeValue * (1 - sellCostPct) - balance;
        var gain = Math.max(portfolio - contributions, 0);
        var rentNW = portfolio - gain * wrapperRate;
        buy.push({ year: year, netWorth: buyNW, homeValue: homeValue, balance: balance });
        rentRows.push({ year: year, netWorth: rentNW, portfolio: portfolio, taxPaid: gain * wrapperRate });
      }

      if (isFrance && k % 12 === 0) {
        taxeFonciere *= TAXE_FONCIERE_GROWTH;
        copro *= COPRO_GROWTH;
      }
    }

    var buyNW = buy.length ? buy[buy.length - 1].netWorth : 0;
    var rentNW = rentRows.length ? rentRows[rentRows.length - 1].netWorth : 0;
    var delta = buyNW - rentNW;

    // DEVIATION 3 (spec section 6): scale the "roughly even" band with the
    // position size instead of a flat 5,000.
    var pct = o.evenBandPct != null ? num(o.evenBandPct, EVEN_BAND_PCT) : EVEN_BAND_PCT;
    var band = Math.max(EVEN_BAND_ABS, pct * Math.max(Math.abs(buyNW), Math.abs(rentNW)));
    var verdict = Math.abs(delta) < band ? 'even' : (delta > 0 ? 'buy' : 'rent');

    return {
      monthlyPayment: M,
      loan: loan,
      upfront: upfront,
      contributions: contributions,
      finalBalance: balance,
      monthsPaid: monthsPaid,
      buy: buy,
      rent: rentRows,
      delta: delta,
      band: band,
      verdict: verdict,
      notModeled: isFrance ? FRANCE_NOT_MODELED : GENERIC_NOT_MODELED,
    };
  }

  window.FCRentBuy = {
    simulate: simulate,
    annuity: annuity,
    PRESETS: PRESETS,
    WRAPPERS: WRAPPERS,
  };
})();
