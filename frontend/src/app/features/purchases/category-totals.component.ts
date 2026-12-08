import { CurrencyPipe, DecimalPipe } from '@angular/common';
import { Component, computed, input, output } from '@angular/core';
import { IonItem, IonLabel, IonList, IonListHeader, IonProgressBar, IonText } from '@ionic/angular';

import { CategoryTotalsResponse } from '../../core/api/generated/models';
import { WITHOUT_CATEGORY } from './purchase.service';

interface Row {
  /** id da categoria ou WITHOUT_CATEGORY: o mesmo valor do filtro da lista. */
  filter: string;
  name: string;
  total: number;
  itemCount: number;
  /** Fração do total, de 0 a 1. */
  share: number;
}

/**
 * Quanto cada categoria soma nas faturas vigentes, do maior para o menor (D-159).
 * Tocar numa categoria avisa a tela, que abre a lista filtrada por ela.
 */
@Component({
  selector: 'app-category-totals',
  imports: [CurrencyPipe, DecimalPipe, IonList, IonListHeader, IonItem, IonLabel, IonProgressBar, IonText],
  styles: `
    .hint {
      margin: 0 16px;
      font-size: 0.85rem;
    }
    ion-progress-bar {
      height: 6px;
      border-radius: 3px;
      margin-top: 6px;
    }
    /* Largura fixa: assim as barras de todas as linhas têm o mesmo comprimento. */
    .amount {
      text-align: end;
      min-width: 112px;
    }
    .amount p {
      margin: 2px 0 0;
      font-size: 0.8rem;
      color: var(--ion-color-medium);
    }
  `,
  template: `
    @if (rows().length === 0) {
      <div class="ion-padding ion-text-center">
        <ion-text color="medium"><p>Nada nas faturas vigentes ainda.</p></ion-text>
      </div>
    } @else {
      <ion-list inset>
        <ion-list-header>
          <ion-label>
            Faturas vigentes
            <span class="money">· {{ totals().total | currency }}</span>
          </ion-label>
        </ion-list-header>
        @for (row of rows(); track row.filter) {
          <ion-item button detail="false" (click)="selected.emit(row.filter)">
            <ion-label>
              <h2>{{ row.name }}</h2>
              <p>{{ row.itemCount }} {{ row.itemCount === 1 ? 'lançamento' : 'lançamentos' }}</p>
              <ion-progress-bar [value]="row.share" [attr.aria-label]="'Parte de ' + row.name + ' no total'" />
            </ion-label>
            <div slot="end" class="amount">
              <div class="money">{{ row.total | currency }}</div>
              <p>{{ row.share * 100 | number: '1.0-0' }}%</p>
            </div>
          </ion-item>
        }
      </ion-list>
      <ion-text color="medium">
        <p class="hint">
          A fatura aberta de cada cartão e as contas pagas fora do cartão neste mês. Toque numa categoria para ver as
          compras dela.
        </p>
      </ion-text>
    }
  `,
})
export class CategoryTotalsComponent {
  readonly totals = input.required<CategoryTotalsResponse>();
  /** id da categoria → nome. */
  readonly categoryNames = input<Map<string, string>>(new Map());
  /** id da categoria, ou WITHOUT_CATEGORY. */
  readonly selected = output<string>();

  protected readonly rows = computed<Row[]>(() => {
    const { total, categories } = this.totals();
    return categories.map((category) => ({
      filter: category.categoryId ?? WITHOUT_CATEGORY,
      name: category.categoryId ? (this.categoryNames().get(category.categoryId) ?? 'Categoria') : 'Sem categoria',
      total: category.total,
      itemCount: category.itemCount,
      share: total > 0 ? category.total / total : 0,
    }));
  });
}
