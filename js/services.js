/* RC Capital — services page: one section per service, each with its own enquiry / booking form */
(function () {
  const esc = (s) => RC.util.esc(s);
  document.addEventListener("DOMContentLoaded", () => {
    const nav = document.getElementById("svcNav"), list = document.getElementById("svcList");
    nav.innerHTML = RC.SERVICES.map((s) => `<a href="#${s.id}" data-id="${s.id}">${s.name}</a>`).join("");
    const tm = new Date(); tm.setDate(tm.getDate() + 1); const minDate = tm.toISOString().slice(0, 10);
    list.innerHTML = RC.SERVICES.map((s) => `
      <section class="svc" id="${s.id}" aria-labelledby="h-${s.id}">
        <div class="wrap svc-grid">
          <div class="svc-copy">
            <div class="svc-head"><span class="sv-icon"><svg class="ic"><use href="#i-${s.icon}"/></svg></span><h2 class="h2" id="h-${s.id}">${s.name}</h2></div>
            <p class="lede">${esc(s.summary)}</p>
            <p>${esc(s.body)}</p>
            <ul class="ticks">${s.points.map((p) => `<li>${esc(p)}</li>`).join("")}</ul>
            ${s.id === "mf" ? `<p class="small muted">Mutual fund investments are subject to market risks; read all scheme-related documents carefully.</p>` : ""}
            ${s.id === "insurance" ? `<p class="small muted">Insurance is the subject matter of solicitation. Read policy terms and exclusions before buying.</p>` : ""}
            ${s.id === "loans" ? `<p class="small muted">All loans are subject to the lender's credit assessment, documentation and terms.</p>` : ""}
          </div>
          <form class="svc-form" novalidate data-service="${esc(s.name)}">
            <h3>Ask about ${esc(s.name.toLowerCase())}</h3>
            <div class="field"><label for="n-${s.id}">Full name</label><input class="input" id="n-${s.id}" name="name" required autocomplete="name"><span class="field-error"></span></div>
            <div class="form-grid">
              <div class="field"><label for="p-${s.id}">Mobile</label><input class="input" id="p-${s.id}" name="phone" required data-phone inputmode="tel" autocomplete="tel"><span class="field-error"></span></div>
              <div class="field"><label for="e-${s.id}">Email</label><input class="input" id="e-${s.id}" name="email" type="email" autocomplete="email"><span class="field-error"></span></div>
            </div>
            <div class="field"><label for="m-${s.id}">What would you like help with?</label><textarea class="textarea" id="m-${s.id}" name="message" rows="3" required></textarea><span class="field-error"></span></div>
            <div class="field"><label for="d-${s.id}">Consultation date <span class="muted">(only if booking a call)</span></label><input class="input" id="d-${s.id}" name="date" type="date" min="${minDate}"></div>
            <label class="check"><input type="checkbox" name="consent" required><span>I agree to be contacted about this enquiry. <a class="link" href="legal.html#privacy">Privacy policy</a></span></label>
            <div class="row-btns">
              <button class="btn btn-maroon" type="submit" name="intent" value="enquiry">Send enquiry</button>
              <button class="btn btn-gold" type="submit" name="intent" value="booking"><svg><use href="#i-calendar"/></svg>Book a call</button>
            </div>
          </form>
        </div>
      </section>`).join("");

    list.addEventListener("submit", (e) => {
      e.preventDefault();
      const f = e.target; const intent = e.submitter ? e.submitter.value : "enquiry";
      const date = f.querySelector('[name="date"]');
      date.required = intent === "booking";
      if (!RC.ui.validate(f)) return;
      const v = Object.fromEntries(new FormData(f));
      RC.db.addEnquiry({ name: v.name, phone: v.phone, email: v.email, service: f.dataset.service, message: v.message, slot: intent === "booking" ? RC.fmt.date(v.date) : "", source: intent === "booking" ? "Consultation booking" : "Services page" });
      document.getElementById("dmTitle").textContent = intent === "booking" ? "Consultation requested" : "Enquiry sent";
      document.getElementById("dmText").textContent = intent === "booking"
        ? `Thanks, ${v.name.split(" ")[0]}. We will call ${v.phone} to confirm a time on ${RC.fmt.date(v.date)}.`
        : `Thanks, ${v.name.split(" ")[0]}. An advisor for ${f.dataset.service.toLowerCase()} will reply within one working day.`;
      f.reset(); RC.ui.openModal("doneModal");
    });

    // highlight the section in view
    if ("IntersectionObserver" in window) {
      const io = new IntersectionObserver((ents) => ents.forEach((en) => {
        if (en.isIntersecting) nav.querySelectorAll("a").forEach((a) => a.classList.toggle("on", a.dataset.id === en.target.id));
      }), { rootMargin: "-45% 0px -50% 0px" });
      list.querySelectorAll(".svc").forEach((s) => io.observe(s));
    }
    if (location.hash) { const t = document.querySelector(location.hash); if (t) setTimeout(() => window.scrollTo({ top: t.getBoundingClientRect().top + window.scrollY - 130, behavior: "instant" }), 150); }
  });
})();
