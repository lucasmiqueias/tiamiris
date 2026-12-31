// Tia Miris — LP imersiva (DESIGN-2).
// Camadas: 0 = oceano three.js (lazy, /assets/js/ocean.js), 1 = criaturas SVG + GSAP,
// 2 = conteúdo HTML com reveals (GSAP ScrollTrigger), 3 = header/WhatsApp.
// Movimento só com WebGL2 e sem prefers-reduced-motion. Sem isso (ou se a
// preferência mudar durante o uso), tudo é revertido: página estática e texto visível.
(function () {
  "use strict";

  var mq = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
  var webgl2 = hasWebGL2();
  var motionCtx = null; // gsap.context com todos os tweens/ScrollTriggers
  var ocean = { armed: false, started: false, cancelled: false, handle: null, disarm: null };

  initInstagram();
  initHashScroll();
  initFabTuck();
  applyMotionPreference();
  if (mq) {
    if (mq.addEventListener) mq.addEventListener("change", applyMotionPreference);
    else if (mq.addListener) mq.addListener(applyMotionPreference);
  }

  function canMove() { return webgl2 && !(mq && mq.matches); }

  function applyMotionPreference() {
    if (canMove()) {
      if (!motionCtx) initMotion();
      initOcean();
    } else {
      stopMotion();
    }
  }

  // Desliga tudo: reverte tweens e ScrollTriggers (os estilos voltam ao original,
  // conteúdo visível), cancela a inicialização pendente do oceano e para o desenho.
  function stopMotion() {
    if (motionCtx && motionCtx.revert) motionCtx.revert();
    motionCtx = null;
    // Sem tweens nem gatilhos, o ticker do GSAP não precisa continuar pedindo quadros.
    if (window.ScrollTrigger) {
      window.ScrollTrigger.getAll().forEach(function (t) { t.kill(); });
      window.ScrollTrigger.disable(false); // tira os listeners de scroll/resize e o loop de rAF interno
    }
    if (window.gsap) window.gsap.ticker.sleep();
    if (ocean.disarm) { ocean.disarm(); ocean.disarm = null; }
    ocean.cancelled = true;
    ocean.armed = false;
    if (ocean.handle) { ocean.handle.stop(); ocean.handle = null; }
  }

  // Abrir direto por âncora (/#aulas, /#faq…): depois que fontes e ScrollTrigger
  // recalculam a página, garante que a seção do hash está no topo, a menos que
  // a pessoa já tenha rolado por conta própria.
  // Botão fixo do WhatsApp: some enquanto os CTAs do hero estão na tela (o CSS só aplica no mobile).
  function initFabTuck() {
    var fab = document.querySelector(".whatsapp-float");
    var heroActions = document.querySelector(".hero-actions");
    if (!fab || !heroActions || !("IntersectionObserver" in window)) return;
    new IntersectionObserver(function (entries) {
      fab.classList.toggle("is-tucked", entries[entries.length - 1].isIntersecting);
    }).observe(heroActions);
  }

  function initHashScroll() {
    if (!location.hash || location.hash.length < 2) return;
    var touched = false;
    var mark = function () { touched = true; };
    ["wheel", "touchstart", "keydown", "pointerdown"].forEach(function (ev) {
      window.addEventListener(ev, mark, { passive: true, once: true, capture: true });
    });
    var go = function () {
      if (touched) return;
      var id;
      try { id = decodeURIComponent(location.hash.slice(1)); } catch (e) { return; }
      var el = document.getElementById(id);
      if (!el) return;
      var pad = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
      if (Math.abs(el.getBoundingClientRect().top - pad) > 4) el.scrollIntoView({ behavior: "instant", block: "start" });
    };
    var settle = function () {
      requestAnimationFrame(go);
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { requestAnimationFrame(go); });
      setTimeout(go, 400);
    };
    if (document.readyState === "complete") settle();
    else window.addEventListener("load", settle, { once: true });
  }

  // ---------------------------------------------------------------------------
  // Feed do Instagram. O workflow de deploy gera /data/instagram.json pela
  // Instagram Graph API (token em secret do GitHub, nunca no navegador).
  // Sem token, o arquivo fica com "posts": [] e a página mostra só o link do perfil.
  function initInstagram() {
    var feed = document.querySelector("[data-ig-feed]");
    if (!feed || !window.fetch) return;

    function render(posts) {
      var frag = document.createDocumentFragment();
      posts.slice(0, 8).forEach(function (post) {
        if (!post || typeof post.permalink !== "string" || typeof post.image !== "string") return;
        // Só links HTTPS do Instagram e imagens copiadas para o próprio site.
        if (!/^https:\/\/(www\.)?instagram\.com\//.test(post.permalink)) return;
        if (!/^\/img\/ig\/[0-9A-Za-z_-]+\.jpg$/.test(post.image)) return;
        var a = document.createElement("a");
        a.className = "ig-post";
        a.href = post.permalink;
        a.target = "_blank";
        a.rel = "noopener";
        var caption = String(post.caption || "").replace(/\s+/g, " ").trim();
        a.setAttribute("aria-label", "Abrir post no Instagram" + (caption ? ": " + caption.slice(0, 80) : ""));
        var img = document.createElement("img");
        img.src = post.image;
        img.alt = caption ? caption.slice(0, 120) : "Post do Instagram @titiamiris";
        img.width = 320;
        img.height = 320;
        img.loading = "lazy";
        img.decoding = "async";
        a.appendChild(img);
        frag.appendChild(a);
      });
      if (frag.childNodes.length) {
        feed.appendChild(frag);
        feed.hidden = false;
        if (window.ScrollTrigger) window.ScrollTrigger.refresh();
      }
    }

    function load() {
      fetch("/data/instagram.json", { cache: "no-cache" })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (data) { if (data && Array.isArray(data.posts) && data.posts.length) render(data.posts); })
        .catch(function () { /* mantém o link do perfil */ });
    }

    // Só carrega quando a seção se aproxima da tela, para não competir com o LCP.
    if ("IntersectionObserver" in window) {
      var io = new IntersectionObserver(function (entries) {
        if (entries.some(function (e) { return e.isIntersecting; })) { io.disconnect(); load(); }
      }, { rootMargin: "400px 0px" });
      io.observe(feed.parentNode);
    } else {
      load();
    }
  }

  // ---------------------------------------------------------------------------
  // Layer 1 + 2: GSAP. Loops das criaturas desde t=0 (repeat: -1, sem depender do
  // scroll); ScrollTrigger só para tartaruga, correnteza, reveals e profundidade.
  // GSAP + ScrollTrigger só são baixados quando há movimento para dirigir (WebGL2 e sem
  // reduced motion). Sem isso, nada de ticker/rAF nem listeners de scroll do GSAP.
  var gsapLoading = null;
  function loadScript(src) {
    return new Promise(function (resolve, reject) {
      var s = document.createElement("script");
      s.src = src;
      s.onload = resolve;
      s.onerror = reject;
      document.head.appendChild(s);
    });
  }
  function loadGsap() {
    if (window.gsap && window.ScrollTrigger) return Promise.resolve();
    if (!gsapLoading) {
      gsapLoading = loadScript("/assets/vendor/gsap.min.js")
        .then(function () { return loadScript("/assets/vendor/ScrollTrigger.min.js"); })
        .catch(function (e) { gsapLoading = null; throw e; });
    }
    return gsapLoading;
  }

  function initMotion() {
    var token = {};
    motionCtx = token; // reservado enquanto o GSAP carrega; stopMotion() pode cancelar
    loadGsap().then(function () {
      if (motionCtx !== token || !canMove()) return;
      var gsap = window.gsap;
      var ST = window.ScrollTrigger;
      gsap.registerPlugin(ST);
      ST.enable(false);
      gsap.ticker.wake();
      motionCtx = gsap.context(function () { return buildMotion(gsap, ST); });
      // Fontes podem mudar alturas: recalcula os gatilhos quando carregarem.
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (motionCtx && motionCtx.revert) ST.refresh(); });
    }).catch(function () { if (motionCtx === token) motionCtx = null; /* fica a página estática */ });
  }

  function buildMotion(gsap, ST) {

    var swims = {
      coral: { x: [40, -50], y: [18, -14], rot: [5, -4], d: 6.5, dr: 3.2, delay: 0.2 },
      sun: { x: [-60, 40], y: [-10, 12], rot: [-4, 5], d: 6.8, dr: 3.4, delay: 0.5 },
      turquoise: { x: [-40, 60], y: [8, -12], rot: [-3, 3], d: 6.5, dr: 3.3, delay: 0.3 },
      jelly: { x: [-12, 12], y: [40, -30], scale: [0.92, 1.08], d: 8.5, dr: 3.4, delay: 0.2 },
      jelly2: { x: [10, -10], y: [30, -24], scale: [0.94, 1.06], d: 8.5, dr: 3.4, delay: 0.9 }
    };
    gsap.utils.toArray("[data-swim]").forEach(function (el) {
      var p = swims[el.getAttribute("data-swim")];
      if (!p) return;
      var img = el.querySelector("img");
      gsap.fromTo(el, { x: p.x[0], y: p.y[0] }, { x: p.x[1], y: p.y[1], duration: p.d, ease: "sine.inOut", repeat: -1, yoyo: true, delay: p.delay });
      if (p.rot) gsap.fromTo(img, { rotation: p.rot[0] }, { rotation: p.rot[1], duration: p.dr, ease: "sine.inOut", repeat: -1, yoyo: true });
      if (p.scale) gsap.fromTo(img, { scale: p.scale[0] }, { scale: p.scale[1], duration: p.dr, ease: "sine.inOut", repeat: -1, yoyo: true });
    });

    // Bolhas SVG das margens sobem e descem levemente.
    gsap.utils.toArray(".cr-bubbles-a, .cr-bubbles-b").forEach(function (el, i) {
      gsap.fromTo(el, { y: 10 }, { y: -16, duration: 3.6 + i, ease: "sine.inOut", repeat: -1, yoyo: true });
    });

    // Fundo do mar: corais/algas balançam e estrelas giram de leve (pivô na base).
    gsap.utils.toArray(".seabed .sway").forEach(function (el, i) {
      gsap.fromTo(el, { rotation: -3 }, { rotation: 3, duration: 4.5 + i * 0.3, ease: "sine.inOut", repeat: -1, yoyo: true, delay: i * 0.5 });
    });
    gsap.utils.toArray(".seabed .star").forEach(function (el, i) {
      gsap.fromTo(el, { rotation: -8 }, { rotation: 8, duration: 5.5 + i * 0.5, ease: "sine.inOut", repeat: -1, yoyo: true, delay: 0.3 + i * 0.5 });
    });

    // Tartaruguinha cruza a seção Onde atendemos ligada ao scroll.
    var turtle = document.querySelector("[data-turtle]");
    // No mobile a tartaruga fica parada no canto (CSS); a travessia é só no desktop.
    if (turtle && window.matchMedia("(min-width: 1024px)").matches) {
      gsap.fromTo(turtle, { x: -380, y: 42, rotation: -6 }, {
        x: 220, y: -36, rotation: 4, ease: "sine.inOut",
        scrollTrigger: { trigger: "#onde-atendemos", start: "top bottom", end: "bottom top", scrub: 1.5 }
      });
    }

    // CTA final: pulso sutil, pausa no hover/foco.
    var pulse = document.querySelector("[data-pulse]");
    var pulseTw = null;
    var pulsePause = function () { if (pulseTw) pulseTw.pause(); };
    var pulseResume = function () { if (pulseTw) pulseTw.resume(); };
    if (pulse) {
      pulseTw = gsap.fromTo(pulse, { scale: 0.96 }, { scale: 1.04, duration: 1.6, ease: "sine.inOut", repeat: -1, yoyo: true, delay: 1.2 });
      pulse.addEventListener("mouseenter", pulsePause);
      pulse.addEventListener("focus", pulsePause);
      pulse.addEventListener("mouseleave", pulseResume);
      pulse.addEventListener("blur", pulseResume);
    }

    // Reveals 2D (só abaixo da dobra; o hero fica estático para não atrasar o LCP).
    // Só opacidade + deslocamento: nada sai da árvore de acessibilidade nem da
    // ordem de Tab. Se o foco chegar a um bloco ainda não revelado, ele aparece na hora.
    var reveals = [];
    gsap.utils.toArray("[data-reveal]").forEach(function (el) {
      var fromLeft = el.getAttribute("data-reveal") === "left";
      var tw = gsap.from(el, {
        x: fromLeft ? -24 : 0, y: fromLeft ? 0 : 28, opacity: 0, duration: 0.75, ease: "power3.out",
        scrollTrigger: { trigger: el, start: "top 82%", once: true }
      });
      reveals.push({ el: el, tw: tw });
    });
    gsap.utils.toArray("[data-reveal-group]").forEach(function (group) {
      var kind = group.getAttribute("data-reveal-group");
      var vars = { opacity: 0, duration: 0.7, ease: "power2.out", stagger: 0.12, scrollTrigger: { trigger: group, start: "top 80%", once: true } };
      if (kind === "scale") { vars.scale = 0.96; vars.y = 16; }
      else if (kind === "faq") { vars.y = 20; vars.stagger = 0.04; vars.duration = 0.5; }
      else if (kind === "steps") { vars.y = 40; vars.stagger = 0.22; }
      else { vars.y = 36; }
      reveals.push({ el: group, tw: gsap.from(group.children, vars) });
    });
    var onFocus = function (e) {
      for (var i = 0; i < reveals.length; i++) {
        var r = reveals[i];
        if (r.tw.progress() < 1 && r.el.contains(e.target)) {
          if (r.tw.scrollTrigger) r.tw.scrollTrigger.kill(false, true);
          r.tw.progress(1);
        }
      }
    };
    document.addEventListener("focusin", onFocus);

    // Correnteza: as trilhas dos 4 passos se desenham em sequência.
    var tracks = gsap.utils.toArray("[data-track]");
    if (tracks.length) {
      gsap.from(tracks, {
        scaleX: 0, duration: 0.6, ease: "power2.inOut", stagger: 0.3, delay: 0.35,
        scrollTrigger: { trigger: tracks[0], start: "top 80%", once: true }
      });
    }

    // Limpeza chamada por motionCtx.revert(): remove todos os listeners criados aqui.
    return function () {
      document.removeEventListener("focusin", onFocus);
      if (pulse) {
        pulse.removeEventListener("mouseenter", pulsePause);
        pulse.removeEventListener("focus", pulsePause);
        pulse.removeEventListener("mouseleave", pulseResume);
        pulse.removeEventListener("blur", pulseResume);
      }
      pulseTw = null;
    };
  }

  // ---------------------------------------------------------------------------
  // Layer 0: three.js só depois do load e da 1ª interação (scroll, toque, mouse ou
  // teclado), em momento ocioso. Até lá vale o gradiente CSS + SVGs, então o
  // carregamento inicial (LCP/TBT) não paga o custo do WebGL.
  function initOcean() {
    var canvas = document.querySelector("[data-ocean]");
    if (!canvas || ocean.armed || ocean.started || lowPowerDevice()) return;
    ocean.armed = true;
    ocean.cancelled = false;
    var events = ["scroll", "pointermove", "pointerdown", "touchstart", "keydown", "wheel"];
    var trigger = function () { start(); };
    var disarm = function () {
      events.forEach(function (ev) { window.removeEventListener(ev, trigger, true); });
      window.removeEventListener("load", arm);
    };
    var start = function () {
      if (ocean.started || ocean.cancelled) return;
      ocean.started = true;
      disarm();
      var run = function () {
        if (ocean.cancelled || !canMove()) return;
        import("/assets/js/ocean.js")
          .then(function (m) {
            if (ocean.cancelled || !canMove()) return;
            ocean.handle = m.startOcean(canvas);
          })
          .catch(function () { /* fica o gradiente CSS */ });
      };
      if ("requestIdleCallback" in window) window.requestIdleCallback(run, { timeout: 800 });
      else window.setTimeout(run, 200);
    };
    var arm = function () {
      if (ocean.cancelled) return;
      events.forEach(function (ev) { window.addEventListener(ev, trigger, { capture: true, passive: true, once: true }); });
    };
    ocean.disarm = disarm;
    if (document.readyState === "complete") arm();
    else window.addEventListener("load", arm, { once: true });
  }

  // Aparelho fraco ou economia de dados: fica o fundo em gradiente + SVGs, sem baixar o three.js.
  function lowPowerDevice() {
    var n = navigator;
    var conn = n.connection || n.mozConnection || n.webkitConnection;
    if (conn && (conn.saveData || /(^|-)2g$/.test(conn.effectiveType || ""))) return true;
    if (n.hardwareConcurrency && n.hardwareConcurrency < 4) return true;
    if (n.deviceMemory && n.deviceMemory < 4) return true;
    return false;
  }

  // three.js r188 exige WebGL2.
  function hasWebGL2() {
    try {
      var c = document.createElement("canvas");
      return !!(window.WebGL2RenderingContext && c.getContext("webgl2"));
    } catch (e) {
      return false;
    }
  }
})();
