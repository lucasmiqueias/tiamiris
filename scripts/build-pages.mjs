// Gera as páginas internas e mantém o que é compartilhado em sincronia.
//   node scripts/build-pages.mjs      (npm run pages)
// - src/pages/*.mjs → <slug>/index.html (head próprio, breadcrumb, resposta rápida,
//   FAQ visível e JSON-LD @graph montados do MESMO conteúdo)
// - src/partials/header.html e footer.html → todas as páginas, inclusive a home
//   (entre os marcadores <!-- partial:header --> / <!-- partial:footer -->)
// - JSON-LD da home (entre <!-- jsonld --> e <!-- /jsonld -->), com o FAQPage lido
//   do FAQ visível do index.html.
// O HTML gerado é commitado (o GitHub Pages serve arquivos estáticos).
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from "node:fs";
import { pathToFileURL } from "node:url";

export const SITE = "https://tiamiris.com.br";
const PHONE = "5584994584046";
const IMG = `${SITE}/img/og-tiamiris.jpg`;
const DEFAULT_WA_TEXT = "Oi, Tia Miris! Quero saber sobre aula particular de natação para meu filho(a).";
// Token público do Cloudflare Web Analytics (o mesmo de assets/js/site.js).
const CF_BEACON_TOKEN = "948ef3c3e7334165a40501e3badec391";
const CITIES = [{ "@type": "City", name: "Natal" }, { "@type": "City", name: "Parnamirim" }];

export const waUrl = (text) => `https://wa.me/${PHONE}?text=${encodeURIComponent(text).replace(/[!'()*]/g, (c) => "%" + c.charCodeAt(0).toString(16).toUpperCase())}`;
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const strip = (html) => html.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").replace(/&amp;/g, "&").replace(/&nbsp;/g, " ").trim();

// Nós comuns: site, negócio e serviços (sem preço, endereço, avaliações ou pessoa).
export const SERVICES = {
  particular: { id: `${SITE}/#servico-aula-particular`, name: "Aula particular de natação infantil", serviceType: "Aula particular de natação infantil", url: `${SITE}/aula-particular-natacao-infantil/`, audience: "Crianças" },
  bebes: { id: `${SITE}/#servico-natacao-bebes`, name: "Natação para bebês (aula particular)", serviceType: "Natação para bebês", url: `${SITE}/natacao-para-bebes/`, audience: "Bebês com um responsável" },
  adaptacao: { id: `${SITE}/#servico-adaptacao`, name: "Adaptação ao meio líquido", serviceType: "Adaptação ao meio líquido para crianças com medo de água", url: `${SITE}/crianca-com-medo-de-agua/`, audience: "Crianças com medo de água" }
};

function baseGraph() {
  return [
    { "@type": "WebSite", "@id": `${SITE}/#website`, url: `${SITE}/`, name: "Tia Miris", inLanguage: "pt-BR", publisher: { "@id": `${SITE}/#negocio` } },
    {
      "@type": "SportsActivityLocation",
      "@id": `${SITE}/#negocio`,
      name: "Tia Miris Natação Infantil",
      alternateName: "Tia Miris",
      description: "Aulas particulares de natação infantil e para bebês em Natal e Parnamirim-RN, com atendimento personalizado.",
      url: `${SITE}/`,
      image: IMG,
      logo: `${SITE}/img/logo.png`,
      telephone: `+${PHONE}`,
      areaServed: CITIES,
      sameAs: ["https://www.instagram.com/titiamiris/"]
    },
    ...Object.values(SERVICES).map((s) => ({
      "@type": "Service",
      "@id": s.id,
      name: s.name,
      serviceType: s.serviceType,
      url: s.url,
      provider: { "@id": `${SITE}/#negocio` },
      areaServed: CITIES,
      audience: { "@type": "PeopleAudience", audienceType: s.audience }
    }))
  ];
}

const faqNode = (id, faq) => ({
  "@type": "FAQPage",
  "@id": id,
  mainEntity: faq.map(([q, a]) => ({ "@type": "Question", name: strip(q), acceptedAnswer: { "@type": "Answer", text: strip(a) } }))
});

const jsonld = (graph) => `<script type="application/ld+json">\n${JSON.stringify({ "@context": "https://schema.org", "@graph": graph }, null, 2)}\n  </script>`;

// {{WA}} = link do WhatsApp com a mensagem da página; {{P}} = prefixo do data-cta (<pagina>-<posição>)
function partial(name, wa, prefix) {
  return readFileSync(`src/partials/${name}.html`, "utf8").replaceAll("{{WA}}", esc(wa)).replaceAll("{{P}}", prefix).trimEnd();
}

function head(p, url, graph) {
  const t = esc(p.title), d = esc(p.description);
  return `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${t}</title>
  <meta name="description" content="${d}">
  <meta name="robots" content="index, follow, max-image-preview:large">
  <link rel="canonical" href="${url}">
  <meta name="theme-color" content="#0099D6">
  <meta name="color-scheme" content="light">

  <meta property="og:type" content="${p.article ? "article" : "website"}">
  <meta property="og:locale" content="pt_BR">
  <meta property="og:site_name" content="Tia Miris">
  <meta property="og:title" content="${t}">
  <meta property="og:description" content="${d}">
  <meta property="og:url" content="${url}">
  <meta property="og:image" content="${IMG}">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="Tia Miris — aulas particulares de natação infantil e para bebês em Natal e Parnamirim">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${t}">
  <meta name="twitter:description" content="${d}">
  <meta name="twitter:image" content="${IMG}">

  <link rel="icon" href="/favicon.ico" sizes="32x32">
  <link rel="icon" href="/favicon.svg" type="image/svg+xml">
  <link rel="icon" href="/favicon-32x32.png" sizes="32x32" type="image/png">
  <link rel="icon" href="/favicon-16x16.png" sizes="16x16" type="image/png">
  <link rel="apple-touch-icon" href="/apple-touch-icon.png">
  <link rel="manifest" href="/site.webmanifest">

  <link rel="preload" href="/assets/fonts/nunito-latin.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="stylesheet" href="/assets/css/styles.css">
  <script src="/assets/js/site.js" defer></script>

  ${jsonld(graph)}
</head>`;
}

export async function loadPages() {
  const files = readdirSync("src/pages").filter((f) => f.endsWith(".mjs")).sort();
  const pages = [];
  for (const f of files) pages.push((await import(pathToFileURL(`src/pages/${f}`).href + `?t=${Date.now()}`)).default);
  return pages.sort((a, b) => (a.order ?? 99) - (b.order ?? 99));
}

const serviceArt = { particular: "swimmer", bebes: "whale", adaptacao: "float" };

function renderPage(p, pages) {
  const url = `${SITE}/${p.slug}/`;
  const wa = waUrl(p.waText || DEFAULT_WA_TEXT);
  const faq = p.faq || [];
  const graph = [...baseGraph()];
  const webpage = {
    "@type": p.article ? "WebPage" : "WebPage",
    "@id": `${url}#webpage`,
    url,
    name: p.title,
    description: p.description,
    inLanguage: "pt-BR",
    isPartOf: { "@id": `${SITE}/#website` },
    breadcrumb: { "@id": `${url}#breadcrumb` },
    primaryImageOfPage: IMG
  };
  if (p.service) webpage.about = { "@id": SERVICES[p.service].id };
  graph.push(webpage);
  graph.push({
    "@type": "BreadcrumbList",
    "@id": `${url}#breadcrumb`,
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Início", item: `${SITE}/` },
      { "@type": "ListItem", position: 2, name: p.breadcrumb, item: url }
    ]
  });
  if (p.article) {
    graph.push({
      "@type": "Article",
      "@id": `${url}#artigo`,
      headline: p.h1,
      description: p.description,
      inLanguage: "pt-BR",
      image: IMG,
      datePublished: p.datePublished,
      dateModified: p.dateModified || p.datePublished,
      author: { "@id": `${SITE}/#negocio` },
      publisher: { "@id": `${SITE}/#negocio` },
      mainEntityOfPage: { "@id": `${url}#webpage` }
    });
  }
  if (faq.length) graph.push(faqNode(`${url}#faq`, faq));

  const siblings = pages.filter((o) => o.slug !== p.slug && o.related !== false && o.linkText);
  const faqHtml = faq.length ? `
      <section class="page-section" aria-labelledby="faq-title">
        <h2 id="faq-title">${esc(p.faqTitle || "Perguntas frequentes")}</h2>
        <div class="faq">
${faq.map(([q, a]) => `          <details>
            <summary><h3>${q}</h3></summary>
            <p>${a}</p>
          </details>`).join("\n")}
        </div>
      </section>` : "";
  const cta = p.cta === false ? "" : `
      <section class="page-cta glass-cta" aria-labelledby="cta-title">
        <h2 id="cta-title">${esc(p.ctaTitle || "Vamos conversar sobre o seu filho?")}</h2>
        ${p.ctaText ? `<p>${p.ctaText}</p>` : ""}
        <p class="contact-actions"><a data-cta="${p.ctaKey}-final" class="btn btn-sun ext" href="${esc(wa)}" target="_blank" rel="noopener noreferrer">${esc(p.ctaButton || "Chamar no WhatsApp")}<span class="sr-only"> (abre em nova aba)</span></a></p>
      </section>`;
  const related = siblings.length && p.related !== false ? `
      <nav class="page-section related" aria-labelledby="rel-title">
        <h2 id="rel-title">${esc(p.relatedTitle || "Continue lendo")}</h2>
        <ul class="related-list">
${siblings.map((o) => `          <li><a href="/${o.slug}/">${esc(o.linkText)}</a>${o.linkDesc ? `<span>${esc(o.linkDesc)}</span>` : ""}</li>`).join("\n")}
          <li><a href="/">Página inicial da Tia Miris</a></li>
        </ul>
      </nav>` : "";

  return `${head(p, url, graph)}
<body class="page" data-wa="${p.slug}">
  <a class="skip-link" href="#conteudo">Pular para o conteúdo</a>

${partial("header", wa, p.ctaKey)}

  <main id="conteudo">
    <article class="container page-body">
      <nav class="breadcrumb" aria-label="Você está em">
        <ol>
          <li><a href="/">Início</a></li>
          <li aria-current="page">${esc(p.breadcrumb)}</li>
        </ol>
      </nav>
      <header class="page-title">
        <h1>${esc(p.h1)}</h1>${serviceArt[p.service] ? `
        <img src="/assets/img/marine/${serviceArt[p.service]}.svg" alt="" width="220" height="150">` : ""}
      </header>
      ${p.quick ? `<aside class="quick-answer" aria-label="Resposta rápida">
        <p class="quick-label">Resposta rápida</p>
        <p>${p.quick}</p>
      </aside>` : ""}
${p.body.replaceAll("{{WA}}", esc(wa)).replaceAll("{{P}}", p.ctaKey).trimEnd()}
${faqHtml}
${cta}
${related}
    </article>
  </main>

${partial("footer", wa, p.ctaKey)}
</body>
</html>
`;
}

// Página de passagem /wa/<origem>/: o clique no WhatsApp vira uma visita a esse caminho
// no Cloudflare Web Analytics (que não tem eventos), e daí segue para o wa.me da página.
// site.js só desvia para cá no domínio de produção; noindex e fora do sitemap.
function waRedirect(origem, wa) {
  const href = esc(wa);
  return `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Abrindo o WhatsApp | Tia Miris</title>
  <meta name="robots" content="noindex, nofollow">
  <meta http-equiv="refresh" content="3;url=${href}">
  <link rel="icon" href="/favicon.svg" type="image/svg+xml">
</head>
<body data-wa-origem="${origem}">
  <p style="font-family:system-ui,sans-serif;text-align:center;margin-top:30vh">Abrindo o WhatsApp… <a href="${href}">Toque aqui se não abrir</a>.</p>
  <script>
    (function () {
      var wa = ${JSON.stringify(wa)}, done = false;
      function go() { if (!done) { done = true; location.replace(wa); } }
      setTimeout(go, 1500);
      if (!/(^|\\.)tiamiris\\.com\\.br$/.test(location.hostname)) return go();
      var s = document.createElement("script");
      s.src = "https://static.cloudflareinsights.com/beacon.min.js";
      s.setAttribute("data-cf-beacon", '{"token":"${CF_BEACON_TOKEN}"}');
      s.onload = function () { setTimeout(go, 300); };
      s.onerror = go;
      document.head.appendChild(s);
    })();
  </script>
</body>
</html>
`;
}

function syncHome() {
  let html = readFileSync("index.html", "utf8");
  const wa = waUrl(DEFAULT_WA_TEXT);
  for (const name of ["header", "footer"]) {
    const re = new RegExp(`(<!-- partial:${name} -->\\n)[\\s\\S]*?(\\n\\s*<!-- /partial:${name} -->)`);
    if (!re.test(html)) throw new Error(`index.html sem marcadores partial:${name}`);
    html = html.replace(re, (_, a, b) => a + partial(name, wa, "home") + b);
  }
  // FAQ visível da home → FAQPage
  const faqSection = html.slice(html.indexOf('id="faq"'), html.indexOf("</section>", html.indexOf('id="faq"')));
  const faq = [...faqSection.matchAll(/<summary><h3>([\s\S]*?)<\/h3><\/summary>\s*<p>([\s\S]*?)<\/p>/g)].map((m) => [m[1], m[2]]);
  if (!faq.length) throw new Error("FAQ da home não encontrado");
  const graph = [
    ...baseGraph(),
    { "@type": "WebPage", "@id": `${SITE}/#webpage`, url: `${SITE}/`, name: html.match(/<title>([^<]*)<\/title>/)[1], inLanguage: "pt-BR", isPartOf: { "@id": `${SITE}/#website` }, about: { "@id": `${SITE}/#negocio` }, primaryImageOfPage: IMG },
    faqNode(`${SITE}/#faq`, faq)
  ];
  const re = /(<!-- jsonld -->)[\s\S]*?(<!-- \/jsonld -->)/;
  if (!re.test(html)) throw new Error("index.html sem marcadores jsonld");
  html = html.replace(re, (_, a, b) => a + "\n  " + jsonld(graph) + "\n  " + b);
  writeFileSync("index.html", html);
  return faq.length;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const pages = await loadPages();
  for (const p of pages) {
    mkdirSync(p.slug, { recursive: true });
    writeFileSync(`${p.slug}/index.html`, renderPage(p, pages));
    mkdirSync(`wa/${p.slug}`, { recursive: true });
    writeFileSync(`wa/${p.slug}/index.html`, waRedirect(p.slug, waUrl(p.waText || DEFAULT_WA_TEXT)));
  }
  mkdirSync("wa/home", { recursive: true });
  writeFileSync("wa/home/index.html", waRedirect("home", waUrl(DEFAULT_WA_TEXT)));
  const n = syncHome();
  console.log(`páginas: ${pages.map((p) => "/" + p.slug + "/").join(" ")} · home: FAQPage com ${n} perguntas`);
}
