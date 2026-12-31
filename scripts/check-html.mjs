// Checagens estáticas do site (npm run check), em todas as páginas:
// - 1 H1; title e description únicos; canonical absoluto = URL da página (com barra final)
// - JSON-LD: um @graph válido, @id referenciados existem, tipos obrigatórios presentes,
//   nada de endereço/geo, avaliações, pessoa/credencial, preço ou horário inventado
// - FAQPage igual ao FAQ visível (pergunta e resposta)
// - todo arquivo local referenciado existe; links do WhatsApp com data-cta
// - /wa/<origem>/ (contagem de cliques no WhatsApp) existe, tem noindex e leva (meta refresh e JS)
//   ao mesmo wa.me da página
// - páginas geradas atualizadas (npm run pages) e assets/js/ocean.js atualizado (npm run build)
import { readFileSync, existsSync, statSync, readdirSync } from "node:fs";

const SITE = "https://tiamiris.com.br";
const fail = [];
const slugs = readdirSync("src/pages").filter((f) => f.endsWith(".mjs")).map((f) => f.replace(/\.mjs$/, ""));
const pages = [{ file: "index.html", url: `${SITE}/` }, ...slugs.map((s) => ({ file: `${s}/index.html`, url: `${SITE}/${s}/` }))];
const FORBIDDEN = ["PostalAddress", "GeoCoordinates", "\"geo\"", "Review", "aggregateRating", "AggregateRating", "\"Person\"", "hasCredential", "jobTitle", "\"price\"", "priceSpecification", "openingHours"];
const strip = (h) => h.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"').trim();

const titles = new Map(), descs = new Map();
let faqTotal = 0;

for (const { file, url } of pages) {
  if (!existsSync(file)) { fail.push(`${file}: não existe (rode npm run pages)`); continue; }
  const html = readFileSync(file, "utf8");
  const h1 = html.match(/<h1[\s>]/g) || [];
  if (h1.length !== 1) fail.push(`${file}: esperado 1 <h1>, achei ${h1.length}`);
  if (!/<html lang="pt-BR">/.test(html)) fail.push(`${file}: sem lang="pt-BR"`);

  const title = (html.match(/<title>([^<]*)<\/title>/) || [])[1];
  const desc = (html.match(/<meta name="description" content="([^"]*)"/) || [])[1];
  const canon = (html.match(/<link rel="canonical" href="([^"]*)"/) || [])[1];
  if (!title) fail.push(`${file}: sem <title>`);
  if (!desc) fail.push(`${file}: sem description`);
  if (titles.has(title)) fail.push(`${file}: title repetido de ${titles.get(title)}`); else titles.set(title, file);
  if (descs.has(desc)) fail.push(`${file}: description repetida de ${descs.get(desc)}`); else descs.set(desc, file);
  if (canon !== url) fail.push(`${file}: canonical ${canon} ≠ ${url}`);
  if ((html.match(/<meta property="og:url" content="([^"]*)"/) || [])[1] !== url) fail.push(`${file}: og:url ≠ canonical`);

  const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => m[1]);
  if (blocks.length !== 1) fail.push(`${file}: esperado 1 bloco JSON-LD, achei ${blocks.length}`);
  let graph = [];
  try { graph = JSON.parse(blocks[0] || "{}")["@graph"] || []; } catch (e) { fail.push(`${file}: JSON-LD inválido: ${e.message}`); }
  const raw = blocks.join("");
  for (const f of FORBIDDEN) if (raw.includes(f)) fail.push(`${file}: JSON-LD não pode ter ${f}`);
  const ids = new Set(graph.map((n) => n["@id"]).filter(Boolean));
  for (const m of raw.matchAll(/\{\s*"@id":\s*"([^"]+)"\s*\}/g)) if (!ids.has(m[1])) fail.push(`${file}: @id sem nó: ${m[1]}`);
  const types = graph.map((n) => n["@type"]);
  const need = ["WebSite", "SportsActivityLocation", "Service", "WebPage"];
  if (file !== "index.html") need.push("BreadcrumbList");
  if (file.startsWith("como-escolher")) need.push("Article");
  for (const t of need) if (!types.includes(t)) fail.push(`${file}: JSON-LD sem ${t}`);

  // FAQ visível = FAQPage
  const visible = [...html.matchAll(/<summary><h3>([\s\S]*?)<\/h3><\/summary>\s*<p>([\s\S]*?)<\/p>/g)].map((m) => [strip(m[1]), strip(m[2])]);
  const faqNode = graph.find((n) => n["@type"] === "FAQPage");
  if (visible.length && !faqNode) fail.push(`${file}: FAQ visível sem FAQPage`);
  if (faqNode) {
    const ld = faqNode.mainEntity.map((q) => [q.name, q.acceptedAnswer.text]);
    if (JSON.stringify(ld) !== JSON.stringify(visible)) fail.push(`${file}: FAQPage diferente do FAQ visível`);
    faqTotal += ld.length;
  }

  for (const m of html.matchAll(/(?:src|href)="(\/[^"#?]*)"/g)) {
    let p = m[1].slice(1);
    if (p === "" || p.endsWith("/")) p += "index.html";
    if (!existsSync(p)) fail.push(`${file}: arquivo não encontrado ${m[1]}`);
  }
  for (const m of html.matchAll(/<a [^>]*href="https:\/\/wa\.me\/[^"]*"[^>]*>/g)) {
    if (!/data-cta="[^"]+"/.test(m[0])) fail.push(`${file}: link do WhatsApp sem data-cta`);
  }
  const origem = (html.match(/<body [^>]*data-wa="([a-z0-9-]+)"/) || [])[1];
  if (!origem) { fail.push(`${file}: <body> sem data-wa`); continue; }
  const waFile = `wa/${origem}/index.html`;
  if (!existsSync(waFile)) { fail.push(`${file}: ${waFile} não existe (rode npm run pages)`); continue; }
  const waHtml = readFileSync(waFile, "utf8");
  const target = (waHtml.match(/content="3;url=([^"]+)"/) || [])[1];
  const jsTarget = (waHtml.match(/var wa = ("[^"]*")/) || [])[1];
  const links = new Set([...html.matchAll(/href="(https:\/\/wa\.me\/[^"]*)"/g)].map((m) => m[1]));
  if (links.size !== 1 || !links.has(target)) fail.push(`${file}: links do WhatsApp diferentes do destino de ${waFile}`);
  if (!jsTarget || JSON.parse(jsTarget) !== target) fail.push(`${waFile}: redirect por JS diferente do meta refresh`);
  if (!/<meta name="robots" content="noindex[^"]*">/.test(waHtml)) fail.push(`${waFile}: sem noindex`);
}

const token = (f, re) => (readFileSync(f, "utf8").match(re) || [])[1];
if (token("assets/js/site.js", /CF_BEACON_TOKEN = "([0-9a-f]{32})"/) !== token("scripts/build-pages.mjs", /CF_BEACON_TOKEN = "([0-9a-f]{32})"/)) fail.push("token do Cloudflare diferente entre site.js e build-pages.mjs");

for (const m of readFileSync("404.html", "utf8").matchAll(/(?:src|href)="(\/[^"#?]*)"/g)) {
  const p = m[1] === "/" ? "index.html" : m[1].slice(1);
  if (!existsSync(p)) fail.push(`404.html: arquivo não encontrado ${m[1]}`);
}

// Saída do gerador mais velha que a fonte
const sources = ["scripts/build-pages.mjs", ...readdirSync("src/partials").map((f) => `src/partials/${f}`), ...slugs.map((s) => `src/pages/${s}.mjs`)];
const newest = Math.max(...sources.map((f) => statSync(f).mtimeMs));
for (const s of slugs) if (existsSync(`${s}/index.html`) && statSync(`${s}/index.html`).mtimeMs + 1000 < newest && !process.env.CI) fail.push(`${s}/index.html desatualizado: rode npm run pages`);
if (!readFileSync(".github/workflows/deploy.yml", "utf8").includes("src/pages/*.mjs")) fail.push("deploy.yml não copia as páginas de src/pages");
if (!/ data wa _site\//.test(readFileSync(".github/workflows/deploy.yml", "utf8"))) fail.push("deploy.yml não copia a pasta wa");

if (statSync("src/ocean.js").mtimeMs > statSync("assets/js/ocean.js").mtimeMs + 1000 && !process.env.CI) {
  fail.push("assets/js/ocean.js mais antigo que src/ocean.js: rode npm run build");
}

if (fail.length) {
  console.error(fail.map((f) => "✗ " + f).join("\n"));
  process.exit(1);
}
console.log(`ok: ${pages.length} páginas (1 h1, title/description únicos, canonical, @graph válido, ${faqTotal} perguntas = FAQ visível), referências locais presentes`);
