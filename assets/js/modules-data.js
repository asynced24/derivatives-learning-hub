/* modules-data.js — SINGLE SOURCE OF TRUTH for the learning path.
   Nav, progress bar, and Prev/Next all derive from this array.
   To reorder or rename a module, edit it here only. */
window.DLH = window.DLH || {};

DLH.partTitles = {
  1: "Part 1 · Investing Foundations",
  2: "Part 2 · Bridge to Derivatives",
  3: "Part 3 · The Core Instruments",
  4: "Part 4 · Going Deeper: Pricing, Risk & the Pro Toolkit",
  5: "Part 5 · Capstone"
};

DLH.partBlurbs = {
  1: "Start here. What investing is, how it grows, and how your ETFs actually work.",
  2: "The hinge. What a derivative even is, and how it differs from owning something.",
  3: "The main instruments. Forwards, futures, options, and swaps — one at a time.",
  4: "Level up. How these things are actually priced, how risk is measured, and the tools the pros use — built from Hull.",
  5: "Tie it all together, learn from real disasters, and find your responsible next steps."
};

DLH.modules = [
  /* ── Part 1 — Investing Foundations ───────────────────────── */
  { id: "what-is-investing",    num: 1,  part: 1, file: "modules/01-what-is-investing.html",        title: "What Investing Is (and Why Markets Exist)" },
  { id: "compounding",          num: 2,  part: 1, file: "modules/02-compounding.html",               title: "Compounding & Time Horizon" },
  { id: "diversification",      num: 3,  part: 1, file: "modules/03-diversification.html",           title: "Risk & Diversification" },
  { id: "stocks-and-bonds",     num: 4,  part: 1, file: "modules/04-stocks-and-bonds.html",          title: "Stocks & Bonds" },
  { id: "etfs",                 num: 5,  part: 1, file: "modules/05-etfs.html",                      title: "ETFs, In Depth" },
  { id: "brokerage",            num: 6,  part: 1, file: "modules/06-brokerage-and-portfolio.html",   title: "Brokerage Accounts & Building a Portfolio" },

  /* ── Part 2 — Bridge ──────────────────────────────────────── */
  { id: "what-is-a-derivative", num: 7,  part: 2, file: "modules/07-what-is-a-derivative.html",      title: "What a Derivative Actually Is" },

  /* ── Part 3 — The Core Instruments ────────────────────────── */
  { id: "forwards",             num: 8,  part: 3, file: "modules/08-forwards.html",                  title: "Forwards" },
  { id: "futures",              num: 9,  part: 3, file: "modules/09-futures.html",                   title: "Futures" },
  { id: "options-1",            num: 10, part: 3, file: "modules/10-options-1.html",                 title: "Options I — The Building Blocks" },
  { id: "options-2",            num: 11, part: 3, file: "modules/11-options-2-strategies.html",      title: "Options II — Basic Strategies" },
  { id: "swaps",                num: 12, part: 3, file: "modules/12-swaps.html",                     title: "Swaps" },

  /* ── Part 4 — Going Deeper (built from Hull) ──────────────── */
  { id: "pricing-forwards-futures", num: 13, part: 4, file: "modules/13-pricing-forwards-futures.html", title: "Pricing Forwards & Futures" },
  { id: "hedging-in-practice",  num: 14, part: 4, file: "modules/14-hedging-in-practice.html",       title: "Hedging in Practice" },
  { id: "interest-rates",       num: 15, part: 4, file: "modules/15-interest-rates.html",            title: "Interest Rates & the Yield Curve" },
  { id: "option-properties",    num: 16, part: 4, file: "modules/16-option-properties.html",         title: "The Rules Options Obey" },
  { id: "binomial-trees",       num: 17, part: 4, file: "modules/17-binomial-trees.html",            title: "Pricing Options I — Binomial Trees" },
  { id: "black-scholes",        num: 18, part: 4, file: "modules/18-black-scholes.html",             title: "Pricing Options II — Black–Scholes–Merton" },
  { id: "the-greeks",           num: 19, part: 4, file: "modules/19-the-greeks.html",                title: "The Greeks" },
  { id: "volatility",           num: 20, part: 4, file: "modules/20-volatility.html",                title: "Volatility, Smiles & the VIX" },
  { id: "beyond-vanilla",       num: 21, part: 4, file: "modules/21-beyond-vanilla.html",            title: "Beyond Vanilla — Index, Currency & Exotic Options" },
  { id: "value-at-risk",        num: 22, part: 4, file: "modules/22-value-at-risk.html",             title: "Measuring Risk — Value at Risk" },
  { id: "credit-and-2008",      num: 23, part: 4, file: "modules/23-credit-and-2008.html",           title: "Credit Risk & the 2008 Crisis" },

  /* ── Part 5 — Capstone ────────────────────────────────────── */
  { id: "putting-it-together",  num: 24, part: 5, file: "modules/24-putting-it-together.html",       title: "Putting It All Together" }
];

/* Helper: find a module's index in the ordered path (for Prev/Next). */
DLH.moduleIndex = function (id) {
  return DLH.modules.findIndex(function (m) { return m.id === id; });
};
