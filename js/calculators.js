/* RC Capital — calculator widgets (interface only).
   Every number shown here comes from js/calc-engine.js (RC.calc); this file only collects
   inputs, validates them through the engine, and presents results. Nothing is hardcoded. */
(function () {
  const C = RC.calc, L = C.LIMITS, U = C.unchecked;
  const esc = (s) => RC.util.esc(s);
  const R = (n, dp = 0) => C.roundTo(n, dp);
  const inr = (n, dp = 0) => C.formatINR(n, dp);
  const pct = (x) => +(+x).toFixed(2) + "%";
  const yrs = (n) => n + (n === 1 ? " year" : " years");
  const mos = (n) => n + (n === 1 ? " month" : " months");
  const about = (n) => (Math.abs(n) >= 1e5 ? "about " + C.inWords(n) : "");
  const rate6 = (r) => String(+r.toFixed(8));
  const GOLD = "#ebcb7e", ROSE = "#d08c9a";
  const DISCLAIMER = "These calculations are estimates based on the information and assumptions provided. Actual investment returns, inflation, loan conditions and financial requirements may differ. Market-linked investments are subject to market risks. These results are not guaranteed.";

  /* ================= RC.math — shared helpers used by the hero widget and the customer app ================= */
  RC.math = {
    /** Start-of-month SIP with optional yearly step-up. */
    sip(monthly, ratePa, years, stepUpPct = 0) {
      const r = ratePa / 1200, yearly = [];
      let value = 0, invested = 0, amt = monthly;
      for (let y = 1; y <= years; y++) {
        value = value * Math.pow(1 + r, 12) + C.annuityFV(amt, r, 12, true);
        invested += amt * 12;
        yearly.push({ y, value, invested });
        amt *= 1 + stepUpPct / 100;
      }
      return { value, invested, gain: value - invested, yearly };
    },
    emi(principal, ratePa, years) {
      const o = U.emi({ principal, annualRate: ratePa, months: Math.max(1, Math.round(years * 12)) });
      return { emi: o.emi, total: o.totalPayment, interest: o.totalInterest, yearly: o.yearly.map((y) => ({ y: y.year, principal: y.principal, interest: y.interest, balance: y.closing })) };
    },
    fv: (pv, ratePa, years) => pv * Math.pow(1 + ratePa / 100, years),
    sipNeeded: (target, ratePa, years) => C.instalmentFor(target, ratePa / 1200, Math.max(1, Math.round(years * 12)), true),
    /** Retirement plan for the customer app: same model as the free planner, plus an existing monthly SIP. */
    retirement(p) {
      const o = U.retirement({ currentAge: p.age, retireAge: p.retireAge, lifeExpectancy: p.life, monthlyExpense: p.expense, inflation: p.inflation, preReturn: p.preReturn, postReturn: p.postReturn, existingSavings: p.current || 0 });
      const r = p.preReturn / 1200, M = o.monthsToRetirement, sip = p.sip || 0;
      const sipFV = C.annuityFV(sip, r, M, true);
      const gap = Math.max(0, o.corpus - o.savingsAtRetirement - sipFV);
      const need = M > 0 ? C.instalmentFor(gap, r, M, true) : gap;
      const path = []; let v = p.current || 0;
      for (let y = 0; y <= o.yearsToRetirement; y++) { path.push({ y: p.age + y, v }); for (let m = 0; m < 12; m++) v = (v + sip + need) * (1 + r); }
      return { yrs: o.yearsToRetirement, expAtRet: o.monthlyAtRetirement, corpus: o.corpus, curFV: o.savingsAtRetirement, sipFV, gap, need, path };
    },
  };

  /* ================= small view helpers ================= */
  const stat = (label, value, cls = "") => `<div class="${cls}"><small>${label}</small><b class="num">${value}</b></div>`;
  const steps = (items) => `<ol class="calc-steps">${items.map((s) => `<li>${s}</li>`).join("")}</ol>`;
  const f = (s) => `<span class="calc-formula">${s}</span>`;
  function table(head, rows, opts = {}) {
    return `<div class="calc-table-wrap"${opts.tall ? ' data-tall' : ""}><table class="table calc-table"><caption class="sr-only">${opts.caption || ""}</caption>
      <thead><tr>${head.map((h, i) => `<th scope="col"${i ? ' class="r"' : ""}>${h}</th>`).join("")}</tr></thead>
      <tbody>${rows.map((r) => `<tr>${r.map((c, i) => (i ? `<td class="r num">${c}</td>` : `<th scope="row">${c}</th>`)).join("")}</tr>`).join("")}</tbody>
      ${opts.foot ? `<tfoot><tr>${opts.foot.map((c, i) => (i ? `<td class="r num">${c}</td>` : `<th scope="row">${c}</th>`)).join("")}</tr></tfoot>` : ""}</table></div>`;
  }
  const details = (summary, body, open) => `<details class="calc-details"${open ? " open" : ""}><summary>${summary}</summary><div class="calc-details-body">${body}</div></details>`;
  const RETURN_HINT = "Long-term equity funds are often assumed at 10–12% a year; deposits and debt funds usually earn less. Returns are not guaranteed, so a lower figure gives a more cautious estimate.";
  const INFLATION_HINT = "Prices in India have risen by roughly 4–7% a year in recent years. Education and healthcare costs often rise faster.";

  /* ================= calculator definitions ================= */
  const defs = [
    /* ---------------- SIP ---------------- */
    {
      id: "sip", kind: "sip", name: "SIP", icon: "growth", title: "SIP calculator",
      desc: "See how a fixed monthly investment could grow over time.",
      fields: [
        { k: "monthly", sMin: 500, sMax: 200000, step: 500, def: 5000, hint: "The amount you plan to invest every month. Minimum ₹500." },
        { k: "annualRate", sMin: 1, sMax: 30, step: 0.5, def: 12, hint: RETURN_HINT },
        { k: "years", sMin: 1, sMax: 40, step: 1, def: 10, hint: "How long you will keep investing: 1 to 40 years." },
      ],
      toggles: [{ k: "timing", label: "When is each instalment invested?", def: "begin", options: [["begin", "Start of the month"], ["end", "End of the month"]] }],
      compute: (v) => C.sip(v),
      view(o, v) {
        const matD = R(o.maturity), invD = R(o.invested), gainD = matD - invD;
        const when = v.timing === "begin" ? "start" : "end";
        return {
          big: inr(matD), bigLabel: `Estimated maturity value after ${yrs(v.years)}`, words: about(matD),
          stats: [stat("Total investment", inr(invD)), stat("Estimated returns", inr(gainD)), stat("Investment duration", yrs(v.years)), stat("Assumed annual return", pct(v.annualRate))],
          donut: { items: [{ label: "Total investment", value: invD, color: ROSE }, { label: "Estimated returns", value: gainD, color: GOLD }], center: { value: matD ? Math.round((gainD / matD) * 100) + "%" : "0%", label: "is returns" } },
          area: { title: "Growth year by year", labels: o.yearly.map((y) => "Yr " + y.year), series: [{ name: "Estimated value", values: o.yearly.map((y) => y.value), color: GOLD }, { name: "Total invested", values: o.yearly.map((y) => y.invested), color: ROSE, fill: false, dash: "4 4" }] },
          legend: [["Estimated value", GOLD], ["Total invested", ROSE]],
          note: `Assumes each instalment is invested at the ${when} of the month and returns are added monthly.`,
          summary: `<p>If you invest <b>${inr(v.monthly)}</b> at the ${when} of every month for <b>${yrs(v.years)}</b>, you will put in <b>${inr(invD)}</b> in total (${o.instalments} instalments).</p>
            <p>${v.annualRate > 0 ? `If your investments earn <b>${pct(v.annualRate)}</b> a year, they could grow to <b>${inr(matD)}</b>. That is <b>${inr(gainD)}</b> more than you invested, earned through compounding: returns themselves start earning returns.` : `With a 0% return, your money does not grow, so the maturity value is the same as the amount you invest.`}</p>`,
          method: steps([
            `Monthly rate: ${f(`r = ${pct(v.annualRate)} ÷ 12 ÷ 100 = ${rate6(o.monthlyRate)}`)}`,
            `Number of instalments: ${f(`n = ${v.years} × 12 = ${o.instalments}`)}`,
            o.monthlyRate === 0
              ? `With a 0% return the value is simply ${f(`P × n = ${inr(v.monthly)} × ${o.instalments} = ${inr(matD)}`)}`
              : v.timing === "begin"
                ? `Instalments at the start of the month: ${f(`FV = P × [((1 + r)<sup>n</sup> − 1) ÷ r] × (1 + r) = ${inr(matD)}`)}`
                : `Instalments at the end of the month: ${f(`FV = P × [((1 + r)<sup>n</sup> − 1) ÷ r] = ${inr(matD)}`)}`,
            `Estimated returns = maturity value − total investment = ${f(`${inr(matD)} − ${inr(invD)} = ${inr(gainD)}`)}`,
          ]) + `<p class="small muted">Calculated in full precision; figures are rounded to the nearest rupee only for display.</p>`,
          table: details("See the year-by-year breakdown", table(["Year", "Total invested", "Estimated value", "Estimated returns"], o.yearly.map((y) => { const a = R(y.invested), b = R(y.value); return [String(y.year), inr(a), inr(b), inr(b - a)]; }), { caption: "SIP growth by year" })),
          live: `Estimated maturity value ${inr(matD)}. Total investment ${inr(invD)}. Estimated returns ${inr(gainD)}.`,
        };
      },
    },

    /* ---------------- Lumpsum ---------------- */
    {
      id: "lumpsum", kind: "lumpsum", name: "Lumpsum", icon: "wallet", title: "Lumpsum calculator",
      desc: "See what a one-time investment could be worth in the future.",
      fields: [
        { k: "amount", sMin: 5000, sMax: 10000000, step: 5000, def: 100000, hint: "The amount you invest once, today." },
        { k: "annualRate", sMin: 1, sMax: 30, step: 0.5, def: 12, hint: RETURN_HINT },
        { k: "years", sMin: 1, sMax: 40, step: 1, def: 10, hint: "How long the money stays invested: 1 to 40 years." },
      ],
      compute: (v) => C.lumpsum(v),
      view(o, v) {
        const finD = R(o.finalValue), amtD = R(v.amount), gainD = finD - amtD;
        return {
          big: inr(finD), bigLabel: `Estimated final value after ${yrs(v.years)}`, words: about(finD),
          stats: [stat("Initial investment", inr(amtD)), stat("Estimated wealth gained", inr(gainD)), stat("Investment period", yrs(v.years)), stat("Assumed annual return", pct(v.annualRate))],
          donut: { items: [{ label: "Initial investment", value: amtD, color: ROSE }, { label: "Wealth gained", value: gainD, color: GOLD }], center: { value: amtD ? (finD / amtD).toFixed(2) + "×" : "1×", label: "your money" } },
          area: { title: "Growth year by year", labels: o.yearly.map((y) => (y.year ? "Yr " + y.year : "Now")), series: [{ name: "Estimated value", values: o.yearly.map((y) => y.value), color: GOLD }, { name: "Initial investment", values: o.yearly.map(() => v.amount), color: ROSE, fill: false, dash: "4 4" }] },
          legend: [["Estimated value", GOLD], ["Initial investment", ROSE]],
          note: "Assumes returns are added once a year and the money is not withdrawn.",
          summary: `<p>If you invest <b>${inr(amtD)}</b> today and leave it for <b>${yrs(v.years)}</b>${v.annualRate > 0 ? `, earning <b>${pct(v.annualRate)}</b> a year, it could grow to <b>${inr(finD)}</b>. You would gain <b>${inr(gainD)}</b>, and your money would be about <b>${(finD / amtD).toFixed(2)} times</b> what you started with.` : ` with a 0% return, it stays at <b>${inr(amtD)}</b>.`}</p>`,
          method: steps([
            `Annual rate: ${f(`R = ${pct(v.annualRate)} ÷ 100 = ${rate6(v.annualRate / 100)}`)}`,
            `Final value: ${f(`FV = P × (1 + R)<sup>T</sup> = ${inr(v.amount)} × (1 + ${rate6(v.annualRate / 100)})<sup>${v.years}</sup> = ${inr(finD)}`)}`,
            `Wealth gained = final value − initial investment = ${f(`${inr(finD)} − ${inr(amtD)} = ${inr(gainD)}`)}`,
          ]) + `<p class="small muted">Returns compound once a year. Calculated in full precision and rounded only for display.</p>`,
          table: details("See the year-by-year breakdown", table(["Year", "Estimated value", "Wealth gained"], o.yearly.slice(1).map((y) => { const b = R(y.value); return [String(y.year), inr(b), inr(b - amtD)]; }), { caption: "Lumpsum growth by year" })),
          live: `Estimated final value ${inr(finD)}. Wealth gained ${inr(gainD)}.`,
        };
      },
    },

    /* ---------------- EMI ---------------- */
    {
      id: "emi", kind: "emi", name: "EMI", icon: "receipt", title: "EMI calculator",
      desc: "Estimate the monthly repayment on a loan and how much of it is interest.",
      fields: [
        { k: "principal", sMin: 10000, sMax: 20000000, step: 10000, def: 1000000, hint: "The amount you plan to borrow." },
        { k: "annualRate", sMin: 1, sMax: 30, step: 0.05, def: 10, hint: "The yearly interest rate quoted by your lender (reducing balance)." },
        { k: "tenure", limit: (s) => (s.opts.unit === "years" ? L.emi.years : L.emi.months), sMin: 1, sMax: (s) => (s.opts.unit === "years" ? 30 : 360), step: 1, def: 5, hint: (s) => (s.opts.unit === "years" ? "1 to 30 years." : "1 to 360 months.") },
      ],
      toggles: [{ k: "unit", label: "Loan duration in", def: "years", options: [["years", "Years"], ["months", "Months"]],
        onChange(s, from, to) { const t = s.vals.tenure; if (!Number.isFinite(t)) return; s.vals.tenure = to === "months" ? Math.min(360, Math.round(t * 12)) : Math.min(30, Math.max(1, Math.round(t / 12))); } }],
      months: (v, s) => (s.opts.unit === "years" ? v.tenure * 12 : v.tenure),
      validate(v, s) { const e = C.validate.emi({ principal: v.principal, annualRate: v.annualRate, months: s.opts.unit === "years" ? v.tenure * 12 : v.tenure }).errors; if (e.months) { e.tenure = C.checkField(s.opts.unit === "years" ? L.emi.years : L.emi.months, v.tenure) || e.months; delete e.months; } return e; },
      compute: (v, s) => C.emi({ principal: v.principal, annualRate: v.annualRate, months: s.opts.unit === "years" ? v.tenure * 12 : v.tenure }),
      view(o, v, s) {
        const pD = R(o.principal), iD = R(o.totalInterest), tD = pD + iD, n = o.months;
        const dur = n % 12 === 0 ? yrs(n / 12) : n > 12 ? `${mos(n)} (${Math.floor(n / 12)} yr ${n % 12} mo)` : mos(n);
        const yp = C.reconcile(o.yearly.map((y) => y.principal)), yi = C.reconcile(o.yearly.map((y) => y.interest));
        let bal = pD;
        const yRows = o.yearly.map((y, k) => { bal -= yp[k]; return [y.months === 12 ? String(y.year) : `${y.year} (${mos(y.months)})`, inr(yp[k]), inr(yi[k]), inr(yp[k] + yi[k]), inr(bal)]; });
        const mp = C.reconcile(o.schedule.map((m) => m.principal), 2), mi = C.reconcile(o.schedule.map((m) => m.interest), 2);
        let mb = R(o.principal, 2);
        const mRows = o.schedule.map((m, k) => { mb = R(mb - mp[k], 2); return [String(m.month), inr(mp[k] + mi[k], 2), inr(mp[k], 2), inr(mi[k], 2), inr(mb, 2)]; });
        const ls = o.lenderSchedule;
        const ys = o.yearly.length > 15 ? o.yearly.filter((_, i) => i % Math.ceil(o.yearly.length / 12) === 0 || i === o.yearly.length - 1) : o.yearly;
        return {
          big: inr(o.emi), bigLabel: "Your estimated monthly EMI", words: "",
          stats: [stat("Principal amount", inr(pD)), stat("Total interest", inr(iD)), stat("Total repayment", inr(tD)), stat("Loan duration", dur)],
          donut: { items: [{ label: "Principal", value: pD, color: GOLD }, { label: "Interest", value: iD, color: ROSE }], center: { value: tD ? Math.round((iD / tD) * 100) + "%" : "0%", label: "is interest" } },
          bars: { title: "Principal and interest paid each year", labels: ys.map((y) => "Yr " + y.year), series: [{ name: "Principal", values: ys.map((y) => y.principal), color: GOLD }, { name: "Interest", values: ys.map((y) => y.interest), color: ROSE }] },
          legend: [["Principal", GOLD], ["Interest", ROSE]],
          note: "Assumes a fixed interest rate, monthly repayments and interest on the reducing balance. Processing fees and insurance are not included.",
          summary: `<p>To repay <b>${inr(pD)}</b> over <b>${dur}</b> at <b>${pct(v.annualRate)}</b> a year, you would pay about <b>${inr(o.emi)}</b> every month.</p>
            <p>${iD > 0 ? `Over the full loan you would repay <b>${inr(tD)}</b>: the <b>${inr(pD)}</b> you borrowed plus <b>${inr(iD)}</b> in interest. Early EMIs are mostly interest; as the balance falls, more of each EMI goes towards the principal.` : "With 0% interest, you repay only the amount you borrowed, split equally across the instalments."}</p>`,
          method: steps([
            `Monthly rate: ${f(`r = ${pct(v.annualRate)} ÷ 12 ÷ 100 = ${rate6(o.monthlyRate)}`)}`,
            `Number of instalments: ${f(`n = ${n}`)}`,
            o.monthlyRate === 0 ? `With 0% interest: ${f(`EMI = P ÷ n = ${inr(pD)} ÷ ${n} = ${inr(o.emi, 2)}`)}` : `${f(`EMI = P × r × (1 + r)<sup>n</sup> ÷ [(1 + r)<sup>n</sup> − 1] = ${inr(o.emi, 2)}`)}`,
            `Each month, interest = outstanding balance × r. The rest of the EMI reduces the balance, which reaches exactly ₹0 after the last instalment.`,
          ]) + (o.monthlyRate > 0 ? `<p class="small muted">Lenders usually round the EMI to the nearest rupee (${inr(ls.emi)}). In that case the ${ls.instalments === n ? "last" : `${ls.instalments}th and final`} instalment is adjusted to ${inr(ls.lastInstalment, 2)} so the loan closes at exactly ₹0.</p>` : ""),
          table: details("See the repayment schedule (amortisation)", `<div class="calc-seg" role="group" aria-label="Schedule view"><button type="button" aria-pressed="true" data-sched="y">Yearly summary</button><button type="button" aria-pressed="false" data-sched="m">Month by month</button></div>
            <div data-sched-view="y">${table(["Year", "Principal paid", "Interest paid", "Total paid", "Balance left"], yRows, { caption: "Yearly repayment summary", foot: ["Total", inr(pD), inr(iD), inr(tD), inr(0)] })}</div>
            <div data-sched-view="m" hidden>${table(["Month", "EMI", "Principal", "Interest", "Balance left"], mRows, { caption: "Monthly amortisation schedule", tall: true })}</div>
            <p class="small muted">Rows are rounded so that they add up exactly to the totals.</p>`),
          live: `Monthly EMI ${inr(o.emi)}. Total interest ${inr(iD)}. Total repayment ${inr(tD)}.`,
          after(root) {
            root.querySelectorAll("[data-sched]").forEach((b) => b.addEventListener("click", () => {
              root.querySelectorAll("[data-sched]").forEach((x) => x.setAttribute("aria-pressed", x === b));
              root.querySelectorAll("[data-sched-view]").forEach((x) => (x.hidden = x.dataset.schedView !== b.dataset.sched));
            }));
          },
        };
      },
    },

    /* ---------------- Retirement ---------------- */
    {
      id: "retire", kind: "retirement", name: "Retirement", icon: "sun", title: "Retirement planner",
      desc: "Estimate how much money you may need when you stop working, and how much to invest every month to get there.",
      fields: [
        { k: "currentAge", sMin: 18, sMax: 75, step: 1, def: 30 },
        { k: "retireAge", label: "Expected retirement age", sMin: 30, sMax: 80, step: 1, def: 60 },
        { k: "monthlyExpense", label: "Current monthly household expenses", sMin: 5000, sMax: 500000, step: 1000, def: 50000, hint: "What your household spends in a typical month today (rent, food, bills, travel and so on)." },
        { k: "inflation", label: "Expected annual inflation", sMin: 0, sMax: 15, step: 0.5, def: 6, hint: INFLATION_HINT },
        { k: "preReturn", label: "Expected annual return before retirement", sMin: 0, sMax: 20, step: 0.5, def: 12, hint: RETURN_HINT },
        { k: "postReturn", label: "Expected annual return during retirement", sMin: 0, sMax: 15, step: 0.5, def: 7, hint: "After retiring, most people move to safer investments, which usually earn less." },
        { k: "lifeExpectancy", label: "Expected life expectancy", sMin: 50, sMax: 100, step: 1, def: 85, hint: "Plan for a long life: running out of money late in life is the bigger risk." },
        { k: "existingSavings", label: "Savings already set aside for retirement", sMin: 0, sMax: 50000000, step: 50000, def: 0, more: true, hint: "Optional. EPF, PPF, NPS or investments you have already earmarked for retirement." },
      ],
      moreTitle: "Savings you already have (optional)",
      moreLabel: (v) => (v.existingSavings > 0 ? `${inr(v.existingSavings)} included in the plan` : "Not included: add EPF, PPF, NPS or other retirement savings to see a lower monthly investment"),
      compute: (v) => C.retirement(v),
      view(o, v) {
        const corD = R(o.corpus), savD = R(o.savingsAtRetirement), shortD = R(o.shortfall), surD = R(o.surplus);
        const naive = o.annualAtRetirement * o.yearsInRetirement;
        const cmp = Math.abs(o.corpus - naive) < 1 ? "the same as" : o.corpus < naive ? "less than" : "more than";
        const why = o.corpus < naive ? "because the money you have not yet spent keeps earning a return" : o.corpus > naive ? "because your expenses keep rising with inflation faster than the remaining money earns" : "because returns and inflation cancel out in this case";
        return {
          big: inr(corD), bigLabel: `Estimated retirement corpus needed at age ${v.retireAge}`, words: about(corD),
          stats: [
            stat(shortD > 0 ? "Estimated monthly investment needed" : "Monthly investment needed", inr(o.monthlyInvestment), "accent"),
            stat("Years remaining until retirement", yrs(o.yearsToRetirement)),
            stat("Monthly expenses at retirement", inr(o.monthlyAtRetirement)),
            stat("Annual expenses at retirement", inr(o.annualAtRetirement)),
            stat(v.existingSavings > 0 ? "Your savings by retirement" : "Savings already set aside", inr(savD)),
            shortD > 0 ? stat("Potential shortfall", inr(shortD), "warn") : stat("Potential surplus", inr(surD), "good"),
          ],
          area: { title: "Your retirement savings by age (with the suggested monthly investment)", labels: o.path.map((p) => "Age " + p.age), series: [{ name: "Savings balance", values: o.path.map((p) => Math.max(0, p.balance)), color: GOLD }, { name: "Corpus needed", values: o.path.map(() => o.corpus), color: ROSE, fill: false, dash: "4 4" }] },
          legend: [["Savings balance", GOLD], ["Corpus needed at retirement", ROSE]],
          note: "The balance builds up until retirement, then is drawn down month by month until it reaches zero at your life expectancy.",
          summary: `<p>Your household spends <b>${inr(v.monthlyExpense)}</b> a month today. With prices rising <b>${pct(v.inflation)}</b> a year, the same lifestyle would cost about <b>${inr(o.monthlyAtRetirement)}</b> a month when you retire at ${v.retireAge}, in ${yrs(o.yearsToRetirement)}.</p>
            <p>To pay for ${yrs(o.yearsInRetirement)} of retirement (age ${v.retireAge} to ${v.lifeExpectancy}), with expenses rising each year and the remaining money earning <b>${pct(v.postReturn)}</b>, you would need about <b>${inr(corD)}</b> on the day you retire.</p>
            <p>${shortD > 0 ? `${v.existingSavings > 0 ? `Your current savings of ${inr(v.existingSavings)} could grow to ${inr(savD)} by then, leaving a shortfall of <b>${inr(shortD)}</b>. ` : ""}Investing about <b>${inr(o.monthlyInvestment)}</b> at the start of every month until you retire, earning <b>${pct(v.preReturn)}</b> a year, would build ${v.existingSavings > 0 ? "the rest" : "this amount"}.` : `Your current savings of ${inr(v.existingSavings)} could grow to ${inr(savD)} by retirement, which is <b>${inr(surD)}</b> more than the estimated need. No extra monthly investment is needed on these assumptions.`}</p>`,
          method: steps([
            `Years to retirement: ${f(`${v.retireAge} − ${v.currentAge} = ${o.yearsToRetirement}`)}`,
            `Monthly expenses at retirement (compound inflation): ${f(`${inr(v.monthlyExpense)} × (1 + ${pct(v.inflation)})<sup>${o.yearsToRetirement}</sup> = ${inr(o.monthlyAtRetirement)}`)}`,
            `Retirement corpus: we add up every monthly withdrawal from age ${v.retireAge} to ${v.lifeExpectancy} (${o.yearsInRetirement * 12} withdrawals). Each is taken at the start of the month, rises with inflation once a year, and is discounted at ${pct(v.postReturn)} a year (compounded monthly) to its value on retirement day. Total: ${f(inr(corD))}`,
            `This is ${cmp} simply multiplying annual expenses by ${o.yearsInRetirement} years (${inr(naive)}), ${why}.`,
            `Existing savings at retirement: ${f(`${inr(v.existingSavings)} × (1 + ${pct(v.preReturn)} ÷ 12)<sup>${o.monthsToRetirement}</sup> = ${inr(savD)}`)}`,
            shortD > 0 ? `Shortfall ${f(`${inr(corD)} − ${inr(savD)} = ${inr(shortD)}`)}, built by a start-of-month SIP over ${o.monthsToRetirement} months at ${pct(v.preReturn)} a year: ${f(`${inr(o.monthlyInvestment)} a month`)}` : `Savings exceed the corpus, so the required monthly investment is ₹0.`,
          ]) + `<p class="small muted">All returns compound monthly at (annual rate ÷ 12); inflation compounds once a year. Taxes on withdrawals are not included.</p>`,
          table: details("See the year-by-year balance", table(["Age", "Phase", "Balance at year end"], o.path.slice(1).map((p) => [String(p.age), p.phase === "save" ? "Investing" : "Withdrawing", inr(Math.max(0, R(p.balance)))]), { caption: "Retirement balance by age", tall: true })),
          live: `Retirement corpus needed ${inr(corD)}. Monthly investment needed ${inr(o.monthlyInvestment)}.`,
        };
      },
    },

    /* ---------------- Inflation ---------------- */
    {
      id: "inflation", kind: "inflation", name: "Inflation", icon: "chart", title: "Inflation calculator",
      desc: "See how rising prices change what your money can buy.",
      fields: [
        { k: "amount", sMin: 1000, sMax: 10000000, step: 1000, def: 100000, hint: "The cost of something today, or an amount of money you have today." },
        { k: "rate", sMin: 0, sMax: 15, step: 0.5, def: 6, hint: INFLATION_HINT },
        { k: "years", sMin: 1, sMax: 50, step: 1, def: 10 },
      ],
      compute: (v) => C.inflation(v),
      view(o, v) {
        const fD = R(o.futureCost), aD = R(v.amount), xD = fD - aD, pD = R(o.purchasingPower);
        const w = (n) => (fD ? Math.max(1.5, (n / fD) * 100) : 100).toFixed(2) + "%";
        return {
          big: inr(fD), bigLabel: `Estimated future cost in ${yrs(v.years)}`, words: about(fD),
          stats: [stat("Today's amount", inr(aD)), stat("Additional cost due to inflation", inr(xD), "warn"), stat("Purchasing power equivalent", inr(pD)), stat("Rise in cost", pct((fD / aD - 1) * 100))],
          visual: `<div class="infl-bars" aria-hidden="true">
              <div><span>Today</span><i style="--w:${w(aD)}"></i><b class="num">${inr(aD)}</b></div>
              <div><span>In ${yrs(v.years)}</span><i class="up" style="--w:100%"></i><b class="num">${inr(fD)}</b></div>
              <div><span>${inr(aD)} will feel like</span><i class="down" style="--w:${w(pD)}"></i><b class="num">${inr(pD)}</b></div></div>`,
          area: { title: "Cost of the same thing, year by year", labels: o.yearly.map((y) => (y.year ? "Yr " + y.year : "Now")), series: [{ name: "Future cost", values: o.yearly.map((y) => y.cost), color: ROSE }, { name: "Value of today's money", values: o.yearly.map((y) => y.power), color: GOLD }] },
          legend: [["Future cost", ROSE], ["Value of today's money", GOLD]],
          note: "Assumes prices rise at the same rate every year.",
          summary: `<p>Something that costs <b>${inr(aD)}</b> today could cost about <b>${inr(fD)}</b> in ${yrs(v.years)} if prices rise <b>${pct(v.rate)}</b> a year. That is <b>${inr(xD)}</b> more for exactly the same thing.</p>
            <p>Put the other way: <b>${inr(aD)}</b> kept aside without earning anything would buy only what <b>${inr(pD)}</b> buys today, a loss of about <b>${pct(o.powerLossPct)}</b> of its purchasing power. This is why savings need to earn more than inflation.</p>`,
          method: steps([
            `Future cost: ${f(`${inr(v.amount)} × (1 + ${pct(v.rate)})<sup>${v.years}</sup> = ${inr(fD)}`)}`,
            `Additional cost: ${f(`${inr(fD)} − ${inr(aD)} = ${inr(xD)}`)}`,
            `Purchasing power equivalent: ${f(`${inr(v.amount)} ÷ (1 + ${pct(v.rate)})<sup>${v.years}</sup> = ${inr(pD)}`)}`,
          ]),
          table: details("See the year-by-year breakdown", table(["Year", "Future cost", "Value of today's money"], o.yearly.slice(1).map((y) => [String(y.year), inr(y.cost), inr(y.power)]), { caption: "Inflation by year" })),
          live: `Future cost ${inr(fD)}. Additional cost ${inr(xD)}. Purchasing power equivalent ${inr(pD)}.`,
        };
      },
    },

    /* ---------------- Goal ---------------- */
    {
      id: "goal", kind: "goal", name: "Goal planner", icon: "target", title: "Financial goal planner",
      desc: "Plan for a house, a car, your child's education or a holiday: find the monthly SIP that gets you there.",
      fields: [
        { k: "name", text: true, label: "Goal name", def: "Child's education", placeholder: "e.g. Buying a car", hint: "Optional. Helps you keep track." },
        { k: "cost", label: "Current estimated cost of the goal", sMin: 10000, sMax: 50000000, step: 10000, def: 2000000, hint: "What the goal would cost if you paid for it today." },
        { k: "years", sMin: 1, sMax: 40, step: 1, def: 10 },
        { k: "inflation", sMin: 0, sMax: 15, step: 0.5, def: 6, hint: INFLATION_HINT },
        { k: "savings", label: "Existing savings for this goal", sMin: 0, sMax: 20000000, step: 10000, def: 200000, hint: "Money already put aside for this goal. Enter 0 if none." },
        { k: "annualRate", sMin: 0, sMax: 20, step: 0.5, def: 12, hint: RETURN_HINT },
      ],
      presets: [
        { label: "Buying a home", icon: "home", vals: { name: "Buying a home", cost: 5000000, years: 10 } },
        { label: "Buying a car", icon: "wallet", vals: { name: "Buying a car", cost: 1000000, years: 4 } },
        { label: "Child's education", icon: "user", vals: { name: "Child's education", cost: 2000000, years: 15 } },
        { label: "Travel", icon: "compass", vals: { name: "Holiday abroad", cost: 300000, years: 2 } },
      ],
      compute: (v) => C.goal(v),
      view(o, v) {
        const nm = o.name ? esc(o.name) : "your goal";
        const fD = R(o.futureCost), sD = R(o.savingsFV), remD = R(o.remaining), surD = R(o.surplus);
        const onTrack = o.monthlySIP === 0;
        return {
          big: inr(o.monthlySIP), bigLabel: onTrack ? `No monthly SIP needed for ${nm}` : `Monthly SIP needed for ${nm}`, words: "",
          stats: [stat("Future cost of the goal", inr(fD)), stat("Future value of existing savings", inr(sD)), onTrack ? stat("Estimated surplus", inr(surD), "good") : stat("Remaining target amount", inr(remD), "warn"), stat("Time to goal", yrs(v.years))],
          area: { title: "Your savings for this goal", labels: o.yearly.map((y) => (y.year ? "Yr " + y.year : "Now")), series: [{ name: "Savings + SIP", values: o.yearly.map((y) => y.total), color: GOLD }, { name: "Goal amount", values: o.yearly.map((y) => y.target), color: ROSE, fill: false, dash: "4 4" }] },
          legend: [["Savings + SIP", GOLD], ["Future cost of goal", ROSE]],
          note: "Assumes SIP instalments at the start of each month and returns compounded monthly.",
          summary: `<p>${nm.charAt(0).toUpperCase() + nm.slice(1)} costs <b>${inr(v.cost)}</b> today. With prices rising <b>${pct(v.inflation)}</b> a year, it could cost about <b>${inr(fD)}</b> in ${yrs(v.years)}.</p>
            <p>${v.savings > 0 ? `The <b>${inr(v.savings)}</b> you have already saved could grow to <b>${inr(sD)}</b> at <b>${pct(v.annualRate)}</b> a year. ` : ""}${onTrack ? `That covers the goal with about <b>${inr(surD)}</b> to spare, so you do not need a monthly SIP on these assumptions.` : `To cover the remaining <b>${inr(remD)}</b>, invest about <b>${inr(o.monthlySIP)}</b> at the start of every month for ${yrs(v.years)}${v.annualRate > 0 ? `, assuming <b>${pct(v.annualRate)}</b> a year` : ""}. Over that time you would invest ${inr(o.totalSIPInvested)} in total.`}</p>`,
          method: steps([
            `Future cost: ${f(`${inr(v.cost)} × (1 + ${pct(v.inflation)})<sup>${v.years}</sup> = ${inr(fD)}`)}`,
            `Existing savings at the goal date: ${f(`${inr(v.savings)} × (1 + ${pct(v.annualRate)} ÷ 12)<sup>${o.months}</sup> = ${inr(sD)}`)}`,
            onTrack ? `Savings exceed the future cost by ${f(inr(surD))}, so the SIP needed is ₹0.` : `Remaining target: ${f(`${inr(fD)} − ${inr(sD)} = ${inr(remD)}`)}`,
            onTrack ? "" : `Monthly SIP (start of month, ${o.months} instalments): ${f(v.annualRate > 0 ? `SIP = Target ÷ ([((1 + r)<sup>n</sup> − 1) ÷ r] × (1 + r)) = ${inr(o.monthlySIP)}` : `SIP = Target ÷ n = ${inr(o.monthlySIP)}`)}`,
          ].filter(Boolean)) + `<p class="small muted">Existing savings and the SIP both earn the same return, compounded monthly, so the plan is consistent with the SIP calculator.</p>`,
          table: details("See the year-by-year plan", table(["Year", "From existing savings", "From SIP", "Total", "Goal amount"], o.yearly.slice(1).map((y) => [String(y.year), inr(y.fromSavings), inr(y.fromSIP), inr(y.total), inr(y.target)]), { caption: "Goal plan by year" })),
          live: onTrack ? `No monthly SIP needed. Estimated surplus ${inr(surD)}.` : `Monthly SIP needed ${inr(o.monthlySIP)}. Future cost ${inr(fD)}.`,
        };
      },
    },

    /* ---------------- Home loan (kept from the first draft; maths in RC.calc.homeLoan) ---------------- */
    {
      id: "home", kind: "homeLoan", name: "Home loan", icon: "home", title: "Home loan calculator",
      desc: "Down payment, EMI and the take-home pay you may need for your home.",
      fields: [
        { k: "price", sMin: 1000000, sMax: 50000000, step: 100000, def: 8000000, hint: "The agreed price of the home." },
        { k: "downPct", sMin: 0, sMax: 80, step: 5, def: 20, hint: "Most banks lend up to 75–90% of the property value, so you usually pay 10–25% yourself." },
        { k: "annualRate", label: "Interest rate (per year)", sMin: 6, sMax: 14, step: 0.05, def: 8.5 },
        { k: "years", sMin: 5, sMax: 30, step: 1, def: 20 },
      ],
      compute: (v) => C.homeLoan(v),
      view(o, v) {
        const pD = R(o.loan), iD = R(o.totalInterest), downD = R(o.downPayment);
        const ys = o.yearly.filter((_, i) => o.yearly.length <= 12 || i % Math.ceil(o.yearly.length / 10) === 0 || i === o.yearly.length - 1);
        const yp = C.reconcile(o.yearly.map((y) => y.principal)), yi = C.reconcile(o.yearly.map((y) => y.interest));
        let bal = pD;
        const rows = o.yearly.map((y, k) => { bal -= yp[k]; return [String(y.year), inr(yp[k]), inr(yi[k]), inr(yp[k] + yi[k]), inr(bal)]; });
        return {
          big: inr(o.emi), bigLabel: `Estimated EMI on a loan of ${inr(pD)}`, words: "",
          stats: [stat("Down payment", inr(downD)), stat("Total interest", inr(iD)), stat("Suggested take-home pay", inr(o.suggestedTakeHome) + "/mo"), stat("Total cost of home", inr(downD + pD + iD))],
          bars: { title: "Principal and interest paid each year", labels: ys.map((x) => "Yr " + x.year), series: [{ name: "Principal", values: ys.map((x) => x.principal), color: GOLD }, { name: "Interest", values: ys.map((x) => x.interest), color: ROSE }] },
          legend: [["Principal paid", GOLD], ["Interest paid", ROSE]],
          note: "Banks usually cap EMIs at 40–50% of take-home pay. Stamp duty, registration and fees are not included.",
          summary: `<p>For a <b>${inr(v.price)}</b> home with a <b>${pct(v.downPct)}</b> down payment (${inr(downD)}), you would borrow <b>${inr(pD)}</b>. At <b>${pct(v.annualRate)}</b> over ${yrs(v.years)}, the EMI is about <b>${inr(o.emi)}</b>, and you would pay <b>${inr(iD)}</b> in interest in total.</p>
            <p>Lenders generally like the EMI to stay within about 40% of your take-home pay, which suggests a monthly take-home of at least <b>${inr(o.suggestedTakeHome)}</b>. The home would cost you <b>${inr(downD + pD + iD)}</b> in all: down payment, loan and interest.</p>`,
          method: steps([
            `Loan: ${f(`${inr(v.price)} × (1 − ${pct(v.downPct)}) = ${inr(pD)}`)}`,
            `EMI, same formula as the EMI calculator: ${f(`P × r × (1 + r)<sup>n</sup> ÷ [(1 + r)<sup>n</sup> − 1] = ${inr(o.emi, 2)}`)} with r = ${pct(v.annualRate)} ÷ 12 and n = ${v.years * 12} months`,
            `Suggested take-home: ${f(`EMI ÷ 40% = ${inr(o.suggestedTakeHome)}`)}`,
            `Total cost: ${f(`${inr(downD)} + ${inr(pD)} + ${inr(iD)} = ${inr(downD + pD + iD)}`)}`,
          ]),
          table: details("See the yearly repayment summary", table(["Year", "Principal paid", "Interest paid", "Total paid", "Balance left"], rows, { caption: "Home loan yearly repayment summary", foot: ["Total", inr(pD), inr(iD), inr(pD + iD), inr(0)] }) + `<p class="small muted">Rows are rounded so that they add up exactly to the totals.</p>`),
          live: `Home loan EMI ${inr(o.emi)}. Total interest ${inr(iD)}.`,
        };
      },
    },
  ];
  RC.CALCS = defs;

  /* ================= verified status =================
     RC.VERIFICATION is written by tests/run-tests.js together with the SHA-256 fingerprint of the engine
     that passed. A calculator shows "Accuracy verified" only if the engine this page actually loaded has
     that same fingerprint and all of that calculator's tests passed. */
  const verification = (async () => {
    const V = RC.VERIFICATION;
    if (!V || !(window.crypto && crypto.subtle) || !window.TextEncoder) return null;
    try {
      const el = document.querySelector('script[src*="calc-engine.js"]');
      const txt = (await (await fetch(el.src, { cache: "no-cache" })).text()).replace(/\r\n/g, "\n");
      const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(txt));
      const hex = [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
      return hex === V.engineSha256 ? V : null;
    } catch (e) { return null; }
  })();
  RC.calcVerification = verification;

  /* ================= widget ================= */
  const fieldLimit = (d, fd, s) => (typeof fd.limit === "function" ? fd.limit(s) : fd.limit || (fd.text ? null : L[d.kind][fd.k]));
  const val = (x, s) => (typeof x === "function" ? x(s) : x);
  function fmtField(n, lim) {
    if (!Number.isFinite(n)) return "";
    if (lim && lim.money) return C.formatIndian(n, Number.isInteger(n) ? 0 : 2);
    return String(+n.toFixed(4));
  }
  function fresh(d) {
    const s = { vals: {}, raw: {}, opts: {} };
    (d.toggles || []).forEach((t) => (s.opts[t.k] = t.def));
    d.fields.forEach((fd) => (s.vals[fd.k] = fd.def));
    return s;
  }

  RC.mountCalculators = function (tabsEl, panelEl, opts = {}) {
    if (!tabsEl || !panelEl) return;
    const state = {};
    let current;
    tabsEl.innerHTML = defs.map((d, i) => `<button type="button" class="calc-tab" role="tab" id="ctab-${d.id}" aria-controls="${panelEl.id}" aria-selected="${i === 0}" tabindex="${i === 0 ? 0 : -1}" data-calc="${d.id}"><svg class="ic" aria-hidden="true"><use href="#i-${d.icon}"/></svg>${d.name}</button>`).join("");

    function fieldHTML(d, fd, s) {
      const lim = fieldLimit(d, fd, s), id = `cf-${d.id}-${fd.k}`, label = fd.label || (lim ? lim.label : fd.k);
      const hint = val(fd.hint, s);
      const describedBy = [hint ? id + "-hint" : "", id + "-err"].filter(Boolean).join(" ");
      if (fd.text) {
        return `<div class="slider-field text-field" data-field="${fd.k}">
          <label for="${id}">${label}</label>
          <input class="input" id="${id}" type="text" data-text="${fd.k}" maxlength="${C.GOAL_NAME_MAX + 10}" value="${esc(s.vals[fd.k])}" placeholder="${esc(fd.placeholder || "")}" aria-describedby="${describedBy}" autocomplete="off">
          ${hint ? `<small class="field-hint" id="${id}-hint">${hint}</small>` : ""}<small class="field-err" id="${id}-err"></small></div>`;
      }
      const unit = lim.money ? ["₹", ""] : lim.pct ? ["", "%"] : ["", lim.unit === "months" ? "months" : "yrs"];
      const v = s.vals[fd.k], sMin = val(fd.sMin, s), sMax = val(fd.sMax, s);
      const shown = fd.k in s.raw ? s.raw[fd.k] : fmtField(v, lim);
      return `<div class="slider-field" data-field="${fd.k}">
        <div class="slider-top"><label for="${id}">${label}</label>
          <span class="slider-val">${unit[0] ? `<span aria-hidden="true">${unit[0]}</span>` : ""}<input id="${id}" type="text" inputmode="decimal" data-num="${fd.k}" value="${esc(shown)}" aria-describedby="${describedBy}" autocomplete="off">${unit[1] ? `<span aria-hidden="true">${unit[1]}</span>` : ""}</span></div>
        <input type="range" data-k="${fd.k}" min="${sMin}" max="${sMax}" step="${fd.step}" value="${Number.isFinite(v) ? Math.min(sMax, Math.max(sMin, v)) : sMin}" aria-label="${esc(label)} slider">
        ${hint ? `<small class="field-hint" id="${id}-hint">${hint}</small>` : ""}<small class="field-err" id="${id}-err"></small></div>`;
    }

    function show(id, focusTab, byUser) {
      const d = defs.find((x) => x.id === id);
      current = d;
      const s = (state[id] = state[id] || fresh(d));
      tabsEl.querySelectorAll(".calc-tab").forEach((t) => { const on = t.dataset.calc === id; t.setAttribute("aria-selected", on); t.tabIndex = on ? 0 : -1; if (on && focusTab) t.focus(); });
      panelEl.setAttribute("aria-labelledby", "ctab-" + id);
      if (byUser && opts.deepLink !== false && history.replaceState) history.replaceState(null, "", "#calculators/" + id);
      const main = d.fields.filter((x) => !x.more), more = d.fields.filter((x) => x.more);
      panelEl.innerHTML = `
        <div class="calc-inputs">
          <p class="calc-step"><span>1</span>Enter your details</p>
          <div><h3>${d.title}</h3><p class="calc-desc">${d.desc}</p><p class="calc-verified" data-verified hidden></p></div>
          ${d.presets ? `<div class="calc-presets"><p class="calc-presets-label" id="${d.id}-presets">Start with an example</p><div class="calc-chips" role="group" aria-labelledby="${d.id}-presets">${d.presets.map((pr, i) => `<button type="button" class="calc-chip" data-preset="${i}" aria-pressed="${s.vals.name === pr.vals.name}"><svg class="ic" aria-hidden="true"><use href="#i-${pr.icon}"/></svg>${pr.label}</button>`).join("")}</div><small class="field-hint">Example amounts only. Change them to match your own plan.</small></div>` : ""}
          ${main.map((fd) => fieldHTML(d, fd, s)).join("")}
          ${more.length ? `<details class="calc-more"${s.moreOpen ? " open" : ""}><summary>${d.moreTitle || "More assumptions"} <small data-more-label></small></summary><div class="calc-more-body">${more.map((fd) => fieldHTML(d, fd, s)).join("")}</div></details>` : ""}
          ${(d.toggles || []).map((t) => `<fieldset class="calc-toggle"><legend>${t.label}</legend><div class="calc-seg">${t.options.map(([v, lbl]) => `<label><input type="radio" name="${d.id}-${t.k}" value="${v}" data-toggle="${t.k}"${s.opts[t.k] === v ? " checked" : ""}><span>${lbl}</span></label>`).join("")}</div></fieldset>`).join("")}
          <button type="button" class="btn btn-ghost btn-sm calc-reset" data-reset>Reset to default values</button>
        </div>
        <div class="calc-out">
          <p class="calc-step light"><span>2</span>Your estimated results</p>
          <div data-results></div>
          ${opts.cta !== false ? `<a class="btn btn-gold btn-sm" href="#contact" data-book>Talk to an advisor about this</a>` : ""}
        </div>
        <div class="calc-explain" data-explain></div>
        <p class="sr-only" aria-live="polite" data-live></p>`;
      bind(d, s);
      update(d, s, true);
      verification.then((V) => {
        if (current !== d) return;
        const st = V && V.calculators[d.kind], el = panelEl.querySelector("[data-verified]");
        if (!el || !st || !st.verified || st.passed !== st.total) return;
        const when = new Date(V.date + "T00:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
        el.innerHTML = `<svg class="ic" aria-hidden="true"><use href="#i-check"/></svg>Accuracy verified: ${st.passed} of ${st.total} automated tests passed against independent reference calculations (${when})`;
        el.hidden = false;
      });
    }

    function bind(d, s) {
      const q = (sel) => panelEl.querySelector(sel);
      let t;
      const later = () => { clearTimeout(t); t = setTimeout(() => update(d, s), 90); };
      panelEl.querySelectorAll('input[type="range"]').forEach((r) => {
        RC.ui.rangeFill(r);
        r.addEventListener("input", () => {
          const fd = d.fields.find((x) => x.k === r.dataset.k), lim = fieldLimit(d, fd, s);
          s.vals[fd.k] = +r.value; delete s.raw[fd.k];
          q(`[data-num="${fd.k}"]`).value = fmtField(+r.value, lim);
          RC.ui.rangeFill(r); later();
        });
      });
      panelEl.querySelectorAll("[data-num]").forEach((inp) => {
        const k = inp.dataset.num, fd = d.fields.find((x) => x.k === k);
        inp.addEventListener("input", () => {
          s.raw[k] = inp.value;
          const n = C.parseNumber(inp.value);
          s.vals[k] = n;
          if (Number.isFinite(n)) { const r = q(`[data-k="${k}"]`); r.value = Math.min(+r.max, Math.max(+r.min, n)); RC.ui.rangeFill(r); }
          later();
        });
        const tidy = () => { const n = C.parseNumber(inp.value); if (Number.isFinite(n) && !C.checkField(fieldLimit(d, fd, s), n)) { delete s.raw[k]; inp.value = fmtField(n, fieldLimit(d, fd, s)); } };
        inp.addEventListener("blur", tidy);
        inp.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); tidy(); update(d, s); } });
      });
      panelEl.querySelectorAll("[data-text]").forEach((inp) => inp.addEventListener("input", () => { s.vals[inp.dataset.text] = inp.value; later(); }));
      panelEl.querySelectorAll("[data-toggle]").forEach((r) => r.addEventListener("change", () => {
        const tg = d.toggles.find((x) => x.k === r.dataset.toggle), from = s.opts[tg.k];
        s.opts[tg.k] = r.value;
        if (tg.onChange) { tg.onChange(s, from, r.value); d.fields.forEach((fd) => delete s.raw[fd.k]); show(d.id); q(`[data-toggle="${tg.k}"][value="${r.value}"]`)?.focus(); }
        else update(d, s);
      }));
      const more = q(".calc-more"); if (more) more.addEventListener("toggle", () => (s.moreOpen = more.open));
      panelEl.querySelectorAll("[data-preset]").forEach((b) => b.addEventListener("click", () => {
        const pr = d.presets[+b.dataset.preset];
        Object.keys(pr.vals).forEach((k) => { s.vals[k] = pr.vals[k]; delete s.raw[k]; });
        show(d.id); panelEl.querySelector(`[data-preset="${b.dataset.preset}"]`).focus();
      }));
      q("[data-reset]").addEventListener("click", () => { state[d.id] = fresh(d); show(d.id); RC.ui.toast && RC.ui.toast("Values reset to defaults."); panelEl.querySelector("[data-reset]").focus(); });
    }

    function update(d, s, first) {
      if (current !== d) return;
      const v = s.vals;
      // 1) validate every field through the engine's limits, then any cross-field rules
      const errs = {};
      d.fields.forEach((fd) => { const lim = fieldLimit(d, fd, s); if (lim) { const e = C.checkField(lim, v[fd.k]); if (e) errs[fd.k] = e; } });
      let all;
      if (d.validate) all = d.validate(v, s, errs);
      else { all = { ...C.validate[d.kind]({ ...v, ...s.opts }).errors }; Object.keys(errs).forEach((k) => (all[k] = errs[k])); }
      d.fields.forEach((fd) => {
        const box = panelEl.querySelector(`[data-field="${fd.k}"]`), msg = all[fd.k] || "";
        box.classList.toggle("has-error", !!msg);
        box.querySelector(".field-err").textContent = msg;
        box.querySelector("input:not([type=range])").setAttribute("aria-invalid", msg ? "true" : "false");
        if (msg && fd.more) { const m = panelEl.querySelector(".calc-more"); if (m && !m.open) { m.open = true; s.moreOpen = true; } }
      });
      const ml = panelEl.querySelector("[data-more-label]");
      if (ml && d.moreLabel) ml.textContent = Object.keys(all).some((k) => d.fields.find((x) => x.k === k && x.more)) ? "" : d.moreLabel(v);
      const res = panelEl.querySelector("[data-results]"), exp = panelEl.querySelector("[data-explain]"), live = panelEl.querySelector("[data-live]");
      if (Object.keys(all).length) {
        res.innerHTML = `<div class="calc-blocked" role="status"><svg class="ic" aria-hidden="true"><use href="#i-x"/></svg><div><b>Please check your details</b><p>${Object.values(all).map(esc).join("<br>")}</p><p class="small">Your results will appear as soon as the highlighted ${Object.keys(all).length > 1 ? "fields are" : "field is"} corrected.</p></div></div>`;
        exp.innerHTML = ""; exp.hidden = true;
        return;
      }
      // 2) calculate (engine) and present
      const vv = { ...v, ...s.opts }; // field values plus option choices (e.g. SIP timing)
      let o;
      try { o = d.compute(vv, s); }
      catch (e) { res.innerHTML = `<div class="calc-blocked" role="status"><b>Please check your details</b><p>${esc(e.message)}</p></div>`; exp.innerHTML = ""; exp.hidden = true; return; }
      const r = d.view(o, vv, s);
      res.innerHTML = `
        <div class="calc-big"><div class="big-label">${r.bigLabel}</div><div class="big num">${r.big}</div>${r.words ? `<div class="big-words">${r.words}</div>` : ""}</div>
        <div class="calc-stats">${r.stats.join("")}</div>
        ${r.visual || ""}
        ${r.donut ? `<div class="calc-donut" data-chart="donut"></div>` : ""}
        ${r.area || r.bars ? `<div><p class="chart-title">${(r.area || r.bars).title}</p><div class="calc-chart" data-chart="main"></div></div>` : ""}
        ${r.legend ? `<div class="legend">${r.legend.map(([n, c]) => `<span><i style="background:${c}"></i>${n}</span>`).join("")}</div>` : ""}
        <p class="note">${r.note}</p>`;
      if (r.donut) RC.chart.donut(res.querySelector('[data-chart="donut"]'), { dark: true, size: 168, thickness: 20, track: "rgba(255,255,255,.08)", items: r.donut.items.filter((x) => x.value > 0), center: r.donut.center, label: r.donut.items.map((x) => `${x.label} ${inr(x.value)}`).join(", ") });
      if (r.area) RC.chart.area(res.querySelector('[data-chart="main"]'), { dark: true, height: 190, labels: r.area.labels, series: r.area.series, label: r.area.title });
      else if (r.bars) RC.chart.bars(res.querySelector('[data-chart="main"]'), { dark: true, height: 190, stacked: true, labels: r.bars.labels, series: r.bars.series, label: r.bars.title });
      exp.hidden = false;
      exp.innerHTML = `
        <p class="calc-step"><span>3</span>Understand your results</p>
        <div class="calc-explain-grid">
          <div class="calc-summary"><h4>What this means</h4>${r.summary}</div>
          <div class="calc-method"><h4>How this is calculated</h4>${r.method}</div>
        </div>
        ${r.table || ""}
        <p class="calc-disclaimer"><strong>Disclaimer:</strong> ${DISCLAIMER}</p>`;
      if (r.after) r.after(exp);
      if (!first) { clearTimeout(live._t); live._t = setTimeout(() => (live.textContent = r.live), 700); }
    }

    tabsEl.addEventListener("click", (e) => { const b = e.target.closest("[data-calc]"); if (b) show(b.dataset.calc, false, true); });
    tabsEl.addEventListener("keydown", (e) => {
      const tabs = [...tabsEl.querySelectorAll(".calc-tab")], i = tabs.indexOf(document.activeElement);
      let n;
      if (e.key === "ArrowDown" || e.key === "ArrowRight") n = tabs[(i + 1) % tabs.length];
      else if (e.key === "ArrowUp" || e.key === "ArrowLeft") n = tabs[(i + tabs.length - 1) % tabs.length];
      else if (e.key === "Home") n = tabs[0];
      else if (e.key === "End") n = tabs[tabs.length - 1];
      if (!n) return;
      e.preventDefault(); show(n.dataset.calc, true, true);
    });
    // Direct links: index.html#calculators/emi opens the EMI calculator (ids: sip, lumpsum, emi, retire, inflation, goal, home)
    const fromHash = () => { const m = /^#calculators\/([a-z]+)/.exec(location.hash); return m && defs.some((x) => x.id === m[1]) ? m[1] : null; };
    window.addEventListener("hashchange", () => { const id = fromHash(); if (id) { show(id); panelEl.closest("section")?.scrollIntoView({ behavior: "smooth" }); } });
    show(fromHash() || opts.initial || defs[0].id);
    RC.showCalc = show;
  };
})();
