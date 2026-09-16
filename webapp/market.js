// Reference market data - window.FCMarket.
//
// Finch is offline by contract: there is no rate feed and there never will be.
// So the market assumptions that drive projections are checked in here as
// dated, sourced constants rather than scattered as bare numbers across the
// engines. One place to re-read once a quarter, and every figure carries the
// publication it came from so a reader can check it.
//
// Loaded on every page, before insights.js and rentbuy.js, both of which read
// from it with a literal fallback so neither breaks if this file is missing.
//
// `kind` is the honest part:
//   spot     - a rate you actually transact at today. Point-in-time is correct;
//              a mortgage rate is locked at origination.
//   outlook  - a published multi-year forward assumption. Correct for anything
//              compounded over a projection horizon.
//   observed - the latest published print of an index. Reference only. NEVER
//              compound one of these: a quarterly y/y print is noise, and
//              feeding it into a 10-year model flips verdicts on one quarter.

(function () {
  'use strict';

  // Bump this, and the dates below, whenever the figures are refreshed.
  var AS_OF = '2026-09-14';
  var STALE_AFTER_MONTHS = 6;

  var SERIES = {
    mortgageFR20: {
      value: 0.0346, kind: 'spot', date: '2026-09',
      label: 'France, 20-year mortgage',
      source: 'Broker averages, early Sept 2026: Meilleurtaux 3.40%, CAFPI 3.43%, Pretto 3.54%',
    },
    mortgageFR25: {
      value: 0.0355, kind: 'spot', date: '2026-09',
      label: 'France, 25-year mortgage',
      source: 'Broker averages, early Sept 2026: Meilleurtaux 3.50%, CAFPI 3.53%, Pretto 3.61%',
    },
    mortgageUS30: {
      value: 0.0676, kind: 'spot', date: '2026-09-10',
      label: 'US, 30-year fixed mortgage',
      source: 'Freddie Mac Primary Mortgage Market Survey, 10 Sept 2026',
    },
    equityGlobal: {
      value: 0.07, kind: 'outlook', date: '2026',
      label: 'Global equities, long-run nominal',
      source: 'J.P. Morgan 2026 Long-Term Capital Market Assumptions: US large cap 6.7%, EAFE 7.4%',
    },
    balanced6040: {
      value: 0.054, kind: 'outlook', date: '2026',
      label: 'Diversified 60/40, long-run nominal',
      // Derived, not quoted: AQR publishes the real return, the ECB the target
      // it is deflated by. Written out so the arithmetic is auditable.
      source: 'AQR 2026 CMA global 60/40 real 3.4%, plus the ECB 2% inflation target',
    },
    rentIndexFR: {
      value: 0.0115, kind: 'observed', date: '2026-Q2',
      label: 'France, IRL rent index',
      source: 'INSEE, Q2 2026 (published 10 July 2026): index 148.37, +1.15% year on year',
    },
    housePriceFR: {
      value: -0.008, kind: 'observed', date: '2026-Q2',
      label: 'France, existing-home prices',
      source: 'INSEE, Q2 2026: -1.0% on the quarter, -0.8% year on year',
    },
  };

  // Raw materials: spot prices in USD per unit, same discipline as the rates.
  // Keyed by the ticker a user would type into a holding. These are `spot`:
  // right for pricing a position today, wrong for projecting anything.
  var COMMODITIES = {
    XAU:   { name: 'Gold',        unit: 'oz',  currency: 'USD', price: 4263.19, date: '2026-09-15',
             source: 'USAGOLD daily report, 15 Sept 2026 (spot, down 1.23% on the day)' },
    XAG:   { name: 'Silver',      unit: 'oz',  currency: 'USD', price: 62.82,   date: '2026-09-15',
             source: 'USAGOLD daily report, 15 Sept 2026' },
    BRENT: { name: 'Brent crude', unit: 'bbl', currency: 'USD', price: 107.46,  date: '2026-09-15',
             source: 'Convex Brent metric, 15 Sept 2026' },
    WTI:   { name: 'WTI crude',   unit: 'bbl', currency: 'USD', price: 99,      date: '2026-09-15',
             source: 'Fortune market wrap, 15 Sept 2026: WTI near $99 after the East-West pipeline shutdown' },
  };
  var COMMODITY_ALIAS = { GOLD: 'XAU', SILVER: 'XAG', OIL: 'BRENT', 'BZ=F': 'BRENT', 'CL=F': 'WTI', 'GC=F': 'XAU', 'SI=F': 'XAG' };

  /** Commodity spot for a ticker (or common alias), or null. */
  function commodity(ticker) {
    if (!ticker) return null;
    var k = String(ticker).trim().toUpperCase();
    k = COMMODITY_ALIAS[k] || k;
    var c = COMMODITIES[k];
    return c ? Object.assign({ ticker: k }, c) : null;
  }

  /** Value for a series, or `fallback` when the key is unknown. */
  function rate(key, fallback) {
    var s = SERIES[key];
    return s ? s.value : fallback;
  }

  function series(key) {
    return SERIES[key] || null;
  }

  /** Whole months between AS_OF and `now` (defaults to today). */
  function ageMonths(now) {
    var d = now instanceof Date ? now : new Date();
    var parts = AS_OF.split('-');
    var months = (d.getFullYear() - Number(parts[0])) * 12
      + (d.getMonth() + 1 - Number(parts[1]));
    if (d.getDate() < Number(parts[2])) months -= 1;
    return Math.max(0, months);
  }

  /** True once the checked-in figures are old enough to warn about. */
  function isStale(now) {
    return ageMonths(now) >= STALE_AFTER_MONTHS;
  }

  window.FCMarket = {
    asOf: AS_OF,
    staleAfterMonths: STALE_AFTER_MONTHS,
    series: series,
    rate: rate,
    ageMonths: ageMonths,
    isStale: isStale,
    keys: function () { return Object.keys(SERIES); },
    commodity: commodity,
    commodities: function () { return Object.keys(COMMODITIES); },
  };
})();
