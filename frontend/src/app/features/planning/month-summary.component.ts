import { CurrencyPipe } from '@angular/common';
import { Component, computed, input } from '@angular/core';
import { IonItem, IonLabel, IonList, IonListHeader, IonNote, IonText } from '@ionic/angular';

import { PlanningMonth, PlanningTravelGoal } from '../../core/api/generated/models';
import { formatMoney } from '../../core/ui/money';
import { HEALTH_COLORS, monthHealth, toSave, travelBeyondGoal, travelGoalsIn } from './planning';

/**
 * Conta do mês: renda, menos gastos, menos o que guardar, igual ao que fica livre para gastar.
 * Com metas de viagem, o "Guardar" se divide entre cada viagem e a poupança (D-189).
 * Com o saldo inicial, mostra também quanto deve ter na conta no fim do mês (D-233).
 */
@Component({
  selector: 'app-month-summary',
  imports: [CurrencyPipe, IonList, IonListHeader, IonItem, IonLabel, IonNote, IonText],
  styles: `
    .free {
      font-family: var(--app-font-display);
      font-size: 1.4rem;
      font-weight: 500;
    }
    .message {
      margin: 0 0 8px;
      font-size: 0.9rem;
    }
    /* Cada parte do "Guardar", recuada e menor, logo abaixo dele. */
    .split {
      --min-height: 28px;
      --padding-start: 32px;
      font-size: 0.9rem;
    }
    .split ion-label {
      margin: 2px 0;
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
      @if (saving() > 0) {
        <ion-item lines="none">
          <ion-label>Guardar</ion-label>
          <ion-note slot="end" class="money">− {{ saving() | currency }}</ion-note>
        </ion-item>
        @if (month().travelSavings > 0) {
          @for (goal of goals(); track $index) {
            <ion-item lines="none" class="split">
              <ion-label color="medium">{{ goal.name }}{{ goal.shared ? ' (sua parte)' : '' }}</ion-label>
              <ion-note slot="end" class="money">{{ goal.monthlyAmount | currency }}</ion-note>
            </ion-item>
          }
          @if (month().generalSavings > 0) {
            <ion-item lines="none" class="split">
              <ion-label color="medium">Poupança</ion-label>
              <ion-note slot="end" class="money">{{ month().generalSavings | currency }}</ion-note>
            </ion-item>
          }
        }
      }
      <ion-item [lines]="message() || balance() !== null ? 'none' : 'full'">
        <ion-label><strong>Livre para gastar</strong></ion-label>
        <ion-text slot="end" class="money free" [color]="color()">{{ month().freeToSpend | currency }}</ion-text>
      </ion-item>
      @if (balance(); as value) {
        <ion-item [lines]="message() ? 'none' : 'full'">
          <ion-label class="ion-text-wrap">
            Saldo no fim do mês
            <p>Se você não gastar o que está livre</p>
          </ion-label>
          <ion-text slot="end" class="money" [color]="value.amount < 0 ? 'danger' : undefined">
            {{ value.amount | currency }}
          </ion-text>
        </ion-item>
      }
      @if (message(); as text) {
        <ion-item>
          <ion-text [color]="messageColor()"><p class="message">{{ text }}</p></ion-text>
        </ion-item>
      }
    </ion-list>
  `,
})
export class MonthSummaryComponent {
  readonly month = input.required<PlanningMonth>();
  readonly title = input('Este mês');
  /** As metas de viagem do planejamento; o componente mostra só as que pedem parcela no mês. */
  readonly travelGoals = input<PlanningTravelGoal[]>([]);

  private readonly health = computed(() => monthHealth(this.month()));
  protected readonly color = computed(() => HEALTH_COLORS[this.health()]);
  protected readonly saving = computed(() => toSave(this.month()));
  protected readonly goals = computed(() => travelGoalsIn(this.travelGoals(), this.month().month));
  /** Num objeto, para o @if não confundir saldo zero com saldo não informado. */
  protected readonly balance = computed(() => {
    const amount = this.month().estimatedBalance ?? null;
    return amount === null ? null : { amount };
  });
  private readonly beyondGoal = computed(() => travelBeyondGoal(this.month()));

  /** Só fala quando há problema ou quando as viagens passam da meta; no mês tranquilo, o número verde basta. */
  protected readonly message = computed(() => {
    if (this.month().income === 0) {
      return 'Cadastre sua renda para ver quanto sobra.';
    }
    switch (this.health()) {
      case 'negative':
        return 'Os gastos previstos já passam da renda.';
      case 'short':
        return 'Sobra dinheiro, mas não o bastante para guardar tudo o que você planeja.';
    }
    if (this.beyondGoal() > 0) {
      return (
        `As viagens pedem R$ ${formatMoney(this.beyondGoal())} a mais que a meta de guardar. ` +
        'Essa diferença sai do livre para gastar.'
      );
    }
    return null;
  });

  /** O aviso das viagens é só informação: cinza quando o mês está bem. */
  protected readonly messageColor = computed(() =>
    this.health() === 'ok' ? 'medium' : this.color(),
  );
}
