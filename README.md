# Tia Miris — site

Landing page das aulas particulares de natação infantil da **Tia Miris** (Natal e Parnamirim-RN), publicada no GitHub Pages em **https://tiamiris.com.br**.

Site estático: HTML, CSS e JavaScript servidos como estão. A LP é imersiva (DESIGN-2, um "mergulho" do raso ao fundo do mar): o oceano é three.js e as criaturas/reveals usam GSAP + ScrollTrigger. Só o oceano passa por um build (esbuild), e o arquivo gerado fica commitado, então o deploy continua sem build. As fontes (Nunito e Inter, licença OFL) ficam no próprio repositório.

## Estrutura

| Caminho | O que é |
| --- | --- |
| `index.html` | A home (LP). Header, rodapé e JSON-LD (`@graph`) são reescritos por `npm run pages` entre os marcadores `<!-- partial:* -->` e `<!-- jsonld -->`; o `FAQPage` sai do FAQ visível |
| `src/pages/*.mjs` → `<slug>/index.html` | Páginas internas (copy da MKT-6) e `/privacidade/`. `npm run pages` gera o HTML com head próprio, breadcrumb, resposta rápida, FAQ e `@graph` (WebSite, negócio, Services, WebPage, BreadcrumbList, FAQPage e Article no guia). O HTML gerado é commitado |
| `src/partials/` | Header e rodapé compartilhados (`{{WA}}` = link do WhatsApp da página, `{{P}}` = prefixo do `data-cta`) |
| `assets/js/site.js` | Comum a todas as páginas: ano do rodapé, evento de clique nos CTAs e Cloudflare Web Analytics |
| `assets/css/styles.css` | Estilos. A paleta da DESIGN-1 fica em custom properties `--tm-*` |
| `assets/js/main.js` | Só na home: feed do Instagram, loops/reveals com GSAP e carregamento do oceano |
| `src/ocean.js` → `assets/js/ocean.js` | Oceano three.js (fundo/fog por profundidade, câmera ligada ao scroll, bolhas, cardumes, partículas). Gerado com `npm run build` |
| `assets/vendor/` | GSAP 3.15.1 + ScrollTrigger (licença padrão sem custo da GSAP), copiados com `npm run vendor` |
| `assets/img/marine/` | Kit Marinho da DESIGN-2 (SVG) |
| `scripts/check-html.mjs` | Checagens de todas as páginas antes do push (1 H1, title/description únicos, canonical, `@graph` válido e sem endereço/avaliação/pessoa/preço, FAQPage = FAQ visível, `data-cta` nos links do WhatsApp, páginas geradas atualizadas): `npm run check` |
| `scripts/sitemap.mjs` | Gera o `sitemap.xml` no deploy, com `lastmod` = data do último commit no arquivo-fonte da rota (`index.html` na home, `src/pages/<slug>.mjs` nas internas) |
| `robots.txt`, `llms.txt` | SEO técnico e GEO (crawlers de IA liberados) |
| `CNAME` | Domínio `tiamiris.com.br` |
| `data/instagram.json` | Posts do Instagram, gerados no deploy (vazio no repositório) |
| `scripts/fetch-instagram.mjs` | Busca os posts pela Instagram Graph API |
| `.github/workflows/deploy.yml` | Monta o site, busca o feed e publica no Pages (push na `main`, a cada 6 h e manual) |

## Rodar localmente

```sh
python3 -m http.server 8000
# abra http://localhost:8000
```

Depois de mexer em `src/ocean.js`, `src/pages/`, `src/partials/` ou no FAQ da home (Node 22+):

```sh
npm ci
npm run build   # gera assets/js/ocean.js
npm run pages   # gera as páginas internas e sincroniza header/rodapé/JSON-LD da home
npm run check
```

Página nova: crie `src/pages/<slug>.mjs` (veja as existentes), rode `npm run pages` e commite a pasta gerada. O deploy copia todas as pastas de `src/pages` e inclui a página no sitemap.

### Analytics (Cloudflare Web Analytics)

- Sem cookies e sem dado pessoal; conta visitas por página. O token fica em `assets/js/site.js` (`CF_BEACON_TOKEN`). Para trocar: dash.cloudflare.com > Analytics & Logs > Web Analytics > tiamiris.com.br > Manage site > JS Snippet, e copie o valor de `token`.
- O beacon só carrega depois do `load` e só em `tiamiris.com.br` (localhost e testes não contam visita).
- Cliques nos CTAs (`data-cta="<página>-<posição>"`, ex.: `home-hero`, `bebes-final`) vão para `window.dataLayer` como `{event: "cta_click", cta, destino, pagina}`. O Cloudflare Web Analytics não tem eventos personalizados, então esses cliques ficam prontos para uma ferramenta de eventos, se for escolhida.
- **Cliques no WhatsApp por página:** em `tiamiris.com.br`, o clique passa por `/wa/<origem>/` (`home`, `natacao-para-bebes`, …; gerado por `npm run pages`, `noindex` e fora do sitemap), que conta uma visita no Cloudflare e segue para o `wa.me` com a mensagem da página. No painel, filtre **Path** começando com `/wa/` para comparar os cliques por página de origem. A origem vem de `data-wa` no `<body>`; o 404 não tem e vai direto. Custo: ~0,5–1,5 s a mais até abrir o WhatsApp.

### Movimento, performance e acessibilidade

- O oceano three.js só carrega depois do `load` e da primeira interação (scroll, toque, mouse ou teclado), em momento ocioso. Até lá fica o gradiente CSS de profundidade + os SVGs, que também são o fallback sem WebGL2.
- DPR limitado a 1.5, sem antialias abaixo de 768px, 180/60 bolhas (desktop/mobile), cerca de 5 a 7 draw calls, pausa com a aba oculta ou a página saindo (pagehide).
- Não carrega em aparelho fraco ou com economia de dados: `saveData`/2G, `hardwareConcurrency` < 4 ou `deviceMemory` < 4. As páginas internas não têm oceano.
- Peixes, bolhas e águas-vivas ficam em loop contínuo desde o início; o ScrollTrigger cuida só da descida, da tartaruga, da linha de correnteza, e dos reveals (só opacidade e deslocamento: nada sai da ordem de Tab, e o bloco aparece na hora se receber foco).
- Sem WebGL2 ou com `prefers-reduced-motion: reduce`, nem o GSAP/ScrollTrigger é baixado (zero rAF), nada anima e o oceano não carrega: fica um quadro estático com todo o texto visível. Se a preferência mudar durante o uso, os tweens e gatilhos são revertidos e o oceano para de vez (também ao voltar de uma aba oculta).

## Publicação (uma vez)

1. **Settings → Pages → Build and deployment → Source: GitHub Actions.**
2. **DNS do domínio** `tiamiris.com.br`:
   - registros `A` do apex para `185.199.108.153`, `185.199.109.153`, `185.199.110.153` e `185.199.111.153`;
   - `CNAME` de `www` para `lucasmiqueias.github.io`.
3. Depois que o DNS propagar: **Settings → Pages → Custom domain** = `tiamiris.com.br` e marcar **Enforce HTTPS**.

## Ativar o feed do Instagram

Enquanto não houver token, a seção do Instagram mostra só o botão para o perfil @titiamiris. Para mostrar os últimos posts:

1. A conta @titiamiris precisa ser **profissional** (Business ou Creator).
2. Criar um app no [Meta for Developers](https://developers.facebook.com/) com o produto **Instagram** e gerar um **token de longa duração** com a permissão de leitura de mídia (`instagram_business_basic` no login do Instagram, ou `instagram_basic` + `pages_show_list` no login do Facebook).
3. Em **Settings → Secrets and variables → Actions**, criar:
   - `IG_ACCESS_TOKEN`: o token de longa duração;
   - `IG_USER_ID`: só se o token for do login do Facebook (o ID da conta do Instagram). Com token do login do Instagram, deixe sem.
4. Rodar o workflow **Deploy GitHub Pages** manualmente (Actions → Run workflow).

O token fica só no secret do GitHub e é usado no deploy, nunca vai para o navegador. As imagens são copiadas para o site a cada deploy, e o workflow atualiza o feed a cada 6 horas. O token de longa duração vale 60 dias e precisa ser renovado antes de vencer. Se a API falhar, o deploy continua e a página volta para o botão do perfil.

## Pendências de conteúdo (dados do owner)

Hoje o texto diz "confirmar pelo WhatsApp" onde faltam dados:

- idades atendidas (a partir de quantos meses), duração das aulas e horários;
- faixa de preço;
- formação e experiência da Tia Miris (seção "Quem é a Tia Miris");
- bairros atendidos em Natal e Parnamirim;
- detalhes de segurança (proporção de alunos por professora, temperatura da água);
- link do Google Meu Negócio (entra em `sameAs` no JSON-LD);
