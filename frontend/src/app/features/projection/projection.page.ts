import { CurrencyPipe } from '@angular/common';
import { Component, Injector, computed, inject, resource } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  IonButton,
  IonCard,
  IonCardContent,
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
import { monthOf } from '../report/report-text';
import { chartOf } from './projection-chart';

/**
 * Próximos 12 meses: quanto sai em cada um (parcelas, contas fixas e o que o planejamento
 * separa para guardar, D-198).
 * No topo, o gráfico do total e dos cartões, com o mês mais pesado (D-210). Embaixo, uma linha por
 * mês com as barras em CSS (horizontais leem bem no celular) e a marca do teto.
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
    IonCard,
    IonCardContent,
    IonItem,
    IonList,
    IonButton,
    IonSkeletonText,
    IonText,
  ],
  styles: `
    ion-card-content {
      padding: 20px;
    }
    ion-card-content p.label {
      margin: 0;
      font-size: 0.875rem;
      color: var(--ion-color-medium);
    }
    ion-card-content p.heaviest {
      margin: 2px 0 0;
      font-size: 1.75rem;
      line-height: 1.15;
      color: var(--ion-text-color);
    }
    .chart {
      position: relative;
      height: 160px;
      margin-top: 16px;
    }
    .chart svg {
      display: block;
      width: 100%;
      height: 100%;
      overflow: visible;
    }
    .chart path {
      fill: none;
      vector-effect: non-scaling-stroke;
      stroke-linecap: round;
      stroke-linejoin: round;
    }
    .chart .total {
      stroke: var(--app-text-muted);
      stroke-width: 2;
    }
    .chart .cards {
      stroke: var(--ion-color-primary);
      stroke-width: 2.5;
    }
    .chart .area {
      fill: rgba(var(--ion-color-primary-rgb), 0.08);
      stroke: none;
    }
    .dot {
      position: absolute;
      width: 10px;
      height: 10px;
      margin: -5px 0 0 -5px;
      border-radius: 50%;
      background: var(--app-surface);
      box-shadow: inset 0 0 0 2px var(--ion-color-danger);
    }
    .axis {
      position: relative;
      height: 16px;
      margin-top: 8px;
      font-size: 0.6875rem;
      color: var(--app-text-muted);
    }
    .axis span {
      position: absolute;
      top: 0;
      transform: translateX(-50%);
    }
    .legend {
      display: flex;
      flex-wrap: wrap;
      gap: 4px 16px;
      margin-top: 12px;
      font-size: 0.8125rem;
      color: var(--ion-color-medium);
    }
    .legend span {
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }
    .legend i {
      display: inline-block;
      width: 12px;
      height: 0;
      border-top: 2px solid var(--swatch);
    }
    .dot-legend {
      width: 10px;
      height: 10px;
      border-radius: 50%;
      box-shadow: inset 0 0 0 2px var(--ion-color-danger);
    }
    .legend i.mark {
      width: 2px;
      height: 12px;
      border-top: 0;
      border-radius: 1px;
      background: var(--ion-text-color);
    }
    .legend b {
      display: inline-block;
      width: 10px;
      height: 10px;
      border-radius: 3px;
      background: var(--swatch);
    }
    .bars-legend {
      margin: 20px 20px 0;
    }
    .month-list {
      margin: 8px 16px 16px;
    }
    .month {
      width: 100%;
      padding: 12px 0;
    }
    .month-header {
      display: flex;
      justify-content: space-between;
      margin-bottom: 10px;
      font-size: 0.95rem;
    }
    .month-header strong {
      font-weight: 500;
      text-transform: capitalize;
    }
    .over {
      color: var(--ion-color-danger);
    }
    .track {
      position: relative;
      display: flex;
      gap: 2px;
      height: 6px;
    }
    .track div {
      border-radius: 3px;
    }
    .cards {
      background: var(--ion-color-primary);
    }
    .cards.over {
      background: var(--ion-color-danger);
    }
    .others {
      background: var(--app-series-neutral);
    }
    .savings {
      background: var(--app-coin);
    }
    .budget-mark {
      position: absolute;
      top: -3px;
      bottom: -3px;
      width: 2px;
      border-radius: 1px;
      background: var(--ion-text-color);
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
        @if (chart(); as chart) {
          <ion-card>
            <ion-card-content>
              <p class="label">Mês mais pesado · {{ chart.heaviest.statementMonth | statementMonth }}</p>
              <p class="heaviest figure">{{ total(chart.heaviest) | currency }}</p>
              <div class="chart">
                <svg [attr.viewBox]="'0 0 ' + chart.width + ' ' + chart.height" preserveAspectRatio="none" aria-hidden="true">
                  <path class="area" [attr.d]="chart.cardsArea" />
                  <path class="total" [attr.d]="chart.total" />
                  <path class="cards" [attr.d]="chart.cards" />
                </svg>
                @for (dot of chart.overBudget; track dot.left) {
                  <span class="dot" [style.left.%]="dot.left" [style.top.%]="dot.top"></span>
                }
              </div>
              <div class="axis" aria-hidden="true">
                @for (tick of chart.ticks; track tick.left) {
                  <span [style.left.%]="tick.left">{{ tick.label }}</span>
                }
              </div>
              <div class="legend">
                <span><i style="--swatch: var(--app-text-muted)"></i>Total</span>
                <span><i style="--swatch: var(--ion-color-primary)"></i>Cartões</span>
                @if (chart.overBudget.length > 0) {
                  <span><span class="dot-legend"></span>Cartões acima do teto</span>
                }
              </div>
            </ion-card-content>
          </ion-card>
        }

        <div class="legend bars-legend">
          <span><b style="--swatch: var(--ion-color-primary)"></b>Cartões</span>
          <span><b style="--swatch: var(--app-series-neutral)"></b>Contas fora do cartão</span>
          @if (hasSavings()) {
            <span><span class="coin" aria-hidden="true"></span>Guardar</span>
          }
          <span><i class="mark"></i>Teto</span>
        </div>

        <ion-list class="month-list" inset lines="full">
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

  /** O gráfico do topo: total e cartões de cada mês, o teto e o mês mais pesado. */
  protected readonly chart = computed(() => {
    const months = this.projection.value()?.months ?? [];
    return chartOf(months, (month) => this.total(month), (month) => monthOf(month).slice(0, 3));
  });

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
