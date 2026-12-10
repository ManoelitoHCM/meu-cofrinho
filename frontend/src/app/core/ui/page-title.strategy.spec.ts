import { DOCUMENT } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Meta, Title } from '@angular/platform-browser';
import { RouterStateSnapshot } from '@angular/router';
import { DEFAULT_DESCRIPTION } from '../seo';
import { PageTitleStrategy } from './page-title.strategy';

describe('PageTitleStrategy', () => {
  // Sem título de rota: só o endereço e a descrição importam aqui
  function navigate(url: string, description?: string): void {
    const child = { outlet: 'primary', data: description ? { description } : {}, children: [] };
    const root = { outlet: 'primary', data: {}, children: [child] };
    TestBed.inject(PageTitleStrategy).updateTitle({ url, root } as unknown as RouterStateSnapshot);
  }

  function description(): string | undefined {
    return TestBed.inject(Meta).getTag('name="description"')?.content;
  }

  function canonicalLinks(): HTMLLinkElement[] {
    return Array.from(TestBed.inject(DOCUMENT).head.querySelectorAll('link[rel="canonical"]'));
  }

  afterEach(() => canonicalLinks().forEach((link) => link.remove()));

  it('should set the title and a single canonical link that follows the navigation', () => {
    navigate('/termos');
    navigate('/privacidade?x=1');

    expect(TestBed.inject(Title).getTitle()).toBe('Cabe no Cartão');
    const links = canonicalLinks();
    expect(links.length).toBe(1);
    expect(links[0].href).toBe('https://meu-cofrinho-app.web.app/privacidade');
  });

  it('should use the description of the route and go back to the default one on other screens', () => {
    navigate('/melhor-dia-de-compra', 'Qual cartão dá mais prazo hoje.');
    expect(description()).toBe('Qual cartão dá mais prazo hoje.');

    navigate('/termos');
    expect(description()).toBe(DEFAULT_DESCRIPTION);
  });
});
