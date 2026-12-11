/* RC Capital — customer web application */
(function () {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (s) => RC.util.esc(s);
  const F = () => RC.fmt;
  const U = () => RC.util;
  const DB = () => RC.db;

  const EXP_CATS = ["Rent", "Home loan EMI", "Groceries", "Utilities", "Transport", "Dining out", "Shopping", "Health", "Education", "Entertainment", "Insurance", "Family support", "Travel", "Investments", "Other"];
  const INC_CATS = ["Salary", "Business", "Freelance", "Rent received", "Interest & dividends", "Gift", "Other"];
  const INV_TYPES = ["Mutual fund", "Stocks", "Fixed deposit", "PPF", "EPF", "NPS", "Gold", "Real estate", "Other"];
  const WED_CATS = ["Venue", "Catering", "Attire", "Jewellery", "Photography", "Decor", "Music & entertainment", "Invitations", "Makeup & mehendi", "Travel & stay", "Gifts", "Priest & rituals", "Honeymoon", "Contingency"];

  const NAV = [
    { group: "Money" },
    { id: "overview", label: "Overview", icon: "chart", tool: "pfm", sub: "Your money at a glance" },
    { id: "transactions", label: "Income & expenses", icon: "list", tool: "tracker", sub: "Every rupee in and out" },
    { id: "budget", label: "Monthly budget", icon: "wallet", tool: "budget", sub: "Limits by category" },
    { id: "goals", label: "Goals", icon: "target", tool: "goals", sub: "Monthly and long-term goals" },
    { group: "Wealth" },
    { id: "investments", label: "Investments", icon: "growth", tool: "invest", sub: "Portfolio and asset allocation" },
    { id: "retirement", label: "Retirement", icon: "sun", tool: "retire", sub: "Corpus and the SIP to reach it" },
    { group: "Life plans" },
    { id: "couple", label: "Couple", icon: "users", tool: "couple", sub: "Shared household" },
    { id: "wedding", label: "Wedding budget", icon: "ring", tool: "wedding", sub: "Planned vs paid" },
    { id: "home", label: "Dream home", icon: "home", tool: "home", sub: "Down payment and EMI" },
    { group: "Account" },
    { id: "reports", label: "Reports", icon: "download", sub: "Statements and downloads" },
    { id: "store", label: "Tools & plans", icon: "cart", sub: "Buy tools or change membership" },
    { id: "subscriptions", label: "Subscriptions", icon: "star", sub: "Renew or cancel" },
    { id: "payments", label: "Payments & invoices", icon: "receipt", sub: "Your payment history" },
    { id: "notifications", label: "Notifications", icon: "bell", sub: "Emails and alerts we've sent" },
    { id: "profile", label: "Profile & security", icon: "settings", sub: "Your details and password" },
  ];
  const ROUTES = NAV.filter((n) => n.id);

  const state = { month: RC.util.ym(), pendingBuy: null, txScope: "month", goalFilter: "all" };

  /* ================= helpers ================= */
  const user = () => DB().currentUser();
  const hh = () => DB().household();
  const save = () => DB().save();
  const access = () => DB().toolAccess();
  const memberName = (id) => (DB().load().users.find((u) => u.id === id) || {}).name || "—";
  const first = (n) => String(n || "").split(" ")[0];
  const initials = (n) => String(n || "?").split(/\s+/).map((x) => x[0]).slice(0, 2).join("").toUpperCase();
  const monthsBack = (ym, k) => { const [y, m] = ym.split("-").map(Number); const d = new Date(y, m - 1 - k, 1); return RC.util.ym(d); };
  const monthLabel = (ym, long) => { const [y, m] = ym.split("-").map(Number); return new Date(y, m - 1, 1).toLocaleDateString("en-IN", long ? { month: "long", year: "numeric" } : { month: "short" }); };
  const txIn = (ym) => (hh().transactions || []).filter((t) => t.date.startsWith(ym));
  function totals(ym) {
    const tx = txIn(ym);
    const income = tx.filter((t) => t.type === "income").reduce((a, t) => a + t.amount, 0);
    const invested = tx.filter((t) => t.type === "expense" && t.category === "Investments").reduce((a, t) => a + t.amount, 0);
    const spend = tx.filter((t) => t.type === "expense" && t.category !== "Investments").reduce((a, t) => a + t.amount, 0);
    const byCat = {}; tx.filter((t) => t.type === "expense" && t.category !== "Investments").forEach((t) => (byCat[t.category] = (byCat[t.category] || 0) + t.amount));
    return { income, spend, invested, saved: income - spend, rate: income ? ((income - spend) / income) * 100 : 0, byCat, count: tx.length };
  }
  const monthsLeft = (iso) => { if (!iso) return 1; const d = new Date(iso + "T00:00:00"), n = new Date(); return Math.max(1, (d.getFullYear() - n.getFullYear()) * 12 + d.getMonth() - n.getMonth()); };
  const isPaidCustomer = () => { const u = user(); const d = DB().load(); return d.purchases.some((p) => p.householdId === u.householdId) || DB().activeSubs().length > 0; };
  function download(name, text, type = "text/csv") {
    const blob = new Blob([text], { type: type + ";charset=utf-8" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }
  const csvCell = (v) => { const s = String(v ?? ""); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const empty = (icon, title, text, btn) => `<div class="empty"><svg class="ic"><use href="#i-${icon}"/></svg><h3>${title}</h3><p>${text}</p>${btn || ""}</div>`;

  /* ================= generic form modal ================= */
  let formHandler = null;
  function openForm({ title, fields, submit = "Save", onSubmit }) {
    $("#fmTitle").textContent = title; $("#fmSubmit").textContent = submit; $("#fmErr").textContent = "";
    $("#fmFields").innerHTML = fields.map((f) => {
      const id = "ff-" + f.name;
      if (f.type === "seg") return `<div class="seg-inline" role="radiogroup" aria-label="${esc(f.label)}">${f.options.map((o) => `<label><input type="radio" name="${f.name}" value="${o.value}" ${o.value === f.value ? "checked" : ""}><span>${o.label}</span></label>`).join("")}</div>`;
      if (f.type === "select") return `<div class="field"><label for="${id}">${f.label}</label><select class="select" id="${id}" name="${f.name}" ${f.required ? "required" : ""}>${f.options.map((o) => { const v = typeof o === "object" ? o.value : o, l = typeof o === "object" ? o.label : o; return `<option value="${esc(v)}" ${String(v) === String(f.value) ? "selected" : ""}>${esc(l)}</option>`; }).join("")}</select><span class="field-error"></span></div>`;
      return `<div class="field"><label for="${id}">${f.label}</label><input class="input" id="${id}" name="${f.name}" type="${f.type || "text"}" ${f.type === "number" ? `inputmode="decimal" min="${f.min ?? 0}" step="${f.step || "any"}"` : ""} value="${esc(f.value ?? "")}" ${f.required ? "required" : ""} ${f.placeholder ? `placeholder="${esc(f.placeholder)}"` : ""} ${f.max ? `max="${f.max}"` : ""}><span class="field-error"></span></div>`;
    }).join("");
    formHandler = { onSubmit, fields };
    // type toggle → category list for transactions
    const typeRadios = $$('#fmFields input[name="type"]');
    if (typeRadios.length && $("#ff-category")) typeRadios.forEach((r) => r.addEventListener("change", () => {
      const cats = r.value === "income" ? INC_CATS : EXP_CATS;
      $("#ff-category").innerHTML = cats.map((c) => `<option>${c}</option>`).join("");
    }));
    RC.ui.openModal("formModal");
  }
  function bindForm() {
    $("#fmForm").addEventListener("submit", (e) => {
      e.preventDefault(); if (!formHandler) return;
      const f = e.target; if (!RC.ui.validate(f)) return;
      const raw = Object.fromEntries(new FormData(f)); const v = {};
      formHandler.fields.forEach((fd) => { v[fd.name] = fd.type === "number" ? parseFloat(raw[fd.name]) || 0 : raw[fd.name]; });
      for (const fd of formHandler.fields) if (fd.type === "number" && fd.required && v[fd.name] <= 0 && !fd.allowZero) { const el = f.querySelector(`[name="${fd.name}"]`); el.setAttribute("aria-invalid", "true"); el.closest(".field").querySelector(".field-error").textContent = "Enter an amount greater than zero."; el.focus(); return; }
      try { const r = formHandler.onSubmit(v); if (r !== false) { RC.ui.closeModal("formModal"); render(); } }
      catch (err) { $("#fmErr").textContent = err.message; }
    });
  }
  function confirmBox(title, text, okLabel, onOk) {
    $("#cfTitle").textContent = title; $("#cfText").textContent = text; $("#cfOk").textContent = okLabel || "Confirm";
    $("#cfOk").onclick = () => { RC.ui.closeModal("confirmModal"); onOk(); };
    RC.ui.openModal("confirmModal");
  }

  /* ================= transactions form ================= */
  function txForm(tx) {
    const t = tx || { type: "expense", category: "Groceries", amount: "", date: RC.util.todayISO(), note: "" };
    if (!tx) {
      const count = (hh().transactions || []).length;
      if (!isPaidCustomer() && count >= 50) { confirmBox("Free plan limit reached", "The free tracker holds 50 entries. Upgrade to Essential for unlimited entries, budgets, goals and reports.", "See plans", () => (location.hash = "#/store")); return; }
    }
    const fields = [
      { name: "type", type: "seg", label: "Type", value: t.type, options: [{ value: "expense", label: "Expense" }, { value: "income", label: "Income" }] },
      { name: "amount", type: "number", label: "Amount (₹)", value: t.amount, required: true, step: "1" },
      { name: "category", type: "select", label: "Category", value: t.category, options: t.type === "income" ? INC_CATS : EXP_CATS },
      { name: "date", type: "date", label: "Date", value: t.date, required: true },
      { name: "note", label: "Note (optional)", value: t.note, placeholder: "e.g. Monthly groceries" },
    ];
    if (hh().members.length > 1) fields.push({ name: "by", type: "select", label: "Added / paid by", value: t.by || user().id, options: hh().members.map((m) => ({ value: m, label: memberName(m) })) });
    openForm({
      title: tx ? "Edit entry" : "Add income or expense", submit: tx ? "Save changes" : "Add entry", fields,
      onSubmit(v) {
        const rec = { type: v.type, amount: Math.round(v.amount), category: v.category, date: v.date, note: (v.note || "").trim(), by: v.by || user().id };
        if (tx) Object.assign(tx, rec); else hh().transactions.push({ id: RC.util.uid("t"), ...rec });
        save(); RC.ui.toast(tx ? "Entry updated." : `${rec.type === "income" ? "Income" : "Expense"} of ${F().inr(rec.amount)} added.`);
        checkBudgetAlert(rec);
      },
    });
  }
  function checkBudgetAlert(rec) {
    if (rec.type !== "expense") return;
    const lim = (hh().budgets || {})[rec.category]; if (!lim) return;
    const spent = totals(rec.date.slice(0, 7)).byCat[rec.category] || 0;
    if (spent > lim) DB().notify(user().id, `${rec.category} is over budget`, `You have spent ${F().inr(spent)} against a limit of ${F().inr(lim)} for ${monthLabel(rec.date.slice(0, 7), true)}.`, "app");
    else if (spent > lim * 0.9) DB().notify(user().id, `${rec.category} is at ${Math.round((spent / lim) * 100)}% of budget`, `${F().inr(lim - spent)} left for ${monthLabel(rec.date.slice(0, 7), true)}.`, "app");
  }

  /* ================= VIEWS ================= */
  const V = {};

  V.overview = () => {
    const h = hh(), t = totals(state.month), prev = totals(monthsBack(state.month, 1));
    const invNow = (h.investments || []).reduce((a, i) => a + i.current, 0);
    const goalSaved = (h.goals || []).reduce((a, g) => a + g.saved, 0);
    const spendDelta = prev.spend ? ((t.spend - prev.spend) / prev.spend) * 100 : 0;
    const months = Array.from({ length: 6 }, (_, i) => monthsBack(state.month, 5 - i));
    const series = months.map(totals);
    const alerts = Object.entries(h.budgets || {}).map(([c, lim]) => ({ c, lim, spent: t.byCat[c] || 0 })).filter((x) => x.spent >= x.lim * 0.8).sort((a, b) => b.spent / b.lim - a.spent / a.lim);
    const recent = [...(h.transactions || [])].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6);
    const html = `
      <div class="kpis">
        <div class="kpi hero-kpi"><small><svg class="ic"><use href="#i-pie"/></svg>Net worth</small><b class="num">${F().compact(invNow + goalSaved)}</b><em>Investments + goal savings</em></div>
        <div class="kpi"><small><svg class="ic"><use href="#i-wallet"/></svg>Income</small><b class="num">${F().inr(t.income)}</b><em>${monthLabel(state.month, true)}</em></div>
        <div class="kpi"><small><svg class="ic"><use href="#i-cart"/></svg>Spent</small><b class="num">${F().inr(t.spend)}</b><em class="${spendDelta > 0 ? "down" : "up"}">${prev.spend ? (spendDelta > 0 ? "▲ " : "▼ ") + Math.abs(spendDelta).toFixed(1) + "% vs last month" : "No data for last month"}</em></div>
        <div class="kpi"><small><svg class="ic"><use href="#i-growth"/></svg>Saved</small><b class="num">${F().inr(t.saved)}</b><em class="${t.rate >= 20 ? "up" : "down"}">Savings rate ${F().pct(t.rate, 0)}${t.invested ? " · " + F().compact(t.invested) + " invested" : ""}</em></div>
      </div>
      <div class="g-main">
        <section class="panel"><div class="panel-head"><div><h2>Cash flow</h2><p>Income vs spending, last 6 months</p></div><div class="legend"><span><i style="background:#c8a04b"></i>Income</span><span><i style="background:#7b1a2c"></i>Spending</span></div></div><div id="cfChart"></div></section>
        <section class="panel"><div class="panel-head"><div><h2>Where it went</h2><p>${monthLabel(state.month, true)}</p></div></div>
          ${t.spend ? `<div style="display:grid;justify-items:center;gap:1rem"><div id="catDonut"></div><div class="legend" id="catLegend"></div></div>` : empty("pie", "No spending yet", "Add an expense to see your categories.")}</section>
      </div>
      <div class="g3">
        <section class="panel"><div class="panel-head"><h2>Goals</h2><a class="link small" href="#/goals">All goals</a></div>
          ${(h.goals || []).length ? (h.goals || []).slice(0, 4).map((g) => `<div style="margin-bottom:1rem"><div style="display:flex;justify-content:space-between;font-size:.9rem"><strong>${esc(g.name)}</strong><span class="num">${Math.round((g.saved / g.target) * 100)}%</span></div><div class="prog gold" style="margin-top:.4rem"><i style="--w:${Math.min(100, (g.saved / g.target) * 100)}%"></i></div><small class="muted">${F().compact(g.saved)} of ${F().compact(g.target)}</small></div>`).join("") : empty("target", "No goals yet", "Give your savings a purpose.", `<a class="btn btn-sm btn-maroon" href="#/goals">Add a goal</a>`)}</section>
        <section class="panel"><div class="panel-head"><h2>Recent entries</h2><a class="link small" href="#/transactions">See all</a></div>
          <div class="rows">${recent.map(rowTx).join("") || empty("list", "Nothing here yet", "Your entries will show up here.")}</div></section>
        <section class="panel"><div class="panel-head"><h2>Budget alerts</h2><a class="link small" href="#/budget">Budget</a></div>
          ${alerts.length ? alerts.map((a) => `<div style="margin-bottom:1rem"><div style="display:flex;justify-content:space-between;font-size:.9rem"><strong>${esc(a.c)}</strong><span class="num ${a.spent > a.lim ? "amt-out" : ""}">${F().inr(a.spent)} / ${F().inr(a.lim)}</span></div><div class="prog ${a.spent > a.lim ? "over" : "warn"}" style="margin-top:.4rem"><i style="--w:${Math.min(100, (a.spent / a.lim) * 100)}%"></i></div></div>`).join("") : empty("check", "All within budget", "No category is above 80% of its limit this month.")}</section>
      </div>`;
    return { html, after() {
      RC.chart.area($("#cfChart"), { height: 250, labels: months.map((m) => monthLabel(m)), series: [{ name: "Income", values: series.map((s) => s.income), color: "#c8a04b" }, { name: "Spending", values: series.map((s) => s.spend), color: "#7b1a2c" }] });
      if (t.spend) {
        const items = Object.entries(t.byCat).sort((a, b) => b[1] - a[1]).map(([label, value], i) => ({ label, value, color: RC.chart.PALETTE[i % 9] }));
        RC.chart.donut($("#catDonut"), { size: 200, items, center: { value: F().compact(t.spend), label: "spent" } });
        $("#catLegend").innerHTML = items.slice(0, 6).map((i) => `<span><i style="background:${i.color}"></i>${esc(i.label)}</span>`).join("");
      }
    } };
  };
  function rowTx(t) {
    const inc = t.type === "income";
    return `<div class="row"><span class="row-ic ${inc ? "inc" : ""}">${esc(t.category[0])}</span><div><strong>${esc(t.note || t.category)}</strong><span>${esc(t.category)} · ${F().date(t.date, { day: "numeric", month: "short" })}${hh().members.length > 1 ? " · " + esc(first(memberName(t.by))) : ""}</span></div><span class="num ${inc ? "amt-in" : "amt-out"}">${inc ? "+" : "−"}${F().inr(t.amount)}</span></div>`;
  }

  V.transactions = () => {
    const h = hh();
    const html = `
      <section class="panel">
        <div class="toolbar">
          <div class="search grow"><svg class="ic"><use href="#i-search"/></svg><input class="input" id="txSearch" placeholder="Search notes or categories" aria-label="Search entries"></div>
          <select class="select" id="txScope" aria-label="Period"><option value="month">${monthLabel(state.month, true)}</option><option value="all">All time</option></select>
          <select class="select" id="txType" aria-label="Type"><option value="">All types</option><option value="income">Income</option><option value="expense">Expenses</option></select>
          <select class="select" id="txCat" aria-label="Category"><option value="">All categories</option>${[...new Set([...INC_CATS, ...EXP_CATS])].map((c) => `<option>${c}</option>`).join("")}</select>
          ${h.members.length > 1 ? `<select class="select" id="txBy" aria-label="Member"><option value="">Both partners</option>${h.members.map((m) => `<option value="${m}">${esc(first(memberName(m)))}</option>`).join("")}</select>` : ""}
          <button class="btn btn-ghost btn-sm" id="txCsv"><svg><use href="#i-download"/></svg>Export CSV</button>
          <button class="btn btn-maroon btn-sm" id="txAdd"><svg><use href="#i-plus"/></svg>Add entry</button>
        </div>
      </section>
      <div class="kpis" id="txKpis"></div>
      <section class="panel"><div class="table-scroll"><table class="table" id="txTable"><thead><tr><th>Date</th><th>Description</th><th>Category</th>${h.members.length > 1 ? "<th>By</th>" : ""}<th class="r">Amount</th><th class="r"><span class="sr-only">Actions</span></th></tr></thead><tbody></tbody></table></div><div id="txEmpty"></div></section>`;
    return { html, after() {
      $("#txScope").value = state.txScope;
      const filt = () => {
        const q = $("#txSearch").value.trim().toLowerCase(), ty = $("#txType").value, ca = $("#txCat").value, by = $("#txBy") ? $("#txBy").value : "";
        state.txScope = $("#txScope").value;
        return (h.transactions || []).filter((t) => (state.txScope === "all" || t.date.startsWith(state.month)) && (!ty || t.type === ty) && (!ca || t.category === ca) && (!by || t.by === by) && (!q || (t.note + " " + t.category).toLowerCase().includes(q))).sort((a, b) => b.date.localeCompare(a.date));
      };
      const draw = () => {
        const rows = filt();
        const inc = rows.filter((t) => t.type === "income").reduce((a, t) => a + t.amount, 0), exp = rows.filter((t) => t.type === "expense").reduce((a, t) => a + t.amount, 0);
        $("#txKpis").innerHTML = `<div class="kpi"><small>Entries</small><b class="num">${rows.length}</b></div><div class="kpi"><small>Income</small><b class="num amt-in">${F().inr(inc)}</b></div><div class="kpi"><small>Expenses (incl. investments)</small><b class="num">${F().inr(exp)}</b></div><div class="kpi"><small>Net</small><b class="num ${inc - exp >= 0 ? "amt-in" : ""}">${F().inr(inc - exp)}</b></div>`;
        $("#txTable tbody").innerHTML = rows.map((t) => `<tr><td>${F().date(t.date)}</td><td>${esc(t.note || "—")}</td><td><span class="tag ${t.type === "income" ? "tag-good" : ""}">${esc(t.category)}</span></td>${h.members.length > 1 ? `<td>${esc(first(memberName(t.by)))}</td>` : ""}<td class="r num ${t.type === "income" ? "amt-in" : "amt-out"}">${t.type === "income" ? "+" : "−"}${F().inr(t.amount)}</td>
          <td class="r" style="white-space:nowrap"><button class="mini-btn" data-edit="${t.id}" aria-label="Edit entry"><svg class="ic"><use href="#i-edit"/></svg></button> <button class="mini-btn danger" data-del="${t.id}" aria-label="Delete entry"><svg class="ic"><use href="#i-trash"/></svg></button></td></tr>`).join("");
        $("#txEmpty").innerHTML = rows.length ? "" : empty("list", "No entries match", "Change the filters or add a new entry.");
        $("#txTable").hidden = !rows.length;
      };
      ["#txSearch", "#txScope", "#txType", "#txCat", "#txBy"].forEach((s) => $(s) && $(s).addEventListener("input", draw));
      $("#txAdd").onclick = () => txForm();
      $("#txCsv").onclick = () => {
        const rows = filt();
        const csv = ["Date,Type,Category,Note,Added by,Amount (INR)", ...rows.map((t) => [t.date, t.type, t.category, t.note, memberName(t.by), t.amount].map(csvCell).join(","))].join("\n");
        download(`rc-capital-entries-${state.txScope === "all" ? "all" : state.month}.csv`, csv); RC.ui.toast(`Exported ${rows.length} entries.`);
      };
      $("#txTable").addEventListener("click", (e) => {
        const ed = e.target.closest("[data-edit]"), de = e.target.closest("[data-del]");
        if (ed) txForm(h.transactions.find((t) => t.id === ed.dataset.edit));
        if (de) confirmBox("Delete this entry?", "It will be removed from your reports and charts.", "Delete entry", () => { h.transactions = h.transactions.filter((t) => t.id !== de.dataset.del); save(); RC.ui.toast("Entry deleted."); draw(); });
      });
      draw();
    } };
  };

  V.budget = () => {
    const h = hh(); h.budgets = h.budgets || {};
    const t = totals(state.month);
    const cats = [...new Set([...Object.keys(h.budgets), ...Object.keys(t.byCat)])];
    const totalLim = Object.values(h.budgets).reduce((a, b) => a + b, 0);
    const today = new Date(), isCur = state.month === RC.util.ym();
    const daysIn = new Date(+state.month.slice(0, 4), +state.month.slice(5), 0).getDate();
    const daysLeft = isCur ? daysIn - today.getDate() + 1 : 0;
    const left = totalLim - t.spend;
    const html = `
      <div class="kpis">
        <div class="kpi hero-kpi"><small><svg class="ic"><use href="#i-wallet"/></svg>Left to spend</small><b class="num">${F().inr(left)}</b><em>${isCur && left > 0 ? `About ${F().inr(left / Math.max(1, daysLeft))} a day for ${daysLeft} days` : monthLabel(state.month, true)}</em></div>
        <div class="kpi"><small>Total budget</small><b class="num">${F().inr(totalLim)}</b><em>${Object.keys(h.budgets).length} categories</em></div>
        <div class="kpi"><small>Spent</small><b class="num">${F().inr(t.spend)}</b><em class="${t.spend > totalLim ? "down" : "up"}">${totalLim ? Math.round((t.spend / totalLim) * 100) + "% of budget" : "Set limits below"}</em></div>
        <div class="kpi"><small>Income this month</small><b class="num">${F().inr(t.income)}</b><em>${t.income ? Math.round((totalLim / t.income) * 100) + "% of income budgeted" : "—"}</em></div>
      </div>
      <div class="g-main">
        <section class="panel">
          <div class="panel-head"><div><h2>Category limits</h2><p>Change a limit and it saves automatically.</p></div><div class="toolbar"><button class="btn btn-ghost btn-sm" id="bdTemplate">Use 50/30/20 starter</button><button class="btn btn-maroon btn-sm" id="bdAdd"><svg><use href="#i-plus"/></svg>Add category</button></div></div>
          ${cats.length ? cats.map((c) => { const lim = h.budgets[c] || 0, sp = t.byCat[c] || 0, pct = lim ? (sp / lim) * 100 : sp ? 100 : 0; return `
            <div class="budget-row"><strong>${esc(c)}</strong>
              <div><div class="prog ${pct > 100 ? "over" : pct > 85 ? "warn" : ""}"><i style="--w:${Math.min(100, pct)}%"></i></div><div class="meta"><span>${F().inr(sp)} spent</span><span>${lim ? (sp > lim ? `<b style="color:var(--bad)">${F().inr(sp - lim)} over</b>` : F().inr(lim - sp) + " left") : "No limit set"}</span></div></div>
              <label class="lim"><span class="small muted">Limit ₹</span><input class="input num" type="number" min="0" step="100" value="${lim}" data-lim="${esc(c)}" aria-label="Limit for ${esc(c)}"></label></div>`; }).join("") : empty("wallet", "No budget yet", "Add categories or start with the 50/30/20 template.")}
        </section>
        <section class="panel"><div class="panel-head"><h2>Budget vs spent</h2></div><div id="bdChart"></div></section>
      </div>`;
    return { html, after() {
      $$("[data-lim]").forEach((i) => i.addEventListener("change", () => { const v = Math.max(0, Math.round(+i.value || 0)); if (v) h.budgets[i.dataset.lim] = v; else delete h.budgets[i.dataset.lim]; save(); RC.ui.toast(`${i.dataset.lim} limit saved.`); render(); }));
      $("#bdAdd").onclick = () => openForm({ title: "Add a budget category", submit: "Add category", fields: [{ name: "cat", type: "select", label: "Category", options: EXP_CATS.filter((c) => c !== "Investments" && !h.budgets[c]) }, { name: "lim", type: "number", label: "Monthly limit (₹)", required: true, step: "100" }], onSubmit(v) { h.budgets[v.cat] = Math.round(v.lim); save(); RC.ui.toast(`${v.cat} added to your budget.`); } });
      $("#bdTemplate").onclick = () => {
        const inc = t.income || totals(monthsBack(state.month, 1)).income;
        if (!inc) { RC.ui.toast("Add this month's income first, then we can suggest limits.", true); return; }
        confirmBox("Apply the 50/30/20 starter?", `Based on income of ${F().inr(inc)}: 50% for needs, 30% for wants, 20% for savings. Existing limits will be replaced.`, "Apply template", () => {
          const n = inc * 0.5, w = inc * 0.3;
          h.budgets = { Rent: Math.round(n * 0.5 / 100) * 100, Groceries: Math.round(n * 0.22 / 100) * 100, Utilities: Math.round(n * 0.1 / 100) * 100, Transport: Math.round(n * 0.1 / 100) * 100, Health: Math.round(n * 0.08 / 100) * 100, "Dining out": Math.round(w * 0.35 / 100) * 100, Shopping: Math.round(w * 0.35 / 100) * 100, Entertainment: Math.round(w * 0.3 / 100) * 100 };
          save(); RC.ui.toast("Starter budget applied. Adjust any limit to suit you."); render();
        });
      };
      const cs = cats.filter((c) => h.budgets[c] || t.byCat[c]).slice(0, 8);
      if (cs.length) RC.chart.bars($("#bdChart"), { height: 300, labels: cs, series: [{ name: "Budget", values: cs.map((c) => h.budgets[c] || 0), color: "#e3dad2" }, { name: "Spent", values: cs.map((c) => t.byCat[c] || 0), color: "#7b1a2c" }] });
    } };
  };

  V.goals = () => {
    const h = hh(); h.goals = h.goals || [];
    const list = h.goals.filter((g) => state.goalFilter === "all" || g.horizon === state.goalFilter);
    const total = h.goals.reduce((a, g) => a + g.target, 0), saved = h.goals.reduce((a, g) => a + g.saved, 0);
    const monthly = h.goals.reduce((a, g) => a + Math.max(0, g.target - g.saved) / monthsLeft(g.deadline), 0);
    const html = `
      <div class="kpis">
        <div class="kpi hero-kpi"><small><svg class="ic"><use href="#i-target"/></svg>Saved towards goals</small><b class="num">${F().compact(saved)}</b><em>of ${F().compact(total)}</em></div>
        <div class="kpi"><small>Active goals</small><b class="num">${h.goals.length}</b><em>${h.goals.filter((g) => g.saved >= g.target).length} completed</em></div>
        <div class="kpi"><small>Needed each month</small><b class="num">${F().inr(monthly)}</b><em>to hit every deadline</em></div>
        <div class="kpi"><small>Overall progress</small><b class="num">${total ? Math.round((saved / total) * 100) : 0}%</b><em>&nbsp;</em></div>
      </div>
      <section class="panel"><div class="panel-head"><div class="toolbar" role="group" aria-label="Filter goals">${[["all", "All goals"], ["monthly", "Monthly / short-term"], ["long", "Long-term"]].map(([k, l]) => `<button class="chip" aria-pressed="${state.goalFilter === k}" data-gf="${k}">${l}</button>`).join("")}</div><button class="btn btn-maroon btn-sm" id="goalAdd"><svg><use href="#i-plus"/></svg>New goal</button></div>
      ${list.length ? `<div class="goal-grid">${list.map((g) => { const frac = g.saved / g.target, ml = monthsLeft(g.deadline), need = Math.max(0, g.target - g.saved) / ml; return `
        <article class="goal"><div class="goal-top">${RC.chart.ring(frac, 68, frac >= 1 ? "#2f7d5b" : "#7b1a2c")}<div><h3>${esc(g.name)}</h3><p>${g.horizon === "monthly" ? "Short-term" : "Long-term"} · by ${F().date(g.deadline, { month: "short", year: "numeric" })}${hh().members.length > 1 ? " · added by " + esc(first(memberName(g.by))) : ""}</p></div></div>
          <div class="goal-stats"><div><small>Saved</small><b class="num">${F().inr(g.saved)}</b></div><div><small>Target</small><b class="num">${F().inr(g.target)}</b></div><div><small>Months left</small><b class="num">${ml}</b></div><div><small>Save each month</small><b class="num">${frac >= 1 ? "Done" : F().inr(need)}</b></div></div>
          <div class="goal-actions"><button class="mini-btn" data-contrib="${g.id}"><svg class="ic"><use href="#i-plus"/></svg>Add savings</button><button class="mini-btn" data-gedit="${g.id}"><svg class="ic"><use href="#i-edit"/></svg>Edit</button><button class="mini-btn danger" data-gdel="${g.id}"><svg class="ic"><use href="#i-trash"/></svg>Delete</button></div></article>`; }).join("")}</div>` : empty("target", "No goals here yet", "Add a goal with a target and a date. We'll work out the monthly amount.", `<button class="btn btn-maroon btn-sm" data-empty-goal>Create a goal</button>`)}
      </section>`;
    return { html, after() {
      $$("[data-gf]").forEach((b) => (b.onclick = () => { state.goalFilter = b.dataset.gf; render(); }));
      const goalForm = (g) => openForm({ title: g ? "Edit goal" : "New goal", submit: g ? "Save goal" : "Create goal", fields: [
        { name: "name", label: "Goal name", value: g?.name, required: true, placeholder: "e.g. Emergency fund" },
        { name: "target", type: "number", label: "Target amount (₹)", value: g?.target, required: true, step: "1000" },
        { name: "saved", type: "number", label: "Already saved (₹)", value: g?.saved ?? 0, step: "100", allowZero: true },
        { name: "deadline", type: "date", label: "Target date", value: g?.deadline || RC.util.addMonths(RC.util.todayISO(), 12), required: true },
        { name: "horizon", type: "select", label: "Type", value: g?.horizon || "long", options: [{ value: "monthly", label: "Monthly / short-term (under a year)" }, { value: "long", label: "Long-term" }] },
      ], onSubmit(v) {
        if (v.saved > v.target) throw new Error("Saved amount can't be more than the target.");
        if (g) Object.assign(g, v); else h.goals.push({ id: RC.util.uid("g"), ...v, by: user().id });
        save(); RC.ui.toast(g ? "Goal updated." : `Goal "${v.name}" created.`);
      } });
      $("#goalAdd").onclick = () => goalForm(); const eg = $("[data-empty-goal]"); if (eg) eg.onclick = () => goalForm();
      $$("[data-gedit]").forEach((b) => (b.onclick = () => goalForm(h.goals.find((g) => g.id === b.dataset.gedit))));
      $$("[data-gdel]").forEach((b) => (b.onclick = () => confirmBox("Delete this goal?", "The goal and its progress will be removed.", "Delete goal", () => { h.goals = h.goals.filter((g) => g.id !== b.dataset.gdel); save(); render(); })));
      $$("[data-contrib]").forEach((b) => (b.onclick = () => { const g = h.goals.find((x) => x.id === b.dataset.contrib); openForm({ title: `Add savings to ${g.name}`, submit: "Add savings", fields: [{ name: "amt", type: "number", label: "Amount (₹)", required: true, step: "100" }], onSubmit(v) {
        g.saved = Math.round(g.saved + v.amt); (g.contribs = g.contribs || []).push({ by: user().id, amount: v.amt, date: RC.util.todayISO() }); save();
        if (g.saved >= g.target) { DB().notify(user().id, `Goal reached: ${g.name}`, `You have saved ${F().inr(g.saved)}. Congratulations!`); RC.ui.toast(`You reached "${g.name}". Well done!`); } else RC.ui.toast(`${F().inr(v.amt)} added to ${g.name}.`);
      } }); }));
    } };
  };

  V.investments = () => {
    const h = hh(); h.investments = h.investments || [];
    const inv = h.investments.reduce((a, i) => a + i.invested, 0), cur = h.investments.reduce((a, i) => a + i.current, 0), sip = h.investments.reduce((a, i) => a + (i.sip || 0), 0);
    const byType = {}; h.investments.forEach((i) => (byType[i.type] = (byType[i.type] || 0) + i.current));
    const html = `
      <div class="kpis">
        <div class="kpi hero-kpi"><small><svg class="ic"><use href="#i-growth"/></svg>Current value</small><b class="num">${F().compact(cur)}</b><em>${h.investments.length} holdings</em></div>
        <div class="kpi"><small>Invested</small><b class="num">${F().compact(inv)}</b></div>
        <div class="kpi"><small>Gain</small><b class="num ${cur >= inv ? "amt-in" : ""}">${F().compact(cur - inv)}</b><em class="${cur >= inv ? "up" : "down"}">${inv ? F().pct(((cur - inv) / inv) * 100) : "—"} overall</em></div>
        <div class="kpi"><small>Monthly SIPs</small><b class="num">${F().inr(sip)}</b><em>across all holdings</em></div>
      </div>
      <div class="g-main">
        <section class="panel"><div class="panel-head"><h2>Holdings</h2><button class="btn btn-maroon btn-sm" id="invAdd"><svg><use href="#i-plus"/></svg>Add holding</button></div>
          ${h.investments.length ? `<div class="table-scroll"><table class="table"><thead><tr><th>Holding</th><th>Type</th><th class="r">Invested</th><th class="r">Current</th><th class="r">Return</th><th class="r">SIP</th><th></th></tr></thead><tbody>
          ${h.investments.map((i) => { const r = i.invested ? ((i.current - i.invested) / i.invested) * 100 : 0; return `<tr><td><strong>${esc(i.name)}</strong></td><td>${esc(i.type)}</td><td class="r num">${F().inr(i.invested)}</td><td class="r num">${F().inr(i.current)}</td><td class="r num ${r >= 0 ? "amt-in" : ""}" style="${r < 0 ? "color:var(--bad)" : ""}">${r >= 0 ? "+" : ""}${r.toFixed(1)}%</td><td class="r num">${i.sip ? F().inr(i.sip) : "—"}</td><td class="r" style="white-space:nowrap"><button class="mini-btn" data-iedit="${i.id}" aria-label="Edit ${esc(i.name)}"><svg class="ic"><use href="#i-edit"/></svg></button> <button class="mini-btn danger" data-idel="${i.id}" aria-label="Delete ${esc(i.name)}"><svg class="ic"><use href="#i-trash"/></svg></button></td></tr>`; }).join("")}</tbody></table></div>` : empty("growth", "No holdings yet", "Add your mutual funds, stocks, FDs, PPF or gold to see your whole portfolio.")}
          <p class="small muted" style="margin-top:1rem">Update current values whenever you like. Live NAV and price sync is planned for phase 2.</p></section>
        <section class="panel"><div class="panel-head"><h2>Asset allocation</h2></div>${cur ? `<div style="display:grid;justify-items:center;gap:1rem"><div id="allocDonut"></div><div class="legend" id="allocLegend"></div></div>` : empty("pie", "Nothing to show", "Add a holding first.")}</section>
      </div>`;
    return { html, after() {
      const invForm = (i) => openForm({ title: i ? "Edit holding" : "Add a holding", submit: i ? "Save" : "Add holding", fields: [
        { name: "name", label: "Name", value: i?.name, required: true, placeholder: "e.g. Nifty 50 index fund" },
        { name: "type", type: "select", label: "Type", value: i?.type || "Mutual fund", options: INV_TYPES },
        { name: "invested", type: "number", label: "Amount invested (₹)", value: i?.invested, required: true },
        { name: "current", type: "number", label: "Current value (₹)", value: i?.current, required: true },
        { name: "sip", type: "number", label: "Monthly SIP (₹, optional)", value: i?.sip ?? 0, allowZero: true },
      ], onSubmit(v) { if (i) Object.assign(i, v); else h.investments.push({ id: RC.util.uid("i"), ...v }); save(); RC.ui.toast(i ? "Holding updated." : `${v.name} added.`); } });
      $("#invAdd").onclick = () => invForm();
      $$("[data-iedit]").forEach((b) => (b.onclick = () => invForm(h.investments.find((x) => x.id === b.dataset.iedit))));
      $$("[data-idel]").forEach((b) => (b.onclick = () => confirmBox("Remove this holding?", "It will no longer count towards your portfolio.", "Remove", () => { h.investments = h.investments.filter((x) => x.id !== b.dataset.idel); save(); render(); })));
      if (cur) {
        const items = Object.entries(byType).sort((a, b) => b[1] - a[1]).map(([label, value], k) => ({ label, value, color: RC.chart.PALETTE[k % 9] }));
        RC.chart.donut($("#allocDonut"), { size: 210, items, center: { value: F().compact(cur), label: "portfolio" } });
        $("#allocLegend").innerHTML = items.map((x) => `<span><i style="background:${x.color}"></i>${esc(x.label)} ${Math.round((x.value / cur) * 100)}%</span>`).join("");
      }
    } };
  };

  /* number-input planner (retirement / home) */
  function plannerFields(obj, defs) {
    return `<div class="field-inline">${defs.map((d) => `<div class="field"><label for="pl-${d.k}">${d.label}</label><input class="input num" id="pl-${d.k}" type="number" inputmode="decimal" min="${d.min ?? 0}" ${d.max ? `max="${d.max}"` : ""} step="${d.step || 1}" value="${obj[d.k]}" data-pk="${d.k}"></div>`).join("")}</div>`;
  }
  function bindPlanner(obj, defs, onChange) {
    $$("[data-pk]").forEach((i) => i.addEventListener("change", () => {
      const d = defs.find((x) => x.k === i.dataset.pk); let v = parseFloat(i.value);
      if (isNaN(v)) v = obj[d.k]; v = Math.max(d.min ?? 0, d.max ? Math.min(d.max, v) : v); i.value = v; obj[d.k] = v; save(); onChange();
    }));
  }

  V.retirement = () => {
    const h = hh();
    h.retirement = h.retirement || { age: 30, retireAge: 58, life: 85, expense: 50000, inflation: 6, preReturn: 11, postReturn: 7, current: 0, sip: 0 };
    const defs = [{ k: "age", label: "Current age", min: 18, max: 70 }, { k: "retireAge", label: "Retirement age", min: 35, max: 75 }, { k: "life", label: "Plan until age", min: 60, max: 100 }, { k: "expense", label: "Monthly expenses today (₹)", step: 1000 }, { k: "current", label: "Retirement savings today (₹)", step: 10000 }, { k: "sip", label: "Current monthly SIP (₹)", step: 500 }, { k: "inflation", label: "Inflation %", step: 0.5, max: 15 }, { k: "preReturn", label: "Return before retiring %", step: 0.5, max: 20 }, { k: "postReturn", label: "Return after retiring %", step: 0.5, max: 15 }];
    const html = `<section class="panel"><div class="panel-head"><div><h2>Your assumptions</h2><p>Changes save automatically.</p></div></div>${plannerFields(h.retirement, defs)}</section>
      <section class="panel"><div class="panel-head"><h2>Your retirement picture</h2></div><div class="result-band" id="rtBand"></div><div id="rtChart" style="margin-top:1.2rem"></div><p class="small muted" id="rtNote"></p></section>`;
    const draw = () => {
      const p = h.retirement;
      if (p.retireAge <= p.age || p.life <= p.retireAge) { $("#rtBand").innerHTML = `<div><small>Check your ages</small><b>Retirement age must be after today, and before "plan until".</b></div>`; $("#rtChart").innerHTML = ""; return; }
      const r = RC.math.retirement(p);
      $("#rtBand").innerHTML = `<div class="accent"><small>Corpus needed at ${p.retireAge}</small><b class="num">${F().compact(r.corpus)}</b></div><div><small>You're on track for</small><b class="num">${F().compact(r.curFV + r.sipFV)}</b></div><div><small>Gap</small><b class="num" style="color:${r.gap ? "var(--bad)" : "var(--good)"}">${r.gap ? F().compact(r.gap) : "None"}</b></div><div><small>Extra SIP needed</small><b class="num">${F().inr(r.need)}/mo</b></div><div><small>Expenses at retirement</small><b class="num">${F().inr(r.expAtRet)}/mo</b></div>`;
      RC.chart.area($("#rtChart"), { height: 260, labels: r.path.map((x) => "Age " + x.y), series: [{ name: "Corpus (with extra SIP)", values: r.path.map((x) => x.v), color: "#c8a04b" }, { name: "Target", values: r.path.map(() => r.corpus), color: "#7b1a2c", fill: false, dash: "5 4" }] });
      $("#rtNote").textContent = r.gap ? `Investing ${F().inr(r.need)} more each month, on top of your current SIP, closes the gap by age ${p.retireAge}. Projections are estimates, not guarantees.` : "You're on track based on these assumptions. Review them once a year.";
    };
    return { html, after() { bindPlanner(h.retirement, defs, draw); draw(); } };
  };

  V.wedding = () => {
    const h = hh(); h.wedding = h.wedding || { total: 1000000, items: [] };
    const w = h.wedding, planned = w.items.reduce((a, i) => a + i.planned, 0), paid = w.items.reduce((a, i) => a + i.paid, 0);
    const html = `
      <div class="kpis">
        <div class="kpi hero-kpi"><small><svg class="ic"><use href="#i-ring"/></svg>Total budget</small><b class="num">${F().compact(w.total)}</b><em><button class="link" style="color:var(--gold-hi)" id="wdTotal">Change total</button></em></div>
        <div class="kpi"><small>Planned so far</small><b class="num">${F().compact(planned)}</b><em class="${planned > w.total ? "down" : "up"}">${planned > w.total ? F().compact(planned - w.total) + " over budget" : F().compact(w.total - planned) + " unallocated"}</em></div>
        <div class="kpi"><small>Paid</small><b class="num">${F().compact(paid)}</b><em>${planned ? Math.round((paid / planned) * 100) : 0}% of planned</em></div>
        <div class="kpi"><small>Still to pay</small><b class="num">${F().compact(Math.max(0, planned - paid))}</b></div>
      </div>
      <div class="g-main">
        <section class="panel"><div class="panel-head"><h2>Categories</h2><button class="btn btn-maroon btn-sm" id="wdAdd"><svg><use href="#i-plus"/></svg>Add category</button></div>
          ${w.items.length ? `<div class="table-scroll"><table class="table"><thead><tr><th>Category</th><th class="r">Planned (₹)</th><th class="r">Paid (₹)</th><th>Status</th><th>Notes</th><th></th></tr></thead><tbody>
          ${w.items.map((i) => `<tr><td><strong>${esc(i.cat)}</strong></td><td class="r"><input class="input inline-edit num" type="number" min="0" step="1000" value="${i.planned}" data-wp="${i.id}" aria-label="Planned for ${esc(i.cat)}"></td><td class="r"><input class="input inline-edit num" type="number" min="0" step="1000" value="${i.paid}" data-wpaid="${i.id}" aria-label="Paid for ${esc(i.cat)}"></td>
            <td>${i.paid >= i.planned && i.planned ? '<span class="status paid">Paid</span>' : i.paid ? '<span class="status new">Advance paid</span>' : '<span class="status draft">Not paid</span>'}</td><td><input class="input" style="min-height:34px;min-width:120px" value="${esc(i.note || "")}" data-wn="${i.id}" aria-label="Notes for ${esc(i.cat)}" placeholder="Vendor, dates…"></td><td><button class="mini-btn danger" data-wdel="${i.id}" aria-label="Remove ${esc(i.cat)}"><svg class="ic"><use href="#i-trash"/></svg></button></td></tr>`).join("")}</tbody></table></div>` : empty("ring", "Start your wedding plan", "Add categories like venue, catering and attire to split your total budget.")}</section>
        <section class="panel"><div class="panel-head"><h2>Budget split</h2></div>${planned ? `<div style="display:grid;justify-items:center;gap:1rem"><div id="wdDonut"></div><div class="legend" id="wdLegend"></div></div>` : empty("pie", "Nothing planned yet", "Add a category to see the split.")}</section>
      </div>`;
    return { html, after() {
      const upd = (sel, key, num) => $$(sel).forEach((inp) => inp.addEventListener("change", () => { const it = w.items.find((x) => x.id === inp.dataset[key]); it[num] = num === "note" ? inp.value : Math.max(0, Math.round(+inp.value || 0)); save(); if (num !== "note") render(); else RC.ui.toast("Note saved."); }));
      upd("[data-wp]", "wp", "planned"); upd("[data-wpaid]", "wpaid", "paid"); upd("[data-wn]", "wn", "note");
      $$("[data-wdel]").forEach((b) => (b.onclick = () => confirmBox("Remove this category?", "Its planned and paid amounts will be removed.", "Remove", () => { w.items = w.items.filter((x) => x.id !== b.dataset.wdel); save(); render(); })));
      $("#wdAdd").onclick = () => openForm({ title: "Add wedding category", submit: "Add", fields: [{ name: "cat", type: "select", label: "Category", options: WED_CATS.filter((c) => !w.items.some((i) => i.cat === c)).concat(["Other"]) }, { name: "planned", type: "number", label: "Planned amount (₹)", required: true, step: "1000" }, { name: "paid", type: "number", label: "Paid so far (₹)", value: 0, allowZero: true, step: "1000" }], onSubmit(v) { w.items.push({ id: RC.util.uid("w"), cat: v.cat, planned: v.planned, paid: v.paid, note: "" }); save(); } });
      $("#wdTotal").onclick = () => openForm({ title: "Total wedding budget", fields: [{ name: "total", type: "number", label: "Total (₹)", value: w.total, required: true, step: "10000" }], onSubmit(v) { w.total = v.total; save(); } });
      if (planned) {
        const items = w.items.filter((i) => i.planned).map((i, k) => ({ label: i.cat, value: i.planned, color: RC.chart.PALETTE[k % 9] }));
        RC.chart.donut($("#wdDonut"), { size: 210, items, center: { value: F().compact(planned), label: "planned" } });
        $("#wdLegend").innerHTML = items.map((x) => `<span><i style="background:${x.color}"></i>${esc(x.label)}</span>`).join("");
      }
    } };
  };

  V.home = () => {
    const h = hh(); h.home = h.home || { price: 7500000, downPct: 20, saved: 0, years: 3, rate: 8.5, tenure: 20 };
    const defs = [{ k: "price", label: "Home price (₹)", step: 100000, min: 100000 }, { k: "downPct", label: "Down payment %", min: 5, max: 90, step: 1 }, { k: "saved", label: "Saved so far (₹)", step: 10000 }, { k: "years", label: "Years to buy", min: 1, max: 20, step: 1 }, { k: "rate", label: "Loan interest %", min: 5, max: 15, step: 0.05 }, { k: "tenure", label: "Loan tenure (years)", min: 5, max: 30, step: 1 }];
    const html = `<section class="panel"><div class="panel-head"><div><h2>Your home plan</h2><p>Changes save automatically.</p></div><button class="btn btn-maroon btn-sm" id="hmAdd"><svg><use href="#i-plus"/></svg>Add savings</button></div>${plannerFields(h.home, defs)}</section>
      <section class="panel"><div class="result-band" id="hmBand"></div><div style="margin:1.3rem 0 .4rem;display:flex;justify-content:space-between;font-size:.9rem"><strong>Down-payment progress</strong><span id="hmPct"></span></div><div class="prog gold" style="height:12px"><i id="hmBar"></i></div><div id="hmChart" style="margin-top:1.3rem"></div><p class="small muted">Monthly saving assumes 7% a year on money set aside (e.g. a debt fund or RD). Loan figures are estimates; actual EMI depends on the lender.</p></section>`;
    const draw = () => {
      const p = h.home, down = p.price * (p.downPct / 100), rem = Math.max(0, down - RC.math.fv(p.saved, 7, p.years)), need = RC.math.sipNeeded(rem, 7, p.years), loan = p.price - down, e = RC.math.emi(loan, p.rate, p.tenure);
      $("#hmBand").innerHTML = `<div class="accent"><small>Save each month</small><b class="num">${F().inr(need)}</b></div><div><small>Down payment target</small><b class="num">${F().compact(down)}</b></div><div><small>Loan amount</small><b class="num">${F().compact(loan)}</b></div><div><small>EMI after purchase</small><b class="num">${F().inr(e.emi)}</b></div><div><small>Take-home needed for EMI</small><b class="num">${F().inr(e.emi / 0.4)}/mo</b></div>`;
      const pct = Math.min(100, (p.saved / down) * 100); $("#hmPct").textContent = `${F().compact(p.saved)} of ${F().compact(down)} · ${Math.round(pct)}%`; $("#hmBar").style.setProperty("--w", pct + "%");
      const yrs = Array.from({ length: Math.round(p.years * 12) + 1 }, (_, m) => m).filter((m) => m % 3 === 0 || m === p.years * 12);
      const r = 0.07 / 12; const val = (m) => p.saved * Math.pow(1 + r, m) + (m ? need * ((Math.pow(1 + r, m) - 1) / r) * (1 + r) : 0);
      RC.chart.area($("#hmChart"), { height: 230, labels: yrs.map((m) => (m === 0 ? "Now" : `M${m}`)), series: [{ name: "Savings", values: yrs.map(val), color: "#c8a04b" }, { name: "Down payment", values: yrs.map(() => down), color: "#7b1a2c", fill: false, dash: "5 4" }] });
    };
    return { html, after() {
      bindPlanner(h.home, defs, draw); draw();
      $("#hmAdd").onclick = () => openForm({ title: "Add to home savings", submit: "Add savings", fields: [{ name: "amt", type: "number", label: "Amount (₹)", required: true, step: "1000" }], onSubmit(v) { h.home.saved = Math.round(h.home.saved + v.amt); save(); RC.ui.toast(`${F().inr(v.amt)} added to your home fund.`); } });
    } };
  };

  V.couple = () => {
    const h = hh(), u = user();
    if (h.type !== "couple") h.type = "couple";
    const t = txIn(state.month);
    const per = h.members.map((m) => ({ id: m, name: memberName(m), income: t.filter((x) => x.by === m && x.type === "income").reduce((a, x) => a + x.amount, 0), spend: t.filter((x) => x.by === m && x.type === "expense").reduce((a, x) => a + x.amount, 0) }));
    const totInc = per.reduce((a, p) => a + p.income, 0), totSp = per.reduce((a, p) => a + p.spend, 0);
    let settle = "";
    if (per.length === 2 && totInc && totSp) {
      const fair = per.map((p) => (p.income / totInc) * totSp), diff = per[0].spend - fair[0];
      settle = Math.abs(diff) < 500 ? "You are both paying close to your fair share, based on income." : `Based on income, ${first(per[diff > 0 ? 0 : 1].name)} has paid ${F().inr(Math.abs(diff))} more than their share this month.`;
    }
    const html = `
      <section class="panel"><div class="panel-head"><div><h2>Household members</h2><p>Each partner logs in with their own email and password.</p></div></div>
        <div class="members">${h.members.map((m, k) => `<div class="member"><span class="avatar ${k ? "p2" : ""}" aria-hidden="true">${initials(memberName(m))}</span><div><strong>${esc(memberName(m))}</strong><div class="small muted">${m === u.id ? "You" : "Partner"} · ${k ? "Authorised user" : "Account owner"}</div></div></div>`).join("")}
        ${(h.invites || []).map((e) => `<div class="member"><span class="avatar" style="background:var(--stone-2);color:var(--muted)" aria-hidden="true">?</span><div><strong>${esc(e)}</strong><div class="small muted">Invitation sent · waiting to join</div></div></div>`).join("")}</div>
        ${h.members.length + (h.invites || []).length < 2 ? `<form id="invForm" class="toolbar" style="margin-top:1rem" novalidate><div class="field grow"><label for="invEmail">Invite your partner</label><input class="input" id="invEmail" type="email" required placeholder="partner@email.com"><span class="field-error"></span></div><button class="btn btn-maroon btn-sm" type="submit" style="align-self:center">Send invitation</button></form>` : ""}
      </section>
      <div class="g2">
        <section class="panel"><div class="panel-head"><div><h2>Who earned and who paid</h2><p>${monthLabel(state.month, true)}</p></div></div>
          ${per.map((p, k) => `<div style="margin-bottom:1rem"><div style="display:flex;justify-content:space-between"><strong>${esc(first(p.name))}</strong><span class="small muted">Earned ${F().inr(p.income)} · Paid ${F().inr(p.spend)}</span></div></div>`).join("")}
          <p class="small" style="margin-bottom:.4rem">Share of spending</p>
          <div class="split-bar">${per.map((p, k) => `<i style="width:${totSp ? (p.spend / totSp) * 100 : 100 / per.length}%;background:${k ? "#c8a04b" : "#7b1a2c"}" title="${esc(p.name)}"></i>`).join("")}</div>
          <div class="legend" style="margin-top:.6rem">${per.map((p, k) => `<span><i style="background:${k ? "#c8a04b" : "#7b1a2c"}"></i>${esc(first(p.name))} ${totSp ? Math.round((p.spend / totSp) * 100) : 0}%</span>`).join("")}</div>
          ${settle ? `<p style="margin-top:1rem;padding:.8rem 1rem;background:var(--stone);border-radius:var(--r-sm);font-size:.92rem">${esc(settle)}</p>` : ""}
        </section>
        <section class="panel"><div class="panel-head"><h2>Spending by partner</h2></div><div id="cpChart"></div></section>
      </div>
      <section class="panel"><div class="panel-head"><h2>Shared goals</h2><a class="link small" href="#/goals">Manage goals</a></div>
        ${(h.goals || []).length ? `<div class="table-scroll"><table class="table"><thead><tr><th>Goal</th><th>Added by</th>${h.members.map((m) => `<th class="r">${esc(first(memberName(m)))} added</th>`).join("")}<th class="r">Saved</th><th class="r">Target</th></tr></thead><tbody>
        ${h.goals.map((g) => `<tr><td><strong>${esc(g.name)}</strong></td><td>${esc(first(memberName(g.by)))}</td>${h.members.map((m) => `<td class="r num">${F().inr((g.contribs || []).filter((c) => c.by === m).reduce((a, c) => a + c.amount, 0))}</td>`).join("")}<td class="r num">${F().inr(g.saved)}</td><td class="r num">${F().inr(g.target)}</td></tr>`).join("")}</tbody></table></div><p class="small muted" style="margin-top:.8rem">Contributions are tracked from when each partner uses "Add savings" on a goal.</p>` : empty("target", "No shared goals yet", "Create a goal; both partners can add savings to it.")}
      </section>`;
    return { html, after() {
      const cats = [...new Set(t.filter((x) => x.type === "expense").map((x) => x.category))].slice(0, 8);
      if (cats.length) RC.chart.bars($("#cpChart"), { height: 260, stacked: true, labels: cats, series: h.members.map((m, k) => ({ name: first(memberName(m)), color: k ? "#c8a04b" : "#7b1a2c", values: cats.map((c) => t.filter((x) => x.by === m && x.category === c && x.type === "expense").reduce((a, x) => a + x.amount, 0)) })) });
      else $("#cpChart").innerHTML = empty("users", "No spending this month", "Entries from both partners will show here.");
      const f = $("#invForm"); if (f) f.addEventListener("submit", (e) => {
        e.preventDefault(); if (!RC.ui.validate(f)) return;
        const em = $("#invEmail").value.trim().toLowerCase();
        if (DB().load().users.some((x) => x.email === em)) { RC.ui.toast("That email already has an RC Capital account. Ask them to contact support to merge households.", true); return; }
        (h.invites = h.invites || []).push(em); save(); DB().notify(u.id, "Partner invitation sent", `We emailed ${em}. When they sign up with that address, they join your household automatically.`);
        RC.ui.toast(`Invitation sent to ${em}.`); render();
      });
    } };
  };

  /* ---------- reports ---------- */
  V.reports = () => {
    const html = `<section class="panel"><div class="panel-head"><div><h2>Download a report</h2><p>Reports use the month selected at the top of the page: ${monthLabel(state.month, true)}.</p></div></div>
      <div class="report-opts">
        <div class="report-card"><svg class="ic"><use href="#i-file"/></svg><h3>Monthly statement</h3><p>Income, spending by category, budget performance, goals and investments in one printable report.</p><button class="btn btn-maroon btn-sm" id="rpMonth">Open & save as PDF</button></div>
        <div class="report-card"><svg class="ic"><use href="#i-calendar"/></svg><h3>Annual summary</h3><p>Twelve months of income, spending and savings rate up to the selected month.</p><button class="btn btn-maroon btn-sm" id="rpYear">Open & save as PDF</button></div>
        <div class="report-card"><svg class="ic"><use href="#i-download"/></svg><h3>Transactions (CSV)</h3><p>Every entry for the selected month, ready for Excel or your CA.</p><button class="btn btn-ghost btn-sm" id="rpCsv">Download CSV</button></div>
        <div class="report-card"><svg class="ic"><use href="#i-pie"/></svg><h3>Portfolio statement</h3><p>Your holdings with invested amount, current value and returns.</p><button class="btn btn-ghost btn-sm" id="rpInv">Open & save as PDF</button></div>
      </div></section>`;
    return { html, after() {
      $("#rpMonth").onclick = () => printReport("month");
      $("#rpYear").onclick = () => printReport("year");
      $("#rpInv").onclick = () => printReport("portfolio");
      $("#rpCsv").onclick = () => { const rows = txIn(state.month); download(`rc-capital-statement-${state.month}.csv`, ["Date,Type,Category,Note,Added by,Amount (INR)", ...rows.map((t) => [t.date, t.type, t.category, t.note, memberName(t.by), t.amount].map(csvCell).join(","))].join("\n")); RC.ui.toast("Statement downloaded."); };
    } };
  };
  function printDoc(title, body) {
    const logo = new URL("assets/logo-coin-sm.webp", location.href).href;
    const w = window.open("", "_blank");
    if (!w) { RC.ui.toast("Allow pop-ups for this site to open the report.", true); return; }
    w.document.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc(title)}</title>
      <link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@600&family=Manrope:wght@400;600;700;800&display=swap" rel="stylesheet">
      <style>body{font-family:"Manrope",Arial,sans-serif;color:#26171b;margin:0;padding:36px 44px;font-size:13px}h1,h2{font-family:"Cormorant Garamond",Georgia,serif;font-weight:600;letter-spacing:-.01em;font-weight:500;margin:0}h1{font-size:26px}h2{font-size:18px;margin:26px 0 10px;padding-bottom:6px;border-bottom:2px solid #c8a04b}
      header{display:flex;justify-content:space-between;align-items:center;padding-bottom:16px;border-bottom:1px solid #e3dad2}header img{width:52px;height:52px}.brand{display:flex;gap:12px;align-items:center}.muted{color:#76666a}
      table{width:100%;border-collapse:collapse;margin-top:6px}th,td{padding:7px 8px;border-bottom:1px solid #eee5dd;text-align:left}th{color:#76666a;font-weight:600}.r{text-align:right}
      .kp{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-top:18px}.kp div{background:#f2eee9;border-radius:8px;padding:10px 12px}.kp small{display:block;color:#76666a}.kp b{font-size:17px}
      footer{margin-top:30px;font-size:10px;color:#76666a;border-top:1px solid #e3dad2;padding-top:10px}.btn{margin-top:18px;padding:10px 16px;border-radius:30px;border:0;background:#7b1a2c;color:#fff;font-weight:700;cursor:pointer}@media print{.btn{display:none}body{padding:0}}</style></head>
      <body><header><div class="brand"><img src="${logo}" alt=""><div><h1>RC Capital</h1><div class="muted">Build. Protect. Grow.</div></div></div><div style="text-align:right"><strong>${esc(title)}</strong><div class="muted">Generated ${F().date(RC.util.todayISO())}</div></div></header>
      ${body}<footer>This report is generated from information you entered in your RC Capital account and is for personal planning only. It is not an audited statement or investment advice. Mutual fund investments are subject to market risks; read all scheme-related documents carefully.</footer>
      <button class="btn" onclick="print()">Print or save as PDF</button><script>setTimeout(function(){print()},700)<\/script></body></html>`);
    w.document.close();
  }
  function printReport(kind) {
    const h = hh(), u = user();
    const who = `<p class="muted" style="margin-top:14px">Prepared for <strong>${esc(h.members.map(memberName).join(" & "))}</strong> · ${esc(u.email)}</p>`;
    if (kind === "month") {
      const t = totals(state.month);
      const cats = Object.entries(t.byCat).sort((a, b) => b[1] - a[1]);
      printDoc(`Monthly statement · ${monthLabel(state.month, true)}`, who + `<div class="kp"><div><small>Income</small><b>${F().inr(t.income)}</b></div><div><small>Spent</small><b>${F().inr(t.spend)}</b></div><div><small>Invested</small><b>${F().inr(t.invested)}</b></div><div><small>Savings rate</small><b>${F().pct(t.rate, 0)}</b></div></div>
        <h2>Spending by category</h2><table><tr><th>Category</th><th class="r">Spent</th><th class="r">Budget</th><th class="r">Difference</th></tr>${cats.map(([c, v]) => { const b = (h.budgets || {})[c]; return `<tr><td>${esc(c)}</td><td class="r">${F().inr(v)}</td><td class="r">${b ? F().inr(b) : "—"}</td><td class="r">${b ? (v > b ? "Over by " + F().inr(v - b) : F().inr(b - v) + " under") : "—"}</td></tr>`; }).join("") || "<tr><td colspan=4>No spending recorded.</td></tr>"}</table>
        <h2>Goals</h2><table><tr><th>Goal</th><th class="r">Saved</th><th class="r">Target</th><th class="r">Progress</th><th class="r">Target date</th></tr>${(h.goals || []).map((g) => `<tr><td>${esc(g.name)}</td><td class="r">${F().inr(g.saved)}</td><td class="r">${F().inr(g.target)}</td><td class="r">${Math.round((g.saved / g.target) * 100)}%</td><td class="r">${F().date(g.deadline)}</td></tr>`).join("") || "<tr><td colspan=5>No goals.</td></tr>"}</table>
        <h2>Entries</h2><table><tr><th>Date</th><th>Category</th><th>Note</th><th class="r">Amount</th></tr>${txIn(state.month).sort((a, b) => a.date.localeCompare(b.date)).map((x) => `<tr><td>${F().date(x.date)}</td><td>${esc(x.category)}</td><td>${esc(x.note)}</td><td class="r">${x.type === "income" ? "+" : "−"}${F().inr(x.amount)}</td></tr>`).join("")}</table>`);
    } else if (kind === "year") {
      const ms = Array.from({ length: 12 }, (_, i) => monthsBack(state.month, 11 - i)); const rows = ms.map((m) => ({ m, ...totals(m) }));
      const s = rows.reduce((a, r) => ({ income: a.income + r.income, spend: a.spend + r.spend, invested: a.invested + r.invested }), { income: 0, spend: 0, invested: 0 });
      printDoc(`Annual summary · ${monthLabel(ms[0], true)} to ${monthLabel(state.month, true)}`, who + `<div class="kp"><div><small>Income</small><b>${F().inr(s.income)}</b></div><div><small>Spent</small><b>${F().inr(s.spend)}</b></div><div><small>Invested</small><b>${F().inr(s.invested)}</b></div><div><small>Savings rate</small><b>${s.income ? F().pct(((s.income - s.spend) / s.income) * 100, 0) : "—"}</b></div></div>
        <h2>Month by month</h2><table><tr><th>Month</th><th class="r">Income</th><th class="r">Spent</th><th class="r">Invested</th><th class="r">Saved</th><th class="r">Rate</th></tr>${rows.map((r) => `<tr><td>${monthLabel(r.m, true)}</td><td class="r">${F().inr(r.income)}</td><td class="r">${F().inr(r.spend)}</td><td class="r">${F().inr(r.invested)}</td><td class="r">${F().inr(r.saved)}</td><td class="r">${r.income ? F().pct(r.rate, 0) : "—"}</td></tr>`).join("")}</table>`);
    } else {
      const inv = h.investments || []; const a = inv.reduce((x, i) => x + i.invested, 0), c = inv.reduce((x, i) => x + i.current, 0);
      printDoc("Portfolio statement", who + `<div class="kp"><div><small>Invested</small><b>${F().inr(a)}</b></div><div><small>Current value</small><b>${F().inr(c)}</b></div><div><small>Gain</small><b>${F().inr(c - a)}</b></div><div><small>Return</small><b>${a ? F().pct(((c - a) / a) * 100) : "—"}</b></div></div>
        <h2>Holdings</h2><table><tr><th>Holding</th><th>Type</th><th class="r">Invested</th><th class="r">Current</th><th class="r">Return</th></tr>${inv.map((i) => `<tr><td>${esc(i.name)}</td><td>${esc(i.type)}</td><td class="r">${F().inr(i.invested)}</td><td class="r">${F().inr(i.current)}</td><td class="r">${i.invested ? F().pct(((i.current - i.invested) / i.invested) * 100) : "—"}</td></tr>`).join("") || "<tr><td colspan=5>No holdings.</td></tr>"}</table>`);
    }
  }

  /* ---------- store / subscriptions / payments ---------- */
  V.store = () => {
    const acc = access(), subs = DB().activeSubs(), cur = subs[0];
    const html = `<section class="panel"><div class="panel-head"><div><h2>Membership</h2><p>${cur ? `You're on <strong>${DB().plan(cur.planId).name}</strong> (${cur.cycle}), renewing ${F().date(cur.renewsOn)}.` : "You're on the free Starter plan."}</p></div></div>
      <div class="plan-row">${RC.PLANS.filter((p) => p.monthly).map((p) => `<div class="plan-mini ${cur && cur.planId === p.id ? "current" : ""}"><h3>${p.name}</h3><p class="small muted">${p.blurb}</p><p><strong class="num">${F().inr(p.monthly)}</strong>/month or <strong class="num">${F().inr(p.annual)}</strong>/year</p>
        ${cur && cur.planId === p.id ? '<span class="owned"><svg class="ic"><use href="#i-check"/></svg>Current plan</span>' : `<div class="toolbar"><button class="btn btn-ghost btn-sm" data-buy="plan:${p.id}:monthly">Monthly</button><button class="btn btn-maroon btn-sm" data-buy="plan:${p.id}:annual">Annual</button></div>`}</div>`).join("")}</div></section>
      <section class="panel"><div class="panel-head"><div><h2>Individual tools</h2><p>One year of access each. Buy only what you need.</p></div></div>
      <div class="tool-grid">${DB().products().map((p) => `<div class="tool"><h3>${esc(p.name)}</h3><p>${esc(p.short)}</p><div class="tf">${acc.has(p.id) ? `<span class="owned"><svg class="ic"><use href="#i-check"/></svg>Active</span><a class="btn btn-ghost btn-sm" href="#/${routeForTool(p.id)}">Open</a>` : `<strong class="num">${F().inr(p.price)}</strong><button class="btn btn-maroon btn-sm" data-buy="product:${p.id}">Buy now</button>`}</div></div>`).join("")}</div></section>`;
    return { html, after() { $$("[data-buy]").forEach((b) => (b.onclick = () => startBuy(b.dataset.buy))); } };
  };
  const routeForTool = (tool) => (ROUTES.find((r) => r.tool === tool) || { id: "overview" }).id;

  V.subscriptions = () => {
    const u = user(), subs = DB().load().subscriptions.filter((s) => s.householdId === u.householdId).sort((a, b) => b.startedOn.localeCompare(a.startedOn));
    const html = `<section class="panel"><div class="panel-head"><div><h2>Your subscriptions</h2><p>Renewal reminders are emailed 7 days before each renewal.</p></div><a class="btn btn-ghost btn-sm" href="#/store">Change plan</a></div>
      ${subs.length ? `<div class="table-scroll"><table class="table"><thead><tr><th>Plan</th><th>Billing</th><th>Status</th><th>Started</th><th>Renews / ends</th><th class="r">Amount</th><th></th></tr></thead><tbody>
      ${subs.map((s) => { const p = DB().plan(s.planId); return `<tr><td><strong>${p.name}</strong></td><td style="text-transform:capitalize">${s.cycle}</td><td><span class="status ${s.status}">${s.status}</span></td><td>${F().date(s.startedOn)}</td><td>${F().date(s.renewsOn)}</td><td class="r num">${F().inr(s.cycle === "annual" ? p.annual : p.monthly)}</td>
        <td class="r" style="white-space:nowrap">${s.status === "active" ? `<button class="mini-btn" data-renew="${s.id}">Renew now</button> <button class="mini-btn danger" data-cancel="${s.id}">Cancel</button>` : s.status === "cancelled" ? `<button class="mini-btn" data-renew="${s.id}">Reactivate</button>` : ""}</td></tr>`; }).join("")}</tbody></table></div>` : empty("star", "No subscriptions", "You're on the free plan. A membership unlocks several tools together.", `<a class="btn btn-maroon btn-sm" href="#/store">See plans</a>`)}</section>`;
    return { html, after() {
      $$("[data-cancel]").forEach((b) => (b.onclick = () => { const s = DB().load().subscriptions.find((x) => x.id === b.dataset.cancel); confirmBox("Cancel this subscription?", `You won't be charged again. Access continues until ${F().date(s.renewsOn)}.`, "Cancel subscription", () => { DB().cancelSub(s.id); RC.ui.toast("Subscription cancelled. Confirmation emailed."); render(); }); }));
      $$("[data-renew]").forEach((b) => (b.onclick = () => { const s = DB().load().subscriptions.find((x) => x.id === b.dataset.renew); openCheckout({ kind: "renew", itemId: s.planId, cycle: s.cycle, subId: s.id }); }));
    } };
  };

  V.payments = () => {
    const u = user(), pays = DB().load().purchases.filter((p) => p.householdId === u.householdId).sort((a, b) => b.date.localeCompare(a.date));
    const html = `<section class="panel"><div class="panel-head"><h2>Payment history</h2></div>
      ${pays.length ? `<div class="table-scroll"><table class="table"><thead><tr><th>Date</th><th>Invoice</th><th>Item</th><th>Method</th><th>Status</th><th class="r">Amount</th><th></th></tr></thead><tbody>
      ${pays.map((p) => `<tr><td>${F().date(p.date)}</td><td class="num">${p.invoiceNo}</td><td>${esc(itemLabel(p))}</td><td>${esc(p.method)}</td><td><span class="status ${p.status}">${p.status}</span></td><td class="r num">${F().inr(p.total)}</td><td class="r"><button class="mini-btn" data-inv="${p.id}"><svg class="ic"><use href="#i-file"/></svg>Invoice</button></td></tr>`).join("")}</tbody></table></div>` : empty("receipt", "No payments yet", "When you buy a tool or membership, your invoices appear here.")}</section>`;
    return { html, after() { $$("[data-inv]").forEach((b) => (b.onclick = () => printInvoice(DB().load().purchases.find((p) => p.id === b.dataset.inv)))); } };
  };
  function itemLabel(p) { if (p.kind === "plan") { const pl = DB().plan(p.itemId); return `${pl ? pl.name : p.itemId} membership (${p.cycle})${p.note ? " · " + p.note : ""}`; } const pr = DB().product(p.itemId); return pr ? pr.name + " (1 year)" : p.itemId; }
  function printInvoice(p) {
    const u = DB().load().users.find((x) => x.id === p.userId) || user(), C = RC.CONFIG;
    printDoc(`Tax invoice ${p.invoiceNo}`, `<div style="display:flex;justify-content:space-between;margin-top:20px;gap:20px"><div><small class="muted">Billed to</small><div><strong>${esc(u.name)}</strong><br>${esc(u.email)}<br>${esc(u.phone || "")}</div></div><div style="text-align:right"><small class="muted">From</small><div><strong>RC Capital</strong><br>${esc(C.address)}<br>GSTIN: [to be added]</div></div></div>
      <table style="margin-top:22px"><tr><th>Description</th><th class="r">Amount</th></tr><tr><td>${esc(itemLabel(p))}</td><td class="r">${F().inr(p.amount)}</td></tr><tr><td class="r muted">GST @ 18%</td><td class="r">${F().inr(p.gst)}</td></tr><tr><td class="r"><strong>Total paid</strong></td><td class="r"><strong>${F().inr(p.total)}</strong></td></tr></table>
      <p style="margin-top:16px" class="muted">Invoice date ${F().date(p.date)} · Paid by ${esc(p.method)} · Payment reference ${esc(p.gatewayRef || "—")}</p>`);
  }

  V.notifications = () => {
    const u = user(), list = DB().load().notifications.filter((n) => n.userId === u.id);
    const html = `<section class="panel"><div class="panel-head"><div><h2>Emails and alerts</h2><p>Copies of the emails we've sent you, plus in-app budget alerts.</p></div></div>
      ${list.length ? list.map((n) => `<div class="note ${n.read ? "" : "unread"}"><span class="row-ic"><svg class="ic"><use href="#i-${n.channel === "email" ? "mail" : "bell"}"/></svg></span><div><strong>${esc(n.title)}</strong><p>${esc(n.body)}</p></div><time>${F().date(n.date, { day: "numeric", month: "short" })}</time></div>`).join("") : empty("bell", "No notifications", "Payment confirmations, renewal reminders and budget alerts appear here.")}</section>`;
    return { html, after() { list.forEach((n) => (n.read = true)); save(); updateBell(); } };
  };

  V.profile = () => {
    const u = user();
    const html = `<div class="g2">
      <section class="panel"><div class="panel-head"><h2>Your details</h2></div>
        <form id="pfForm" class="mform-fields" novalidate>
          <div class="field"><label for="pfName">Full name</label><input class="input" id="pfName" required value="${esc(u.name)}"><span class="field-error"></span></div>
          <div class="field"><label for="pfEmail">Email</label><input class="input" id="pfEmail" value="${esc(u.email)}" disabled></div>
          <div class="form-grid"><div class="field"><label for="pfPhone">Mobile</label><input class="input" id="pfPhone" data-phone value="${esc(u.phone || "")}"><span class="field-error"></span></div><div class="field"><label for="pfCity">City</label><input class="input" id="pfCity" value="${esc(u.city || "")}"></div></div>
          <button class="btn btn-maroon" type="submit" style="justify-self:start">Save details</button>
        </form></section>
      <section class="panel"><div class="panel-head"><h2>Change password</h2></div>
        <form id="pwForm" class="mform-fields" novalidate>
          <div class="field"><label for="pwOld">Current password</label><input class="input" id="pwOld" type="password" required autocomplete="current-password"><span class="field-error"></span></div>
          <div class="field"><label for="pwNew">New password</label><input class="input" id="pwNew" type="password" required minlength="8" autocomplete="new-password"><span class="field-error"></span></div>
          <div class="form-err" id="pwErr"></div>
          <button class="btn btn-maroon" type="submit" style="justify-self:start">Update password</button>
        </form></section></div>
      <section class="panel"><div class="panel-head"><div><h2>Your data</h2><p>Download everything we hold for your household, at any time.</p></div><div class="toolbar"><button class="btn btn-ghost btn-sm" id="pfExport"><svg><use href="#i-download"/></svg>Download my data (JSON)</button>${u.demo ? `<button class="btn btn-ghost btn-sm" id="pfReset">Reset demo data</button>` : ""}</div></div>
      <p class="small muted">Account created ${F().date(u.createdAt)} · Household ID ${esc(u.householdId)} · ${hh().type === "couple" ? "Couple household" : "Individual account"}</p></section>`;
    return { html, after() {
      $("#pfForm").addEventListener("submit", (e) => { e.preventDefault(); if (!RC.ui.validate(e.target)) return; DB().updateUser({ name: $("#pfName").value.trim(), phone: $("#pfPhone").value.trim(), city: $("#pfCity").value.trim() }); RC.ui.toast("Details saved."); paintChrome(); });
      $("#pwForm").addEventListener("submit", async (e) => {
        e.preventDefault(); $("#pwErr").textContent = ""; if (!RC.ui.validate(e.target)) return;
        if (u.demo) { $("#pwErr").textContent = "The demo account's password can't be changed."; return; }
        if ((await RC.util.hash((u.salt || "") + ":" + $("#pwOld").value)) !== u.passHash) { $("#pwErr").textContent = "Current password is incorrect."; return; }
        u.salt = RC.util.uid(); u.passHash = await RC.util.hash(u.salt + ":" + $("#pwNew").value); save();
        DB().notify(u.id, "Your password was changed", "If this wasn't you, contact RC Capital support immediately."); e.target.reset(); RC.ui.toast("Password updated.");
      });
      $("#pfExport").onclick = () => { const d = DB().load(); download("rc-capital-my-data.json", JSON.stringify({ user: { ...u, passHash: undefined, salt: undefined }, household: hh(), purchases: d.purchases.filter((p) => p.householdId === u.householdId) }, null, 2), "application/json"); };
      const r = $("#pfReset"); if (r) r.onclick = resetDemo;
    } };
  };

  function renderLocked(route) {
    const p = DB().product(route.tool), plans = RC.PLANS.filter((pl) => pl.tools.includes(route.tool) && pl.monthly);
    return { html: `<div class="locked"><div class="locked-art"><svg class="pv" viewBox="0 0 320 200"></svg><span class="lock-badge"><svg class="ic"><use href="#i-lock"/></svg></span></div>
      <div class="locked-copy"><h2>Unlock ${esc(p.name)}</h2><p class="muted">${esc(p.short)}</p><ul class="ticks">${p.features.map((f) => `<li>${esc(f)}</li>`).join("")}</ul>
      <div class="locked-actions"><button class="btn btn-maroon" data-buy="product:${p.id}">Buy for ${F().inr(p.price)}</button>${plans.length ? `<button class="btn btn-ghost" data-buy="plan:${plans[0].id}:monthly">Or get ${plans[0].name} at ${F().inr(plans[0].monthly)}/month</button>` : ""}</div>
      <p class="small muted">Activated instantly after payment. Your data is kept if you later change plans.</p></div></div>`,
      after() { $$("[data-buy]").forEach((b) => (b.onclick = () => startBuy(b.dataset.buy))); const art = $(".locked-art svg.pv"); if (art && RC.previewSVG) art.outerHTML = RC.previewSVG(p.preview, p.name); } };
  }

  /* ================= checkout ================= */
  function startBuy(spec) {
    const [kind, itemId, cycle] = spec.split(":");
    if (kind === "product" && !DB().product(itemId)) return RC.ui.toast("That tool is no longer available.", true);
    if (kind === "plan" && !DB().plan(itemId)) return RC.ui.toast("That plan is no longer available.", true);
    openCheckout({ kind, itemId, cycle: cycle || "annual" });
  }
  function openCheckout({ kind, itemId, cycle, subId }) {
    let name, amount, desc;
    if (kind === "product") { const p = DB().product(itemId); name = p.name; amount = p.price; desc = "One year of access"; if (access().has(itemId)) { RC.ui.toast(`${name} is already active on your account.`); location.hash = "#/" + routeForTool(itemId); return; } }
    else { const p = DB().plan(itemId); name = `${p.name} membership`; amount = cycle === "annual" ? p.annual : p.monthly; desc = kind === "renew" ? `Renewal, ${cycle}` : cycle === "annual" ? "Billed yearly, renews automatically" : "Billed monthly, renews automatically"; }
    const base = Math.round(amount / (1 + RC.CONFIG.gstRate));
    $("#coBody").innerHTML = `<h2 class="h3" id="coTitle">Checkout</h2>
      <div class="co-sum" style="margin-top:1rem"><div><strong>${esc(name)}</strong><span class="num">${F().inr(base)}</span></div><div class="muted"><span>${esc(desc)}</span></div><div class="muted"><span>GST (18%)</span><span class="num">${F().inr(amount - base)}</span></div><div class="tot"><span>Total</span><span class="num">${F().inr(amount)}</span></div></div>
      <p class="small" style="margin:1.1rem 0 .5rem;font-weight:600">Pay with</p>
      <div class="pay-methods" role="radiogroup" aria-label="Payment method">${[["UPI", "phone"], ["Card", "wallet"], ["Net banking", "building"], ["Wallet", "wallet"]].map(([m, ic], i) => `<label><input type="radio" name="pm" value="${m}" ${i ? "" : "checked"}><span><svg class="ic"><use href="#i-${ic}"/></svg>${m}</span></label>`).join("")}</div>
      <p class="secure-note" style="margin-top:1rem"><svg class="ic"><use href="#i-lock"/></svg><span>You'll complete payment on the gateway's secure page (Razorpay). RC Capital never sees or stores your card or UPI PIN.</span></p>
      <button class="btn btn-gold btn-block" id="coPay" style="margin-top:1.1rem">Pay ${F().inr(amount)}</button>
      <p class="small muted center" style="margin-top:.6rem">Prototype: no real payment is taken. This simulates a successful gateway response.</p>`;
    RC.ui.openModal("checkoutModal");
    $("#coPay").onclick = () => {
      const method = ($('input[name="pm"]:checked') || {}).value || "UPI";
      const steps = ["Opening secure payment page", "Payment authorised", "Verifying payment with gateway", "Activating your access", "Sending confirmation email"];
      $("#coBody").innerHTML = `<h2 class="h3" id="coTitle">Processing payment</h2><div class="co-steps">${steps.map((s, i) => `<div class="co-step" data-s="${i}"><i></i>${s}</div>`).join("")}</div>`;
      let i = 0;
      const tick = () => {
        $$(".co-step").forEach((el, k) => { el.className = "co-step" + (k < i ? " done" : k === i ? " doing" : ""); });
        if (i < steps.length) { i++; setTimeout(tick, 420); return; }
        let pu;
        try {
          if (kind === "renew") pu = DB().renewSub(subId);
          else pu = DB().checkout({ kind, itemId, cycle, method });
          if (pu) pu.method = method;
          if (itemId === "couple") hh().type = "couple";
          save();
        } catch (err) { $("#coBody").innerHTML = `<div class="co-success"><h2 class="h3">Payment not completed</h2><p class="muted">${esc(err.message)}</p><button class="btn btn-maroon" data-close>Close</button></div>`; return; }
        const target = kind === "product" ? routeForTool(itemId) : "overview";
        $("#coBody").innerHTML = `<div class="co-success"><div class="seal"><svg class="ic"><use href="#i-check"/></svg></div><h2 class="h3" id="coTitle">Payment successful</h2>
          <p class="muted">${esc(name)} is now active. We've emailed a confirmation and invoice ${esc(pu ? pu.invoiceNo : "")} to ${esc(user().email)}.</p>
          <div class="toolbar" style="justify-content:center"><button class="btn btn-ghost" id="coInv">View invoice</button><button class="btn btn-maroon" id="coGo">${kind === "product" ? "Open " + esc(name) : "Go to dashboard"}</button></div></div>`;
        $("#coInv").onclick = () => pu && printInvoice(pu);
        $("#coGo").onclick = () => { RC.ui.closeModal("checkoutModal"); location.hash = "#/" + target; render(); };
        paintChrome(); updateBell();
      };
      tick();
    };
  }

  /* ================= chrome & routing ================= */
  function paintChrome() {
    const u = user(), acc = access(), sub = DB().activeSubs()[0];
    const cur = (location.hash.replace("#/", "") || "overview");
    $("#sideNav").innerHTML = NAV.map((n) => n.group ? `<div class="side-group">${n.group}</div>` : `<a href="#/${n.id}" ${cur === n.id ? 'aria-current="page"' : ""}><svg class="ic"><use href="#i-${n.icon}"/></svg>${n.label}${n.tool && !acc.has(n.tool) ? '<svg class="ic lock" aria-label="Locked"><use href="#i-lock"/></svg>' : ""}</a>`).join("");
    $("#sidePlan").innerHTML = sub ? `<span>Your plan</span><strong>${DB().plan(sub.planId).name}</strong><span>${sub.status === "active" ? "Renews" : "Ends"} ${F().date(sub.renewsOn)}</span>` : `<span>Your plan</span><strong>Starter (free)</strong><a class="btn btn-gold btn-sm" href="#/store">Upgrade</a>`;
    $("#userBtn").textContent = initials(u.name);
    $("#menuHead").innerHTML = `<strong>${esc(u.name)}</strong><span class="muted">${esc(u.email)}</span>`;
    $("#demoBar").hidden = !u.demo;
    updateBell();
  }
  function updateBell() {
    const u = user(); if (!u) return;
    const n = DB().load().notifications.filter((x) => x.userId === u.id && !x.read).length;
    $("#bellCount").hidden = !n; $("#bellCount").textContent = n > 9 ? "9+" : n;
    $("#bellBtn").setAttribute("aria-label", n ? `Notifications, ${n} unread` : "Notifications");
  }
  function render() {
    if (!user()) return showAuth();
    const id = location.hash.replace("#/", "") || "overview";
    const route = ROUTES.find((r) => r.id === id) || ROUTES[0];
    const acc = access();
    $("#viewTitle").textContent = route.label;
    $("#viewSub").textContent = route.sub || "";
    $("#monthPickWrap").hidden = !["overview", "transactions", "budget", "couple", "reports"].includes(route.id);
    document.title = `${route.label} | RC Capital`;
    paintChrome();
    const view = route.tool && !acc.has(route.tool) ? renderLocked(route) : V[route.id]();
    const host = $("#view"); host.innerHTML = view.html;
    host.style.animation = "none"; host.offsetHeight; host.style.animation = "";
    view.after && view.after();
    $("#side").classList.remove("open");
  }

  /* ================= auth ================= */
  function showAuth(tab) {
    $("#appView").hidden = true; $("#authView").hidden = false;
    RC.guilloche($("#authGuilloche"));
    if (tab) setTab(tab);
    if (state.pendingBuy) {
      const [k, id] = state.pendingBuy.split(":"); const nm = k === "product" ? DB().product(id)?.name : DB().plan(id)?.name + " membership";
      $("#authNotice").hidden = false; $("#authNotice").textContent = `Log in or create a free account to buy ${nm}. It takes under a minute.`;
    }
  }
  function setTab(which) {
    const login = which === "login";
    $("#tabLogin").setAttribute("aria-selected", login); $("#tabSignup").setAttribute("aria-selected", !login);
    $("#loginForm").hidden = !login; $("#signupForm").hidden = login;
  }
  function enterApp() {
    $("#authView").hidden = true; $("#appView").hidden = false;
    if (!location.hash || (location.hash === "#/overview" && !access().has("pfm"))) location.hash = access().has("pfm") ? "#/overview" : "#/transactions";
    render();
    if (state.pendingBuy) { const b = state.pendingBuy; state.pendingBuy = null; setTimeout(() => startBuy(b), 250); }
  }
  function resetDemo() { confirmBox("Reset demo data?", "All demo entries, goals and purchases return to the original sample.", "Reset", () => { DB().reset(); DB().loginDemo(); RC.ui.toast("Demo data reset."); render(); }); }

  function bindAuth() {
    $("#tabLogin").onclick = () => setTab("login"); $("#tabSignup").onclick = () => setTab("signup");
    $$('#signupForm input[name="type"]').forEach((r) => r.addEventListener("change", () => { $("#partnerField").hidden = r.value !== "couple" || !r.checked; }));
    $("#suPass").addEventListener("input", (e) => {
      const v = e.target.value; let s = 0; if (v.length >= 8) s++; if (/[A-Z]/.test(v) && /[a-z]/.test(v)) s++; if (/\d/.test(v)) s++; if (/[^A-Za-z0-9]/.test(v)) s++;
      const bar = $(".pw-meter i"); bar.style.width = (s / 4) * 100 + "%"; bar.style.background = ["#b3261e", "#b3261e", "#d48a1f", "#c8a04b", "#2f7d5b"][s];
    });
    $("#loginForm").addEventListener("submit", async (e) => {
      e.preventDefault(); $("#loginErr").textContent = ""; if (!RC.ui.validate(e.target)) return;
      try { await DB().login($("#liEmail").value, $("#liPass").value); enterApp(); RC.ui.toast(`Welcome back, ${first(user().name)}.`); }
      catch (err) { $("#loginErr").textContent = err.message; }
    });
    $("#signupForm").addEventListener("submit", async (e) => {
      e.preventDefault(); $("#signupErr").textContent = ""; if (!RC.ui.validate(e.target)) return;
      const v = Object.fromEntries(new FormData(e.target));
      if (v.type === "couple" && v.partnerEmail && v.partnerEmail.trim().toLowerCase() === v.email.trim().toLowerCase()) { $("#signupErr").textContent = "Your partner's email must be different from yours."; return; }
      try { const u = await DB().register(v); enterApp(); RC.ui.toast(`Welcome to RC Capital, ${first(u.name)}.`); }
      catch (err) { $("#signupErr").textContent = err.message; }
    });
    $("#demoBtn").onclick = () => { DB().loginDemo(); enterApp(); };
  }

  function bindChrome() {
    window.addEventListener("hashchange", () => { if (user()) render(); });
    $("#monthPick").value = state.month;
    $("#monthPick").addEventListener("change", (e) => { if (e.target.value) { state.month = e.target.value; render(); } });
    $("#quickAdd").onclick = () => txForm();
    $("#bellBtn").onclick = () => (location.hash = "#/notifications");
    $("#menuBtn").onclick = () => $("#side").classList.add("open");
    $("#sideScrim").onclick = () => $("#side").classList.remove("open");
    const ub = $("#userBtn"), um = $("#userMenu");
    ub.onclick = (e) => { e.stopPropagation(); const open = um.hidden; um.hidden = !open; ub.setAttribute("aria-expanded", open); };
    document.addEventListener("click", (e) => { if (!um.hidden && !e.target.closest(".user-menu")) { um.hidden = true; ub.setAttribute("aria-expanded", false); } });
    um.addEventListener("click", (e) => { if (e.target.closest("a")) um.hidden = true; });
    $("#logoutBtn").onclick = () => { DB().logout(); um.hidden = true; location.hash = ""; showAuth("login"); RC.ui.toast("You've been logged out."); };
    $("#demoReset").onclick = resetDemo;
    $("#demoSignup").onclick = (e) => { e.preventDefault(); DB().logout(); showAuth("signup"); };
  }

  document.addEventListener("DOMContentLoaded", () => {
    DB().load();
    bindForm(); bindAuth(); bindChrome();
    const q = new URLSearchParams(location.search);
    if (q.get("buy")) state.pendingBuy = q.get("buy");
    if (q.get("demo")) {
      DB().loginDemo();
      const p = DB().product(q.get("demo"));
      location.hash = "#/" + (p ? routeForTool(p.id) : "overview");
    }
    if (q.get("signup") === "couple") { const r = $('#signupForm input[value="couple"]'); r.checked = true; $("#partnerField").hidden = false; }
    if ([...q.keys()].length) history.replaceState(null, "", "app.html" + location.hash);
    if (user()) enterApp(); else showAuth(q.get("signup") ? "signup" : "login");
  });
})();
