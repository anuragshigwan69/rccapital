/* RC Capital — automated tests for js/calc-engine.js
   Run:  node tests/run-tests.js
   - Compares the engine with independent reference values (tests/reference-values.json,
     produced by tests/reference_calcs.py using 50-digit Decimal arithmetic and month-by-month simulation).
   - Checks properties that must always hold (schedules close at zero, zero-rate cases, cross-checks).
   - Checks invalid inputs, limits and rounding.
   Writes tests/TEST-REPORT.md. A calculator is marked VERIFIED only when every one of its tests passes.
   Exit code is 1 if anything fails. */
"use strict";
const fs = require("fs");
const path = require("path");
const C = require("../js/calc-engine.js");

const REL = 1e-9; // relative tolerance against the 50-digit reference
const ref = JSON.parse(fs.readFileSync(path.join(__dirname, "reference-values.json"), "utf8"));

const groups = {};
const order = ["sip", "lumpsum", "emi", "retirement", "inflation", "goal", "homeLoan", "helpers"];
const titles = { sip: "SIP calculator", lumpsum: "Lumpsum calculator", emi: "EMI calculator", retirement: "Retirement planner", inflation: "Inflation calculator", goal: "Financial goal planner", homeLoan: "Home loan calculator", helpers: "Shared input parsing, validation, rounding and formatting" };
function test(group, name, fn) {
  (groups[group] = groups[group] || []).push({ name, fn });
}
function close(actual, expected, label, rel = REL, abs = 1e-6) {
  const diff = Math.abs(actual - expected);
  if (!(diff <= Math.max(abs, Math.abs(expected) * rel))) throw new Error(`${label}: expected ${expected}, got ${actual} (diff ${diff})`);
}
function eq(actual, expected, label) {
  if (actual !== expected) throw new Error(`${label}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
}
function ok(cond, label) { if (!cond) throw new Error(label); }
function throws(fn, label) {
  let threw = false;
  try { fn(); } catch (e) { threw = e instanceof RangeError; }
  if (!threw) throw new Error(`${label}: expected the input to be rejected`);
}
const fmtNum = (n) => C.formatIndian(n, 2);

/* ---------------- 1. reference comparisons ---------------- */
for (const kind of Object.keys(ref.cases)) {
  for (const c of ref.cases[kind]) {
    test(kind, `Matches independent reference — ${c.name}`, () => {
      const out = C[kind](c.input);
      const rows = [];
      for (const [k, exp] of Object.entries(c.expected)) {
        if (k === "residual") continue;
        const act = out[k];
        close(act, exp, k);
        rows.push(`${k}: ${fmtNum(act)}`);
      }
      return rows.join("; ");
    });
  }
}

/* ---------------- 2. SIP ---------------- */
test("sip", "Spec formula: FV = P × [((1+r)^n − 1)/r] × (1+r) for start-of-month", () => {
  const P = 5000, r = 12 / 12 / 100, n = 120;
  const out = C.sip({ monthly: P, annualRate: 12, years: 10, timing: "begin" });
  close(out.maturity, P * ((Math.pow(1 + r, n) - 1) / r) * (1 + r), "maturity");
  eq(C.roundTo(out.maturity), 1161695, "rounded maturity");
  return "₹5,000 × 120 months at 12% → " + C.formatINR(out.maturity);
});
test("sip", "End-of-month omits the final (1+r) multiplier", () => {
  const b = C.sip({ monthly: 5000, annualRate: 12, years: 10, timing: "begin" });
  const e = C.sip({ monthly: 5000, annualRate: 12, years: 10, timing: "end" });
  close(b.maturity, e.maturity * 1.01, "begin = end × (1+r)");
  eq(C.roundTo(e.maturity), 1150193, "rounded end-of-month maturity");
});
test("sip", "Zero return: maturity equals amount invested, gains are zero", () => {
  for (const timing of ["begin", "end"]) {
    const o = C.sip({ monthly: 7500, annualRate: 0, years: 12, timing });
    eq(o.maturity, 7500 * 144, "maturity (" + timing + ")"); eq(o.gains, 0, "gains");
  }
});
test("sip", "Totals are consistent: invested = P × n, maturity = invested + gains, last year = maturity", () => {
  const o = C.sip({ monthly: 3333, annualRate: 9.75, years: 17 });
  eq(o.invested, 3333 * 204, "invested"); close(o.invested + o.gains, o.maturity, "sum");
  eq(o.yearly.length, 17, "years in table"); close(o.yearly[16].value, o.maturity, "last year");
  ok(o.yearly.every((y, i) => i === 0 || y.value > o.yearly[i - 1].value), "values rise every year");
});
test("sip", "Default timing is start of month", () => eq(C.sip({ monthly: 5000, annualRate: 12, years: 10 }).timing, "begin", "timing"));
test("sip", "Higher return gives a higher maturity value", () => {
  const a = C.sip({ monthly: 5000, annualRate: 10, years: 10 }).maturity, b = C.sip({ monthly: 5000, annualRate: 10.01, years: 10 }).maturity;
  ok(b > a, "monotonic in rate");
});
test("sip", "Rejects invalid inputs", () => {
  throws(() => C.sip({ monthly: 499, annualRate: 12, years: 10 }), "below minimum ₹500");
  throws(() => C.sip({ monthly: 1000001, annualRate: 12, years: 10 }), "above maximum");
  throws(() => C.sip({ monthly: 5000, annualRate: -1, years: 10 }), "negative return");
  throws(() => C.sip({ monthly: 5000, annualRate: 30.5, years: 10 }), "return above 30%");
  throws(() => C.sip({ monthly: 5000, annualRate: 12, years: 0 }), "0 years");
  throws(() => C.sip({ monthly: 5000, annualRate: 12, years: 41 }), "41 years");
  throws(() => C.sip({ monthly: 5000, annualRate: 12, years: 2.5 }), "fractional years");
  throws(() => C.sip({ monthly: NaN, annualRate: 12, years: 10 }), "NaN amount");
  throws(() => C.sip({ monthly: Infinity, annualRate: 12, years: 10 }), "Infinity");
  throws(() => C.sip({ monthly: "5000", annualRate: 12, years: 10 }), "unparsed text");
  throws(() => C.sip({ monthly: 5000, annualRate: 12, years: 10, timing: "middle" }), "unknown timing");
});

/* ---------------- 3. Lumpsum ---------------- */
test("lumpsum", "Spec formula: FV = P × (1 + R)^T", () => {
  const o = C.lumpsum({ amount: 100000, annualRate: 12, years: 10 });
  close(o.finalValue, 100000 * Math.pow(1.12, 10), "fv"); eq(C.roundTo(o.finalValue), 310585, "rounded");
});
test("lumpsum", "Zero return keeps the value unchanged", () => {
  const o = C.lumpsum({ amount: 987654, annualRate: 0, years: 25 });
  eq(o.finalValue, 987654, "final"); eq(o.gains, 0, "gains");
});
test("lumpsum", "Year-by-year growth starts at the investment and ends at the final value", () => {
  const o = C.lumpsum({ amount: 50000, annualRate: 8.2, years: 9 });
  eq(o.yearly.length, 10, "rows (year 0 to 9)"); eq(o.yearly[0].value, 50000, "year 0"); close(o.yearly[9].value, o.finalValue, "year 9");
});
test("lumpsum", "Rejects invalid inputs", () => {
  throws(() => C.lumpsum({ amount: 0, annualRate: 12, years: 10 }), "zero amount");
  throws(() => C.lumpsum({ amount: 1000000001, annualRate: 12, years: 10 }), "above ₹100 crore");
  throws(() => C.lumpsum({ amount: 10000, annualRate: 12, years: 1.5 }), "fractional years");
  throws(() => C.lumpsum({ amount: 10000, annualRate: 31, years: 10 }), "return above 30%");
});

/* ---------------- 4. EMI ---------------- */
test("emi", "Spec default ₹10,00,000 at 10% for 5 years → EMI ₹21,247 (matches published calculators)", () => {
  const o = C.emi({ principal: 1000000, annualRate: 10, years: 5 });
  eq(o.months, 60, "years converted to months"); eq(C.roundTo(o.emi), 21247, "EMI"); eq(C.roundTo(o.totalInterest), 274823, "total interest");
  return "EMI " + C.formatINR(o.emi, 2) + ", interest " + C.formatINR(o.totalInterest);
});
test("emi", "Spec formula: EMI = P × r × (1+r)^n / [(1+r)^n − 1]", () => {
  const P = 2500000, r = 8.65 / 1200, n = 240;
  close(C.emi({ principal: P, annualRate: 8.65, months: n }).emi, (P * r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1), "emi");
});
test("emi", "Zero interest: EMI = principal ÷ months and no interest is charged", () => {
  const o = C.emi({ principal: 1000000, annualRate: 0, months: 48 });
  close(o.emi, 1000000 / 48, "emi"); eq(o.totalInterest, 0, "interest"); close(o.totalPayment, 1000000, "total");
});
for (const c of ref.cases.emi) {
  test("emi", `Amortisation closes at exactly ₹0 and principal repaid equals the loan — ${c.name}`, () => {
    const o = C.emi(c.input);
    eq(o.schedule.length, c.input.months, "instalments"); eq(o.schedule[o.schedule.length - 1].closing, 0, "final balance");
    close(o.schedule.reduce((a, x) => a + x.principal, 0), c.input.principal, "principal repaid", 1e-12, 1e-6);
    close(o.totalPayment, o.emi * o.months + o.finalAdjustment, "total = EMI × n + final adjustment");
    ok(Math.abs(o.finalAdjustment) < 0.01, "final adjustment is less than one paisa (" + o.finalAdjustment + ")");
    ok(o.schedule.every((x) => x.closing >= -1e-6), "balance never negative");
    eq(o.yearly.reduce((a, y) => a + y.months, 0), c.input.months, "yearly summary covers every month");
    const disp = C.reconcile(o.yearly.map((y) => y.principal));
    eq(disp.reduce((a, b) => a + b, 0), C.roundTo(c.input.principal), "displayed yearly principal adds up to the loan");
    const ls = o.lenderSchedule;
    eq(ls.closingBalance, 0, "lender-style (rounded EMI) schedule closes at ₹0");
    ok(ls.lastInstalment > 0 && ls.instalments <= c.input.months, "last instalment is positive and within tenure");
    return `last lender-style EMI ${C.formatINR(ls.lastInstalment, 2)} after ${ls.instalments} instalments`;
  });
}
test("emi", "Rejects invalid inputs", () => {
  throws(() => C.emi({ principal: 9999, annualRate: 10, months: 60 }), "below ₹10,000");
  throws(() => C.emi({ principal: 100000, annualRate: 10, months: 0 }), "0 months");
  throws(() => C.emi({ principal: 100000, annualRate: 10, months: 361 }), "361 months");
  throws(() => C.emi({ principal: 100000, annualRate: 10, months: 12.5 }), "fractional months");
  throws(() => C.emi({ principal: 100000, annualRate: 40.01, months: 12 }), "rate above 40%");
  throws(() => C.emi({ principal: 100000, annualRate: -0.5, months: 12 }), "negative rate");
});

/* ---------------- 5. Retirement ---------------- */
for (const c of ref.cases.retirement) {
  test("retirement", `Corpus runs out exactly at life expectancy (cash-flow simulation) — ${c.name}`, () => {
    const o = C.retirement(c.input);
    // independent simulation: start retirement with exactly the corpus, withdraw monthly in advance, grow at the post-retirement rate
    let bal = o.corpus; const rp = c.input.postReturn / 1200, i = c.input.inflation / 100;
    for (let k = 0; k < o.yearsInRetirement; k++) for (let j = 0; j < 12; j++) bal = (bal - o.monthlyAtRetirement * Math.pow(1 + i, k)) * (1 + rp);
    close(bal, 0, "money left at life expectancy", 0, Math.max(1e-6, o.corpus * 1e-10));
    // the required SIP, run through the SIP formula, fills the shortfall exactly
    if (o.shortfall > 0) close(C.annuityFV(o.monthlyInvestment, c.input.preReturn / 1200, o.monthsToRetirement, true), o.shortfall, "SIP fills shortfall");
    else eq(o.monthlyInvestment, 0, "no SIP when savings are enough");
    const atRet = o.path.find((p) => p.age === c.input.retireAge);
    close(atRet.balance, Math.max(o.corpus, o.savingsAtRetirement), "balance on retirement day");
    return `corpus ${C.formatINR(o.corpus)}, SIP ${C.formatINR(o.monthlyInvestment)}/month`;
  });
}
test("retirement", "Expenses are projected with compound inflation", () => {
  const o = C.retirement({ currentAge: 30, retireAge: 60, lifeExpectancy: 85, monthlyExpense: 50000, inflation: 6, preReturn: 12, postReturn: 7 });
  close(o.monthlyAtRetirement, 50000 * Math.pow(1.06, 30), "monthly"); close(o.annualAtRetirement, o.monthlyAtRetirement * 12, "annual");
  eq(o.yearsToRetirement, 30, "years to retire"); eq(o.existingSavings, 0, "savings default to 0");
});
test("retirement", "Zero returns and zero inflation: corpus = expenses × months (the only case where simple multiplication is right)", () => {
  const o = C.retirement({ currentAge: 40, retireAge: 55, lifeExpectancy: 80, monthlyExpense: 20000, inflation: 0, preReturn: 0, postReturn: 0 });
  eq(o.corpus, 20000 * 12 * 25, "corpus"); close(o.monthlyInvestment, o.corpus / (15 * 12), "sip");
});
test("retirement", "Corpus is not simple multiplication when there is inflation and return", () => {
  const o = C.retirement({ currentAge: 30, retireAge: 60, lifeExpectancy: 85, monthlyExpense: 50000, inflation: 6, preReturn: 12, postReturn: 7 });
  ok(Math.abs(o.corpus - o.annualAtRetirement * 25) > 1000, "differs from expenses × years");
});
test("retirement", "Surplus is shown instead of a negative investment", () => {
  const o = C.retirement({ currentAge: 50, retireAge: 58, lifeExpectancy: 80, monthlyExpense: 10000, inflation: 4, preReturn: 10, postReturn: 6, existingSavings: 50000000 });
  eq(o.shortfall, 0, "shortfall"); eq(o.monthlyInvestment, 0, "sip"); ok(o.surplus > 0, "surplus");
});
test("retirement", "Rejects invalid inputs", () => {
  const base = { currentAge: 30, retireAge: 60, lifeExpectancy: 85, monthlyExpense: 50000, inflation: 6, preReturn: 12, postReturn: 7 };
  throws(() => C.retirement({ ...base, retireAge: 30 }), "retire age = current age");
  throws(() => C.retirement({ ...base, retireAge: 25 }), "retire age below current age");
  throws(() => C.retirement({ ...base, lifeExpectancy: 60 }), "life expectancy = retire age");
  throws(() => C.retirement({ ...base, currentAge: 17 }), "age under 18");
  throws(() => C.retirement({ ...base, currentAge: 30.5 }), "fractional age");
  throws(() => C.retirement({ ...base, monthlyExpense: 999 }), "expenses under ₹1,000");
  throws(() => C.retirement({ ...base, inflation: 16 }), "inflation above 15%");
  throws(() => C.retirement({ ...base, existingSavings: -1 }), "negative savings");
  const v = C.validate.retirement({ ...base, currentAge: 45, retireAge: 40 });
  ok(!v.ok && /greater than your current age/.test(v.errors.retireAge), "error names the retirement age field");
});

/* ---------------- 6. Inflation ---------------- */
test("inflation", "Spec example: ₹1,00,000 at 6% for 10 years ≈ ₹1,79,085", () => {
  const o = C.inflation({ amount: 100000, rate: 6, years: 10 });
  eq(C.roundTo(o.futureCost), 179085, "future cost"); eq(C.roundTo(o.extraCost), 79085, "extra cost");
  eq(C.roundTo(o.purchasingPower), 55839, "today's money is worth");
  return C.formatINR(o.futureCost, 2);
});
test("inflation", "Purchasing power is the mirror of future cost", () => {
  const o = C.inflation({ amount: 250000, rate: 7.3, years: 18 });
  close(o.futureCost * o.purchasingPower, 250000 * 250000, "PV × FV = A²"); close(o.powerLossPct, (1 - 1 / Math.pow(1.073, 18)) * 100, "loss %");
});
test("inflation", "Zero inflation changes nothing", () => {
  const o = C.inflation({ amount: 100000, rate: 0, years: 30 });
  eq(o.futureCost, 100000, "future"); eq(o.extraCost, 0, "extra"); eq(o.purchasingPower, 100000, "power");
});
test("inflation", "Rejects invalid inputs", () => {
  throws(() => C.inflation({ amount: 0, rate: 6, years: 10 }), "zero amount");
  throws(() => C.inflation({ amount: 1000, rate: 21, years: 10 }), "rate above 20%");
  throws(() => C.inflation({ amount: 1000, rate: 6, years: 51 }), "51 years");
});

/* ---------------- 7. Goal ---------------- */
for (const c of ref.cases.goal) {
  test("goal", `Monthly SIP plus grown savings reaches the goal exactly (simulation) — ${c.name}`, () => {
    const o = C.goal(c.input);
    let bal = c.input.savings; const r = c.input.annualRate / 1200;
    for (let m = 0; m < o.months; m++) bal = (bal + o.monthlySIP) * (1 + r);
    if (o.surplus > 0) close(bal, o.futureCost + o.surplus, "savings = goal + surplus");
    else close(bal, o.futureCost, "balance at goal date");
    ok(o.monthlySIP >= 0, "SIP is never negative");
    close(o.yearly[o.yearly.length - 1].total, Math.max(o.futureCost, o.savingsFV), "chart ends at the goal");
    return o.surplus > 0 ? `surplus ${C.formatINR(o.surplus)}` : `SIP ${C.formatINR(o.monthlySIP)}/month`;
  });
}
test("goal", "Surplus instead of negative SIP when savings already cover the goal", () => {
  const o = C.goal({ name: "Car", cost: 500000, years: 5, inflation: 6, savings: 1000000, annualRate: 10 });
  eq(o.monthlySIP, 0, "sip"); eq(o.remaining, 0, "remaining"); ok(o.surplus > 0, "surplus"); eq(o.name, "Car", "name");
});
test("goal", "Rejects invalid inputs", () => {
  const base = { cost: 1000000, years: 5, inflation: 6, savings: 0, annualRate: 12 };
  throws(() => C.goal({ ...base, cost: 999 }), "cost under ₹1,000");
  throws(() => C.goal({ ...base, years: 0 }), "0 years");
  throws(() => C.goal({ ...base, savings: -5 }), "negative savings");
  throws(() => C.goal({ ...base, annualRate: 25 }), "return above 20%");
  throws(() => C.goal({ ...base, name: "x".repeat(41) }), "goal name too long");
});

/* ---------------- 8. Home loan ---------------- */
test("homeLoan", "Loan is price minus down payment, and the EMI matches the EMI calculator", () => {
  const h = C.homeLoan({ price: 8000000, downPct: 20, annualRate: 8.5, years: 20 });
  eq(h.loan, 6400000, "loan"); eq(h.downPayment, 1600000, "down payment");
  close(h.emi, C.emi({ principal: 6400000, annualRate: 8.5, months: 240 }).emi, "same EMI as EMI calculator");
  close(h.totalCost, h.downPayment + h.loan + h.totalInterest, "total cost = down payment + loan + interest");
  close(h.suggestedTakeHome, h.emi / 0.4, "take-home = EMI ÷ 40%");
  eq(h.schedule[h.schedule.length - 1].closing, 0, "loan closes at ₹0");
  return "EMI " + C.formatINR(h.emi) + " on " + C.formatINR(h.loan);
});
test("homeLoan", "Zero interest home loan", () => {
  const h = C.homeLoan({ price: 1000000, downPct: 0, annualRate: 0, years: 10 });
  close(h.emi, 1000000 / 120, "emi"); eq(h.totalInterest, 0, "interest"); close(h.totalCost, 1000000, "total cost");
});
test("homeLoan", "Rejects invalid inputs", () => {
  const base = { price: 8000000, downPct: 20, annualRate: 8.5, years: 20 };
  throws(() => C.homeLoan({ ...base, price: 99999 }), "price under ₹1 lakh");
  throws(() => C.homeLoan({ ...base, downPct: 91 }), "down payment above 90%");
  throws(() => C.homeLoan({ ...base, years: 31 }), "31 years");
  throws(() => C.homeLoan({ ...base, years: 7.5 }), "fractional years");
  throws(() => C.homeLoan({ ...base, price: 100000, downPct: 95 }), "down payment above limit");
  const v = C.validate.homeLoan({ ...base, price: 100000, downPct: 90 });
  ok(!v.ok && /at least ₹10,000/.test(v.errors.downPct), "loan below ₹10,000 is explained on the down-payment field");
});

/* ---------------- 9. helpers ---------------- */
test("helpers", "Parses what customers type", () => {
  eq(C.parseNumber("1,00,000"), 100000, "Indian commas"); eq(C.parseNumber("100,000"), 100000, "Western commas");
  eq(C.parseNumber("₹ 5,000"), 5000, "rupee sign"); eq(C.parseNumber("7.5%"), 7.5, "percent sign"); eq(C.parseNumber(" 12 "), 12, "spaces");
  eq(C.parseNumber(".5"), 0.5, "leading dot"); eq(C.parseNumber("0"), 0, "zero");
});
test("helpers", "Rejects text that is not a valid number", () => {
  for (const bad of ["", "   ", "abc", "12abc", "1.2.3", "-5", "5e3", "₹", null, undefined, NaN, Infinity, "1/2"]) ok(Number.isNaN(C.parseNumber(bad)), "should reject " + JSON.stringify(String(bad)));
});
test("helpers", "Rounding is half-up and free of binary artefacts", () => {
  eq(C.roundTo(1.005, 2), 1.01, "1.005"); eq(C.roundTo(2.5), 3, "2.5"); eq(C.roundTo(-2.5), -3, "-2.5"); eq(C.roundTo(0.1 + 0.2, 2), 0.3, "0.1+0.2");
  eq(C.roundTo(1234567.4999), 1234567, "just below half"); eq(C.roundTo(999999999.5), 1000000000, "large half"); eq(C.roundTo(1e-12, 2), 0, "tiny");
});
test("helpers", "Reconciled rounding keeps rounded parts equal to the rounded total", () => {
  const parts = [0.4, 0.4, 0.4], r = C.reconcile(parts);
  eq(r.reduce((a, b) => a + b, 0), C.roundTo(1.2), "sum"); eq(r.join(","), "0,1,0", "parts");
  const many = Array.from({ length: 30 }, (_, i) => 33333.3333 + i * 0.37), rm = C.reconcile(many);
  eq(rm.reduce((a, b) => a + b, 0), C.roundTo(many.reduce((a, b) => a + b, 0)), "30 parts");
});
test("helpers", "Indian number formatting", () => {
  eq(C.formatIndian(0), "0", "0"); eq(C.formatIndian(999), "999", "999"); eq(C.formatIndian(1000), "1,000", "1000");
  eq(C.formatIndian(100000), "1,00,000", "lakh"); eq(C.formatIndian(10000000), "1,00,00,000", "crore");
  eq(C.formatIndian(1000000000), "1,00,00,00,000", "100 crore"); eq(C.formatIndian(123456.789, 2), "1,23,456.79", "decimals");
  eq(C.formatINR(179084.77), "₹1,79,085", "rupees"); eq(C.formatINR(-1500), "−₹1,500", "negative");
});
test("helpers", "Amounts in words", () => {
  eq(C.inWords(1161695), "₹11.62 lakh", "lakh"); eq(C.inWords(31058482), "₹3.11 crore", "crore"); eq(C.inWords(10000000), "₹1 crore", "1 crore"); eq(C.inWords(85000), "₹85,000", "under a lakh");
});
test("helpers", "Validation messages are customer-friendly", () => {
  const v = C.validate.sip({ monthly: 100, annualRate: 12, years: 10 });
  eq(v.errors.monthly, "Monthly investment must be between ₹500 and ₹10,00,000.", "message");
  eq(C.validate.sip({ monthly: NaN, annualRate: 12, years: 10 }).errors.monthly, "Enter a number for monthly investment.", "NaN message");
  eq(C.validate.sip({ monthly: 5000, annualRate: 12, years: 2.5 }).errors.years, "Enter whole years for investment duration.", "integer message");
});

/* ---------------- run + report ---------------- */
const started = new Date();
const summary = [];
const lines = [];
let failed = 0, total = 0;
for (const g of order) {
  const list = groups[g] || [];
  let pass = 0;
  const rows = [];
  for (const t of list) {
    total++;
    try { const note = t.fn(); pass++; rows.push({ ok: true, name: t.name, note: note || "" }); }
    catch (e) { failed++; rows.push({ ok: false, name: t.name, note: e.message }); }
  }
  const verified = pass === list.length && list.length > 0;
  summary.push({ g, pass, total: list.length, verified });
  console.log(`\n${titles[g]} — ${pass}/${list.length} ${verified ? "VERIFIED" : "NOT VERIFIED"}`);
  rows.forEach((r) => console.log(`  ${r.ok ? "✓" : "✗"} ${r.name}${r.ok ? "" : "\n      " + r.note}`));
  lines.push(`\n## ${titles[g]} — ${verified ? "✅ Verified" : "❌ Not verified"} (${pass}/${list.length})\n`, "| | Test | Result |", "|---|---|---|",
    ...rows.map((r) => `| ${r.ok ? "✅" : "❌"} | ${r.name.replace(/\|/g, "/")} | ${r.note.replace(/\|/g, "/")} |`));
}
const md = [
  "# RC Capital — calculator test report",
  "",
  `Generated by \`node tests/run-tests.js\` on ${started.toISOString().replace("T", " ").slice(0, 19)} UTC (Node ${process.version}).`,
  "",
  "Each calculator is checked three ways: against independent reference values computed in Python with 50-digit decimal arithmetic and month-by-month simulation (`tests/reference_calcs.py`), against properties that must always hold (schedules close at ₹0, zero-rate cases, cross-checks between calculators), and with invalid, minimum, maximum and fractional inputs. Reference tolerance: relative 1e-9.",
  "",
  "A calculator is marked verified only when every one of its tests passes.",
  "",
  "| Calculator | Tests passed | Status |",
  "|---|---|---|",
  ...summary.map((s) => `| ${titles[s.g]} | ${s.pass}/${s.total} | ${s.verified ? "✅ Verified" : "❌ Not verified"} |`),
  "",
  `**Total: ${total - failed}/${total} passed.**`,
  ...lines,
  "",
].join("\n");
fs.writeFileSync(path.join(__dirname, "TEST-REPORT.md"), md, "utf8");

/* Publish the verified status for the website. The fingerprint ties it to this exact engine file:
   the page shows "Verified" only if the engine it loads has the same fingerprint, so any later change
   to the maths hides the badge until these tests are run again. Shared helpers count towards every calculator. */
const engineText = fs.readFileSync(path.join(__dirname, "..", "js", "calc-engine.js"), "utf8").replace(/\r\n/g, "\n");
const fingerprint = require("crypto").createHash("sha256").update(engineText, "utf8").digest("hex");
const helpers = summary.find((x) => x.g === "helpers");
const status = {};
summary.filter((x) => x.g !== "helpers").forEach((x) => {
  status[x.g] = { passed: x.pass + helpers.pass, total: x.total + helpers.total, verified: x.verified && helpers.verified };
});
const js = `/* Generated by tests/run-tests.js on ${started.toISOString().slice(0, 10)}. Do not edit by hand: run the tests again. */
window.RC = window.RC || {};
RC.VERIFICATION = ${JSON.stringify({ date: started.toISOString().slice(0, 10), engineSha256: fingerprint, calculators: status }, null, 2)};
`;
fs.writeFileSync(path.join(__dirname, "..", "js", "calc-verification.js"), js, "utf8");
console.log(`\n${total - failed}/${total} tests passed. Report: tests/TEST-REPORT.md`);
process.exit(failed ? 1 : 0);
