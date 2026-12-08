import { DOCUMENT } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { RouterStateSnapshot } from '@angular/router';
import { PageTitleStrategy, canonicalUrl, pageTitle } from './page-title.strategy';

describe('pageTitle', () => {
  it('should put the screen name first and the app name after', () => {
    expect(pageTitle('Compras')).toBe('Compras · Meu Cofrinho');
  });

  it('should use only the app name when the route has no title', () => {
    expect(pageTitle(undefined)).toBe('Meu Cofrinho');
  });
});

describe('canonicalUrl', () => {
  it('should use the official address and drop the query string', () => {
    expect(canonicalUrl('/login?returnUrl=%2Finicio')).toBe('https://meu-cofrinho-app.web.app/login');
  });

  it('should drop the fragment', () => {
    expect(canonicalUrl('/privacidade#dados')).toBe('https://meu-cofrinho-app.web.app/privacidade');
  });

  it('should keep the root as a slash', () => {
    expect(canonicalUrl('/')).toBe('https://meu-cofrinho-app.web.app/');
    expect(canonicalUrl('')).toBe('https://meu-cofrinho-app.web.app/');
  });
});

describe('PageTitleStrategy', () => {
  function navigate(url: string): void {
    const strategy = TestBed.inject(PageTitleStrategy);
    // Sem título de rota: só o endereço importa aqui
    strategy.updateTitle({ url, root: { children: [], data: {} } } as unknown as RouterStateSnapshot);
  }

  function canonicalLinks(): HTMLLinkElement[] {
    return Array.from(TestBed.inject(DOCUMENT).head.querySelectorAll('link[rel="canonical"]'));
  }

  afterEach(() => canonicalLinks().forEach((link) => link.remove()));

  it('should set the title and a single canonical link that follows the navigation', () => {
    navigate('/termos');
    navigate('/privacidade?x=1');

    expect(TestBed.inject(Title).getTitle()).toBe('Meu Cofrinho');
    const links = canonicalLinks();
    expect(links.length).toBe(1);
    expect(links[0].href).toBe('https://meu-cofrinho-app.web.app/privacidade');
  });
});
