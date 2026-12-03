import { CurrencyPipe } from '@angular/common';
import { Component, Injector, computed, inject, resource } from '@angular/core';
import {
  IonAccordion,
  IonAccordionGroup,
  IonButton,
  IonContent,
  IonHeader,
  IonItem,
  IonLabel,
  IonList,
  IonNote,
  IonRefresher,
  IonRefresherContent,
  IonSkeletonText,
  IonText,
  IonTitle,
  IonToolbar,
  RefresherCustomEvent,
} from '@ionic/angular';

import { Month } from '../../core/api/generated/models';
import { problemMessage } from '../../core/api/problem-message';
import { BudgetBarComponent } from '../../core/ui/budget-bar.component';
import { reloadAndWait } from '../../core/ui/reload';
import { StatementMonthPipe } from '../../core/ui/statement-month.pipe';
import { InvoiceService } from '../invoices/invoice.service';

/**
 * Próximos 12 meses: quanto já está comprometido em cada um (parcelas + contas fixas).
 * Barras em CSS, sem biblioteca de gráfico: horizontais leem bem no celular.
 * Tocar num mês mostra o total por cartão e o uso do teto.
 */
@Component({
  selector: 'app-projection',
  imports: [
    CurrencyPipe,
    StatementMonthPipe,
    BudgetBarComponent,
    IonHeader,
    IonToolbar,
    IonTitle,
    IonContent,
    IonRefresher,
    IonRefresherContent,
    IonAccordionGroup,
    IonAccordion,
    IonItem,
    IonLabel,
    IonList,
    IonNote,
    IonButton,
    IonSkeletonText,
    IonText,
  ],
  styles: `
    .legend {
      display: flex;
      gap: 16px;
      padding: 12px 20px 4px;
      font-size: 0.8rem;
      color: var(--ion-color-medium);
    }
    .legend span::before {
      content: '';
      display: inline-block;
      width: 10px;
      height: 10px;
      margin-inline-end: 6px;
      border-radius: 2px;
      background: var(--swatch);
    }
    ion-accordion-group {
      margin: 8px 16px 16px;
      border-radius: var(--app-radius);
      box-shadow: var(--app-shadow);
      border: 1px solid var(--app-border);
      overflow: hidden;
    }
    .month {
      width: 100%;
      padding: 10px 0;
    }
    .month-header {
      display: flex;
      justify-content: space-between;
      margin-bottom: 6px;
    }
    .month-header strong {
      text-transform: capitalize;
    }
    .over {
      color: var(--ion-color-danger);
    }
    .track {
      position: relative;
      display: flex;
      height: 10px;
      border-radius: 5px;
      background: var(--ion-color-light);
      overflow: hidden;
    }
    .cards {
      background: var(--ion-color-primary);
    }
    .cards.over {
      background: var(--ion-color-danger);
    }
    .others {
      background: var(--ion-color-tertiary);
    }
    .budget-mark {
      position: absolute;
      top: 0;
      bottom: 0;
      width: 2px;
      background: var(--ion-color-dark);
    }
    .details {
      padding: 0 16px 16px;
    }
  `,
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-title>Projeção</ion-title>
      </ion-toolbar>
    </ion-header>

    <ion-content>
      <ion-refresher slot="fixed" (ionRefresh)="refresh($event)">
        <ion-refresher-content />
      </ion-refresher>

      @if (projection.value(); as data) {
        <div class="legend">
          <span style="--swatch: var(--ion-color-primary)">Cartões</span>
          <span style="--swatch: var(--ion-color-tertiary)">Contas fora do cartão</span>
          <span style="--swatch: var(--ion-color-dark)">Teto</span>
        </div>

        <ion-accordion-group>
          @for (month of data.months; track month.statementMonth) {
            <ion-accordion [value]="month.statementMonth">
              <ion-item slot="header">
                <div class="month">
                  <div class="month-header">
                    <strong>{{ month.statementMonth | statementMonth: 'short' }}</strong>
                    <span class="money" [class.over]="month.budget?.overBudget">{{ month.total | currency }}</span>
                  </div>
                  <div class="track">
                    <div
                      class="cards"
                      [class.over]="month.budget?.overBudget"
                      [style.width.%]="percent(month.cardsTotal)"
                    ></div>
                    <div class="others" [style.width.%]="percent(month.otherFixedExpenses)"></div>
                    @if (month.budget) {
                      <div class="budget-mark" [style.left.%]="percent(month.budget.budget)"></div>
                    }
                  </div>
                </div>
              </ion-item>
              <div slot="content" class="details">
                <ion-list lines="inset">
                  @for (card of month.cards; track card.cardId) {
                    <ion-item>
                      <ion-label>{{ card.cardName }}</ion-label>
                      <ion-note slot="end" class="money">{{ card.total | currency }}</ion-note>
                    </ion-item>
                  }
                  @if (month.otherFixedExpenses > 0) {
                    <ion-item>
                      <ion-label>Contas fora do cartão</ion-label>
                      <ion-note slot="end" class="money">{{ month.otherFixedExpenses | currency }}</ion-note>
                    </ion-item>
                  }
                </ion-list>
                @if (month.budget; as budget) {
                  <p>Teto dos cartões</p>
                  <app-budget-bar [budget]="budget" />
                }
              </div>
            </ion-accordion>
          }
        </ion-accordion-group>
      } @else if (projection.error()) {
        <div class="ion-padding ion-text-center">
          <ion-text color="danger"><p>{{ errorMessage() }}</p></ion-text>
          <ion-button fill="outline" (click)="projection.reload()">Tentar de novo</ion-button>
        </div>
      } @else {
        <div class="ion-padding">
          @for (i of [1, 2, 3, 4, 5]; track i) {
            <ion-skeleton-text animated style="width: 100%; height: 24px; margin-bottom: 16px" />
          }
        </div>
      }
    </ion-content>
  `,
})
export class ProjectionPage {
  private readonly invoices = inject(InvoiceService);
  private readonly injector = inject(Injector);
  private visited = false;

  protected readonly projection = resource({ loader: () => this.invoices.projection(12) });

  /** Escala das barras: o maior valor entre totais e tetos vira 100%. */
  private readonly scale = computed(() => {
    const months: Month[] = this.projection.value()?.months ?? [];
    return Math.max(1, ...months.map((m) => Math.max(m.total, m.budget?.budget ?? 0)));
  });

  ionViewWillEnter(): void {
    if (this.visited) {
      this.projection.reload();
    }
    this.visited = true;
  }

  protected percent(value: number): number {
    return (value / this.scale()) * 100;
  }

  protected errorMessage(): string {
    return problemMessage(this.projection.error());
  }

  protected async refresh(event: RefresherCustomEvent): Promise<void> {
    await reloadAndWait(this.projection, this.injector);
    await event.target.complete();
  }
}
