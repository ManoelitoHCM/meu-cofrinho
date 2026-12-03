import { CurrencyPipe, DecimalPipe } from '@angular/common';
import { Component, computed, input } from '@angular/core';
import { IonProgressBar } from '@ionic/angular';

import { BudgetStatus } from '../api/generated/models';

/**
 * Barra de uso do teto: verde até 80%, amarela até 100%, vermelha quando estoura.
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
    p {
      display: flex;
      justify-content: space-between;
      margin: 6px 0 0;
      font-size: 0.8rem;
      color: var(--ion-color-medium);
    }
    .over {
      color: var(--ion-color-danger);
      font-weight: 600;
    }
  `,
  template: `
    <ion-progress-bar [value]="fraction()" [color]="color()" />
    <p>
      @if (budget().overBudget) {
        <span class="over money">Estourou {{ -budget().remaining | currency }}</span>
      } @else {
        <span class="money">Restam {{ budget().remaining | currency }}</span>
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
