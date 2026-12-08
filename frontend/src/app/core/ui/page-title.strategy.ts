import { DOCUMENT, Injectable, inject } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterStateSnapshot, TitleStrategy } from '@angular/router';

export const APP_NAME = 'Meu Cofrinho';

/** Endereço oficial do site. O mesmo site responde em firebaseapp.com, que não deve ser indexado. */
export const SITE_URL = 'https://meu-cofrinho-app.web.app';

/** "Compras · Meu Cofrinho": o título da rota vem primeiro, que é o que aparece na aba estreita. */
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

/**
 * Título da aba do navegador (e do histórico) por tela, a partir do `title` de cada rota.
 * Leitores de tela anunciam o título ao trocar de página, então isso também é acessibilidade.
 *
 * A cada troca de tela também atualiza o `<link rel="canonical">`: o site é uma aplicação de uma
 * página só, então o index.html não sabe qual tela está aberta; o Google lê o link depois de rodar
 * o JavaScript.
 */
@Injectable({ providedIn: 'root' })
export class PageTitleStrategy extends TitleStrategy {
  private readonly title = inject(Title);
  private readonly document = inject(DOCUMENT);

  override updateTitle(snapshot: RouterStateSnapshot): void {
    this.title.setTitle(pageTitle(this.buildTitle(snapshot)));
    this.updateCanonical(canonicalUrl(snapshot.url));
  }

  private updateCanonical(href: string): void {
    let link = this.document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!link) {
      link = this.document.createElement('link');
      link.rel = 'canonical';
      this.document.head.appendChild(link);
    }
    link.href = href;
  }
}
