import { CurrencyPipe, DecimalPipe } from '@angular/common';
import { Component, computed, input } from '@angular/core';
import { IonProgressBar } from '@ionic/angular';

import { BudgetStatus } from '../api/generated/models';

/**
 * Barra de uso do teto: verde até 80%, amarela até 100%, vermelha quando estoura. O cartão dourado
 * marca o que ainda cabe (D-210, D-236).
 * Usada no início, na fatura e na projeção.
 */
@Component({
  selector: 'app-budget-bar',
  imports: [IonProgressBar, CurrencyPipe, DecimalPipe],
  styles: `
    :host {
      display: block;
    }
    ion-progress-bar {
      height: 8px;
      border-radius: 4px;
    }
    /* O Ionic pinta o fundo com a própria cor da barra, clareada; aqui ele fica neutro. */
    ion-progress-bar::part(track) {
      background: var(--app-raised);
    }
    p {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      margin: 10px 0 0;
      font-size: 0.8125rem;
      color: var(--ion-color-medium);
    }
    .left {
      display: flex;
      align-items: center;
      gap: 6px;
    }
    .over {
      color: var(--ion-color-danger);
      font-weight: 500;
    }
  `,
  template: `
    <ion-progress-bar [value]="fraction()" [color]="color()" aria-label="Uso do teto do cartão" />
    <p>
      @if (budget().overBudget) {
        <span class="over money">Estourou {{ -budget().remaining | currency }}</span>
      } @else {
        <span class="left money"><span class="card-mark" aria-hidden="true"></span>Restam {{ budget().remaining | currency }}</span>
      }
      <span class="money">{{ budget().usagePercent | number: '1.0-1' }}% de {{ budget().budget | currency }}</span>
    </p>
  `,
})
export class BudgetBarComponent {
  readonly budget = input.required<BudgetStatus>();

  protected readonly fraction = computed(() => Math.min(this.budget().usagePercent / 100, 1));
  protected readonly color = computed(() => {
    const usage = this.budget().usagePercent;
    return usage > 100 ? 'danger' : usage >= 80 ? 'warning' : 'success';
  });
}
