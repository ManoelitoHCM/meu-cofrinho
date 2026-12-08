import { Component, DestroyRef, inject } from '@angular/core';
import { Meta } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import { IonButton, IonContent } from '@ionic/angular';

/**
 * Endereço que não existe (link quebrado, digitação errada). Antes, qualquer endereço desconhecido
 * caía no início sem explicação; agora a pessoa entende o que houve e tem um caminho de volta.
 *
 * O Firebase responde 200 para qualquer endereço (é um app de página única), então a página pede
 * aos buscadores que não a indexem (noindex), como fariam com um 404 de verdade.
 */
@Component({
  selector: 'app-not-found',
  imports: [RouterLink, IonContent, IonButton],
  styles: `
    main {
      max-width: 400px;
      margin: 0 auto;
      padding-top: 15vh;
      text-align: center;
    }
    .code {
      margin: 0;
      font-family: var(--app-font-display);
      font-size: 4rem;
      font-weight: 500;
      letter-spacing: -0.02em;
      color: var(--ion-color-primary);
    }
    h1 {
      margin: 0 0 8px;
      font-size: 1.4rem;
    }
    p {
      color: var(--ion-color-medium);
    }
  `,
  template: `
    <ion-content class="ion-padding">
      <main>
        <p class="code" aria-hidden="true">404</p>
        <h1>Página não encontrada</h1>
        <p>O endereço pode ter mudado ou foi digitado errado.</p>
        <ion-button routerLink="/" [replaceUrl]="true">Ir para o início</ion-button>
      </main>
    </ion-content>
  `,
})
export class NotFoundPage {
  constructor() {
    const meta = inject(Meta);
    meta.updateTag({ name: 'robots', content: 'noindex' });
    inject(DestroyRef).onDestroy(() => meta.removeTag("name='robots'"));
  }
}
