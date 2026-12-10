import { DEFAULT_DESCRIPTION, PUBLIC_PAGES, canonicalUrl, pageTitle, publicPageHtml } from './seo';

describe('pageTitle', () => {
  it('should put the screen name first and the app name after', () => {
    expect(pageTitle('Compras')).toBe('Compras · Cabe no Cartão');
  });

  it('should use only the app name when the route has no title', () => {
    expect(pageTitle(undefined)).toBe('Cabe no Cartão');
  });
});

describe('canonicalUrl', () => {
  it('should use the official address and drop the query string', () => {
    expect(canonicalUrl('/login?returnUrl=%2Finicio')).toBe(
      'https://meu-cofrinho-app.web.app/login',
    );
  });

  it('should drop the fragment', () => {
    expect(canonicalUrl('/privacidade#dados')).toBe('https://meu-cofrinho-app.web.app/privacidade');
  });

  it('should keep the root as a slash', () => {
    expect(canonicalUrl('/')).toBe('https://meu-cofrinho-app.web.app/');
    expect(canonicalUrl('')).toBe('https://meu-cofrinho-app.web.app/');
  });
});

describe('publicPageHtml', () => {
  // O trecho do index.html que muda, com a mesma quebra de linha do arquivo de verdade
  const INDEX = `<!doctype html>
<html lang="pt-BR">
  <head>
    <title>Cabe no Cartão</title>
    <meta
      name="description"
      content="Descrição do site."
    />
    <meta property="og:url" content="https://meu-cofrinho-app.web.app/" />
    <meta property="og:title" content="Cabe no Cartão: suas faturas sob controle" />
    <meta
      property="og:description"
      content="Prévia do site."
    />
  </head>
  <body><app-root></app-root></body>
</html>`;

  it('should put the title, description, canonical and link preview of the page', () => {
    const html = publicPageHtml(INDEX, PUBLIC_PAGES.bestDay);

    expect(html).toContain('<title>Melhor dia de compra no cartão · Cabe no Cartão</title>');
    expect(html).toContain(`content="${PUBLIC_PAGES.bestDay.description}"`);
    expect(html).toContain(
      '<meta property="og:url" content="https://meu-cofrinho-app.web.app/melhor-dia-de-compra" />',
    );
    expect(html).toContain(
      '<meta property="og:title" content="Melhor dia de compra no cartão · Cabe no Cartão" />',
    );
    expect(html).toContain(
      '<link rel="canonical" href="https://meu-cofrinho-app.web.app/melhor-dia-de-compra" />',
    );
    expect(html.match(/<link rel="canonical"/g)?.length).toBe(1);
    expect(html).not.toContain('Descrição do site.');
    expect(html).not.toContain('Prévia do site.');
    expect(html).toContain('<app-root></app-root>');
  });

  it('should use the site description when the page has none', () => {
    const html = publicPageHtml(INDEX, PUBLIC_PAGES.login);

    expect(html).toContain('<title>Entrar · Cabe no Cartão</title>');
    // Na descrição e na prévia do link
    expect(html.split(DEFAULT_DESCRIPTION).length - 1).toBe(2);
  });

  it('should escape quotes and keep dollar signs as they are', () => {
    const html = publicPageHtml(INDEX, {
      path: 'teste',
      title: 'Cabe "R$ 10"?',
      description: 'De $1 a $2',
    });

    expect(html).toContain('<title>Cabe &quot;R$ 10&quot;? · Cabe no Cartão</title>');
    expect(html).toContain('content="De $1 a $2"');
  });

  it('should fail when the index.html no longer has one of the tags', () => {
    const withoutPreview = INDEX.replace(/<meta property="og:title"[^>]*>/, '');

    expect(() => publicPageHtml(withoutPreview, PUBLIC_PAGES.terms)).toThrow(/og:title/);
  });
});
