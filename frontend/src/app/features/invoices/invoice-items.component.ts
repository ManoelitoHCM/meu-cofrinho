import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, input } from '@angular/core';
import { IonItem, IonLabel, IonList, IonNote } from '@ionic/angular';

import { Item } from '../../core/api/generated/models';

/**
 * Lista de lançamentos de uma fatura (compras e contas fixas), com data, categoria e parcela.
 * Usada na tela da fatura e na tela do mês da projeção.
 */
@Component({
  selector: 'app-invoice-items',
  imports: [CurrencyPipe, DatePipe, IonList, IonItem, IonLabel, IonNote],
  styles: `
    ion-note {
      font-size: 0.95rem;
      color: var(--ion-text-color, #000);
    }
  `,
  template: `
    <ion-list inset>
      @for (item of items(); track item.type + item.sourceId + item.date) {
        <ion-item>
          <ion-label>
            <h2>{{ item.description }}</h2>
            <p>
              {{ item.date | date: 'dd/MM' }}
              @if (item.categoryId && categoryNames().get(item.categoryId); as category) {
                · {{ category }}
              }
              @if (item.type === 'FIXED_EXPENSE') {
                · conta fixa
              } @else if (item.installmentCount && item.installmentCount > 1) {
                · parcela {{ item.installmentNumber }}/{{ item.installmentCount }}
              }
            </p>
          </ion-label>
          <ion-note slot="end" class="money">{{ item.amount | currency }}</ion-note>
        </ion-item>
      }
    </ion-list>
  `,
})
export class InvoiceItemsComponent {
  readonly items = input.required<Item[]>();
  /** id da categoria → nome. Categoria sem nome (apagada) simplesmente não aparece. */
  readonly categoryNames = input<Map<string, string>>(new Map());
}
