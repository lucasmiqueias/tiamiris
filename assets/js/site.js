// Tia Miris — script comum a todas as páginas (leve, sem dependências).
// - navegação em telas pequenas e ano do rodapé
// - evento de clique nos CTAs ([data-cta]) em window.dataLayer
// - Cloudflare Web Analytics (sem cookies), carregado depois do load e só no domínio de produção
(function () {
  "use strict";

  // Token do Cloudflare Web Analytics (público, client-side). Para trocar: dash.cloudflare.com >
  // Analytics & Logs > Web Analytics > tiamiris.com.br > Manage site > JS Snippet (ver README).
  var CF_BEACON_TOKEN = "948ef3c3e7334165a40501e3badec391";
  var CF_HOSTS = /(^|\.)tiamiris\.com\.br$/; // fora do domínio (localhost, testes) não conta visita

  // Sem JavaScript o menu continua visível. No desktop o CSS mostra os links
  // diretamente, independente do estado do botão.
  var toggle = document.querySelector(".nav-toggle");
  var nav = document.getElementById("site-nav");
  if (toggle && nav) {
    var closeMenu = function () { toggle.setAttribute("aria-expanded", "false"); };
    toggle.hidden = false;
    toggle.addEventListener("click", function () {
      toggle.setAttribute("aria-expanded", toggle.getAttribute("aria-expanded") !== "true");
    });
    document.addEventListener("click", function (event) {
      if (!toggle.contains(event.target)) closeMenu();
    });
    document.addEventListener("focusin", function (event) {
      if (!nav.contains(event.target) && !toggle.contains(event.target)) closeMenu();
    });
    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && toggle.getAttribute("aria-expanded") === "true") {
        closeMenu();
        toggle.focus();
      }
    });
  }

  var year = document.querySelector("[data-year]");
  if (year) year.textContent = String(new Date().getFullYear());

  // Clique em CTA: {event: "cta_click", cta: "<posição>", destino, pagina} no dataLayer.
  // O Cloudflare Web Analytics só conta visitas (não tem eventos personalizados), então
  // no domínio de produção o clique no WhatsApp passa por /wa/<página de origem>/
  // (gerada por scripts/build-pages.mjs), que conta a visita e segue para o wa.me.
  // No painel: Web Analytics > Paths começando com /wa/ = cliques por página.
  var waOrigem = document.body && document.body.getAttribute("data-wa");
  var countWa = !!waOrigem && /^[a-z0-9-]+$/.test(waOrigem) && CF_HOSTS.test(location.hostname);
  window.dataLayer = window.dataLayer || [];
  document.addEventListener("click", function (e) {
    var el = e.target;
    var a = el && el.closest ? el.closest("a[data-cta]") : null;
    if (!a) return;
    var href = a.getAttribute("href") || "";
    var destino = /wa\.me\/|^\/wa\//.test(href) ? "whatsapp" : /instagram\.com/.test(href) ? "instagram" : "interno";
    window.dataLayer.push({
      event: "cta_click",
      cta: a.getAttribute("data-cta"),
      destino: destino,
      pagina: location.pathname
    });
    if (destino === "whatsapp" && countWa) a.setAttribute("href", "/wa/" + waOrigem + "/");
  }, true);

  if (/^[0-9a-f]{32}$/i.test(CF_BEACON_TOKEN) && CF_HOSTS.test(location.hostname)) {
    var load = function () {
      var s = document.createElement("script");
      s.type = "module"; // mesmo snippet do painel: <script type="module" src=… data-cf-beacon=…>
      s.src = "https://static.cloudflareinsights.com/beacon.min.js";
      s.setAttribute("data-cf-beacon", JSON.stringify({ token: CF_BEACON_TOKEN }));
      document.head.appendChild(s);
    };
    if (document.readyState === "complete") load();
    else window.addEventListener("load", load, { once: true });
  }
})();
