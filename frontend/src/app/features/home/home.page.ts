import { Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  IonBadge,
  IonContent,
  IonHeader,
  IonItem,
  IonLabel,
  IonList,
  IonTitle,
  IonToolbar,
} from '@ionic/angular';

import { ApiHealthService } from '../../core/health/api-health.service';

/**
 * Tela inicial. Por enquanto só mostra se a API respondeu; o resumo da fatura e do teto
 * entra na etapa 13.
 */
@Component({
  selector: 'app-home',
  imports: [IonHeader, IonToolbar, IonTitle, IonContent, IonList, IonItem, IonLabel, IonBadge],
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-title>Meu Cofrinho</ion-title>
      </ion-toolbar>
    </ion-header>

    <ion-content class="ion-padding">
      <ion-list inset>
        <ion-item>
          <ion-label>API</ion-label>
          @switch (apiStatus()) {
            @case ('online') {
              <ion-badge color="success">conectada</ion-badge>
            }
            @case ('offline') {
              <ion-badge color="danger">fora do ar</ion-badge>
            }
            @default {
              <ion-badge color="medium">verificando…</ion-badge>
            }
          }
        </ion-item>
      </ion-list>
    </ion-content>
  `,
})
export class HomePage {
  /** toSignal assina o Observable e devolve um signal; undefined enquanto a resposta não chega. */
  protected readonly apiStatus = toSignal(inject(ApiHealthService).check());
}
