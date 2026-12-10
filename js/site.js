/* RC Capital — shared behaviour for public pages: header, nav, guilloché, footer, WhatsApp, reveal */
(function () {
  const C = RC.CONFIG;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- guilloché engraving generator ---------- */
  // bands of rose curves r(θ) = R + A·sin(kθ + φ), several phase-shifted copies woven together
  RC.guilloche = function (svg, opts = {}) {
    if (!svg) return;
    const S = opts.size || 1000, c = S / 2;
    svg.setAttribute("viewBox", `0 0 ${S} ${S}`);
    const bands = opts.bands || [
      { R: 430, A: 26, k: 36, n: 6, w: 0.7 },
      { R: 350, A: 34, k: 24, n: 5, w: 0.8 },
      { R: 262, A: 22, k: 30, n: 4, w: 0.7 },
      { R: 180, A: 30, k: 16, n: 5, w: 0.8 },
      { R: 96, A: 22, k: 12, n: 4, w: 0.7 },
    ];
    let html = "";
    bands.forEach((b) => {
      for (let i = 0; i < b.n; i++) {
        const ph = (i * 2 * Math.PI) / (b.k * b.n);
        let d = "";
        const steps = Math.max(360, b.k * 24);
        for (let s = 0; s <= steps; s++) {
          const t = (s / steps) * Math.PI * 2;
          const r = b.R + b.A * Math.sin(b.k * t + ph * b.k) + (b.A2 || 0) * Math.sin((b.k2 || 3) * t);
          d += (s ? "L" : "M") + (c + r * Math.cos(t)).toFixed(1) + " " + (c + r * Math.sin(t)).toFixed(1);
        }
        html += `<path d="${d}Z" stroke-width="${b.w}" pathLength="1"/>`;
      }
    });
    svg.innerHTML = html;
    if (opts.draw && !reduce) {
      svg.querySelectorAll("path").forEach((p, i) => {
        p.style.strokeDasharray = "1"; p.style.strokeDashoffset = "1";
        p.style.transition = `stroke-dashoffset ${2.4 + (i % 6) * 0.25}s cubic-bezier(.4,.1,.2,1) ${0.1 + i * 0.035}s`;
      });
      requestAnimationFrame(() => requestAnimationFrame(() => svg.querySelectorAll("path").forEach((p) => (p.style.strokeDashoffset = "0"))));
    }
  };

  /* ---------- header ---------- */
  function header() {
    const h = document.querySelector("[data-header]"); if (!h) return;
    const onScroll = () => h.classList.toggle("solid", window.scrollY > 40);
    onScroll(); window.addEventListener("scroll", onScroll, { passive: true });
    const tog = h.querySelector(".nav-toggle"), nav = document.getElementById("mainNav");
    if (tog && nav) {
      const set = (open) => { tog.setAttribute("aria-expanded", open); nav.classList.toggle("open", open); document.body.style.overflow = open ? "hidden" : ""; tog.setAttribute("aria-label", open ? "Close menu" : "Open menu"); };
      tog.addEventListener("click", () => set(tog.getAttribute("aria-expanded") !== "true"));
      nav.addEventListener("click", (e) => { if (e.target.closest("a")) set(false); });
      window.addEventListener("resize", () => { if (window.innerWidth > 1080) set(false); });
    }
    // logged-in customers see their dashboard link
    const u = RC.db.currentUser();
    document.querySelectorAll("[data-account-link]").forEach((a) => { if (u) { a.querySelector("span").textContent = "My dashboard"; a.href = "app.html"; } });
  }

  /* ---------- config placeholders ---------- */
  function fillConfig() {
    document.querySelectorAll("[data-cfg]").forEach((el) => { const v = C[el.dataset.cfg]; if (v) el.textContent = v; });
    document.querySelectorAll("[data-cfg-tel]").forEach((a) => { a.textContent = C.phone; a.href = "tel:" + C.phone.replace(/\s/g, ""); });
    document.querySelectorAll("[data-cfg-mail]").forEach((a) => { a.textContent = C.email; a.href = "mailto:" + C.email; });
    const wa = "https://wa.me/" + C.whatsapp + "?text=" + encodeURIComponent("Hello RC Capital, I would like to know more about your services.");
    document.querySelectorAll("[data-wa]").forEach((a) => { a.href = wa; a.target = "_blank"; a.rel = "noopener"; });
  }

  /* ---------- footer ---------- */
  function footer() {
    const f = document.getElementById("footer"); if (!f) return;
    const y = new Date().getFullYear();
    f.innerHTML = `
    <div class="wrap">
      <div class="ft-top">
        <div class="ft-about">
          <a class="brand" href="index.html"><img src="assets/logo-coin-sm.webp" width="44" height="44" alt=""><span class="brand-name">RC Capital<small>Build. Protect. Grow.</small></span></a>
          <p>Financial services and online money-management tools for individuals, couples and small businesses across India.</p>
          <form class="ft-news" id="newsForm" novalidate><label class="sr-only" for="newsEmail">Email for newsletter</label><input id="newsEmail" type="email" placeholder="Your email for monthly tips" required><button class="btn btn-gold btn-sm" type="submit">Subscribe</button></form>
        </div>
        <div class="ft-col"><h4>Services</h4><ul>${RC.SERVICES.map((s) => `<li><a href="services.html#${s.id}">${s.name}</a></li>`).join("")}</ul></div>
        <div class="ft-col"><h4>Digital tools</h4><ul>
          <li><a href="index.html#tools">All tools</a></li><li><a href="index.html#plans">Membership plans</a></li><li><a href="index.html#couples">Couple's dashboard</a></li>
          <li><a href="index.html#calculators">Free calculators</a></li><li><a href="app.html">Customer login</a></li><li><a href="app.html?demo=1">Live demo</a></li></ul></div>
        <div class="ft-col"><h4>Company</h4><ul>
          <li><a href="index.html#about">About us</a></li><li><a href="index.html#resources">Resources & blog</a></li><li><a href="index.html#faq">FAQs</a></li><li><a href="index.html#contact">Contact us</a></li>
          <li><a href="legal.html#privacy">Privacy policy</a></li><li><a href="legal.html#terms">Terms & conditions</a></li><li><a href="legal.html#risk">Risk disclosures</a></li></ul></div>
      </div>
      <div class="ft-disc">
        <p><strong>Mutual fund investments are subject to market risks; read all scheme-related documents carefully.</strong> Past performance is not indicative of future returns. RC Capital is an AMFI-registered mutual fund distributor (${C.arn}) and does not provide investment advice as a SEBI-registered investment adviser unless separately stated. Insurance is the subject matter of solicitation; ${C.irdai}. Loans are subject to the lender's credit approval and terms.</p>
        <p>Calculators and tools on this website are for illustration and personal planning only. Results are based on the assumptions you enter and are not a guarantee or an offer. Read our full <a href="legal.html#risk" style="color:var(--gold-hi)">risk and regulatory disclosures</a>.</p>
      </div>
      <div class="ft-bottom">
        <span>© ${y} RC Capital. All rights reserved.</span>
        <nav aria-label="Legal"><a href="legal.html#privacy">Privacy</a><a href="legal.html#terms">Terms</a><a href="legal.html#refund">Refunds</a><a href="legal.html#risk">Disclosures</a><a href="legal.html#grievance">Grievance redressal</a><a href="admin.html">Admin</a></nav>
      </div>
    </div>`;
    document.getElementById("newsForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const i = document.getElementById("newsEmail");
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(i.value.trim())) { RC.ui.toast("Enter a valid email address to subscribe.", true); i.focus(); return; }
      RC.db.addEnquiry({ name: "Newsletter subscriber", email: i.value.trim(), phone: "", service: "Newsletter", message: "", source: "Footer newsletter", status: "closed" });
      i.value = ""; RC.ui.toast("Subscribed. Look out for our next monthly email.");
    });
  }

  /* ---------- scroll reveal (subtle, once) ---------- */
  function reveal() {
    const els = document.querySelectorAll(".reveal");
    if (!("IntersectionObserver" in window) || reduce) { els.forEach((e) => e.classList.add("in")); return; }
    const io = new IntersectionObserver((ents) => ents.forEach((en) => { if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); } }), { rootMargin: "0px 0px -8% 0px" });
    els.forEach((e) => io.observe(e));
  }
  RC.reveal = reveal;

  document.addEventListener("DOMContentLoaded", () => {
    header(); footer(); fillConfig();
    document.querySelectorAll(".guilloche.faint, .page-hero .guilloche").forEach((s) => RC.guilloche(s));
    requestAnimationFrame(() => document.body.classList.add("loaded"));
    setTimeout(reveal, 50);
  });
})();
