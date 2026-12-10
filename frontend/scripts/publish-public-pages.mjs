// Grava um HTML de cada página pública (roda sozinho depois do npm run build, D-228).
// O site é uma aplicação de uma página só: sem isto, todo endereço entrega o mesmo index.html, com o título
// "Cabe no Cartão" e a prévia genérica do app. O Google só vê o título certo depois de rodar o JavaScript, e o
// WhatsApp e as redes sociais nunca rodam. Cada página ganha www/browser/<página>/index.html, com o título,
// a descrição, o canonical e a prévia dela; o Firebase Hosting entrega esse arquivo em /<página>
// (trailingSlash: false no firebase.json). O index.html não muda: o service worker confere o hash dele.
// Os dados vêm de src/app/core/seo.ts, os mesmos das rotas: o Node lê o TypeScript direto (Node 22.18 ou mais novo).
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { PUBLIC_PAGES, SITE_URL, publicPageHtml } from '../src/app/core/seo.ts';

const browser = new URL('../www/browser/', import.meta.url);
const pages = Object.values(PUBLIC_PAGES);

// O sitemap e o PUBLIC_PAGES listam as mesmas páginas: uma página nova esquecida em um dos dois para o build
const sitemap = readFileSync(new URL('../public/sitemap.xml', import.meta.url), 'utf8');
const inSitemap = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]).sort();
const expected = pages.map((page) => `${SITE_URL}/${page.path}`).sort();
if (inSitemap.join() !== expected.join()) {
  console.error(
    'O public/sitemap.xml e o PUBLIC_PAGES (src/app/core/seo.ts) não listam as mesmas páginas.',
  );
  console.error(`No sitemap: ${inSitemap.join(', ')}`);
  console.error(`No PUBLIC_PAGES: ${expected.join(', ')}`);
  process.exit(1);
}

const index = readFileSync(new URL('index.html', browser), 'utf8');
for (const page of pages) {
  const folder = new URL(`${page.path}/`, browser);
  mkdirSync(folder, { recursive: true });
  writeFileSync(new URL('index.html', folder), publicPageHtml(index, page));
}
console.log(`HTML de ${pages.length} páginas públicas gravado em www/browser/<página>/index.html`);
