// Busca os últimos posts do Instagram @titiamiris pela Graph API e grava
// <out>/data/instagram.json, com as imagens copiadas para <out>/img/ig/.
// Roda no GitHub Actions (deploy.yml). Sem token, ou se a API falhar, grava
// "posts": [] e sai com 0: a página mostra só o link do perfil.
//
// Variáveis (secrets do repositório):
//   IG_ACCESS_TOKEN  token de longa duração da conta Business/Creator (obrigatório para ativar)
//   IG_USER_ID       opcional. Com ele usa graph.facebook.com (login do Facebook);
//                    sem ele usa graph.instagram.com/me (login do Instagram).
// Uso: node scripts/fetch-instagram.mjs <pasta-de-saída>
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

const out = process.argv[2] || ".";
const token = process.env.IG_ACCESS_TOKEN || "";
const userId = process.env.IG_USER_ID || "";
const LIMIT = 8;
const FIELDS = "id,caption,media_type,media_url,thumbnail_url,permalink,timestamp";
const API_TIMEOUT_MS = 10_000;
const IMAGE_TIMEOUT_MS = 15_000;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
// Origens esperadas das imagens (CDN do Instagram/Facebook) e dos permalinks.
const MEDIA_HOSTS = [/\.cdninstagram\.com$/, /\.fbcdn\.net$/];
const PERMALINK_HOSTS = ["www.instagram.com", "instagram.com"];

function httpsUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url : null;
  } catch {
    return null;
  }
}

const isMediaUrl = (u) => !!u && MEDIA_HOSTS.some((re) => re.test(u.hostname));
const isPermalink = (u) => !!u && PERMALINK_HOSTS.includes(u.hostname);

async function save(posts) {
  await mkdir(join(out, "data"), { recursive: true });
  const body = { updatedAt: posts.length ? new Date().toISOString() : null, posts };
  await writeFile(join(out, "data", "instagram.json"), JSON.stringify(body, null, 2) + "\n");
}

async function downloadImage(url, file) {
  const res = await fetch(url, { signal: AbortSignal.timeout(IMAGE_TIMEOUT_MS) });
  if (!res.ok) throw new Error("status");
  if (!isMediaUrl(httpsUrl(res.url))) throw new Error("origem"); // redirecionou para fora da CDN
  const type = res.headers.get("content-type") || "";
  if (!type.startsWith("image/")) throw new Error("tipo");
  const declared = Number(res.headers.get("content-length") || 0);
  if (declared > MAX_IMAGE_BYTES) throw new Error("tamanho");
  const bytes = Buffer.from(await res.arrayBuffer());
  if (bytes.length > MAX_IMAGE_BYTES) throw new Error("tamanho");
  await writeFile(file, bytes);
}

async function main() {
  if (!token) {
    console.log("IG_ACCESS_TOKEN ausente: feed desligado, a página mostra o link do perfil.");
    await save([]);
    return;
  }
  const base = userId
    ? `https://graph.facebook.com/v21.0/${encodeURIComponent(userId)}/media`
    : "https://graph.instagram.com/me/media";
  // Token no cabeçalho Authorization, nunca na URL nem no log.
  const res = await fetch(`${base}?fields=${FIELDS}&limit=${LIMIT}`, {
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(API_TIMEOUT_MS),
  });
  if (!res.ok) {
    console.warn(`Graph API respondeu ${res.status}; feed desligado neste deploy.`);
    await save([]);
    return;
  }
  const payload = await res.json();
  const data = Array.isArray(payload?.data) ? payload.data : [];
  await mkdir(join(out, "img", "ig"), { recursive: true });

  const posts = [];
  let skipped = 0;
  for (const item of data.slice(0, LIMIT)) {
    const media = httpsUrl(item.media_type === "VIDEO" ? item.thumbnail_url : item.media_url);
    const permalink = httpsUrl(item.permalink);
    const id = String(item.id || "").replace(/[^0-9A-Za-z_-]/g, "");
    if (!id || !isMediaUrl(media) || !isPermalink(permalink)) { skipped++; continue; }
    const file = `${id}.jpg`;
    try {
      // Falha de uma imagem descarta só aquele post, não o feed inteiro.
      await downloadImage(media.href, join(out, "img", "ig", file));
    } catch {
      skipped++;
      continue;
    }
    posts.push({
      id,
      permalink: permalink.href,
      caption: String(item.caption || "").slice(0, 300),
      image: `/img/ig/${file}`,
      timestamp: item.timestamp,
    });
  }
  await save(posts);
  console.log(`Feed atualizado com ${posts.length} posts${skipped ? ` (${skipped} ignorados)` : ""}.`);
}

main().catch(async () => {
  // Mensagem genérica: não repassa detalhes de respostas externas para o log.
  console.warn("Falha ao buscar o Instagram; feed desligado neste deploy.");
  await save([]);
});
