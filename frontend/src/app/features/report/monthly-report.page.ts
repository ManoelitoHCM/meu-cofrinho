import { CurrencyPipe } from '@angular/common';
import { Component, computed, inject, input, resource } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import {
  IonBackButton,
  IonButton,
  IonButtons,
  IonContent,
  IonFooter,
  IonHeader,
  IonIcon,
  IonItem,
  IonLabel,
  IonList,
  IonListHeader,
  IonNote,
  IonSkeletonText,
  IonText,
  IonTitle,
  IonToolbar,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import { chevronBack, chevronForward, logoWhatsapp } from 'ionicons/icons';

import { ReportCategory } from '../../core/api/generated/models';
import { problemMessage } from '../../core/api/problem-message';
import { shareText } from '../../core/native/share-text';
import { addMonths, currentMonth } from '../../core/ui/dates';
import { FeedbackService } from '../../core/ui/feedback.service';
import { StatementMonthPipe } from '../../core/ui/statement-month.pipe';
import { comparison, money, reportText } from './report-text';
import { ReportService } from './report.service';

const MONTH_FORMAT = /^\d{4}-(0[1-9]|1[0-2])$/;

/**
 * Fechamento do mês (D-202): quanto saiu, comparado ao mês anterior e ao teto de cada cartão,
 * por categoria, quanto foi guardado e o que já está comprometido no mês seguinte. Abre no mês que
 * acabou (/inicio/fechamento) e anda pelos meses até o atual. "Enviar pelo WhatsApp" manda um
 * resumo só com totais (D-195, fase 1).
 */
@Component({
  selector: 'app-monthly-report',
  imports: [
    CurrencyPipe,
    RouterLink,
    StatementMonthPipe,
    IonHeader,
    IonToolbar,
    IonTitle,
    IonButtons,
    IonBackButton,
    IonButton,
    IonIcon,
    IonContent,
    IonList,
    IonListHeader,
    IonItem,
    IonLabel,
    IonNote,
    IonSkeletonText,
    IonText,
    IonFooter,
  ],
  styles: `
    .months {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 8px;
    }
    .months strong {
      display: inline-block;
    }
    .months strong::first-letter {
      text-transform: uppercase;
    }
    .summary {
      margin: 0 16px 8px;
      padding: 20px;
      border-radius: var(--app-radius);
      background: var(--app-surface);
      box-shadow: var(--app-shadow);
      border: 1px solid var(--app-card-border);
    }
    .summary span {
      font-size: 0.85rem;
      color: var(--ion-color-medium);
    }
    .summary .total {
      margin: 2px 0 0;
      font-size: 2rem;
      font-family: var(--app-font-display);
      font-weight: 500;
      font-variant-numeric: tabular-nums;
      color: var(--ion-text-color, #000);
    }
    .summary p {
      margin: 4px 0 0;
    }
    ion-note {
      text-align: end;
      font-size: 0.95rem;
      color: var(--ion-text-color, #000);
    }
    ion-note small {
      display: block;
      font-size: 0.75rem;
    }
    .up {
      color: var(--ion-color-danger);
    }
    .down {
      color: var(--ion-color-success);
    }
    .over {
      color: var(--ion-color-danger);
    }
    .capitalize {
      display: inline-block;
    }
    .capitalize::first-letter {
      text-transform: uppercase;
    }
  `,
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-buttons slot="start">
          <ion-back-button defaultHref="/inicio" text="Início" />
        </ion-buttons>
        <ion-title>Fechamento do mês</ion-title>
      </ion-toolbar>
    </ion-header>

    <ion-content>
      @if (!validMonth()) {
        <div class="empty-state"><p>Mês inválido.</p></div>
      } @else {
        <div class="months">
          <ion-button fill="clear" (click)="goTo(-1)" aria-label="Mês anterior">
            <ion-icon slot="icon-only" name="chevron-back" aria-hidden="true" />
          </ion-button>
          <strong>{{ selectedMonth() | statementMonth }}</strong>
          <ion-button
            fill="clear"
            (click)="goTo(1)"
            [disabled]="selectedMonth() >= thisMonth"
            aria-label="Próximo mês"
          >
            <ion-icon slot="icon-only" name="chevron-forward" aria-hidden="true" />
          </ion-button>
        </div>

        @if (report.value(); as report) {
          <div class="summary">
            <span>{{ selectedMonth() === thisMonth ? 'Até agora' : 'Gastos do mês' }}</span>
            <p class="total money">{{ report.total | currency }}</p>
            <p
              [class.up]="report.total > report.previousTotal"
              [class.down]="report.total < report.previousTotal"
            >
              {{ comparison(report.total, report.previousTotal, report.month) }}
            </p>
          </div>

          @if (report.total === 0 && report.saved === 0) {
            <div class="empty-state"><p>Nada lançado neste mês.</p></div>
          }

          @if (report.cards.length || report.otherFixedExpenses > 0) {
            <ion-list inset>
              <ion-list-header>Onde saiu</ion-list-header>
              @for (card of report.cards; track card.cardId) {
                <ion-item>
                  <ion-label>{{ card.cardName }}</ion-label>
                  <ion-note slot="end">
                    <span class="money">{{ card.total | currency }}</span>
                    @if (card.budget !== null && card.budget !== undefined) {
                      <small [class.over]="card.overBudget">
                        {{ card.overBudget ? 'passou do teto de' : 'teto de' }}
                        {{ card.budget | currency }}
                      </small>
                    }
                  </ion-note>
                </ion-item>
              }
              @if (report.otherFixedExpenses > 0) {
                <ion-item>
                  <ion-label>Contas fora do cartão</ion-label>
                  <ion-note slot="end" class="money">{{
                    report.otherFixedExpenses | currency
                  }}</ion-note>
                </ion-item>
              }
            </ion-list>
          }

          @if (report.categories.length) {
            <ion-list inset>
              <ion-list-header>Por categoria</ion-list-header>
              @for (category of report.categories; track category.categoryId) {
                <ion-item>
                  <ion-label>{{ category.categoryName }}</ion-label>
                  <ion-note slot="end">
                    <span class="money">{{ category.total | currency }}</span>
                    <small [class]="changeClass(category)">{{ change(category) }}</small>
                  </ion-note>
                </ion-item>
              }
            </ion-list>
          }

          <ion-list inset>
            <ion-item>
              <ion-label>
                Guardado nas metas
                <p>Os aportes nas metas de viagem no mês</p>
              </ion-label>
              <ion-note slot="end" class="money">{{ report.saved | currency }}</ion-note>
            </ion-item>
            <ion-item button [routerLink]="['/projecao', report.nextMonth.month]">
              <ion-label>
                <span class="capitalize">{{ report.nextMonth.month | statementMonth }}</span>
                <p>Já comprometido em parcelas e contas fixas</p>
              </ion-label>
              <ion-note slot="end" class="money">{{ report.nextMonth.total | currency }}</ion-note>
            </ion-item>
          </ion-list>
        } @else if (report.error()) {
          <div class="ion-padding ion-text-center">
            <ion-text color="danger"
              ><p>{{ errorMessage() }}</p></ion-text
            >
            <ion-button fill="outline" (click)="report.reload()">Tentar de novo</ion-button>
          </div>
        } @else {
          <div class="ion-padding">
            <ion-skeleton-text animated style="width: 50%; height: 32px" />
            <ion-skeleton-text animated style="width: 100%" />
            <ion-skeleton-text animated style="width: 100%" />
          </div>
        }
      }
    </ion-content>

    @if (report.value()) {
      <ion-footer>
        <ion-toolbar>
          <ion-button expand="block" (click)="share()">
            <ion-icon slot="start" name="logo-whatsapp" aria-hidden="true" />
            Enviar pelo WhatsApp
          </ion-button>
        </ion-toolbar>
      </ion-footer>
    }
  `,
})
export class MonthlyReportPage {
  /** Vem da rota /inicio/fechamento/:month; sem ele, o mês que acabou. */
  readonly month = input<string>();

  private readonly router = inject(Router);
  private readonly service = inject(ReportService);
  private readonly feedback = inject(FeedbackService);

  protected readonly thisMonth = currentMonth();
  protected readonly comparison = comparison;
  protected readonly selectedMonth = computed(() => this.month() ?? addMonths(this.thisMonth, -1));
  protected readonly validMonth = computed(() => MONTH_FORMAT.test(this.selectedMonth()));

  protected readonly report = resource({
    params: () => (this.validMonth() ? { month: this.selectedMonth() } : undefined),
    loader: ({ params }) => this.service.monthly(params.month),
  });

  constructor() {
    addIcons({ chevronBack, chevronForward, logoWhatsapp });
  }

  /** Troca o mês na própria URL (replaceUrl): o voltar continua levando para o Início. */
  protected goTo(offset: number): void {
    void this.router.navigate(['/inicio/fechamento', addMonths(this.selectedMonth(), offset)], {
      replaceUrl: true,
    });
  }

  /** "+R$ 100,00", "−R$ 50,00" ou "igual", contra o mês anterior. */
  protected change(category: ReportCategory): string {
    const difference = Math.round((category.total - category.previousTotal) * 100) / 100;
    if (difference === 0) {
      return 'igual ao anterior';
    }
    return `${difference > 0 ? '+' : '−'}${money(Math.abs(difference))}`;
  }

  protected changeClass(category: ReportCategory): string {
    if (category.total > category.previousTotal) {
      return 'up';
    }
    return category.total < category.previousTotal ? 'down' : '';
  }

  protected async share(): Promise<void> {
    const report = this.report.value();
    if (!report) {
      return;
    }
    try {
      await shareText(reportText(report));
    } catch (error) {
      await this.feedback.error(error);
    }
  }

  protected errorMessage(): string {
    return problemMessage(this.report.error());
  }
}
