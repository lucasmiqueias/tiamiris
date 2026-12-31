// Gera <dir>/sitemap.xml no deploy: home + páginas de src/pages, com lastmod = data
// do último commit que mexeu na página (ou no conteúdo dela em src/pages).
//   node scripts/sitemap.mjs _site
import { writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { SITE, loadPages } from "./build-pages.mjs";

const out = process.argv[2] || ".";
const lastmod = (...files) => {
  const dates = files.map((f) => {
    try { return execFileSync("git", ["log", "-1", "--format=%cs", "--", f], { encoding: "utf8" }).trim(); } catch { return ""; }
  }).filter(Boolean).sort();
  return dates.pop() || new Date().toISOString().slice(0, 10);
};

const urls = [{ loc: `${SITE}/`, lastmod: lastmod("index.html") }];
for (const p of await loadPages()) {
  urls.push({ loc: `${SITE}/${p.slug}/`, lastmod: lastmod(`${p.slug}/index.html`, `src/pages/${p.slug}.mjs`) });
}
const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url>\n    <loc>${u.loc}</loc>\n    <lastmod>${u.lastmod}</lastmod>\n  </url>`).join("\n")}
</urlset>
`;
writeFileSync(`${out}/sitemap.xml`, xml);
console.log(`sitemap: ${urls.length} URLs em ${out}/sitemap.xml`);
