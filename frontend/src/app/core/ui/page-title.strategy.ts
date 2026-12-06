import { Injectable, inject } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterStateSnapshot, TitleStrategy } from '@angular/router';

export const APP_NAME = 'Meu Cofrinho';

/** "Compras · Meu Cofrinho": o título da rota vem primeiro, que é o que aparece na aba estreita. */
export function pageTitle(routeTitle: string | undefined): string {
  return routeTitle ? `${routeTitle} · ${APP_NAME}` : APP_NAME;
}

/**
 * Título da aba do navegador (e do histórico) por tela, a partir do `title` de cada rota.
 * Leitores de tela anunciam o título ao trocar de página, então isso também é acessibilidade.
 */
@Injectable({ providedIn: 'root' })
export class PageTitleStrategy extends TitleStrategy {
  private readonly title = inject(Title);

  override updateTitle(snapshot: RouterStateSnapshot): void {
    this.title.setTitle(pageTitle(this.buildTitle(snapshot)));
  }
}
