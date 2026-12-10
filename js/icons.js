/* Shared line-icon sprite (1.6px stroke, 24 grid). Use: <svg class="ic"><use href="#i-name"/></svg> */
(function () {
  const p = (id, d) => `<symbol id="i-${id}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${d}</symbol>`;
  const sprite = `<svg xmlns="http://www.w3.org/2000/svg" style="display:none" aria-hidden="true">
  ${p("chart", '<path d="M3 3v18h18"/><path d="M7 15l4-4 3 3 5-6"/>')}
  ${p("growth", '<path d="M4 20c4-1 6-4 7-8"/><path d="M11 12c0-4 3-7 8-8-1 5-4 8-8 8z"/><path d="M11 12c-3 0-5-2-6-5 3 0 5 2 6 5z"/>')}
  ${p("shield", '<path d="M12 3l8 3v6c0 4.5-3.4 8.2-8 9-4.6-.8-8-4.5-8-9V6l8-3z"/><path d="M9 12l2 2 4-4"/>')}
  ${p("receipt", '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3z"/><path d="M9 8h6M9 12h6M9 16h3"/>')}
  ${p("building", '<path d="M4 21V5l8-2v18"/><path d="M12 9h8v12"/><path d="M7 8h2M7 12h2M7 16h2M15 13h2M15 17h2"/><path d="M2 21h20"/>')}
  ${p("compass", '<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5 5-2z"/>')}
  ${p("check", '<path d="M5 12.5l4.5 4.5L19 7.5"/>')}
  ${p("x", '<path d="M6 6l12 12M18 6L6 18"/>')}
  ${p("plus", '<path d="M12 5v14M5 12h14"/>')}
  ${p("lock", '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>')}
  ${p("user", '<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>')}
  ${p("users", '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c1-3.5 3.6-5.5 6.5-5.5s5.5 2 6.5 5.5"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.8c1.7.8 2.9 2.6 3.5 5.2"/>')}
  ${p("calendar", '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>')}
  ${p("phone", '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/>')}
  ${p("mail", '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>')}
  ${p("pin", '<path d="M12 21s-7-6.2-7-12a7 7 0 0 1 14 0c0 5.8-7 12-7 12z"/><circle cx="12" cy="9" r="2.5"/>')}
  ${p("play", '<circle cx="12" cy="12" r="9"/><path d="M10 8.5l5.5 3.5-5.5 3.5z"/>')}
  ${p("cart", '<path d="M3 4h2l2.4 11.2a2 2 0 0 0 2 1.6h7.7a2 2 0 0 0 2-1.5L21 8H6"/><circle cx="10" cy="20" r="1.3"/><circle cx="17" cy="20" r="1.3"/>')}
  ${p("download", '<path d="M12 4v11M7 10l5 5 5-5M4 20h16"/>')}
  ${p("bell", '<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4l2-2z"/><path d="M10 20a2 2 0 0 0 4 0"/>')}
  ${p("home", '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>')}
  ${p("wallet", '<path d="M4 7a2 2 0 0 1 2-2h11v4"/><rect x="4" y="7" width="17" height="13" rx="2"/><path d="M16 13.5h2"/>')}
  ${p("list", '<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="18" r="1"/>')}
  ${p("target", '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.2"/>')}
  ${p("pie", '<path d="M12 3v9h9a9 9 0 1 1-9-9z"/><path d="M15 3.5A9 9 0 0 1 20.5 9H15z"/>')}
  ${p("heart", '<path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 7.5 3c0 5.4-7.5 10-7.5 10z"/>')}
  ${p("sun", '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>')}
  ${p("file", '<path d="M14 3H6v18h12V7z"/><path d="M14 3v4h4M9 13h6M9 17h6"/>')}
  ${p("settings", '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>')}
  ${p("logout", '<path d="M15 4h4v16h-4"/><path d="M10 8l-4 4 4 4M6 12h10"/>')}
  ${p("menu", '<path d="M4 7h16M4 12h16M4 17h16"/>')}
  ${p("chev", '<path d="M9 6l6 6-6 6"/>')}
  ${p("chev-l", '<path d="M15 6l-6 6 6 6"/>')}
  ${p("trash", '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>')}
  ${p("edit", '<path d="M4 20h4L19 9l-4-4L4 16v4z"/><path d="M13.5 6.5l4 4"/>')}
  ${p("search", '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>')}
  ${p("star", '<path fill="currentColor" d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.5 9.7l5.9-.9z"/>')}
  ${p("ring", '<circle cx="12" cy="14" r="6"/><path d="M9 4h6l-1.5 3.5h-3z"/>')}
  ${p("whatsapp", '<path d="M4 20l1.2-3.6A8 8 0 1 1 8 19.2L4 20z"/><path d="M9 8.5c0 3.5 3 6.5 6.5 6.5l1-1.6-2-1-1 .8a4.5 4.5 0 0 1-2.2-2.2l.8-1-1-2-1.6 1z" fill="currentColor" stroke="none"/>')}
</svg>`;
  const inject = () => document.body.insertAdjacentHTML("afterbegin", sprite);
  if (document.body) inject(); else document.addEventListener("DOMContentLoaded", inject);
})();
