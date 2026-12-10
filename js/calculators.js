/* RC Capital — financial maths + calculator widget */
(function () {
  const F = () => RC.fmt;

  /* ---------- pure maths (unit-testable) ---------- */
  const M = {
    sip(monthly, ratePa, years, stepUpPct = 0) {
      const r = ratePa / 100 / 12; let value = 0, invested = 0, amt = monthly; const yearly = [];
      for (let y = 1; y <= years; y++) {
        for (let m = 0; m < 12; m++) { value = (value + amt) * (1 + r); invested += amt; }
        yearly.push({ y, value, invested });
        amt *= 1 + stepUpPct / 100;
      }
      return { value, invested, gain: value - invested, yearly };
    },
    emi(principal, ratePa, years) {
      const r = ratePa / 100 / 12, n = Math.round(years * 12);
      const emi = r === 0 ? principal / n : (principal * r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1);
      let bal = principal; const yearly = [];
      for (let y = 1; y <= Math.ceil(n / 12); y++) {
        let pi = 0, ii = 0;
        for (let m = 0; m < 12 && bal > 0.5; m++) { const int = bal * r; const pr = Math.min(bal, emi - int); ii += int; pi += pr; bal -= pr; }
        yearly.push({ y, principal: pi, interest: ii, balance: Math.max(0, bal) });
      }
      return { emi, total: emi * n, interest: emi * n - principal, yearly };
    },
    fv: (pv, ratePa, years) => pv * Math.pow(1 + ratePa / 100, years),
    sipNeeded(target, ratePa, years) {
      const r = ratePa / 100 / 12, n = Math.max(1, Math.round(years * 12));
      if (target <= 0) return 0;
      return r === 0 ? target / n : (target * r) / ((Math.pow(1 + r, n) - 1) * (1 + r));
    },
    retirement({ age, retireAge, life, expense, inflation, preReturn, postReturn, current, sip = 0 }) {
      const yrs = Math.max(0, retireAge - age), n = Math.max(1, life - retireAge);
      const expAtRet = expense * Math.pow(1 + inflation / 100, yrs);
      const annual = expAtRet * 12;
      const r = postReturn / 100, g = inflation / 100;
      const corpus = Math.abs(r - g) < 1e-9 ? annual * n : (annual * (1 - Math.pow((1 + g) / (1 + r), n))) / (r - g) * (1 + r);
      const curFV = M.fv(current, preReturn, yrs);
      const sipFV = sip ? M.sip(sip, preReturn, yrs).value : 0;
      const gap = Math.max(0, corpus - curFV - sipFV);
      const need = yrs > 0 ? M.sipNeeded(gap, preReturn, yrs) : gap;
      const path = []; let v = current; const rm = preReturn / 100 / 12;
      for (let y = 0; y <= yrs; y++) { path.push({ y: age + y, v }); for (let m = 0; m < 12; m++) v = (v + sip + need) * (1 + rm); }
      return { yrs, expAtRet, corpus, curFV, sipFV, gap, need, path };
    },
  };
  RC.math = M;

  /* ---------- calculator definitions ---------- */
  const defs = [
    {
      id: "sip", name: "SIP", icon: "growth", title: "SIP calculator", desc: "See how a monthly investment could grow over time.",
      fields: [
        { k: "amt", label: "Monthly investment", min: 500, max: 200000, step: 500, val: 10000, pre: "₹" },
        { k: "rate", label: "Expected return (per year)", min: 4, max: 20, step: 0.5, val: 12, suf: "%" },
        { k: "yrs", label: "Time period", min: 1, max: 40, step: 1, val: 15, suf: "yrs" },
        { k: "step", label: "Annual step-up", min: 0, max: 25, step: 1, val: 0, suf: "%" },
      ],
      compute(v, out) {
        const r = M.sip(v.amt, v.rate, v.yrs, v.step);
        out({ big: F().compact(r.value), bigLabel: `Estimated value after ${v.yrs} years`, stats: [["You invest", F().inr(r.invested)], ["Estimated gains", F().inr(r.gain)]],
          chart: (el) => RC.chart.area(el, { dark: true, height: 180, labels: r.yearly.map((x) => "Y" + x.y), series: [{ name: "Value", values: r.yearly.map((x) => x.value), color: "#ebcb7e" }, { name: "Invested", values: r.yearly.map((x) => x.invested), color: "#d08c9a", fill: false, dash: "4 4" }] }),
          legend: [["Value", "#ebcb7e"], ["Invested", "#d08c9a"]] });
      },
    },
    {
      id: "emi", name: "EMI", icon: "receipt", title: "EMI calculator", desc: "Work out the monthly instalment for any loan.",
      fields: [
        { k: "p", label: "Loan amount", min: 50000, max: 10000000, step: 50000, val: 1000000, pre: "₹" },
        { k: "rate", label: "Interest rate (per year)", min: 5, max: 24, step: 0.1, val: 10.5, suf: "%" },
        { k: "yrs", label: "Tenure", min: 1, max: 30, step: 1, val: 5, suf: "yrs" },
      ],
      compute(v, out) {
        const r = M.emi(v.p, v.rate, v.yrs);
        out({ big: F().inr(r.emi), bigLabel: "Monthly EMI", stats: [["Total interest", F().inr(r.interest)], ["Total payment", F().inr(r.total)]],
          chart: (el) => RC.chart.donut(el, { dark: true, size: 180, track: "rgba(255,255,255,.08)", items: [{ label: "Principal", value: v.p, color: "#ebcb7e" }, { label: "Interest", value: r.interest, color: "#d08c9a" }], center: { value: Math.round((r.interest / r.total) * 100) + "%", label: "is interest" } }),
          legend: [["Principal", "#ebcb7e"], ["Interest", "#d08c9a"]] });
      },
    },
    {
      id: "retire", name: "Retirement", icon: "sun", title: "Retirement calculator", desc: "Find the corpus you need and the monthly SIP that gets you there.",
      fields: [
        { k: "age", label: "Current age", min: 18, max: 60, step: 1, val: 30, suf: "yrs" },
        { k: "retireAge", label: "Retirement age", min: 40, max: 70, step: 1, val: 58, suf: "yrs" },
        { k: "expense", label: "Monthly expenses today", min: 10000, max: 500000, step: 5000, val: 50000, pre: "₹" },
        { k: "current", label: "Savings for retirement so far", min: 0, max: 20000000, step: 50000, val: 500000, pre: "₹" },
        { k: "inflation", label: "Inflation", min: 3, max: 10, step: 0.5, val: 6, suf: "%" },
        { k: "preReturn", label: "Return before retirement", min: 6, max: 15, step: 0.5, val: 11, suf: "%" },
      ],
      compute(v, out) {
        if (v.retireAge <= v.age) { out({ big: "—", bigLabel: "Retirement age must be after your current age", stats: [], chart: () => {} }); return; }
        const r = M.retirement({ ...v, life: 85, postReturn: 7, sip: 0 });
        out({ big: F().compact(r.corpus), bigLabel: `Corpus needed at ${v.retireAge}`, stats: [["Monthly SIP needed", F().inr(r.need)], ["Expenses at retirement", F().inr(r.expAtRet) + "/mo"]],
          chart: (el) => RC.chart.area(el, { dark: true, height: 180, labels: r.path.map((x) => String(x.y)), series: [{ name: "Corpus", values: r.path.map((x) => x.v), color: "#ebcb7e" }] }),
          note: "Assumes life expectancy of 85 and 7% return after retirement." });
      },
    },
    {
      id: "inflation", name: "Inflation", icon: "chart", title: "Inflation calculator", desc: "See what today's expenses will cost in the future.",
      fields: [
        { k: "amt", label: "Cost today", min: 1000, max: 10000000, step: 1000, val: 100000, pre: "₹" },
        { k: "rate", label: "Inflation (per year)", min: 2, max: 12, step: 0.5, val: 6, suf: "%" },
        { k: "yrs", label: "Years from now", min: 1, max: 40, step: 1, val: 10, suf: "yrs" },
      ],
      compute(v, out) {
        const fut = M.fv(v.amt, v.rate, v.yrs), power = v.amt / Math.pow(1 + v.rate / 100, v.yrs);
        const pts = Array.from({ length: v.yrs + 1 }, (_, i) => M.fv(v.amt, v.rate, i));
        out({ big: F().inr(fut), bigLabel: `Cost of the same thing in ${v.yrs} years`, stats: [["Rise in cost", F().pct((fut / v.amt - 1) * 100, 0)], ["Today's money will buy", F().inr(power)]],
          chart: (el) => RC.chart.area(el, { dark: true, height: 180, labels: pts.map((_, i) => "Y" + i), series: [{ name: "Cost", values: pts, color: "#d08c9a" }] }) });
      },
    },
    {
      id: "home", name: "Home loan", icon: "home", title: "Home loan calculator", desc: "Down payment, EMI and the income you need for your home.",
      fields: [
        { k: "price", label: "Property price", min: 1000000, max: 50000000, step: 100000, val: 8000000, pre: "₹" },
        { k: "down", label: "Down payment", min: 10, max: 80, step: 5, val: 20, suf: "%" },
        { k: "rate", label: "Interest rate (per year)", min: 6, max: 14, step: 0.05, val: 8.5, suf: "%" },
        { k: "yrs", label: "Tenure", min: 5, max: 30, step: 1, val: 20, suf: "yrs" },
      ],
      compute(v, out) {
        const loan = v.price * (1 - v.down / 100), r = M.emi(loan, v.rate, v.yrs);
        const ys = r.yearly.filter((_, i) => r.yearly.length <= 12 || i % Math.ceil(r.yearly.length / 10) === 0 || i === r.yearly.length - 1);
        out({ big: F().inr(r.emi), bigLabel: `EMI on a loan of ${F().compact(loan)}`, stats: [["Down payment", F().inr(v.price - loan)], ["Total interest", F().compact(r.interest)], ["Suggested take-home", F().inr(r.emi / 0.4) + "/mo"], ["Total cost of home", F().compact(r.total + v.price - loan)]],
          chart: (el) => RC.chart.bars(el, { dark: true, height: 180, stacked: true, labels: ys.map((x) => "Y" + x.y), series: [{ name: "Principal", values: ys.map((x) => x.principal), color: "#ebcb7e" }, { name: "Interest", values: ys.map((x) => x.interest), color: "#d08c9a" }] }),
          legend: [["Principal paid", "#ebcb7e"], ["Interest paid", "#d08c9a"]], note: "Banks usually cap EMIs at 40–50% of take-home pay." });
      },
    },
    {
      id: "goal", name: "Goal", icon: "target", title: "Financial goal calculator", desc: "Know the monthly saving any goal needs.",
      fields: [
        { k: "cost", label: "Goal cost today", min: 10000, max: 50000000, step: 10000, val: 1500000, pre: "₹" },
        { k: "yrs", label: "Years to goal", min: 1, max: 30, step: 1, val: 8, suf: "yrs" },
        { k: "saved", label: "Already saved", min: 0, max: 20000000, step: 10000, val: 100000, pre: "₹" },
        { k: "infl", label: "Inflation", min: 0, max: 12, step: 0.5, val: 6, suf: "%" },
        { k: "rate", label: "Expected return", min: 4, max: 16, step: 0.5, val: 11, suf: "%" },
      ],
      compute(v, out) {
        const fut = M.fv(v.cost, v.infl, v.yrs), savedFV = M.fv(v.saved, v.rate, v.yrs), gap = Math.max(0, fut - savedFV), need = M.sipNeeded(gap, v.rate, v.yrs);
        const path = M.sip(need, v.rate, v.yrs).yearly.map((x, i) => x.value + M.fv(v.saved, v.rate, i + 1));
        out({ big: F().inr(need), bigLabel: "Monthly saving needed", stats: [["Goal cost then", F().compact(fut)], ["Savings will grow to", F().compact(savedFV)]],
          chart: (el) => RC.chart.area(el, { dark: true, height: 180, labels: path.map((_, i) => "Y" + (i + 1)), series: [{ name: "Saved", values: path, color: "#ebcb7e" }, { name: "Target", values: path.map(() => fut), color: "#d08c9a", fill: false, dash: "4 4" }] }),
          legend: [["Your savings", "#ebcb7e"], ["Goal", "#d08c9a"]] });
      },
    },
  ];
  RC.CALCS = defs;

  /* ---------- widget ---------- */
  RC.mountCalculators = function (tabsEl, panelEl, opts = {}) {
    if (!tabsEl || !panelEl) return;
    tabsEl.innerHTML = defs.map((d, i) => `<button class="calc-tab" role="tab" id="ctab-${d.id}" aria-controls="${panelEl.id}" aria-selected="${i === 0}" tabindex="${i === 0 ? 0 : -1}" data-calc="${d.id}"><svg class="ic"><use href="#i-${d.icon}"/></svg>${d.name}</button>`).join("");
    const show = (id) => {
      const d = defs.find((x) => x.id === id);
      tabsEl.querySelectorAll(".calc-tab").forEach((t) => { const on = t.dataset.calc === id; t.setAttribute("aria-selected", on); t.tabIndex = on ? 0 : -1; });
      panelEl.setAttribute("aria-labelledby", "ctab-" + id);
      panelEl.innerHTML = `
        <div class="calc-inputs"><h3>${d.title}</h3><p>${d.desc}</p>
          ${d.fields.map((f) => `<div class="slider-field">
            <div class="slider-top"><label for="cf-${d.id}-${f.k}">${f.label}</label>
              <span class="slider-val">${f.pre ? `<span>${f.pre}</span>` : ""}<input type="text" inputmode="decimal" data-num="${f.k}" value="${fmtIn(f.val, f)}" aria-label="${f.label} value">${f.suf ? `<span>${f.suf}</span>` : ""}</span></div>
            <input type="range" id="cf-${d.id}-${f.k}" data-k="${f.k}" min="${f.min}" max="${f.max}" step="${f.step}" value="${f.val}"></div>`).join("")}
        </div>
        <div class="calc-out" aria-live="polite">
          <div><div class="big-label" data-o="bigLabel"></div><div class="big num" data-o="big"></div></div>
          <div class="calc-stats" data-o="stats"></div>
          <div class="calc-chart" data-o="chart"></div>
          <div class="legend" data-o="legend"></div>
          <p class="note" data-o="note">Illustration only. Actual returns vary and are not guaranteed.</p>
          ${opts.cta !== false ? `<a class="btn btn-gold btn-sm" href="#contact" data-book>Talk to an advisor about this</a>` : ""}
        </div>`;
      const vals = {}; d.fields.forEach((f) => (vals[f.k] = f.val));
      const render = () => d.compute(vals, (o) => {
        panelEl.querySelector('[data-o="big"]').textContent = o.big;
        panelEl.querySelector('[data-o="bigLabel"]').textContent = o.bigLabel;
        panelEl.querySelector('[data-o="stats"]').innerHTML = o.stats.map(([a, b]) => `<div><small>${a}</small><b class="num">${b}</b></div>`).join("");
        const ch = panelEl.querySelector('[data-o="chart"]'); ch.innerHTML = ""; o.chart(ch);
        panelEl.querySelector('[data-o="legend"]').innerHTML = (o.legend || []).map(([n, c]) => `<span><i style="background:${c}"></i>${n}</span>`).join("");
        if (o.note) panelEl.querySelector('[data-o="note"]').textContent = o.note + " Illustration only; returns are not guaranteed.";
      });
      let t;
      const debounced = () => { clearTimeout(t); t = setTimeout(render, 60); };
      panelEl.querySelectorAll('input[type="range"]').forEach((r) => {
        RC.ui.rangeFill(r);
        r.addEventListener("input", () => {
          const f = d.fields.find((x) => x.k === r.dataset.k); vals[f.k] = +r.value; RC.ui.rangeFill(r);
          panelEl.querySelector(`[data-num="${f.k}"]`).value = fmtIn(+r.value, f); debounced();
        });
      });
      panelEl.querySelectorAll("[data-num]").forEach((inp) => {
        const commit = () => {
          const f = d.fields.find((x) => x.k === inp.dataset.num);
          let n = parseFloat(String(inp.value).replace(/[^\d.]/g, ""));
          if (isNaN(n)) n = vals[f.k];
          n = Math.min(f.max, Math.max(f.min, n)); vals[f.k] = n; inp.value = fmtIn(n, f);
          const r = panelEl.querySelector(`[data-k="${f.k}"]`); r.value = n; RC.ui.rangeFill(r); render();
        };
        inp.addEventListener("change", commit);
        inp.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); commit(); } });
      });
      render();
    };
    function fmtIn(v, f) { return f.pre === "₹" ? RC.fmt.num(v) : String(v); }
    tabsEl.addEventListener("click", (e) => { const b = e.target.closest("[data-calc]"); if (b) show(b.dataset.calc); });
    tabsEl.addEventListener("keydown", (e) => {
      if (!["ArrowDown", "ArrowUp", "ArrowLeft", "ArrowRight"].includes(e.key)) return;
      const tabs = [...tabsEl.querySelectorAll(".calc-tab")]; const i = tabs.indexOf(document.activeElement);
      const n = tabs[(i + (e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length];
      n.focus(); show(n.dataset.calc); e.preventDefault();
    });
    show(opts.initial || defs[0].id);
    RC.showCalc = show;
  };
})();
