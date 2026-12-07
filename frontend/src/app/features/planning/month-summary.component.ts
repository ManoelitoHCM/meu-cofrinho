import { CurrencyPipe } from '@angular/common';
import { Component, computed, input } from '@angular/core';
import { IonItem, IonLabel, IonList, IonListHeader, IonNote, IonText } from '@ionic/angular';

import { PlanningMonth } from '../../core/api/generated/models';
import { HEALTH_COLORS, monthHealth } from './planning';

/** Conta do mês: renda, menos gastos, menos o que guardar, igual ao que fica livre para gastar. */
@Component({
  selector: 'app-month-summary',
  imports: [CurrencyPipe, IonList, IonListHeader, IonItem, IonLabel, IonNote, IonText],
  styles: `
    .free {
      font-size: 1.25rem;
      font-weight: 600;
    }
    .message {
      margin: 0 0 8px;
      font-size: 0.9rem;
    }
  `,
  template: `
    <ion-list inset>
      <ion-list-header><ion-label>{{ title() }}</ion-label></ion-list-header>
      <ion-item lines="none">
        <ion-label>Renda</ion-label>
        <ion-note slot="end" class="money">{{ month().income | currency }}</ion-note>
      </ion-item>
      <ion-item lines="none">
        <ion-label>Gastos previstos</ion-label>
        <ion-note slot="end" class="money">− {{ month().committed | currency }}</ion-note>
      </ion-item>
      @if (month().savingsTarget > 0) {
        <ion-item lines="none">
          <ion-label>Guardar</ion-label>
          <ion-note slot="end" class="money">− {{ month().savingsTarget | currency }}</ion-note>
        </ion-item>
      }
      <ion-item [lines]="message() ? 'none' : 'full'">
        <ion-label><strong>Livre para gastar</strong></ion-label>
        <ion-text slot="end" class="money free" [color]="color()">{{ month().freeToSpend | currency }}</ion-text>
      </ion-item>
      @if (message(); as text) {
        <ion-item>
          <ion-text [color]="color()"><p class="message">{{ text }}</p></ion-text>
        </ion-item>
      }
    </ion-list>
  `,
})
export class MonthSummaryComponent {
  readonly month = input.required<PlanningMonth>();
  readonly title = input('Este mês');

  private readonly health = computed(() => monthHealth(this.month()));
  protected readonly color = computed(() => HEALTH_COLORS[this.health()]);

  /** Só fala quando há problema; no mês tranquilo, o número verde basta. */
  protected readonly message = computed(() => {
    if (this.month().income === 0) {
      return 'Cadastre sua renda para ver quanto sobra.';
    }
    switch (this.health()) {
      case 'negative':
        return 'Os gastos previstos já passam da renda.';
      case 'short':
        return 'Sobra dinheiro, mas não o bastante para guardar tudo o que a meta pede.';
      default:
        return null;
    }
  });
}
