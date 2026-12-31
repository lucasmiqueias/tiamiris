// /privacidade/ — rascunho técnico do SWE (LGPD), para revisão do Marketing.
export default {
  slug: "privacidade",
  order: 90,
  ctaKey: "privacidade",
  related: false,
  cta: false,
  title: "Privacidade e dados | Tia Miris Natação Infantil",
  description: "Como o site da Tia Miris trata dados: sem cookies próprios, contagem de visitas anônima, conversas pelo WhatsApp e fotos de crianças só com autorização.",
  h1: "Privacidade e dados",
  breadcrumb: "Privacidade",
  body: `
      <section class="page-section prose">
        <p>Este site apresenta as aulas particulares de natação infantil da Tia Miris em Natal e Parnamirim-RN. Ele não tem cadastro, formulário nem área de login, e não usa cookies próprios.</p>

        <h2>Contagem de visitas</h2>
        <p>Usamos o Cloudflare Web Analytics para saber quantas pessoas visitam cada página e de onde vêm, de forma agregada. Ele não usa cookies e não identifica quem você é. Também contamos, sem identificar ninguém, os cliques nos botões de WhatsApp, para saber quais partes da página ajudam mais as famílias.</p>

        <h2>WhatsApp e Instagram</h2>
        <p>Os botões de contato abrem o WhatsApp ou o Instagram em uma nova aba. A partir daí, a conversa acontece nesses aplicativos e segue as regras de privacidade deles. As informações que você enviar pelo WhatsApp (como o nome e a idade da criança) são usadas só para combinar as aulas e não são repassadas a terceiros.</p>

        <h2>Fotos de crianças</h2>
        <p>Fotos e vídeos de crianças só são publicados no site ou no Instagram com autorização dos responsáveis. Se você quiser que uma imagem seja retirada, é só pedir pelo WhatsApp.</p>

        <h2>Seus direitos</h2>
        <p>Pela Lei Geral de Proteção de Dados (LGPD), você pode pedir para saber quais dados seus temos, corrigi-los ou apagá-los. Fale com a Tia Miris pelo <a data-cta="privacidade-texto" href="{{WA}}" target="_blank" rel="noopener noreferrer">WhatsApp<span class="sr-only"> (abre em nova aba)</span></a>.</p>
      </section>`
};
