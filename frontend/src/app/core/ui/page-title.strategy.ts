import { DOCUMENT, Injectable, inject } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import {
  ActivatedRouteSnapshot,
  PRIMARY_OUTLET,
  RouterStateSnapshot,
  TitleStrategy,
} from '@angular/router';

import { DEFAULT_DESCRIPTION, canonicalUrl, pageTitle } from '../seo';

/** `data.description` da rota mais interna que tiver uma, seguindo o caminho principal. */
export function routeDescription(snapshot: RouterStateSnapshot): string | undefined {
  let description: string | undefined;
  let route: ActivatedRouteSnapshot | undefined = snapshot.root;
  while (route) {
    description = (route.data?.['description'] as string | undefined) ?? description;
    route = route.children?.find((child) => child.outlet === PRIMARY_OUTLET);
  }
  return description;
}

/**
 * Título da aba do navegador (e do histórico) por tela, a partir do `title` de cada rota.
 * Leitores de tela anunciam o título ao trocar de página, então isso também é acessibilidade.
 *
 * A cada troca de tela também atualiza o `<link rel="canonical">` e a descrição
 * (`data.description` da rota, D-212): o site é uma aplicação de uma página só, então o
 * index.html não sabe qual tela está aberta; o Google lê os dois depois de rodar o JavaScript.
 */
@Injectable({ providedIn: 'root' })
export class PageTitleStrategy extends TitleStrategy {
  private readonly title = inject(Title);
  private readonly meta = inject(Meta);
  private readonly document = inject(DOCUMENT);

  override updateTitle(snapshot: RouterStateSnapshot): void {
    this.title.setTitle(pageTitle(this.buildTitle(snapshot)));
    this.meta.updateTag({
      name: 'description',
      content: routeDescription(snapshot) ?? DEFAULT_DESCRIPTION,
    });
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
