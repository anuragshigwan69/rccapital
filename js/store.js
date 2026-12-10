/* RC Capital — client-side data layer (prototype).
   Stands in for the REST API described in proposal.html. Everything persists in localStorage
   so the draft is fully clickable; production replaces RC.db with API calls (same method names). */
(function () {
  const KEY = "rc_db_v1";
  const SESSION = "rc_session";
  const ADMIN_SESSION = "rc_admin";

  /* ---------------- formatting ---------------- */
  const inrFmt = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });
  const fmt = {
    inr: (n) => (n < 0 ? "−₹" : "₹") + inrFmt.format(Math.round(Math.abs(Number(n) || 0))),
    num: (n) => inrFmt.format(Math.round(Number(n) || 0)),
    compact(n) {
      n = Number(n) || 0;
      const a = Math.abs(n), s = n < 0 ? "−₹" : "₹";
      if (a >= 1e7) return s + (a / 1e7).toFixed(a >= 1e9 ? 0 : 2).replace(/\.?0+$/, "") + " Cr";
      if (a >= 1e5) return s + (a / 1e5).toFixed(2).replace(/\.?0+$/, "") + " L";
      if (a >= 1e3) return s + (a / 1e3).toFixed(1).replace(/\.0$/, "") + "K";
      return s + inrFmt.format(Math.round(a));
    },
    pct: (n, d = 1) => (Number(n) || 0).toFixed(d) + "%",
    date(iso, opts) {
      if (!iso) return "—";
      const d = new Date(iso + (iso.length === 10 ? "T00:00:00" : ""));
      return d.toLocaleDateString("en-IN", opts || { day: "numeric", month: "short", year: "numeric" });
    },
    month(ym) { const [y, m] = ym.split("-"); return new Date(+y, +m - 1, 1).toLocaleDateString("en-IN", { month: "short", year: "numeric" }); },
  };

  const uid = (p = "") => p + Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4);
  const todayISO = () => new Date().toISOString().slice(0, 10);
  const ym = (d = new Date()) => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0");
  function addMonths(iso, n) { const d = new Date(iso + "T00:00:00"); d.setMonth(d.getMonth() + n); return d.toISOString().slice(0, 10); }
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  /* ---------------- hashing (prototype only — real auth is server-side, bcrypt/argon2) ---------------- */
  async function hash(text) {
    try {
      if (window.crypto && crypto.subtle) {
        const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
        return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
      }
    } catch (e) { /* fall through */ }
    let h = 2166136261;
    for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); }
    return "f" + (h >>> 0).toString(16);
  }

  /* ---------------- persistence ---------------- */
  let db = null;
  function load() {
    if (db) return db;
    try { db = JSON.parse(localStorage.getItem(KEY)); } catch (e) { db = null; }
    if (!db || !db.users) db = seed();
    return db;
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) { console.warn("Storage full or unavailable", e); } }

  function emptyHousehold(type) {
    return {
      id: uid("h_"), type, members: [], invites: [],
      transactions: [], goals: [], investments: [], budgets: {},
      wedding: null, home: null, retirement: null,
    };
  }

  /* demo data so every screen has something to show */
  function seed() {
    const d = { version: 1, users: [], households: {}, purchases: [], subscriptions: [], notifications: [], enquiries: [], productOverrides: {}, blogs: (RC.BLOGS || []).map((b) => ({ ...b, published: true })), invoiceSeq: 1040 };
    const h = emptyHousehold("couple");
    h.id = "h_demo";
    const u1 = { id: "u_demo", name: "Aarav Sharma", email: "demo@rccapital.in", phone: "9800000001", city: "Pune", householdId: h.id, role: "owner", createdAt: "2026-06-02", demo: true, passHash: "" };
    const u2 = { id: "u_demo2", name: "Isha Sharma", email: "partner@rccapital.in", phone: "9800000002", city: "Pune", householdId: h.id, role: "partner", createdAt: "2026-06-03", demo: true, passHash: "" };
    h.members = [u1.id, u2.id];
    const now = new Date();
    const cats = [["Rent", 22000], ["Groceries", 9000], ["Utilities", 3200], ["Transport", 4200], ["Dining out", 5200], ["Shopping", 6000], ["Health", 1800], ["Entertainment", 2200]];
    for (let k = 5; k >= 0; k--) {
      const dt = new Date(now.getFullYear(), now.getMonth() - k, 1);
      const y = dt.getFullYear(), m = String(dt.getMonth() + 1).padStart(2, "0");
      const day = (n) => `${y}-${m}-${String(Math.min(n, k === 0 ? Math.max(1, now.getDate()) : 28)).padStart(2, "0")}`;
      h.transactions.push({ id: uid("t"), type: "income", category: "Salary", amount: 95000, date: day(1), note: "Aarav salary", by: u1.id });
      h.transactions.push({ id: uid("t"), type: "income", category: "Salary", amount: 78000, date: day(1), note: "Isha salary", by: u2.id });
      if (k % 2 === 0) h.transactions.push({ id: uid("t"), type: "income", category: "Freelance", amount: 12000 + k * 1500, date: day(15), note: "Design project", by: u2.id });
      cats.forEach(([c, base], i) => {
        const jitter = Math.round(base * (0.82 + ((k * 7 + i * 13) % 10) / 25));
        h.transactions.push({ id: uid("t"), type: "expense", category: c, amount: jitter, date: day(3 + i * 3), note: "", by: i % 2 ? u2.id : u1.id });
      });
      h.transactions.push({ id: uid("t"), type: "expense", category: "Investments", amount: 30000, date: day(5), note: "Monthly SIPs", by: u1.id });
    }
    h.budgets = { Rent: 22000, Groceries: 10000, Utilities: 3500, Transport: 4500, "Dining out": 5000, Shopping: 6000, Health: 3000, Entertainment: 2500 };
    h.goals = [
      { id: uid("g"), name: "Emergency fund", target: 500000, saved: 365000, deadline: addMonths(todayISO(), 8), horizon: "long", by: u1.id },
      { id: uid("g"), name: "Goa anniversary trip", target: 80000, saved: 52000, deadline: addMonths(todayISO(), 3), horizon: "monthly", by: u2.id },
      { id: uid("g"), name: "Car upgrade", target: 900000, saved: 210000, deadline: addMonths(todayISO(), 30), horizon: "long", by: u1.id },
      { id: uid("g"), name: "Baby's education fund", target: 2500000, saved: 180000, deadline: addMonths(todayISO(), 150), horizon: "long", by: u2.id },
    ];
    h.goals.forEach((g, i) => { const a = Math.round(g.saved * (i % 2 ? 0.4 : 0.6)); g.contribs = [{ by: u1.id, amount: a, date: "2026-07-01" }, { by: u2.id, amount: g.saved - a, date: "2026-08-01" }]; });
    h.investments = [
      { id: uid("i"), name: "Flexi-cap fund (SIP)", type: "Mutual fund", invested: 420000, current: 516000, sip: 15000 },
      { id: uid("i"), name: "Nifty 50 index fund", type: "Mutual fund", invested: 260000, current: 309000, sip: 10000 },
      { id: uid("i"), name: "Direct equity basket", type: "Stocks", invested: 180000, current: 214500, sip: 0 },
      { id: uid("i"), name: "PPF", type: "PPF", invested: 300000, current: 352000, sip: 5000 },
      { id: uid("i"), name: "Bank FD", type: "Fixed deposit", invested: 200000, current: 213000, sip: 0 },
      { id: uid("i"), name: "Sovereign gold bonds", type: "Gold", invested: 90000, current: 121000, sip: 0 },
    ];
    h.wedding = { total: 1800000, items: [
      { id: uid("w"), cat: "Venue", planned: 450000, paid: 200000, note: "Advance paid" },
      { id: uid("w"), cat: "Catering", planned: 380000, paid: 50000, note: "" },
      { id: uid("w"), cat: "Attire", planned: 220000, paid: 120000, note: "" },
      { id: uid("w"), cat: "Jewellery", planned: 350000, paid: 0, note: "" },
      { id: uid("w"), cat: "Photography", planned: 150000, paid: 40000, note: "" },
      { id: uid("w"), cat: "Decor", planned: 120000, paid: 0, note: "" },
    ] };
    h.home = { price: 8500000, downPct: 20, saved: 650000, years: 3, rate: 8.5, tenure: 20 };
    h.retirement = { age: 32, retireAge: 58, life: 85, expense: 60000, inflation: 6, preReturn: 11, postReturn: 7, current: 1725500, sip: 30000 };
    d.households[h.id] = h;
    d.users.push(u1, u2);

    // sample customers for the admin panel (SAMPLE DATA)
    const names = [["Neha Kulkarni", "Mumbai", "premium"], ["Vikram Rao", "Hyderabad", "essential"], ["Sana Qureshi", "Lucknow", null], ["Rohit & Pooja Mehta", "Ahmedabad", "couple"], ["Deepak Nair", "Kochi", "essential"], ["Kavya Iyer", "Chennai", null], ["Arjun Bhatia", "Delhi", "premium"]];
    names.forEach(([n, c, plan], i) => {
      const hh = emptyHousehold(plan === "couple" ? "couple" : "individual");
      const u = { id: uid("u_"), name: n, email: n.split(" ")[0].toLowerCase() + (i + 1) + "@example.com", phone: "98" + String(10000000 + i * 1234567).slice(0, 8), city: c, householdId: hh.id, role: "owner", createdAt: addMonths(todayISO(), -(i + 1)), passHash: "x", sample: true };
      hh.members.push(u.id); d.households[hh.id] = hh; d.users.push(u);
      if (plan) {
        const p = RC.PLANS.find((x) => x.id === plan); const cyc = i % 2 ? "monthly" : "annual";
        const amt = cyc === "annual" ? p.annual : p.monthly;
        const pu = mkPurchase(d, u, "plan", plan, cyc, amt, addMonths(todayISO(), -(i + 1)));
        d.purchases.push(pu);
        d.subscriptions.push({ id: uid("s"), userId: u.id, householdId: hh.id, planId: plan, cycle: cyc, status: "active", startedOn: pu.date, renewsOn: addMonths(pu.date, cyc === "annual" ? 12 : 1) });
      }
      const prod = RC.PRODUCTS[(i * 2) % RC.PRODUCTS.length];
      d.purchases.push(mkPurchase(d, u, "product", prod.id, null, prod.price, addMonths(todayISO(), -i)));
    });
    // demo account owns the couple plan
    const pu = mkPurchase(d, u1, "plan", "couple", "annual", 5499, "2026-06-02");
    d.purchases.push(pu);
    d.subscriptions.push({ id: uid("s"), userId: u1.id, householdId: h.id, planId: "couple", cycle: "annual", status: "active", startedOn: pu.date, renewsOn: addMonths(pu.date, 12) });
    d.notifications.push({ id: uid("n"), userId: u1.id, channel: "email", title: "Welcome to RC Capital", body: "Your couple account is ready. Invite your partner from the Couple tab.", date: "2026-06-02", read: true });

    d.enquiries = [
      { id: uid("e"), name: "Manish Gupta", phone: "9811111111", email: "manish@example.com", service: "Project & business loans", message: "Need working capital of ₹40 L for a packaging unit.", date: addMonths(todayISO(), 0), slot: "", status: "new", source: "Services page" },
      { id: uid("e"), name: "Ritu Verma", phone: "9822222222", email: "ritu@example.com", service: "Financial planning & consultation", message: "Couple, both working, want a plan for a home purchase in 3 years.", date: addMonths(todayISO(), 0), slot: "Sat 11:00", status: "contacted", source: "Consultation booking" },
      { id: uid("e"), name: "Aditya Joshi", phone: "9833333333", email: "aditya@example.com", service: "Life & health insurance", message: "Looking for ₹1 Cr term cover.", date: addMonths(todayISO(), -1), slot: "", status: "closed", source: "Home page" },
    ];
    db = d; save();
    // demo passwords are set asynchronously
    Promise.all([hash("demo:demo1234"), hash("demo:demo1234")]).then(([a, b]) => { u1.passHash = a; u1.salt = "demo"; u2.passHash = b; u2.salt = "demo"; save(); });
    return d;
  }

  function mkPurchase(d, user, kind, itemId, cycle, amount, date) {
    const base = Math.round(amount / (1 + RC.CONFIG.gstRate));
    const fy = (() => { const dt = new Date((date || todayISO()) + "T00:00:00"); const y = dt.getMonth() >= 3 ? dt.getFullYear() : dt.getFullYear() - 1; return `${y}-${String(y + 1).slice(2)}`; })();
    d.invoiceSeq = (d.invoiceSeq || 1000) + 1;
    return {
      id: uid("p"), userId: user.id, householdId: user.householdId, kind, itemId, cycle,
      amount: base, gst: amount - base, total: amount, date: date || todayISO(),
      invoiceNo: `RC/${fy}/${String(d.invoiceSeq).padStart(5, "0")}`, status: "paid", method: "UPI", gatewayRef: "pay_" + uid(),
    };
  }

  /* ---------------- catalogue (with admin overrides) ---------------- */
  function products({ includeInactive = false } = {}) {
    const o = load().productOverrides || {};
    return RC.PRODUCTS.map((p) => ({ ...p, ...(o[p.id] || {}) })).filter((p) => includeInactive || p.active !== false);
  }
  const product = (id) => products({ includeInactive: true }).find((p) => p.id === id);
  const plan = (id) => RC.PLANS.find((p) => p.id === id);

  /* ---------------- auth ---------------- */
  function currentUser() { const id = localStorage.getItem(SESSION); return id ? load().users.find((u) => u.id === id) || null : null; }
  function household(user) { user = user || currentUser(); return user ? load().households[user.householdId] : null; }

  async function register({ name, email, phone, password, type, partnerEmail }) {
    const d = load();
    email = String(email).trim().toLowerCase();
    if (d.users.some((u) => u.email === email)) throw new Error("An account with this email already exists. Log in instead.");
    // joining a partner's household?
    const invitedTo = Object.values(d.households).find((h) => (h.invites || []).includes(email));
    let h;
    if (invitedTo && invitedTo.members.length < 2) { h = invitedTo; h.invites = h.invites.filter((e) => e !== email); }
    else { h = emptyHousehold(type === "couple" ? "couple" : "individual"); d.households[h.id] = h; }
    const salt = uid();
    const u = { id: uid("u_"), name: name.trim(), email, phone: (phone || "").trim(), city: "", householdId: h.id, role: invitedTo ? "partner" : "owner", createdAt: todayISO(), salt, passHash: await hash(salt + ":" + password) };
    h.members.push(u.id);
    if (!invitedTo && type === "couple" && partnerEmail) h.invites.push(String(partnerEmail).trim().toLowerCase());
    d.users.push(u);
    notify(u.id, "Welcome to RC Capital", invitedTo ? "You have joined your partner's household. Shared goals and expenses are now visible to both of you." : "Your account is ready. Your free Income & Expense Tracker is active.");
    if (!invitedTo && type === "couple" && partnerEmail) notify(u.id, "Partner invitation sent", `We emailed an invitation to ${partnerEmail}. When they sign up with that address, they join your household.`);
    save(); localStorage.setItem(SESSION, u.id);
    return u;
  }
  async function login(email, password) {
    const d = load();
    const u = d.users.find((x) => x.email === String(email).trim().toLowerCase());
    if (!u || !u.passHash) throw new Error("Email or password is incorrect.");
    if ((await hash((u.salt || "") + ":" + password)) !== u.passHash) throw new Error("Email or password is incorrect.");
    localStorage.setItem(SESSION, u.id);
    return u;
  }
  function loginDemo(which = "u_demo") { load(); localStorage.setItem(SESSION, which); return currentUser(); }
  function logout() { localStorage.removeItem(SESSION); }
  function updateUser(patch) { const u = currentUser(); if (!u) return; Object.assign(u, patch); save(); return u; }

  /* ---------------- access & commerce ---------------- */
  function activeSubs(user) { user = user || currentUser(); if (!user) return []; return load().subscriptions.filter((s) => s.householdId === user.householdId && s.status === "active"); }
  function toolAccess(user) {
    user = user || currentUser();
    const set = new Set(["tracker"]);
    if (!user) return set;
    const d = load();
    d.purchases.filter((p) => p.householdId === user.householdId && p.kind === "product" && p.status === "paid").forEach((p) => set.add(p.itemId));
    activeSubs(user).forEach((s) => (plan(s.planId)?.tools || []).forEach((t) => set.add(t)));
    if (set.has("pfm")) set.add("tracker");
    return set;
  }
  function notify(userId, title, body, channel = "email") {
    const d = load();
    d.notifications.unshift({ id: uid("n"), userId, channel, title, body, date: todayISO(), read: false });
    save();
  }
  /* simulates gateway success → webhook → activation → emails */
  function checkout({ kind, itemId, cycle, method }) {
    const u = currentUser(); if (!u) throw new Error("Please log in to continue.");
    const d = load();
    let amount, label;
    if (kind === "plan") { const p = plan(itemId); amount = cycle === "annual" ? p.annual : p.monthly; label = `${p.name} membership (${cycle})`; }
    else { const p = product(itemId); amount = p.price; label = p.name; }
    const pu = mkPurchase(d, u, kind, itemId, cycle, amount); pu.method = method || "UPI";
    d.purchases.push(pu);
    if (kind === "plan") {
      d.subscriptions.filter((s) => s.householdId === u.householdId && s.status === "active").forEach((s) => { s.status = "replaced"; });
      d.subscriptions.push({ id: uid("s"), userId: u.id, householdId: u.householdId, planId: itemId, cycle, status: "active", startedOn: pu.date, renewsOn: addMonths(pu.date, cycle === "annual" ? 12 : 1) });
      if (itemId === "couple") d.households[u.householdId].type = "couple";
    }
    save();
    notify(u.id, "Payment received", `We received ${fmt.inr(pu.total)} for ${label}. Invoice ${pu.invoiceNo} is in your account.`);
    notify(u.id, `${label} is active`, "Open your dashboard to start using it. Your data is saved automatically.");
    return pu;
  }
  function cancelSub(id) {
    const d = load(); const s = d.subscriptions.find((x) => x.id === id); if (!s) return;
    s.status = "cancelled"; s.cancelledOn = todayISO(); save();
    notify(s.userId, "Subscription cancelled", `Your ${plan(s.planId).name} plan will not renew. Access continues until ${fmt.date(s.renewsOn)}.`);
  }
  function renewSub(id) {
    const d = load(); const s = d.subscriptions.find((x) => x.id === id); if (!s) return;
    const p = plan(s.planId); const u = d.users.find((x) => x.id === s.userId) || currentUser();
    const pu = mkPurchase(d, u, "plan", s.planId, s.cycle, s.cycle === "annual" ? p.annual : p.monthly);
    pu.note = "Renewal"; d.purchases.push(pu);
    s.status = "active"; s.renewsOn = addMonths(s.renewsOn > todayISO() ? s.renewsOn : todayISO(), s.cycle === "annual" ? 12 : 1);
    save(); notify(s.userId, "Subscription renewed", `${p.name} renewed until ${fmt.date(s.renewsOn)}. Invoice ${pu.invoiceNo}.`);
    return pu;
  }

  /* ---------------- enquiries (public site) ---------------- */
  function addEnquiry(e) {
    const d = load();
    d.enquiries.unshift({ id: uid("e"), date: todayISO(), status: "new", ...e });
    save();
  }

  /* ---------------- admin ---------------- */
  const admin = {
    isIn: () => sessionStorage.getItem(ADMIN_SESSION) === "1",
    login(email, pass) {
      // PROTOTYPE ONLY — real admin auth is server-side with 2FA and role-based permissions.
      if (String(email).trim().toLowerCase() === "admin@rccapital.in" && pass === "admin123") { sessionStorage.setItem(ADMIN_SESSION, "1"); return true; }
      return false;
    },
    logout: () => sessionStorage.removeItem(ADMIN_SESSION),
  };

  function reset() { localStorage.removeItem(KEY); localStorage.removeItem(SESSION); db = null; load(); }

  RC.fmt = fmt; RC.util = { uid, todayISO, ym, addMonths, esc, hash };
  RC.db = {
    load, save, reset, products, product, plan,
    currentUser, household, register, login, loginDemo, logout, updateUser,
    toolAccess, activeSubs, checkout, cancelSub, renewSub, notify, addEnquiry, admin,
  };

  /* ---------------- tiny UI kit shared by all pages ---------------- */
  const ui = {};
  ui.toast = function (msg, bad) {
    let box = document.querySelector(".toasts");
    if (!box) { box = document.createElement("div"); box.className = "toasts"; box.setAttribute("role", "status"); box.setAttribute("aria-live", "polite"); document.body.appendChild(box); }
    const t = document.createElement("div"); t.className = "toast" + (bad ? " bad" : "");
    t.textContent = msg; box.appendChild(t);
    setTimeout(() => { t.classList.add("leaving"); setTimeout(() => t.remove(), 320); }, 3800);
  };
  let lastFocus = null;
  ui.openModal = function (id) {
    const m = document.getElementById(id); if (!m) return;
    lastFocus = document.activeElement;
    m.classList.add("open"); m.setAttribute("aria-hidden", "false"); document.body.classList.add("modal-lock");
    const f = m.querySelector("[autofocus], input, select, textarea, button:not(.modal-close)") || m.querySelector(".modal-close");
    setTimeout(() => f && f.focus({ preventScroll: true }), 60);
  };
  ui.closeModal = function (m) {
    m = typeof m === "string" ? document.getElementById(m) : m || document.querySelector(".modal.open");
    if (!m) return;
    m.classList.remove("open"); m.setAttribute("aria-hidden", "true");
    if (!document.querySelector(".modal.open")) document.body.classList.remove("modal-lock");
    if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
  };
  document.addEventListener("click", (e) => {
    const c = e.target.closest("[data-close]"); if (c) ui.closeModal(c.closest(".modal"));
  });
  document.addEventListener("keydown", (e) => {
    const m = document.querySelector(".modal.open"); if (!m) return;
    if (e.key === "Escape") ui.closeModal(m);
    if (e.key === "Tab") { // focus trap
      const els = [...m.querySelectorAll("a[href], button:not([disabled]), input:not([type=hidden]), select, textarea, [tabindex]:not([tabindex='-1'])")].filter((x) => x.offsetParent !== null);
      if (!els.length) return;
      const first = els[0], last = els[els.length - 1];
      if (e.shiftKey && document.activeElement === first) { last.focus(); e.preventDefault(); }
      else if (!e.shiftKey && document.activeElement === last) { first.focus(); e.preventDefault(); }
    }
  });
  /* simple validator: returns true when ok; marks invalid fields */
  ui.validate = function (form) {
    let ok = true;
    form.querySelectorAll("[required], [type=email], [data-phone]").forEach((el) => {
      let msg = "";
      const v = (el.value || "").trim();
      if (el.type === "checkbox") { if (el.required && !el.checked) msg = "Please tick this box to continue."; }
      else if (el.required && !v) msg = "This field is required.";
      else if (v && el.type === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) msg = "Enter an email like name@example.com.";
      else if (v && el.hasAttribute("data-phone") && !/^(\+?91[\s-]?)?[6-9]\d{9}$/.test(v.replace(/\s/g, ""))) msg = "Enter a 10-digit Indian mobile number.";
      else if (v && el.minLength > 0 && v.length < el.minLength) msg = `Use at least ${el.minLength} characters.`;
      el.setAttribute("aria-invalid", msg ? "true" : "false");
      const err = el.closest(".field")?.querySelector(".field-error");
      if (err) err.textContent = msg;
      if (msg && ok) { ok = false; el.focus(); }
    });
    return ok;
  };
  ui.rangeFill = function (input) {
    const p = ((input.value - input.min) / (input.max - input.min)) * 100;
    input.style.setProperty("--pct", p + "%");
  };
  RC.ui = ui;
})();
