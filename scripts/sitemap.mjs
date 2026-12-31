// Gera <dir>/sitemap.xml no deploy: home + páginas de src/pages, com lastmod = data
// do último commit no arquivo-fonte da rota (index.html na home, src/pages/<slug>.mjs
// nas internas). O HTML gerado e os partials ficam de fora: mudar o rodapé não
// muda o lastmod de todas as páginas.
//   node scripts/sitemap.mjs _site
import { writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { SITE, loadPages } from "./build-pages.mjs";

const out = process.argv[2] || ".";
const lastmod = (file) => {
  let date = "";
  try { date = execFileSync("git", ["log", "-1", "--format=%cs", "--", file], { encoding: "utf8" }).trim(); } catch { /* sem git */ }
  return date || new Date().toISOString().slice(0, 10);
};

const urls = [{ loc: `${SITE}/`, lastmod: lastmod("index.html") }];
for (const p of await loadPages()) {
  urls.push({ loc: `${SITE}/${p.slug}/`, lastmod: lastmod(`src/pages/${p.slug}.mjs`) });
}
const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url>\n    <loc>${u.loc}</loc>\n    <lastmod>${u.lastmod}</lastmod>\n  </url>`).join("\n")}
</urlset>
`;
writeFileSync(`${out}/sitemap.xml`, xml);
console.log(`sitemap: ${urls.length} URLs em ${out}/sitemap.xml`);
