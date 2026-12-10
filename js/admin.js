/* RC Capital — admin console (prototype on the shared data layer) */
(function () {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (s) => RC.util.esc(s);
  const F = () => RC.fmt;
  const D = () => RC.db.load();
  const save = () => RC.db.save();

  const NAV = [
    { id: "dashboard", label: "Dashboard", icon: "chart", sub: "Sales, customers and enquiries at a glance" },
    { id: "customers", label: "Customers", icon: "users", sub: "Accounts and households" },
    { id: "products", label: "Products & pricing", icon: "cart", sub: "Edit prices or hide a tool from the store" },
    { id: "payments", label: "Payments", icon: "receipt", sub: "Every transaction from the gateway" },
    { id: "subscriptions", label: "Subscriptions", icon: "star", sub: "Memberships and renewals" },
    { id: "enquiries", label: "Enquiries", icon: "mail", sub: "Service enquiries and consultation bookings" },
    { id: "content", label: "Content & blog", icon: "file", sub: "Articles shown in Resources on the website" },
    { id: "reports", label: "Sales reports", icon: "download", sub: "Revenue by month and by product" },
  ];
  const userOf = (id) => D().users.find((u) => u.id === id) || { name: "—", email: "" };
  const itemName = (p) => p.kind === "plan" ? `${(RC.db.plan(p.itemId) || {}).name || p.itemId} plan (${p.cycle})` : (RC.db.product(p.itemId) || {}).name || p.itemId;
  const ymOf = (iso) => iso.slice(0, 7);
  const monthLabel = (ym) => { const [y, m] = ym.split("-").map(Number); return new Date(y, m - 1, 1).toLocaleDateString("en-IN", { month: "short", year: "2-digit" }); };
  const lastMonths = (n) => Array.from({ length: n }, (_, i) => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - (n - 1 - i)); return RC.util.ym(d); });
  const empty = (t) => `<div class="empty"><svg class="ic"><use href="#i-list"/></svg><h3>${t}</h3></div>`;
  function csv(name, rows) {
    const c = (v) => { const s = String(v ?? ""); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
    const blob = new Blob([rows.map((r) => r.map(c).join(",")).join("\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 400);
  }

  const V = {};
  V.dashboard = () => {
    const d = D(), months = lastMonths(6), cm = RC.util.ym();
    const paid = d.purchases.filter((p) => p.status === "paid");
    const rev = paid.reduce((a, p) => a + p.total, 0), revM = paid.filter((p) => ymOf(p.date) === cm).reduce((a, p) => a + p.total, 0);
    const subs = d.subscriptions.filter((s) => s.status === "active");
    const mrr = subs.reduce((a, s) => { const p = RC.db.plan(s.planId); return a + (s.cycle === "annual" ? p.annual / 12 : p.monthly); }, 0);
    const newEnq = d.enquiries.filter((e) => e.status === "new");
    const byProd = {}; paid.forEach((p) => { const k = itemName(p).replace(/ \((annual|monthly)\)/, ""); byProd[k] = (byProd[k] || 0) + p.total; });
    const top = Object.entries(byProd).sort((a, b) => b[1] - a[1]).slice(0, 6);
    return { html: `
      <div class="kpis">
        <div class="kpi hero-kpi"><small><svg class="ic"><use href="#i-wallet"/></svg>Revenue this month</small><b class="num">${F().inr(revM)}</b><em>${F().compact(rev)} all time</em></div>
        <div class="kpi"><small>Monthly recurring revenue</small><b class="num">${F().inr(mrr)}</b><em>${subs.length} active memberships</em></div>
        <div class="kpi"><small>Customers</small><b class="num">${d.users.length}</b><em>${Object.values(d.households).filter((h) => h.type === "couple").length} couple households</em></div>
        <div class="kpi"><small>New enquiries</small><b class="num">${newEnq.length}</b><em><a class="link" href="#/enquiries">Review now</a></em></div>
      </div>
      <div class="g-main">
        <section class="panel"><div class="panel-head"><div><h2>Revenue</h2><p>Last 6 months, GST included</p></div></div><div id="revChart"></div></section>
        <section class="panel"><div class="panel-head"><h2>Top sellers</h2></div>${top.map(([n, v]) => `<div style="margin-bottom:.9rem"><div style="display:flex;justify-content:space-between;font-size:.9rem"><span>${esc(n)}</span><strong class="num">${F().inr(v)}</strong></div><div class="prog gold" style="margin-top:.35rem"><i style="--w:${(v / top[0][1]) * 100}%"></i></div></div>`).join("") || empty("No sales yet")}</section>
      </div>
      <section class="panel"><div class="panel-head"><h2>Latest enquiries</h2><a class="link small" href="#/enquiries">All enquiries</a></div>${enqTable(d.enquiries.slice(0, 5), true)}</section>`,
      after() { RC.chart.bars($("#revChart"), { height: 260, labels: months.map(monthLabel), series: [{ name: "Revenue", color: "#7b1a2c", values: months.map((m) => paid.filter((p) => ymOf(p.date) === m).reduce((a, p) => a + p.total, 0)) }] }); } };
  };

  V.customers = () => ({ html: `<section class="panel"><div class="toolbar" style="margin-bottom:1rem"><div class="search grow"><svg class="ic"><use href="#i-search"/></svg><input class="input" id="cuQ" placeholder="Search name, email, phone or city" aria-label="Search customers"></div><button class="btn btn-ghost btn-sm" id="cuCsv"><svg><use href="#i-download"/></svg>Export CSV</button></div>
      <div class="table-scroll"><table class="table" id="cuT"><thead><tr><th>Name</th><th>Email</th><th>Phone</th><th>City</th><th>Account</th><th>Plan</th><th class="r">Spent</th><th>Joined</th><th></th></tr></thead><tbody></tbody></table></div></section>`,
    after() {
      const d = D();
      const rows = () => { const q = $("#cuQ").value.trim().toLowerCase(); return d.users.filter((u) => !q || [u.name, u.email, u.phone, u.city].join(" ").toLowerCase().includes(q)); };
      const info = (u) => { const sub = d.subscriptions.find((s) => s.householdId === u.householdId && s.status === "active"); return { sub, spent: d.purchases.filter((p) => p.userId === u.id).reduce((a, p) => a + p.total, 0), type: d.households[u.householdId]?.type || "individual" }; };
      const draw = () => { $("#cuT tbody").innerHTML = rows().map((u) => { const i = info(u); return `<tr><td><strong>${esc(u.name)}</strong>${u.demo ? ' <span class="tag tag-gold">Demo</span>' : u.sample ? ' <span class="tag">Sample</span>' : ""}</td><td>${esc(u.email)}</td><td>${esc(u.phone || "—")}</td><td>${esc(u.city || "—")}</td><td style="text-transform:capitalize">${i.type}${u.role === "partner" ? " (partner)" : ""}</td><td>${i.sub ? RC.db.plan(i.sub.planId).name : "Starter"}</td><td class="r num">${F().inr(i.spent)}</td><td>${F().date(u.createdAt)}</td><td><button class="mini-btn" data-cu="${u.id}">View</button></td></tr>`; }).join(""); };
      $("#cuQ").addEventListener("input", draw); draw();
      $("#cuCsv").onclick = () => csv("rc-customers.csv", [["Name", "Email", "Phone", "City", "Account", "Plan", "Total spent", "Joined"], ...rows().map((u) => { const i = info(u); return [u.name, u.email, u.phone, u.city, i.type, i.sub ? RC.db.plan(i.sub.planId).name : "Starter", i.spent, u.createdAt]; })]);
      $("#cuT").addEventListener("click", (e) => {
        const b = e.target.closest("[data-cu]"); if (!b) return; const u = d.users.find((x) => x.id === b.dataset.cu), h = d.households[u.householdId] || { members: [], transactions: [], goals: [] };
        const pays = d.purchases.filter((p) => p.householdId === u.householdId);
        $("#fmBody").innerHTML = `<h2 class="h3" id="fmTitle">${esc(u.name)}</h2><p class="muted">${esc(u.email)} · ${esc(u.phone || "no phone")} · ${esc(u.city || "")}</p>
          <div class="result-band" style="margin:1.2rem 0"><div><small>Household</small><b style="text-transform:capitalize">${h.type}</b></div><div><small>Members</small><b>${h.members.map((m) => esc(userOf(m).name.split(" ")[0])).join(", ")}</b></div><div><small>Entries logged</small><b>${(h.transactions || []).length}</b></div><div><small>Goals</small><b>${(h.goals || []).length}</b></div></div>
          <h3 class="small" style="margin-bottom:.4rem">Purchases</h3>${pays.length ? `<div class="table-scroll"><table class="table"><tr><th>Date</th><th>Invoice</th><th>Item</th><th class="r">Total</th></tr>${pays.map((p) => `<tr><td>${F().date(p.date)}</td><td>${p.invoiceNo}</td><td>${esc(itemName(p))}</td><td class="r num">${F().inr(p.total)}</td></tr>`).join("")}</table></div>` : '<p class="muted">No purchases.</p>'}
          <p class="small muted" style="margin-top:1rem">For privacy, advisors see financial details only when the customer shares them for a consultation.</p>`;
        RC.ui.openModal("formModal");
      });
    } });

  V.products = () => ({ html: `<section class="panel"><div class="panel-head"><div><h2>Store catalogue</h2><p>Price changes apply to the website and dashboard immediately. Prices include GST.</p></div><button class="btn btn-ghost btn-sm" id="prReset">Restore default prices</button></div>
      <div class="table-scroll"><table class="table"><thead><tr><th>Tool</th><th>Category</th><th class="r">Price (₹)</th><th class="r">Was / MRP (₹)</th><th class="r">Sold</th><th>Visible in store</th></tr></thead><tbody>
      ${RC.db.products({ includeInactive: true }).map((p) => `<tr><td><strong>${esc(p.name)}</strong></td><td>${esc((RC.CATEGORIES.find((c) => c.id === p.cat) || {}).label)}</td><td class="r"><input class="input inline-edit num" type="number" min="0" step="1" value="${p.price}" data-price="${p.id}" aria-label="Price for ${esc(p.name)}"></td><td class="r"><input class="input inline-edit num" type="number" min="0" step="1" value="${p.mrp}" data-mrp="${p.id}" aria-label="MRP for ${esc(p.name)}"></td><td class="r num">${D().purchases.filter((x) => x.kind === "product" && x.itemId === p.id).length}</td><td><label class="switch"><input type="checkbox" ${p.active !== false ? "checked" : ""} data-active="${p.id}" aria-label="Show ${esc(p.name)} in store"><span></span></label></td></tr>`).join("")}</tbody></table></div></section>
      <section class="panel"><div class="panel-head"><div><h2>Membership plans</h2><p>Plan prices are set in the catalogue file for this draft; in production they're edited here and synced to the payment gateway.</p></div></div>
      <div class="table-scroll"><table class="table"><thead><tr><th>Plan</th><th class="r">Monthly</th><th class="r">Annual</th><th>Includes</th><th class="r">Active</th></tr></thead><tbody>${RC.PLANS.map((p) => `<tr><td><strong>${p.name}</strong></td><td class="r num">${F().inr(p.monthly)}</td><td class="r num">${F().inr(p.annual)}</td><td class="small">${p.tools.length} tools</td><td class="r num">${D().subscriptions.filter((s) => s.planId === p.id && s.status === "active").length}</td></tr>`).join("")}</tbody></table></div></section>`,
    after() {
      const o = () => (D().productOverrides = D().productOverrides || {});
      const set = (id, k, v) => { o()[id] = { ...(o()[id] || {}), [k]: v }; save(); RC.ui.toast("Saved. The website now shows the new value."); };
      $$("[data-price]").forEach((i) => i.addEventListener("change", () => { const v = Math.round(+i.value); if (!(v > 0)) { RC.ui.toast("Price must be more than zero.", true); return; } set(i.dataset.price, "price", v); }));
      $$("[data-mrp]").forEach((i) => i.addEventListener("change", () => set(i.dataset.mrp, "mrp", Math.max(0, Math.round(+i.value)))));
      $$("[data-active]").forEach((i) => i.addEventListener("change", () => set(i.dataset.active, "active", i.checked)));
      $("#prReset").onclick = () => { D().productOverrides = {}; save(); RC.ui.toast("Default prices restored."); render(); };
    } });

  V.payments = () => {
    const d = D(), pays = [...d.purchases].sort((a, b) => b.date.localeCompare(a.date));
    return { html: `<section class="panel"><div class="panel-head"><div><h2>${pays.length} payments</h2><p>Confirmed by gateway webhook. Refunds are issued from the gateway dashboard.</p></div><button class="btn btn-ghost btn-sm" id="pyCsv"><svg><use href="#i-download"/></svg>Export CSV</button></div>
      <div class="table-scroll"><table class="table"><thead><tr><th>Date</th><th>Invoice</th><th>Customer</th><th>Item</th><th>Method</th><th>Status</th><th class="r">Base</th><th class="r">GST</th><th class="r">Total</th></tr></thead><tbody>
      ${pays.map((p) => `<tr><td>${F().date(p.date)}</td><td class="num">${p.invoiceNo}</td><td>${esc(userOf(p.userId).name)}</td><td>${esc(itemName(p))}</td><td>${esc(p.method)}</td><td><span class="status ${p.status}">${p.status}</span></td><td class="r num">${F().inr(p.amount)}</td><td class="r num">${F().inr(p.gst)}</td><td class="r num"><strong>${F().inr(p.total)}</strong></td></tr>`).join("")}</tbody></table></div></section>`,
      after() { $("#pyCsv").onclick = () => csv("rc-payments.csv", [["Date", "Invoice", "Customer", "Email", "Item", "Method", "Status", "Base", "GST", "Total", "Gateway ref"], ...pays.map((p) => [p.date, p.invoiceNo, userOf(p.userId).name, userOf(p.userId).email, itemName(p), p.method, p.status, p.amount, p.gst, p.total, p.gatewayRef])]); } };
  };

  V.subscriptions = () => {
    const d = D(), subs = [...d.subscriptions].sort((a, b) => a.renewsOn.localeCompare(b.renewsOn));
    const soon = subs.filter((s) => s.status === "active" && s.renewsOn <= RC.util.addMonths(RC.util.todayISO(), 1));
    return { html: `<div class="kpis"><div class="kpi"><small>Active</small><b class="num">${subs.filter((s) => s.status === "active").length}</b></div><div class="kpi"><small>Renewing in 30 days</small><b class="num">${soon.length}</b></div><div class="kpi"><small>Cancelled</small><b class="num">${subs.filter((s) => s.status === "cancelled").length}</b></div><div class="kpi"><small>Annual share</small><b class="num">${subs.length ? Math.round((subs.filter((s) => s.cycle === "annual").length / subs.length) * 100) : 0}%</b></div></div>
      <section class="panel"><div class="table-scroll"><table class="table"><thead><tr><th>Customer</th><th>Plan</th><th>Billing</th><th>Status</th><th>Started</th><th>Renews / ends</th><th></th></tr></thead><tbody>
      ${subs.map((s) => `<tr><td>${esc(userOf(s.userId).name)}</td><td>${RC.db.plan(s.planId).name}</td><td style="text-transform:capitalize">${s.cycle}</td><td><span class="status ${s.status}">${s.status}</span></td><td>${F().date(s.startedOn)}</td><td>${F().date(s.renewsOn)}</td><td class="r">${s.status === "active" ? `<button class="mini-btn" data-remind="${s.id}"><svg class="ic"><use href="#i-mail"/></svg>Send reminder</button>` : ""}</td></tr>`).join("")}</tbody></table></div></section>`,
      after() { $$("[data-remind]").forEach((b) => (b.onclick = () => { const s = d.subscriptions.find((x) => x.id === b.dataset.remind); RC.db.notify(s.userId, "Your membership renews soon", `${RC.db.plan(s.planId).name} renews on ${F().date(s.renewsOn)}. No action is needed to continue.`); RC.ui.toast(`Reminder emailed to ${userOf(s.userId).name}.`); })); } };
  };

  function enqTable(list, compact) {
    if (!list.length) return empty("No enquiries yet");
    return `<div class="table-scroll"><table class="table"><thead><tr><th>Received</th><th>Name</th><th>Contact</th><th>Service</th>${compact ? "" : "<th>Message</th><th>Preferred slot</th><th>Source</th>"}<th>Status</th></tr></thead><tbody>
      ${list.map((e) => `<tr><td>${F().date(e.date)}</td><td><strong>${esc(e.name)}</strong></td><td class="small">${esc(e.phone || "")}${e.phone && e.email ? "<br>" : ""}${esc(e.email || "")}</td><td>${esc(e.service)}</td>${compact ? "" : `<td class="small" style="max-width:260px">${esc(e.message || "—")}</td><td>${esc(e.slot || "—")}</td><td class="small">${esc(e.source || "")}</td>`}
      <td>${compact ? `<span class="status ${e.status}">${e.status}</span>` : `<select class="select" style="min-height:34px;padding:.2rem .5rem" data-enq="${e.id}" aria-label="Status for ${esc(e.name)}">${["new", "contacted", "closed"].map((s) => `<option ${s === e.status ? "selected" : ""}>${s}</option>`).join("")}</select>`}</td></tr>`).join("")}</tbody></table></div>`;
  }
  V.enquiries = () => {
    let filter = "all";
    return { html: `<section class="panel"><div class="panel-head"><div class="toolbar" id="enqF">${["all", "new", "contacted", "closed"].map((s) => `<button class="chip" aria-pressed="${s === "all"}" data-ef="${s}" style="text-transform:capitalize">${s}</button>`).join("")}</div><button class="btn btn-ghost btn-sm" id="enqCsv"><svg><use href="#i-download"/></svg>Export CSV</button></div><div id="enqList"></div></section>`,
      after() {
        const draw = () => { $("#enqList").innerHTML = enqTable(D().enquiries.filter((e) => filter === "all" || e.status === filter)); $$("[data-enq]").forEach((s) => s.addEventListener("change", () => { D().enquiries.find((e) => e.id === s.dataset.enq).status = s.value; save(); RC.ui.toast("Status updated."); })); };
        $("#enqF").addEventListener("click", (e) => { const b = e.target.closest("[data-ef]"); if (!b) return; filter = b.dataset.ef; $$("[data-ef]").forEach((x) => x.setAttribute("aria-pressed", x === b)); draw(); });
        $("#enqCsv").onclick = () => csv("rc-enquiries.csv", [["Date", "Name", "Phone", "Email", "Service", "Message", "Slot", "Source", "Status"], ...D().enquiries.map((e) => [e.date, e.name, e.phone, e.email, e.service, e.message, e.slot, e.source, e.status])]);
        draw();
      } };
  };

  V.content = () => ({ html: `<section class="panel"><div class="panel-head"><div><h2>Articles</h2><p>Published articles appear in Resources on the home page (latest three).</p></div><button class="btn btn-maroon btn-sm" id="blNew"><svg><use href="#i-plus"/></svg>New article</button></div>
      <div class="table-scroll"><table class="table"><thead><tr><th>Title</th><th>Category</th><th>Date</th><th>Status</th><th>Published</th><th></th></tr></thead><tbody>
      ${(D().blogs || []).map((b) => `<tr><td><strong>${esc(b.title)}</strong></td><td>${esc(b.cat)}</td><td>${F().date(b.date)}</td><td><span class="status ${b.published ? "published" : "draft"}">${b.published ? "published" : "draft"}</span></td><td><label class="switch"><input type="checkbox" ${b.published ? "checked" : ""} data-pub="${b.id}" aria-label="Publish ${esc(b.title)}"><span></span></label></td><td class="r" style="white-space:nowrap"><button class="mini-btn" data-bedit="${b.id}">Edit</button> <button class="mini-btn danger" data-bdel="${b.id}">Delete</button></td></tr>`).join("")}</tbody></table></div></section>`,
    after() {
      const blogs = D().blogs;
      $$("[data-pub]").forEach((i) => i.addEventListener("change", () => { blogs.find((b) => b.id === i.dataset.pub).published = i.checked; save(); RC.ui.toast(i.checked ? "Article published." : "Article moved to drafts."); render(); }));
      $$("[data-bdel]").forEach((b) => (b.onclick = () => { if (confirm("Delete this article? This can't be undone.")) { D().blogs = blogs.filter((x) => x.id !== b.dataset.bdel); save(); render(); } }));
      const form = (b) => {
        $("#fmBody").innerHTML = `<form id="blForm" class="mform" novalidate><h2 class="h3" id="fmTitle">${b ? "Edit article" : "New article"}</h2>
          <div class="field"><label for="blT">Title</label><input class="input" id="blT" required value="${esc(b?.title || "")}"><span class="field-error"></span></div>
          <div class="form-grid"><div class="field"><label for="blC">Category</label><select class="select" id="blC">${["Budgeting", "Investing", "Insurance", "Tax", "Loans", "Couples"].map((c) => `<option ${b?.cat === c ? "selected" : ""}>${c}</option>`).join("")}</select></div><div class="field"><label for="blM">Reading time (minutes)</label><input class="input" id="blM" type="number" min="1" value="${b?.mins || 4}"></div></div>
          <div class="field"><label for="blE">Summary (shown on the card)</label><textarea class="textarea" id="blE" rows="2" required>${esc(b?.excerpt || "")}</textarea><span class="field-error"></span></div>
          <div class="field"><label for="blB">Article text (blank line between paragraphs)</label><textarea class="textarea" id="blB" rows="9" required>${esc(b?.body || "")}</textarea><span class="field-error"></span></div>
          <label class="check"><input type="checkbox" id="blP" ${b?.published !== false ? "checked" : ""}><span>Publish on the website</span></label>
          <div class="mform-actions"><button type="button" class="btn btn-ghost" data-close>Cancel</button><button class="btn btn-maroon" type="submit">${b ? "Save article" : "Create article"}</button></div></form>`;
        RC.ui.openModal("formModal");
        $("#blForm").addEventListener("submit", (e) => {
          e.preventDefault(); if (!RC.ui.validate(e.target)) return;
          const rec = { title: $("#blT").value.trim(), cat: $("#blC").value, mins: Math.max(1, +$("#blM").value || 3), excerpt: $("#blE").value.trim(), body: $("#blB").value.trim(), published: $("#blP").checked };
          if (b) Object.assign(b, rec); else blogs.unshift({ id: RC.util.uid("b"), date: RC.util.todayISO(), ...rec });
          save(); RC.ui.closeModal("formModal"); RC.ui.toast(b ? "Article saved." : "Article created."); render();
        });
      };
      $("#blNew").onclick = () => form();
      $$("[data-bedit]").forEach((x) => (x.onclick = () => form(blogs.find((b) => b.id === x.dataset.bedit))));
    } });

  V.reports = () => {
    const d = D(), months = lastMonths(12), paid = d.purchases.filter((p) => p.status === "paid");
    const rows = months.map((m) => { const ps = paid.filter((p) => ymOf(p.date) === m); return { m, n: ps.length, tools: ps.filter((p) => p.kind === "product").reduce((a, p) => a + p.total, 0), plans: ps.filter((p) => p.kind === "plan").reduce((a, p) => a + p.total, 0), gst: ps.reduce((a, p) => a + p.gst, 0) }; });
    return { html: `<section class="panel"><div class="panel-head"><div><h2>Revenue by month</h2><p>Tools vs memberships, last 12 months</p></div><button class="btn btn-ghost btn-sm" id="rpCsv"><svg><use href="#i-download"/></svg>Download CSV</button></div><div id="rpChart"></div><div class="legend" style="margin-top:.6rem"><span><i style="background:#7b1a2c"></i>Memberships</span><span><i style="background:#c8a04b"></i>Individual tools</span></div></section>
      <section class="panel"><div class="table-scroll"><table class="table"><thead><tr><th>Month</th><th class="r">Orders</th><th class="r">Memberships</th><th class="r">Tools</th><th class="r">GST collected</th><th class="r">Total</th></tr></thead><tbody>${rows.slice().reverse().map((r) => `<tr><td>${monthLabel(r.m)}</td><td class="r num">${r.n}</td><td class="r num">${F().inr(r.plans)}</td><td class="r num">${F().inr(r.tools)}</td><td class="r num">${F().inr(r.gst)}</td><td class="r num"><strong>${F().inr(r.plans + r.tools)}</strong></td></tr>`).join("")}</tbody></table></div></section>`,
      after() {
        RC.chart.bars($("#rpChart"), { height: 280, stacked: true, labels: rows.map((r) => monthLabel(r.m)), series: [{ name: "Memberships", color: "#7b1a2c", values: rows.map((r) => r.plans) }, { name: "Tools", color: "#c8a04b", values: rows.map((r) => r.tools) }] });
        $("#rpCsv").onclick = () => csv("rc-sales-report.csv", [["Month", "Orders", "Memberships", "Tools", "GST", "Total"], ...rows.map((r) => [r.m, r.n, r.plans, r.tools, r.gst, r.plans + r.tools])]);
      } };
  };

  function render() {
    if (!RC.db.admin.isIn()) { $("#adApp").hidden = true; $("#adLogin").hidden = false; RC.guilloche($("#adGuilloche")); return; }
    $("#adLogin").hidden = true; $("#adApp").hidden = false;
    const id = location.hash.replace("#/", "") || "dashboard", r = NAV.find((n) => n.id === id) || NAV[0];
    $("#adNav").innerHTML = NAV.map((n) => `<a href="#/${n.id}" ${n.id === r.id ? 'aria-current="page"' : ""}><svg class="ic"><use href="#i-${n.icon}"/></svg>${n.label}${n.id === "enquiries" && D().enquiries.some((e) => e.status === "new") ? `<span class="tag tag-gold" style="margin-left:auto">${D().enquiries.filter((e) => e.status === "new").length}</span>` : ""}</a>`).join("");
    $("#adTitle").textContent = r.label; $("#adSub").textContent = r.sub; document.title = r.label + " | RC Capital admin";
    const v = V[r.id](); $("#adView").innerHTML = v.html; v.after && v.after();
    $("#side").classList.remove("open");
  }
  document.addEventListener("DOMContentLoaded", () => {
    RC.db.load();
    $("#adForm").addEventListener("submit", (e) => {
      e.preventDefault(); $("#adErr").textContent = ""; if (!RC.ui.validate(e.target)) return;
      if (RC.db.admin.login($("#adEmail").value, $("#adPass").value)) render(); else $("#adErr").textContent = "Email or password is incorrect.";
    });
    $("#adLogout").onclick = () => { RC.db.admin.logout(); render(); };
    $("#menuBtn").onclick = () => $("#side").classList.add("open");
    $("#sideScrim").onclick = () => $("#side").classList.remove("open");
    window.addEventListener("hashchange", render);
    render();
  });
})();
