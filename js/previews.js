/* Product dashboard previews — small, crisp SVG screens drawn in brand colours (no stock images needed) */
(function () {
  const M = "#7b1a2c", G = "#c8a04b", GL = "#ebcb7e", S = "#f2eee9", L = "#e3dad2", T = "#26171b", MU = "#a8999c", OK = "#2f7d5b";
  const txt = (x, y, s, size = 9, fill = T, w = 600, anchor = "start") => `<text x="${x}" y="${y}" font-size="${size}" font-weight="${w}" fill="${fill}" text-anchor="${anchor}" font-family="Albert Sans, sans-serif">${s}</text>`;
  const bar = (x, y, w, h, fill, r = 3) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"/>`;
  const kpi = (x, label, val, accent) => bar(x, 34, 92, 40, S, 6) + txt(x + 8, 49, label, 7, MU, 500) + txt(x + 8, 65, val, 11, accent || T, 700);
  function curve(pts) { return pts.map((p, i) => (i ? "L" : "M") + p[0] + "," + p[1]).join(""); }
  function wave(x0, x1, yBase, amp, n, seed) {
    const pts = []; for (let i = 0; i <= n; i++) { const x = x0 + ((x1 - x0) * i) / n; const y = yBase - (i / n) * amp - Math.sin(i * 1.3 + seed) * 6; pts.push([x.toFixed(1), y.toFixed(1)]); } return pts;
  }
  function ringSVG(cx, cy, r, frac, color) {
    const C = 2 * Math.PI * r;
    return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${S}" stroke-width="7"/><circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${color}" stroke-width="7" stroke-linecap="round" stroke-dasharray="${(frac * C).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 ${cx} ${cy})"/>` + txt(cx, cy + 4, Math.round(frac * 100) + "%", 10, T, 700, "middle");
  }
  const body = {
    overview() {
      const pts = wave(18, 302, 180, 60, 10, 1);
      return kpi(16, "Net worth", "₹17.2 L") + kpi(114, "Saved", "₹68,400", OK) + kpi(212, "Savings rate", "39%", M) +
        `<path d="${curve(pts)}L302,190L18,190Z" fill="${G}" opacity=".18"/><path d="${curve(pts)}" fill="none" stroke="${M}" stroke-width="2.2"/>`;
    },
    bars() {
      const rows = [["Rent", 1, M], ["Groceries", 0.82, G], ["Transport", 0.64, G], ["Dining out", 0.95, "#b3261e"], ["Shopping", 0.48, G]];
      return txt(16, 46, "March budget", 11, T, 700) + txt(304, 46, "₹52,400 left", 8, OK, 600, "end") +
        rows.map(([n, f, c], i) => txt(16, 70 + i * 24, n, 8, T, 500) + bar(90, 63 + i * 24, 214, 8, S, 4) + bar(90, 63 + i * 24, 214 * f, 8, c, 4)).join("");
    },
    list() {
      const rows = [["Salary", "+₹95,000", OK], ["Groceries", "−₹2,340", T], ["Electricity", "−₹1,860", T], ["Freelance", "+₹12,000", OK], ["Fuel", "−₹1,500", T]];
      return bar(16, 32, 200, 18, S, 9) + txt(28, 44, "Search entries…", 8, MU, 500) + bar(222, 32, 82, 18, M, 9) + txt(263, 44, "+ Add entry", 8, "#fff", 700, "middle") +
        rows.map(([n, a, c], i) => `<circle cx="26" cy="${68 + i * 25}" r="7" fill="${i % 2 ? S : "#f6ecd3"}"/>` + txt(40, 71 + i * 25, n, 8.5, T, 600) + txt(304, 71 + i * 25, a, 8.5, c, 700, "end") + `<line x1="16" x2="304" y1="${80 + i * 25}" y2="${80 + i * 25}" stroke="${L}"/>`).join("");
    },
    couple() {
      return `<circle cx="40" cy="52" r="15" fill="${M}"/>` + txt(40, 56, "A", 12, "#fff", 700, "middle") + `<circle cx="64" cy="52" r="15" fill="${G}"/>` + txt(64, 56, "I", 12, T, 700, "middle") +
        txt(90, 49, "Our household", 10, T, 700) + txt(90, 61, "2 members · shared", 7.5, MU, 500) +
        txt(16, 92, "Home down payment", 8.5, T, 600) + bar(16, 98, 288, 10, S, 5) + bar(16, 98, 110, 10, M, 5) + bar(126, 98, 62, 10, G, 0) +
        txt(16, 130, "Who paid this month", 8.5, T, 600) + bar(16, 138, 140, 46, S, 6) + bar(164, 138, 140, 46, S, 6) +
        txt(26, 156, "Aarav", 7.5, MU, 500) + txt(26, 174, "₹38,200", 11, M, 700) + txt(174, 156, "Isha", 7.5, MU, 500) + txt(174, 174, "₹31,650", 11, "#9a7428", 700);
    },
    donut() {
      const segs = [[0.25, M], [0.21, G], [0.19, "#9a7428"], [0.12, "#d08c9a"], [0.23, L]]; let off = 0; const r = 46, C = 2 * Math.PI * r;
      const arcs = segs.map(([f, c]) => { const s = `<circle cx="84" cy="112" r="${r}" fill="none" stroke="${c}" stroke-width="16" stroke-dasharray="${(f * C - 1.5).toFixed(1)} ${C}" stroke-dashoffset="${-off}" transform="rotate(-90 84 112)"/>`; off += f * C; return s; }).join("");
      const lg = [["Venue", "₹4.5 L"], ["Catering", "₹3.8 L"], ["Jewellery", "₹3.5 L"], ["Attire", "₹2.2 L"]].map(([n, v], i) => bar(160, 70 + i * 22, 8, 8, segs[i][1], 2) + txt(174, 78 + i * 22, n, 8.5, T, 500) + txt(304, 78 + i * 22, v, 8.5, T, 700, "end")).join("");
      return txt(16, 46, "Wedding budget ₹18 L", 11, T, 700) + arcs + txt(84, 110, "₹4.1 L", 10, T, 700, "middle") + txt(84, 122, "paid", 7, MU, 500, "middle") + lg;
    },
    home() {
      return `<path d="M30 92 L60 64 L90 92 V124 H30Z" fill="${S}" stroke="${M}" stroke-width="2"/><rect x="52" y="102" width="16" height="22" fill="${G}"/>` +
        txt(110, 72, "Down payment ₹17 L", 10, T, 700) + txt(110, 86, "Target in 3 years", 7.5, MU, 500) + bar(110, 96, 194, 10, S, 5) + bar(110, 96, 74, 10, G, 5) + txt(110, 122, "38% saved", 8, OK, 700) +
        bar(16, 142, 140, 44, "#f6ecd3", 6) + txt(26, 160, "Save each month", 7.5, MU, 500) + txt(26, 177, "₹31,200", 12, M, 700) +
        bar(164, 142, 140, 44, S, 6) + txt(174, 160, "Loan EMI later", 7.5, MU, 500) + txt(174, 177, "₹59,010", 12, T, 700);
    },
    line() {
      const a = wave(18, 302, 176, 90, 12, 0.3), b = wave(18, 302, 176, 52, 12, 2);
      return txt(16, 46, "Portfolio ₹17.26 L", 11, T, 700) + txt(304, 46, "+19.4%", 9, OK, 700, "end") +
        `<path d="${curve(a)}L302,186L18,186Z" fill="${M}" opacity=".1"/><path d="${curve(a)}" fill="none" stroke="${M}" stroke-width="2.2"/><path d="${curve(b)}" fill="none" stroke="${G}" stroke-width="2" stroke-dasharray="4 3"/>` +
        bar(16, 56, 52, 14, "#f6ecd3", 7) + txt(42, 66, "Equity 60%", 6.5, "#9a7428", 700, "middle") + bar(72, 56, 46, 14, S, 7) + txt(95, 66, "Debt 28%", 6.5, T, 700, "middle") + bar(122, 56, 44, 14, S, 7) + txt(144, 66, "Gold 7%", 6.5, T, 700, "middle");
    },
    area() {
      const pts = []; for (let i = 0; i <= 14; i++) pts.push([(18 + i * 20.3).toFixed(1), (184 - Math.pow(i / 14, 2.1) * 118).toFixed(1)]);
      return txt(16, 46, "Corpus at 58", 8, MU, 500) + txt(16, 62, "₹4.86 Cr", 14, M, 700) + txt(304, 46, "Gap", 8, MU, 500, "end") + txt(304, 62, "₹38 L", 12, "#b3261e", 700, "end") +
        `<path d="${curve(pts)}L302,188L18,188Z" fill="${G}" opacity=".25"/><path d="${curve(pts)}" fill="none" stroke="${G}" stroke-width="2.4"/><line x1="18" x2="302" y1="84" y2="84" stroke="${M}" stroke-dasharray="4 3"/>` + txt(300, 80, "target", 7, M, 600, "end");
    },
    rings() {
      return txt(16, 46, "4 goals · 3 on track", 11, T, 700) + ringSVG(60, 110, 28, 0.73, M) + ringSVG(160, 110, 28, 0.65, G) + ringSVG(260, 110, 28, 0.23, "#9a7428") +
        txt(60, 162, "Emergency", 8, T, 600, "middle") + txt(160, 162, "Goa trip", 8, T, 600, "middle") + txt(260, 162, "New car", 8, T, 600, "middle") +
        txt(60, 174, "₹3.6 L / ₹5 L", 7, MU, 500, "middle") + txt(160, 174, "₹52K / ₹80K", 7, MU, 500, "middle") + txt(260, 174, "₹2.1 L / ₹9 L", 7, MU, 500, "middle");
    },
  };
  RC.previewSVG = function (type, title) {
    const b = (body[type] || body.overview)();
    return `<svg class="pv" viewBox="0 0 320 200" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${title ? title + " preview" : "Dashboard preview"}" preserveAspectRatio="xMidYMid slice">
      <rect width="320" height="200" fill="#fff"/><rect width="320" height="22" fill="${S}"/>
      <circle cx="12" cy="11" r="3" fill="${L}"/><circle cx="22" cy="11" r="3" fill="${L}"/><circle cx="32" cy="11" r="3" fill="${L}"/>
      <rect x="120" y="6" width="80" height="10" rx="5" fill="#fff"/>${b}</svg>`;
  };
  RC.guillocheArt = function (seed) {
    // tiny guilloché for blog cards
    let d = ""; const c = 160, k = 8 + (seed % 5) * 2;
    for (let j = 0; j < 4; j++) { let p = ""; for (let s = 0; s <= 360; s++) { const t = (s / 360) * Math.PI * 2; const r = 70 + j * 18 + 12 * Math.sin(k * t + j); p += (s ? "L" : "M") + (c + r * Math.cos(t)).toFixed(1) + " " + (c + r * Math.sin(t)).toFixed(1); } d += `<path d="${p}Z" stroke-width="1"/>`; }
    return `<svg viewBox="0 0 320 320" aria-hidden="true">${d}</svg>`;
  };
})();
