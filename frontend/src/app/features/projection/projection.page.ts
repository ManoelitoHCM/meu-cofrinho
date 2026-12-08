import { CurrencyPipe } from '@angular/common';
import { Component, Injector, computed, inject, resource } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  IonButton,
  IonContent,
  IonHeader,
  IonItem,
  IonList,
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
import { reloadAndWait } from '../../core/ui/reload';
import { StatementMonthPipe } from '../../core/ui/statement-month.pipe';
import { InvoiceService } from '../invoices/invoice.service';
import { savingsByMonth } from '../planning/planning';
import { PlanningService } from '../planning/planning.service';

/**
 * Próximos 12 meses: quanto sai em cada um (parcelas, contas fixas e o que o planejamento
 * separa para guardar, D-198).
 * Barras em CSS, sem biblioteca de gráfico: horizontais leem bem no celular.
 * Tocar num mês abre a tela do mês (/projecao/2027-03) com as compras e contas de cada cartão.
 */
@Component({
  selector: 'app-projection',
  imports: [
    CurrencyPipe,
    RouterLink,
    StatementMonthPipe,
    IonHeader,
    IonToolbar,
    IonTitle,
    IonContent,
    IonRefresher,
    IonRefresherContent,
    IonItem,
    IonList,
    IonButton,
    IonSkeletonText,
    IonText,
  ],
  styles: `
    .legend {
      display: flex;
      flex-wrap: wrap;
      gap: 4px 16px;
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
    .month-list {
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
    .savings {
      background: var(--ion-color-success);
    }
    .budget-mark {
      position: absolute;
      top: 0;
      bottom: 0;
      width: 2px;
      background: var(--ion-color-dark);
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
          @if (hasSavings()) {
            <span style="--swatch: var(--ion-color-success)">Guardar</span>
          }
          <span style="--swatch: var(--ion-color-dark)">Teto</span>
        </div>

        <ion-list class="month-list" lines="full">
          @for (month of data.months; track month.statementMonth) {
            <ion-item button detail [routerLink]="['/projecao', month.statementMonth]">
              <div class="month">
                <div class="month-header">
                  <strong>{{ month.statementMonth | statementMonth: 'short' }}</strong>
                  <span class="money" [class.over]="month.budget?.overBudget">{{
                    total(month) | currency
                  }}</span>
                </div>
                <div class="track">
                  <div
                    class="cards"
                    [class.over]="month.budget?.overBudget"
                    [style.width.%]="percent(month.cardsTotal)"
                  ></div>
                  <div class="others" [style.width.%]="percent(month.otherFixedExpenses)"></div>
                  <div class="savings" [style.width.%]="percent(saving(month))"></div>
                  @if (month.budget) {
                    <div class="budget-mark" [style.left.%]="percent(month.budget.budget)"></div>
                  }
                </div>
              </div>
            </ion-item>
          }
        </ion-list>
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
  private readonly planning = inject(PlanningService);
  private readonly injector = inject(Injector);
  private visited = false;

  /**
   * Faturas e contas de cada mês, mais o que guardar em cada um. Se o planejamento falhar,
   * a projeção aparece sem o "Guardar": as faturas são o principal.
   */
  protected readonly projection = resource({
    loader: async () => {
      const [projection, planning] = await Promise.all([
        this.invoices.projection(12),
        this.planning.summary().catch(() => null),
      ]);
      return { months: projection.months, savings: savingsByMonth(planning?.months ?? []) };
    },
  });

  /** A legenda "Guardar" só aparece se algum mês tiver o que guardar. */
  protected readonly hasSavings = computed(() =>
    Array.from(this.projection.value()?.savings.values() ?? []).some((value) => value > 0),
  );

  /** Escala das barras: o maior valor entre totais e tetos vira 100%. */
  private readonly scale = computed(() => {
    const months: Month[] = this.projection.value()?.months ?? [];
    return Math.max(1, ...months.map((m) => Math.max(this.total(m), m.budget?.budget ?? 0)));
  });

  ionViewWillEnter(): void {
    if (this.visited) {
      this.projection.reload();
    }
    this.visited = true;
  }

  /** O que guardar no mês, pelo planejamento (zero sem meta e sem viagem). */
  protected saving(month: Month): number {
    return this.projection.value()?.savings.get(month.statementMonth) ?? 0;
  }

  /** Faturas e contas do mês mais o que guardar, somados em centavos. */
  protected total(month: Month): number {
    return (Math.round(month.total * 100) + Math.round(this.saving(month) * 100)) / 100;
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
