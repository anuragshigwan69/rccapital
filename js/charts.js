/* RC Capital — dependency-free SVG charts (area/line, bars, donut, ring) with tooltips + draw-in motion */
(function () {
  const NS = "http://www.w3.org/2000/svg";
  const PALETTE = ["#7b1a2c", "#c8a04b", "#2f7d5b", "#3d5a80", "#b5651d", "#8e6c8a", "#5f7470", "#d08c9a", "#9a7428"];
  const reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

  let tip;
  function showTip(html, x, y) {
    if (!tip) { tip = document.createElement("div"); tip.className = "chart-tip"; document.body.appendChild(tip); }
    tip.innerHTML = html; tip.classList.add("show");
    const r = tip.getBoundingClientRect();
    tip.style.left = Math.min(window.innerWidth - r.width - 8, Math.max(8, x - r.width / 2)) + "px";
    tip.style.top = Math.max(8, y - r.height - 12) + "px";
  }
  const hideTip = () => tip && tip.classList.remove("show");

  function el(tag, attrs, parent) {
    const n = document.createElementNS(NS, tag);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  }
  function niceMax(v) {
    if (v <= 0) return 1;
    const p = Math.pow(10, Math.floor(Math.log10(v)));
    const n = v / p;
    return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p;
  }
  const observed = new WeakMap();
  function mount(host, render) {
    host.innerHTML = "";
    render();
    if (!observed.has(host) && "ResizeObserver" in window) {
      let w = host.clientWidth;
      const ro = new ResizeObserver(() => { if (Math.abs(host.clientWidth - w) > 4) { w = host.clientWidth; host.innerHTML = ""; observed.get(host).render(true); } });
      ro.observe(host);
      observed.set(host, { ro, render });
    } else if (observed.has(host)) observed.get(host).render = render;
  }

  /* -------- area / line -------- */
  function area(host, o) {
    const render = (noAnim) => {
      const W = Math.max(260, host.clientWidth || 600), H = o.height || 240;
      const pad = { t: 14, r: 12, b: o.hideX ? 6 : 28, l: o.compactAxis === false ? 0 : 54 };
      const svg = el("svg", { viewBox: `0 0 ${W} ${H}`, width: "100%", height: H, role: "img", "aria-label": o.label || "Chart" }, host);
      const all = o.series.flatMap((s) => s.values);
      const max = niceMax(Math.max(...all, 0) * 1.05);
      const n = o.labels.length;
      const x = (i) => pad.l + (n === 1 ? 0 : (i * (W - pad.l - pad.r)) / (n - 1));
      const y = (v) => pad.t + (1 - v / max) * (H - pad.t - pad.b);
      const f = o.format || RC.fmt.compact;
      // grid
      for (let g = 0; g <= 4; g++) {
        const v = (max / 4) * g, yy = y(v);
        el("line", { x1: pad.l, x2: W - pad.r, y1: yy, y2: yy, stroke: o.dark ? "rgba(255,255,255,.08)" : "#ece5de", "stroke-width": 1 }, svg);
        if (pad.l) { const t = el("text", { x: pad.l - 8, y: yy + 4, "text-anchor": "end", "font-size": 11, fill: o.dark ? "rgba(255,255,255,.55)" : "#8a7a7e" }, svg); t.textContent = f(v); }
      }
      const step = Math.ceil(n / Math.max(2, Math.floor(W / 70)));
      if (!o.hideX) o.labels.forEach((l, i) => {
        if ((i % step && i !== n - 1) || (i !== n - 1 && i % step === 0 && n - 1 - i <= step / 2 && i !== 0)) return;
        const t = el("text", { x: x(i), y: H - 8, "text-anchor": i === 0 && !pad.l ? "start" : i === n - 1 ? "end" : "middle", "font-size": 11, fill: o.dark ? "rgba(255,255,255,.55)" : "#8a7a7e" }, svg);
        t.textContent = l;
      });
      const defs = el("defs", {}, svg);
      o.series.forEach((s, si) => {
        const c = s.color || PALETTE[si];
        const gid = "g" + Math.random().toString(36).slice(2, 7);
        const lg = el("linearGradient", { id: gid, x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
        el("stop", { offset: "0%", "stop-color": c, "stop-opacity": s.fill === false ? 0 : 0.28 }, lg);
        el("stop", { offset: "100%", "stop-color": c, "stop-opacity": 0 }, lg);
        const pts = s.values.map((v, i) => [x(i), y(v)]);
        const line = pts.map((p, i) => (i ? "L" : "M") + p[0].toFixed(1) + "," + p[1].toFixed(1)).join("");
        if (s.fill !== false) el("path", { d: line + `L${x(n - 1)},${y(0)}L${x(0)},${y(0)}Z`, fill: `url(#${gid})` }, svg);
        const p = el("path", { d: line, fill: "none", stroke: c, "stroke-width": s.width || 2.25, "stroke-linejoin": "round", "stroke-linecap": "round", "stroke-dasharray": s.dash || "" }, svg);
        if (!reduce && !noAnim && !s.dash) {
          const len = p.getTotalLength();
          p.style.strokeDasharray = len; p.style.strokeDashoffset = len;
          p.getBoundingClientRect();
          p.style.transition = "stroke-dashoffset 1.1s cubic-bezier(.22,.8,.24,1)";
          requestAnimationFrame(() => (p.style.strokeDashoffset = 0));
        }
      });
      // hover
      const cursor = el("line", { y1: pad.t, y2: H - pad.b, stroke: o.dark ? "rgba(255,255,255,.3)" : "#cbbfb5", "stroke-dasharray": "3 3", opacity: 0 }, svg);
      const dots = o.series.map((s, si) => el("circle", { r: 4.5, fill: "#fff", stroke: s.color || PALETTE[si], "stroke-width": 2.5, opacity: 0 }, svg));
      const hit = el("rect", { x: pad.l, y: 0, width: W - pad.l - pad.r, height: H, fill: "transparent" }, svg);
      const move = (ev) => {
        const r = svg.getBoundingClientRect();
        const px = ((ev.clientX - r.left) / r.width) * W;
        const i = Math.max(0, Math.min(n - 1, Math.round(((px - pad.l) / (W - pad.l - pad.r)) * (n - 1))));
        cursor.setAttribute("x1", x(i)); cursor.setAttribute("x2", x(i)); cursor.setAttribute("opacity", 1);
        dots.forEach((d, si) => { d.setAttribute("cx", x(i)); d.setAttribute("cy", y(o.series[si].values[i])); d.setAttribute("opacity", 1); });
        showTip(`<strong>${o.labels[i]}</strong><br>` + o.series.map((s, si) => `<span style="color:${s.color || PALETTE[si]}">●</span> ${s.name}: ${(o.tipFormat || RC.fmt.inr)(s.values[i])}`).join("<br>"), ev.clientX, r.top + (y(Math.max(...o.series.map((s) => s.values[i]))) / H) * r.height);
      };
      hit.addEventListener("pointermove", move);
      hit.addEventListener("pointerleave", () => { hideTip(); cursor.setAttribute("opacity", 0); dots.forEach((d) => d.setAttribute("opacity", 0)); });
    };
    mount(host, render);
  }

  /* -------- bars (grouped or stacked) -------- */
  function bars(host, o) {
    const render = (noAnim) => {
      const W = Math.max(260, host.clientWidth || 600), H = o.height || 240;
      const pad = { t: 14, r: 8, b: 28, l: 54 };
      const svg = el("svg", { viewBox: `0 0 ${W} ${H}`, width: "100%", height: H, role: "img", "aria-label": o.label || "Bar chart" }, host);
      const n = o.labels.length;
      const totals = o.labels.map((_, i) => (o.stacked ? o.series.reduce((a, s) => a + (s.values[i] || 0), 0) : Math.max(...o.series.map((s) => s.values[i] || 0))));
      const max = niceMax(Math.max(...totals, 0) * 1.05);
      const y = (v) => pad.t + (1 - v / max) * (H - pad.t - pad.b);
      for (let g = 0; g <= 4; g++) {
        const v = (max / 4) * g;
        el("line", { x1: pad.l, x2: W - pad.r, y1: y(v), y2: y(v), stroke: o.dark ? "rgba(255,255,255,.08)" : "#ece5de" }, svg);
        const t = el("text", { x: pad.l - 8, y: y(v) + 4, "text-anchor": "end", "font-size": 11, fill: o.dark ? "rgba(255,255,255,.55)" : "#8a7a7e" }, svg); t.textContent = (o.format || RC.fmt.compact)(v);
      }
      const band = (W - pad.l - pad.r) / n;
      const groupW = Math.min(band * 0.64, o.stacked ? 34 : 18 * o.series.length);
      o.labels.forEach((l, i) => {
        const cx = pad.l + band * i + band / 2;
        const maxC = Math.max(3, Math.floor(band / 6.4)); const t = el("text", { x: cx, y: H - 8, "text-anchor": "middle", "font-size": 11, fill: o.dark ? "rgba(255,255,255,.55)" : "#8a7a7e" }, svg); t.textContent = l.length > maxC ? l.slice(0, maxC - 1) + "…" : l;
        let acc = 0;
        o.series.forEach((s, si) => {
          const v = s.values[i] || 0; if (!v) return;
          let bx, bw, by, bh;
          if (o.stacked) { bw = groupW; bx = cx - bw / 2; by = y(acc + v); bh = y(acc) - y(acc + v); acc += v; }
          else { bw = groupW / o.series.length - 2; bx = cx - groupW / 2 + si * (bw + 2); by = y(v); bh = y(0) - y(v); }
          const r = el("rect", { x: bx, y: by, width: Math.max(1, bw), height: Math.max(0, bh), rx: Math.min(4, bw / 3), fill: s.color || PALETTE[si] }, svg);
          if (!reduce && !noAnim) { r.style.transformOrigin = `${bx}px ${y(0)}px`; r.style.transform = "scaleY(0)"; r.style.transition = `transform .8s cubic-bezier(.22,.8,.24,1) ${i * 40}ms`; requestAnimationFrame(() => requestAnimationFrame(() => (r.style.transform = "scaleY(1)"))); }
          r.addEventListener("pointermove", (ev) => showTip(`<strong>${l}</strong><br>${s.name}: ${RC.fmt.inr(v)}`, ev.clientX, ev.clientY));
          r.addEventListener("pointerleave", hideTip);
        });
      });
    };
    mount(host, render);
  }

  /* -------- donut -------- */
  function donut(host, o) {
    const render = (noAnim) => {
      const S = o.size || 200, R = S / 2 - 6, w = o.thickness || 22;
      const svg = el("svg", { viewBox: `0 0 ${S} ${S}`, width: S, height: S, role: "img", "aria-label": o.label || "Donut chart", style: "max-width:100%;height:auto" }, host);
      const total = o.items.reduce((a, b) => a + b.value, 0) || 1;
      const C = 2 * Math.PI * (R - w / 2);
      el("circle", { cx: S / 2, cy: S / 2, r: R - w / 2, fill: "none", stroke: o.track || "#efe8e1", "stroke-width": w }, svg);
      let off = 0;
      o.items.forEach((it, i) => {
        const frac = it.value / total; if (frac <= 0) return;
        const len = Math.max(0, frac * C - (o.items.length > 1 ? 2 : 0));
        const c = el("circle", { cx: S / 2, cy: S / 2, r: R - w / 2, fill: "none", stroke: it.color || PALETTE[i], "stroke-width": w, "stroke-dasharray": `${len} ${C}`, "stroke-dashoffset": -off, transform: `rotate(-90 ${S / 2} ${S / 2})` }, svg);
        if (!reduce && !noAnim) { c.setAttribute("stroke-dasharray", `0 ${C}`); c.style.transition = `stroke-dasharray .9s cubic-bezier(.22,.8,.24,1) ${i * 70}ms`; requestAnimationFrame(() => requestAnimationFrame(() => c.setAttribute("stroke-dasharray", `${len} ${C}`))); }
        c.addEventListener("pointermove", (ev) => showTip(`<strong>${it.label}</strong><br>${RC.fmt.inr(it.value)} · ${((it.value / total) * 100).toFixed(1)}%`, ev.clientX, ev.clientY));
        c.addEventListener("pointerleave", hideTip);
        off += frac * C;
      });
      if (o.center) {
        const t1 = el("text", { x: S / 2, y: S / 2 + 2, "text-anchor": "middle", "font-size": S * 0.11, "font-weight": 700, fill: o.dark ? "#fff" : "#26171b", "font-family": "Albert Sans, sans-serif" }, svg); t1.textContent = o.center.value;
        const t2 = el("text", { x: S / 2, y: S / 2 + S * 0.1, "text-anchor": "middle", "font-size": S * 0.06, fill: o.dark ? "rgba(255,255,255,.6)" : "#76666a" }, svg); t2.textContent = o.center.label;
      }
    };
    mount(host, render);
  }

  /* -------- ring (progress) — returns markup string -------- */
  function ring(frac, size = 64, color = "#7b1a2c", track = "#efe8e1") {
    frac = Math.max(0, Math.min(1, frac || 0));
    const w = Math.max(5, size * 0.11), r = size / 2 - w / 2, C = 2 * Math.PI * r;
    return `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" aria-hidden="true" class="ring">
      <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${track}" stroke-width="${w}"/>
      <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round"
        stroke-dasharray="${(frac * C).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 ${size / 2} ${size / 2})"/>
      <text x="50%" y="54%" text-anchor="middle" dominant-baseline="middle" font-size="${size * 0.24}" font-weight="700" fill="currentColor">${Math.round(frac * 100)}%</text></svg>`;
  }

  RC.chart = { area, bars, donut, ring, PALETTE };
})();
