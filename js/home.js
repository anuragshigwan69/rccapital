/* RC Capital — landing page */
(function () {
  const $ = (s, r = document) => r.querySelector(s);
  const esc = (s) => RC.util.esc(s);
  const f = () => RC.fmt;

  /* ---------- hero ---------- */
  function hero() {
    RC.guilloche($("#heroGuilloche"), { draw: true });
    RC.guilloche($("#coinRings"), { size: 400, bands: [{ R: 186, A: 8, k: 48, n: 3, w: 0.6 }, { R: 166, A: 6, k: 60, n: 2, w: 0.5 }] });
    const ring = $("#coinRings"); if (ring) ring.querySelectorAll("path").forEach((p) => (p.style.opacity = 0.55));
    const amt = $("#hwAmt"), yrs = $("#hwYrs");
    const upd = () => {
      RC.ui.rangeFill(amt); RC.ui.rangeFill(yrs);
      const r = RC.math.sip(+amt.value, 12, +yrs.value);
      $("#hwAmtOut").textContent = f().inr(+amt.value);
      $("#hwYrsOut").textContent = yrs.value + " years";
      $("#hwValue").textContent = f().compact(r.value);
      $("#hwInvested").textContent = f().compact(r.invested);
      RC.chart.area($("#hwChart"), { dark: true, compactAxis: false, hideX: true, height: 70, labels: r.yearly.map((x) => "Year " + x.y), series: [{ name: "Value", values: r.yearly.map((x) => x.value), color: "#ebcb7e" }, { name: "Invested", values: r.yearly.map((x) => x.invested), color: "rgba(255,255,255,.4)", fill: false, dash: "3 3", width: 1.5 }] });
    };
    let t; [amt, yrs].forEach((i) => i.addEventListener("input", () => { RC.ui.rangeFill(i); clearTimeout(t); t = setTimeout(upd, 40); }));
    upd();
  }

  /* ---------- services overview ---------- */
  function services() {
    $("#svList").innerHTML = RC.SERVICES.map((s) => `<li class="sv-item reveal"><a href="services.html#${s.id}">
      <span class="sv-icon"><svg class="ic"><use href="#i-${s.icon}"/></svg></span>
      <span><h3>${s.name}</h3><p>${s.summary}</p></span>
      <span class="sv-go" aria-hidden="true"><svg class="ic"><use href="#i-chev"/></svg></span></a></li>`).join("");
  }

  /* ---------- store ---------- */
  function store() {
    const prods = RC.db.products();
    $("#storeFilters").innerHTML = RC.CATEGORIES.map((c, i) => `<button class="chip" role="tab" aria-selected="${i === 0}" data-cat="${c.id}">${c.label}</button>`).join("");
    $("#storeGrid").innerHTML = prods.map((p) => `
      <article class="product reveal" data-cat="${p.cat}" aria-labelledby="pt-${p.id}">
        <div class="p-preview">
          ${p.badge ? `<span class="p-badge">${esc(p.badge)}</span>` : ""}
          <a class="p-demo" href="app.html?demo=${p.id}"><svg class="ic"><use href="#i-play"/></svg>Free demo</a>
          ${RC.previewSVG(p.preview, p.name)}
        </div>
        <div class="p-body">
          <h3 id="pt-${p.id}">${esc(p.name)}</h3>
          <p>${esc(p.short)}</p>
          <ul class="p-feats">${p.features.slice(0, 3).map((x) => `<li><svg class="ic"><use href="#i-check"/></svg>${esc(x)}</li>`).join("")}</ul>
          <div class="p-foot">
            <div class="price"><strong class="num">${f().inr(p.price)}${p.mrp > p.price ? `<s>${f().inr(p.mrp)}</s>` : ""}</strong><span>1 year access · GST included</span></div>
            <div class="p-actions">
              <button class="btn btn-ghost btn-sm" data-explore="${p.id}">Explore</button>
              <a class="btn btn-maroon btn-sm" href="app.html?buy=product:${p.id}">Buy now</a>
            </div>
          </div>
        </div>
      </article>`).join("");
    $("#storeFilters").addEventListener("click", (e) => {
      const b = e.target.closest("[data-cat]"); if (!b) return;
      document.querySelectorAll("#storeFilters .chip").forEach((c) => c.setAttribute("aria-selected", c === b));
      document.querySelectorAll("#storeGrid .product").forEach((card) => { card.hidden = !(b.dataset.cat === "all" || card.dataset.cat === b.dataset.cat); card.classList.add("in"); });
    });
    $("#storeGrid").addEventListener("click", (e) => { const b = e.target.closest("[data-explore]"); if (b) openProduct(b.dataset.explore); });
  }
  function openProduct(id) {
    const p = RC.db.product(id); if (!p) return;
    const inPlans = RC.PLANS.filter((pl) => pl.tools.includes(p.id) && pl.monthly > 0).map((pl) => pl.name);
    $("#pmBody").innerHTML = `
      <div class="pm-hero">${RC.previewSVG(p.preview, p.name)}</div>
      <div class="modal-body">
        <h2 class="h3" id="pmTitle">${esc(p.name)}</h2>
        <p class="lede" style="margin:.6rem 0 1.6rem">${esc(p.short)}</p>
        <div class="pm-grid">
          <div>
            <h3>What you get</h3>
            <ul class="ticks">${p.features.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
            <h3 style="margin-top:1.4rem">Why it helps</h3>
            <p>${esc(p.benefits)} Works on phone and computer, with your data saved securely in your account.</p>
          </div>
          <div class="pm-buy">
            <div class="price"><strong class="num">${f().inr(p.price)}${p.mrp > p.price ? `<s>${f().inr(p.mrp)}</s>` : ""}</strong><span>One year of access, GST included</span></div>
            <a class="btn btn-maroon btn-block" href="app.html?buy=product:${p.id}"><svg><use href="#i-cart"/></svg>Buy now</a>
            <a class="btn btn-ghost btn-block" href="app.html?demo=${p.id}"><svg><use href="#i-play"/></svg>Try the free demo</a>
            ${inPlans.length ? `<p class="small muted">Also included in ${inPlans.join(", ")} membership.</p>` : ""}
          </div>
        </div>
      </div>`;
    RC.ui.openModal("productModal");
  }

  /* ---------- dashboard mock (real charts) ---------- */
  function mock() {
    const months = [], inc = [], exp = [];
    const now = new Date();
    for (let k = 5; k >= 0; k--) { const d = new Date(now.getFullYear(), now.getMonth() - k, 1); months.push(d.toLocaleDateString("en-IN", { month: "short" })); }
    [173000, 178000, 175000, 186000, 180000, 189000].forEach((v) => inc.push(v));
    [112000, 118000, 109000, 121000, 114000, 120600].forEach((v) => exp.push(v));
    RC.chart.area($("#mockArea"), { height: 130, labels: months, series: [{ name: "Income", values: inc, color: "#c8a04b" }, { name: "Expenses", values: exp, color: "#7b1a2c" }] });
    RC.chart.donut($("#mockDonut"), { size: 110, thickness: 14, items: [{ label: "Rent", value: 22000, color: "#7b1a2c" }, { label: "Groceries", value: 9200, color: "#c8a04b" }, { label: "Investments", value: 30000, color: "#2f7d5b" }, { label: "Other", value: 26000, color: "#d08c9a" }], center: { value: "₹87K", label: "spent" } });
  }

  /* ---------- plans ---------- */
  function plans() {
    let cycle = "annual";
    const draw = () => {
      $("#planGrid").innerHTML = RC.PLANS.map((p) => {
        const price = cycle === "annual" ? p.annual : p.monthly;
        const per = p.monthly === 0 ? "Free forever" : cycle === "annual" ? `Works out to ${f().inr(p.annual / 12)} a month` : "Billed monthly, cancel any time";
        const href = p.monthly === 0 ? "app.html?signup=1" : `app.html?buy=plan:${p.id}:${cycle}`;
        return `<article class="plan ${p.featured ? "featured" : ""}">
          ${p.featured ? `<span class="plan-flag">Most chosen</span>` : ""}
          <h3>${p.name}</h3><p class="blurb">${p.blurb}</p>
          <div><div class="amt"><strong class="num">${f().inr(price)}</strong><span>${p.monthly === 0 ? "" : cycle === "annual" ? "/ year" : "/ month"}</span></div><div class="per">${per}</div></div>
          <ul>${p.perks.map((x) => `<li><svg class="ic"><use href="#i-check"/></svg>${x}</li>`).join("")}</ul>
          <a class="btn ${p.featured ? "btn-gold" : p.monthly === 0 ? "btn-ghost" : "btn-maroon"} btn-block" href="${href}">${p.monthly === 0 ? "Create free account" : "Choose " + p.name}</a>
        </article>`;
      }).join("");
    };
    document.querySelectorAll("[data-cycle]").forEach((b) => b.addEventListener("click", () => {
      cycle = b.dataset.cycle; document.querySelectorAll("[data-cycle]").forEach((x) => x.setAttribute("aria-pressed", x === b)); draw();
    }));
    draw();
  }

  /* ---------- testimonials ---------- */
  function testimonials() {
    const tr = $("#testiTrack");
    tr.innerHTML = RC.TESTIMONIALS.map((t) => `<figure class="quote">
      <div class="stars" aria-label="5 out of 5">${'<svg class="ic"><use href="#i-star"/></svg>'.repeat(5)}</div>
      <blockquote>${esc(t.text)}</blockquote>
      <footer><span class="av" aria-hidden="true">${esc(t.name[0])}</span><div><strong>${esc(t.name)}</strong><span>${esc(t.city)}</span></div><span class="tag">${esc(t.tag)}</span></footer></figure>`).join("");
    document.querySelectorAll("[data-testi]").forEach((b) => b.addEventListener("click", () => {
      const w = tr.querySelector(".quote").getBoundingClientRect().width + 19;
      tr.scrollBy({ left: w * +b.dataset.testi, behavior: "smooth" });
    }));
  }

  /* ---------- blog ---------- */
  function blogs() {
    const posts = (RC.db.load().blogs || []).filter((b) => b.published).slice(0, 3);
    $("#blogGrid").innerHTML = posts.map((b, i) => `<button class="post reveal" data-post="${b.id}">
      <div class="post-art">${RC.guillocheArt(i + 1)}<span class="tag">${esc(b.cat)}</span></div>
      <div class="post-body"><span class="post-meta">${f().date(b.date)} · ${b.mins} min read</span><h3>${esc(b.title)}</h3><p>${esc(b.excerpt)}</p></div></button>`).join("") || `<p class="muted">New articles are on the way.</p>`;
    $("#blogGrid").addEventListener("click", (e) => {
      const b = e.target.closest("[data-post]"); if (!b) return;
      const p = RC.db.load().blogs.find((x) => x.id === b.dataset.post);
      $("#bmBody").innerHTML = `<span class="tag">${esc(p.cat)}</span><h2 id="bmTitle">${esc(p.title)}</h2><p class="post-meta">${f().date(p.date)} · ${p.mins} min read</p><br>${String(p.body).split(/\n\n+/).map((x) => `<p>${esc(x)}</p>`).join("")}
        <p class="small muted">This article is for general education and is not personalised advice.</p><a class="btn btn-maroon" href="#contact" data-close>Talk to an advisor</a>`;
      RC.ui.openModal("blogModal");
    });
  }

  /* ---------- FAQ ---------- */
  function faq() {
    $("#faqList").innerHTML = RC.FAQ.map((q, i) => `<details ${i === 0 ? "open" : ""}><summary>${esc(q.q)}</summary><p>${esc(q.a)}</p></details>`).join("");
  }

  /* ---------- booking ---------- */
  function booking() {
    const sel = $("#bkService");
    sel.innerHTML = `<option value="">Choose a service</option>` + RC.SERVICES.map((s) => `<option>${s.name}</option>`).join("") + `<option>Digital tools or membership</option><option>Something else</option>`;
    const d = $("#bkDate"); const tm = new Date(); tm.setDate(tm.getDate() + 1); d.min = tm.toISOString().slice(0, 10);
    const slots = ["10:00", "11:30", "13:00", "15:00", "16:30", "18:00"]; let chosen = "";
    $("#bkSlots").innerHTML = slots.map((s) => `<button type="button" class="chip" role="radio" aria-checked="false" aria-pressed="false" data-slot="${s}">${s}</button>`).join("");
    $("#bkSlots").addEventListener("click", (e) => {
      const b = e.target.closest("[data-slot]"); if (!b) return; chosen = b.dataset.slot;
      $("#bkSlots").querySelectorAll(".chip").forEach((c) => { const on = c === b; c.setAttribute("aria-pressed", on); c.setAttribute("aria-checked", on); });
    });
    // any "Book consultation" button pre-selects nothing but focuses the form
    document.addEventListener("click", (e) => { const b = e.target.closest("[data-book]"); if (b && !b.closest("form")) setTimeout(() => $("#bkName").focus({ preventScroll: true }), 600); });
    $("#bookingForm").addEventListener("submit", (e) => {
      e.preventDefault(); const fm = e.target;
      if (!RC.ui.validate(fm)) return;
      const v = Object.fromEntries(new FormData(fm));
      RC.db.addEnquiry({ name: v.name, phone: v.phone, email: v.email, service: v.service, message: v.message, slot: `${f().date(v.date)} ${chosen || "any time"}`, source: "Consultation booking" });
      $("#dmText").textContent = `Thanks, ${v.name.split(" ")[0]}. We have your request for ${f().date(v.date, { weekday: "long", day: "numeric", month: "long" })}${chosen ? " at " + chosen : ""}. We will call ${v.phone} to confirm within one working day.`;
      fm.reset(); chosen = ""; $("#bkSlots").querySelectorAll(".chip").forEach((c) => { c.setAttribute("aria-pressed", false); c.setAttribute("aria-checked", false); });
      RC.ui.openModal("doneModal");
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    hero(); services(); store(); mock(); plans(); testimonials(); blogs(); faq(); booking();
    RC.mountCalculators($("#calcTabs"), $("#calcPanel"));
    RC.guilloche($("#aboutGuilloche"), { bands: [{ R: 470, A: 20, k: 30, n: 5, w: 0.6 }, { R: 380, A: 26, k: 22, n: 4, w: 0.6 }, { R: 300, A: 14, k: 40, n: 3, w: 0.5 }] });
    if (location.hash.startsWith("#calculators")) setTimeout(() => $("#calculators").scrollIntoView(), 100);
  });
})();
