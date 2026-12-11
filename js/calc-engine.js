/* RC Capital — financial calculation engine.
   Pure, deterministic functions with no DOM access. Loaded in the browser as RC.calc and in
   Node (tests/run-tests.js) via require(). Everything is computed in full double precision;
   rounding happens only in the display helpers (roundTo, reconcile, formatIndian, inWords).

   Conventions (shown to customers in each calculator's "How this is calculated" section):
   - Investment returns compound monthly at (annual rate / 12) — SIP, goal and retirement.
     The lumpsum calculator compounds once a year, as specified: FV = P × (1 + R)^T.
   - SIP instalments are made at the start of each month unless "end of month" is chosen.
     Goal and retirement SIPs are always start-of-month.
   - Inflation compounds once a year.
   - Retirement withdrawals are taken at the start of each month; the monthly amount stays
     the same for twelve months and rises with inflation once a year. */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else { root.RC = root.RC || {}; root.RC.calc = api; }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  /* ================= input limits (single source for validation and the UI) ================= */
  const LIMITS = {
    sip: {
      monthly: { label: "Monthly investment", min: 500, max: 1000000, money: true },
      annualRate: { label: "Expected annual return", min: 0, max: 30, pct: true },
      years: { label: "Investment duration", min: 1, max: 40, integer: true, unit: "years" },
    },
    lumpsum: {
      amount: { label: "Initial investment", min: 500, max: 1000000000, money: true },
      annualRate: { label: "Expected annual return", min: 0, max: 30, pct: true },
      years: { label: "Investment period", min: 1, max: 40, integer: true, unit: "years" },
    },
    emi: {
      principal: { label: "Loan amount", min: 10000, max: 500000000, money: true },
      annualRate: { label: "Annual interest rate", min: 0, max: 40, pct: true },
      years: { label: "Loan duration", min: 1, max: 30, integer: true, unit: "years" },
      months: { label: "Loan duration", min: 1, max: 360, integer: true, unit: "months" },
    },
    retirement: {
      currentAge: { label: "Current age", min: 18, max: 75, integer: true, unit: "years" },
      retireAge: { label: "Retirement age", min: 30, max: 80, integer: true, unit: "years" },
      lifeExpectancy: { label: "Life expectancy", min: 50, max: 100, integer: true, unit: "years" },
      monthlyExpense: { label: "Monthly household expenses", min: 1000, max: 1000000, money: true },
      inflation: { label: "Expected inflation", min: 0, max: 15, pct: true },
      preReturn: { label: "Return before retirement", min: 0, max: 20, pct: true },
      postReturn: { label: "Return during retirement", min: 0, max: 15, pct: true },
      existingSavings: { label: "Savings already set aside", min: 0, max: 1000000000, money: true },
    },
    inflation: {
      amount: { label: "Current amount", min: 1, max: 1000000000, money: true },
      rate: { label: "Annual inflation rate", min: 0, max: 20, pct: true },
      years: { label: "Number of years", min: 1, max: 50, integer: true, unit: "years" },
    },
    homeLoan: {
      price: { label: "Property price", min: 100000, max: 500000000, money: true },
      downPct: { label: "Down payment", min: 0, max: 90, pct: true },
      annualRate: { label: "Annual interest rate", min: 0, max: 40, pct: true },
      years: { label: "Loan duration", min: 1, max: 30, integer: true, unit: "years" },
    },
    goal: {
      cost: { label: "Cost of the goal today", min: 1000, max: 1000000000, money: true },
      years: { label: "Years remaining", min: 1, max: 40, integer: true, unit: "years" },
      inflation: { label: "Expected inflation", min: 0, max: 15, pct: true },
      savings: { label: "Existing savings", min: 0, max: 1000000000, money: true },
      annualRate: { label: "Expected annual return", min: 0, max: 20, pct: true },
    },
  };
  const GOAL_NAME_MAX = 40;

  /* ================= number helpers ================= */

  /** Parse what a customer typed. Accepts "1,00,000", "₹ 5,000", "7.5", "7.5%". Returns NaN for anything else. */
  function parseNumber(input) {
    if (typeof input === "number") return Number.isFinite(input) ? input : NaN;
    if (input === null || input === undefined) return NaN;
    const s = String(input).trim().replace(/^(₹|rs\.?|inr)/i, "").replace(/[,\s]/g, "").replace(/%$/, "");
    if (!/^(\d+\.?\d*|\.\d+)$/.test(s)) return NaN;
    const n = Number(s);
    return Number.isFinite(n) ? n : NaN;
  }

  /** Round half away from zero to `dp` decimals, immune to binary artefacts (1.005 → 1.01). */
  function roundTo(x, dp = 0) {
    if (!Number.isFinite(x)) return x;
    const a = Math.abs(x);
    if (a < 1e-9) return 0;
    const r = Number(Math.round(Number(a + "e" + dp)) + "e-" + dp);
    return x < 0 ? -r : r;
  }

  /** Round a list for display so the rounded parts add up exactly to the rounded total. */
  function reconcile(values, dp = 0) {
    let cum = 0, prev = 0;
    return values.map((v) => { cum += v; const rc = roundTo(cum, dp); const out = roundTo(rc - prev, dp); prev = rc; return out; });
  }

  /** Indian digit grouping: 12345678.9 → "1,23,45,678.90" (dp = 2). */
  function formatIndian(n, dp = 0) {
    const r = roundTo(Number(n) || 0, dp);
    const neg = r < 0;
    const [int, frac] = Math.abs(r).toFixed(dp).split(".");
    const last3 = int.slice(-3), rest = int.slice(0, -3);
    const grouped = rest ? rest.replace(/\B(?=(\d{2})+(?!\d))/g, ",") + "," + last3 : last3;
    return (neg ? "-" : "") + grouped + (frac ? "." + frac : "");
  }
  const formatINR = (n, dp = 0) => (n < 0 && roundTo(n, dp) !== 0 ? "−₹" : "₹") + formatIndian(Math.abs(n), dp);

  /** Plain-language size: 1161695 → "₹11.62 lakh", 31058482 → "₹3.11 crore". */
  function inWords(n) {
    const a = Math.abs(n), s = n < 0 ? "−₹" : "₹";
    const trim = (x) => x.toFixed(2).replace(/\.?0+$/, "");
    if (a >= 1e7) return s + trim(roundTo(a / 1e7, 2)) + " crore";
    if (a >= 1e5) return s + trim(roundTo(a / 1e5, 2)) + " lakh";
    return s + formatIndian(a);
  }

  /* ================= validation ================= */

  function checkField(spec, v) {
    if (typeof v !== "number" || Number.isNaN(v)) return `Enter a number for ${spec.label.toLowerCase()}.`;
    if (!Number.isFinite(v)) return `${spec.label} is too large.`;
    if (spec.integer && !Number.isInteger(v)) return `Enter whole ${spec.unit || "numbers"} for ${spec.label.toLowerCase()}.`;
    if (v < spec.min || v > spec.max) {
      const f = (x) => (spec.money ? formatINR(x) : spec.pct ? x + "%" : x + (spec.unit ? " " + spec.unit : ""));
      return `${spec.label} must be between ${f(spec.min)} and ${f(spec.max)}.`;
    }
    return null;
  }
  function validateFields(table, values, keys) {
    const errors = {};
    (keys || Object.keys(table)).forEach((k) => { const e = checkField(table[k], values[k]); if (e) errors[k] = e; });
    return errors;
  }
  const result = (errors) => ({ ok: Object.keys(errors).length === 0, errors });

  const validate = {
    sip: (v) => {
      const e = validateFields(LIMITS.sip, v);
      if (v.timing !== undefined && v.timing !== "begin" && v.timing !== "end") e.timing = "Choose start or end of month.";
      return result(e);
    },
    lumpsum: (v) => result(validateFields(LIMITS.lumpsum, v)),
    emi: (v) => result(validateFields(LIMITS.emi, v, ["principal", "annualRate", "months"])),
    retirement: (v) => {
      const e = validateFields(LIMITS.retirement, v);
      if (!e.currentAge && !e.retireAge && v.retireAge <= v.currentAge) e.retireAge = "Retirement age must be greater than your current age.";
      if (!e.retireAge && !e.lifeExpectancy && v.lifeExpectancy <= v.retireAge) e.lifeExpectancy = "Life expectancy must be greater than your retirement age.";
      return result(e);
    },
    inflation: (v) => result(validateFields(LIMITS.inflation, v)),
    homeLoan: (v) => {
      const e = validateFields(LIMITS.homeLoan, v);
      if (!e.price && !e.downPct) {
        const loan = v.price * (1 - v.downPct / 100), P = LIMITS.emi.principal;
        if (loan < P.min) e.downPct = `The loan works out to ${formatINR(loan)}. Lower the down payment so the loan is at least ${formatINR(P.min)}.`;
        else if (loan > P.max) e.price = `The loan works out to ${formatINR(loan)}, above the ${formatINR(P.max)} this calculator supports.`;
      }
      return result(e);
    },
    goal: (v) => {
      const e = validateFields(LIMITS.goal, v);
      if (v.name !== undefined && String(v.name).trim().length > GOAL_NAME_MAX) e.name = `Keep the goal name under ${GOAL_NAME_MAX} characters.`;
      return result(e);
    },
  };

  function assertValid(kind, v) {
    const r = validate[kind](v);
    if (!r.ok) { const err = new RangeError(Object.values(r.errors)[0]); err.errors = r.errors; throw err; }
  }

  /* ================= core formulas ================= */

  /** Future value of `n` equal monthly instalments of `p` at monthly rate `r`. */
  function annuityFV(p, r, n, due) {
    if (n <= 0) return 0;
    if (r === 0) return p * n;
    return p * ((Math.pow(1 + r, n) - 1) / r) * (due ? 1 + r : 1);
  }

  /** Monthly instalment needed so `n` start-of-month payments at monthly rate `r` grow to `target`. */
  function instalmentFor(target, r, n, due = true) {
    if (target <= 0) return 0;
    if (r === 0) return target / n;
    return target / (((Math.pow(1 + r, n) - 1) / r) * (due ? 1 + r : 1));
  }

  /* ---------- 1. SIP ---------- */
  function sip(input) { const v = { timing: "begin", ...input }; assertValid("sip", v); return sipCore(v); }
  function sipCore(v) {
    const r = v.annualRate / 12 / 100, n = v.years * 12, due = v.timing === "begin";
    const maturity = annuityFV(v.monthly, r, n, due);
    const invested = v.monthly * n;
    const yearly = [];
    for (let y = 1; y <= v.years; y++) {
      const value = annuityFV(v.monthly, r, y * 12, due), inv = v.monthly * y * 12;
      yearly.push({ year: y, invested: inv, value, gains: value - inv });
    }
    return { monthly: v.monthly, annualRate: v.annualRate, years: v.years, timing: v.timing, monthlyRate: r, instalments: n, invested, maturity, gains: maturity - invested, yearly };
  }

  /* ---------- 2. Lumpsum ---------- */
  function lumpsum(input) { assertValid("lumpsum", input); return lumpsumCore(input); }
  function lumpsumCore(input) {
    const { amount, annualRate, years } = input, R = annualRate / 100;
    const fv = (t) => amount * Math.pow(1 + R, t);
    const yearly = [];
    for (let y = 0; y <= years; y++) yearly.push({ year: y, value: fv(y), gains: fv(y) - amount });
    const finalValue = fv(years);
    return { amount, annualRate, years, finalValue, gains: finalValue - amount, yearly };
  }

  /* ---------- 3. EMI ---------- */
  function emi(input) {
    const v = { ...input };
    if (v.months === undefined && v.years !== undefined) v.months = v.years * 12;
    assertValid("emi", v);
    return emiCore(v);
  }
  function emiCore(v) {
    const P = v.principal, n = v.months, r = v.annualRate / 12 / 100;
    const pay = r === 0 ? P / n : (P * r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1);

    // Full-precision amortisation. The last instalment clears whatever balance is left,
    // so the schedule always closes at exactly zero; `finalAdjustment` records the difference.
    const schedule = [];
    let bal = P, totalInterest = 0, totalPaid = 0, finalAdjustment = 0;
    for (let m = 1; m <= n; m++) {
      const interest = bal * r;
      let principal = pay - interest;
      if (m === n) principal = bal;
      const payment = principal + interest;
      if (m === n) finalAdjustment = payment - pay;
      bal = m === n ? 0 : bal - principal;
      totalInterest += interest; totalPaid += payment;
      schedule.push({ month: m, opening: bal + principal, payment, principal, interest, closing: bal });
    }
    const yearly = [];
    for (let i = 0; i < schedule.length; i += 12) {
      const rows = schedule.slice(i, i + 12);
      yearly.push({
        year: i / 12 + 1, months: rows.length,
        principal: rows.reduce((a, x) => a + x.principal, 0),
        interest: rows.reduce((a, x) => a + x.interest, 0),
        payment: rows.reduce((a, x) => a + x.payment, 0),
        closing: rows[rows.length - 1].closing,
      });
    }
    return { principal: P, annualRate: v.annualRate, months: n, monthlyRate: r, emi: pay, totalInterest, totalPayment: totalPaid, finalAdjustment, schedule, yearly, lenderSchedule: lenderSchedule(P, r, n, pay) };
  }

  /** How a lender typically books it: EMI rounded to the rupee, interest to the paisa, the last EMI adjusted.
      Worked in whole paise (integers) so there is no floating-point drift. */
  function lenderSchedule(P, r, n, exactEmi) {
    const emiRupees = Math.round(exactEmi);
    const emiP = emiRupees * 100;
    let bal = Math.round(P * 100), totalInterestP = 0, m = 0, lastP = 0;
    while (bal > 0 && m < n) {
      m++;
      const intP = Math.round(bal * r);
      let prinP = emiP - intP;
      if (m === n || prinP >= bal) prinP = bal;
      lastP = prinP + intP;
      bal -= prinP; totalInterestP += intP;
    }
    return { emi: emiRupees, instalments: m, lastInstalment: lastP / 100, totalInterest: totalInterestP / 100, closingBalance: bal / 100 };
  }

  /* ---------- 4. Retirement ---------- */
  function retirement(input) { const v = { existingSavings: 0, ...input }; assertValid("retirement", v); return retirementCore(v); }
  function retirementCore(v) {
    const N = v.retireAge - v.currentAge, M = N * 12, Y = v.lifeExpectancy - v.retireAge;
    const i = v.inflation / 100, rPre = v.preReturn / 12 / 100, rPost = v.postReturn / 12 / 100;

    const monthlyAtRetirement = v.monthlyExpense * Math.pow(1 + i, N);
    const annualAtRetirement = monthlyAtRetirement * 12;

    // Present value, on the retirement date, of every monthly withdrawal until life expectancy.
    // Year k of retirement (k = 0..Y-1) pays monthlyAtRetirement × (1+i)^k at the start of each of its 12 months.
    const vm = 1 / (1 + rPost);
    const yearFactor = rPost === 0 ? 12 : (1 - Math.pow(vm, 12)) / (1 - vm); // PV of 1/month for 12 months, paid in advance
    const g = (1 + i) * Math.pow(vm, 12);
    const yearsFactor = g === 1 ? Y : (1 - Math.pow(g, Y)) / (1 - g);
    const corpus = monthlyAtRetirement * yearFactor * yearsFactor;

    const savingsAtRetirement = v.existingSavings * Math.pow(1 + rPre, M);
    const shortfall = Math.max(0, corpus - savingsAtRetirement);
    const surplus = Math.max(0, savingsAtRetirement - corpus);
    const monthlyInvestment = instalmentFor(shortfall, rPre, M, true);

    // Year-by-year balance: build-up with the required SIP, then draw-down to life expectancy.
    const path = [{ age: v.currentAge, balance: v.existingSavings, phase: "save" }];
    let bal = v.existingSavings;
    for (let m = 1; m <= M; m++) {
      bal = (bal + monthlyInvestment) * (1 + rPre);
      if (m % 12 === 0) path.push({ age: v.currentAge + m / 12, balance: bal, phase: "save" });
    }
    for (let k = 0; k < Y; k++) {
      const w = monthlyAtRetirement * Math.pow(1 + i, k);
      for (let j = 0; j < 12; j++) bal = (bal - w) * (1 + rPost);
      path.push({ age: v.retireAge + k + 1, balance: bal, phase: "spend" });
    }
    return {
      ...v, yearsToRetirement: N, monthsToRetirement: M, yearsInRetirement: Y,
      monthlyAtRetirement, annualAtRetirement, corpus, savingsAtRetirement, shortfall, surplus, monthlyInvestment,
      totalInvested: monthlyInvestment * M, path,
    };
  }

  /* ---------- 5. Inflation ---------- */
  function inflation(input) { assertValid("inflation", input); return inflationCore(input); }
  function inflationCore(input) {
    const { amount, rate, years } = input, i = rate / 100;
    const futureCost = amount * Math.pow(1 + i, years);
    const purchasingPower = amount / Math.pow(1 + i, years);
    const yearly = [];
    for (let y = 0; y <= years; y++) yearly.push({ year: y, cost: amount * Math.pow(1 + i, y), power: amount / Math.pow(1 + i, y) });
    return { amount, rate, years, futureCost, extraCost: futureCost - amount, purchasingPower, powerLossPct: (1 - purchasingPower / amount) * 100, yearly };
  }

  /* ---------- Home loan (EMI on price minus down payment) ---------- */
  const AFFORDABILITY = 0.4; // lenders commonly keep the EMI within about 40% of take-home pay
  function homeLoan(input) { assertValid("homeLoan", input); return homeLoanCore(input); }
  function homeLoanCore(v) {
    const loan = v.price * (1 - v.downPct / 100), downPayment = v.price - loan;
    const e = emiCore({ principal: loan, annualRate: v.annualRate, months: v.years * 12 });
    return { ...v, loan, downPayment, emi: e.emi, totalInterest: e.totalInterest, totalPayment: e.totalPayment,
      totalCost: downPayment + e.totalPayment, suggestedTakeHome: e.emi / AFFORDABILITY, affordability: AFFORDABILITY, yearly: e.yearly, schedule: e.schedule };
  }

  /* ---------- 6. Goal ---------- */
  function goal(input) { const v = { savings: 0, name: "", ...input }; assertValid("goal", v); return goalCore(v); }
  function goalCore(v) {
    const M = v.years * 12, r = v.annualRate / 12 / 100, i = v.inflation / 100;
    const futureCost = v.cost * Math.pow(1 + i, v.years);
    const savingsFV = v.savings * Math.pow(1 + r, M);
    const remaining = futureCost - savingsFV;
    const monthlySIP = remaining > 0 ? instalmentFor(remaining, r, M, true) : 0;
    const yearly = [];
    for (let y = 0; y <= v.years; y++) {
      const fromSavings = v.savings * Math.pow(1 + r, y * 12), fromSIP = annuityFV(monthlySIP, r, y * 12, true);
      yearly.push({ year: y, fromSavings, fromSIP, total: fromSavings + fromSIP, target: futureCost });
    }
    return {
      ...v, name: String(v.name).trim(), months: M, futureCost, savingsFV,
      remaining: Math.max(0, remaining), surplus: Math.max(0, -remaining), monthlySIP,
      totalSIPInvested: monthlySIP * M, yearly,
    };
  }

  return {
    LIMITS, GOAL_NAME_MAX, validate, checkField,
    parseNumber, roundTo, reconcile, formatIndian, formatINR, inWords,
    annuityFV, instalmentFor,
    sip, lumpsum, emi, retirement, inflation, goal, homeLoan,
    // Same maths without the customer-facing range checks, for tools that apply their own limits
    // (the customer app's planners). Callers must pass sensible values (e.g. months >= 1).
    unchecked: { sip: sipCore, lumpsum: lumpsumCore, emi: emiCore, retirement: retirementCore, inflation: inflationCore, goal: goalCore, homeLoan: homeLoanCore },
  };
});
