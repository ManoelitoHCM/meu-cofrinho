/**
 * O que a busca e a prévia de link leem de cada página: nome do site, endereço oficial, título e
 * descrição (D-211, D-228). Não importa nada do Angular: o build (scripts/publish-public-pages.mjs)
 * lê este arquivo direto pelo Node para gravar um HTML de cada página pública.
 */

export const APP_NAME = 'Cabe no Cartão';

/** Endereço oficial do site. O mesmo site responde em firebaseapp.com, que não deve ser indexado. */
export const SITE_URL = 'https://meu-cofrinho-app.web.app';

/** Descrição do site (a mesma do index.html), para as telas sem descrição própria. */
export const DEFAULT_DESCRIPTION =
  'Controle os gastos do cartão de crédito: compras parceladas, teto mensal por cartão, contas fixas e a projeção das próximas faturas.';

/** "Compras · Cabe no Cartão": o título da rota vem primeiro, que é o que aparece na aba estreita. */
export function pageTitle(routeTitle: string | undefined): string {
  return routeTitle ? `${routeTitle} · ${APP_NAME}` : APP_NAME;
}

/**
 * Endereço canônico da tela: o do site oficial, sem a consulta e o fragmento.
 * `/login?returnUrl=%2Finicio` e `/login` são a mesma página para o Google (D-211).
 */
export function canonicalUrl(routerUrl: string): string {
  const path = routerUrl.split(/[?#]/)[0] || '/';
  return SITE_URL + path;
}

/** Página que a busca acha sem login. */
export interface PublicPage {
  path: string;
  title: string;
  description?: string;
}

/**
 * As páginas públicas do sitemap. As rotas (app.routes.ts) pegam daqui o título e a descrição, e o build
 * grava um HTML de cada uma com os mesmos dados (D-228). Página pública nova? Ponha aqui, nas rotas e
 * no public/sitemap.xml.
 */
export const PUBLIC_PAGES = {
  login: { path: 'login', title: 'Entrar' },
  register: { path: 'cadastro', title: 'Criar conta' },
  privacy: { path: 'privacidade', title: 'Política de privacidade' },
  terms: { path: 'termos', title: 'Termos de uso' },
  bestDay: {
    path: 'melhor-dia-de-compra',
    title: 'Melhor dia de compra no cartão',
    description:
      'Calculadora grátis do melhor dia de compra no cartão de crédito: veja qual cartão dá mais prazo para pagar hoje e o melhor dia de cada um.',
  },
  installmentSimulator: {
    path: 'simulador-de-compra-parcelada',
    title: 'Simulador de compra parcelada no cartão',
    description:
      'Simulador grátis de compra parcelada no cartão de crédito: o valor de cada parcela, em qual fatura cai e se cabe no limite e no teto do mês.',
  },
  installmentsGuide: {
    path: 'como-controlar-compras-parceladas',
    title: 'Como controlar compras parceladas no cartão',
    description:
      'Guia para controlar compras parceladas no cartão de crédito: some as próximas faturas, defina um teto por mês e saiba quanto já está comprometido.',
  },
} satisfies Record<string, PublicPage>;

/**
 * O index.html do build com o título, a descrição, o canonical e a prévia do link da página. O resto fica
 * igual: o app abre como sempre e o PageTitleStrategy assume a partir da primeira navegação.
 * Falha se não achar uma das marcas: o index.html mudou e o HTML da página sairia com dados errados.
 */
export function publicPageHtml(indexHtml: string, page: PublicPage): string {
  const title = escapeHtml(pageTitle(page.title));
  const description = escapeHtml(page.description ?? DEFAULT_DESCRIPTION);
  const url = canonicalUrl(`/${page.path}`);

  let html = replaceOnce(indexHtml, /<title>[^<]*<\/title>/, () => `<title>${title}</title>`);
  html = replaceContent(html, /<meta\s+name="description"\s+content="/, description);
  html = replaceContent(html, /<meta\s+property="og:url"\s+content="/, url);
  html = replaceContent(html, /<meta\s+property="og:title"\s+content="/, title);
  html = replaceContent(html, /<meta\s+property="og:description"\s+content="/, description);
  return replaceOnce(html, /<\/head>/, () => `<link rel="canonical" href="${url}" />\n</head>`);
}

/** Troca o valor do `content="..."` que vem logo depois da marca. */
function replaceContent(html: string, marker: RegExp, value: string): string {
  const pattern = new RegExp(`(${marker.source})[^"]*"`);
  return replaceOnce(html, pattern, (_match, start: string) => `${start}${value}"`);
}

/** Troca a primeira ocorrência. A troca é uma função para um "$" no texto não virar padrão de substituição. */
function replaceOnce(
  html: string,
  pattern: RegExp,
  replacement: (match: string, ...groups: string[]) => string,
): string {
  if (!pattern.test(html)) {
    throw new Error(`Não achei ${pattern} no index.html.`);
  }
  return html.replace(pattern, replacement);
}

function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}
