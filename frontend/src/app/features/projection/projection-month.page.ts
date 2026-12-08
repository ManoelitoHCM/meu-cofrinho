import { CurrencyPipe } from '@angular/common';
import { Component, computed, inject, input, resource } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import {
  IonBackButton,
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonItem,
  IonLabel,
  IonList,
  IonNote,
  IonSkeletonText,
  IonText,
  IonTitle,
  IonToolbar,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import { chevronBack, chevronForward } from 'ionicons/icons';

import { Item } from '../../core/api/generated/models';
import { problemMessage } from '../../core/api/problem-message';
import { BudgetBarComponent } from '../../core/ui/budget-bar.component';
import { addMonths } from '../../core/ui/dates';
import { StatementMonthPipe } from '../../core/ui/statement-month.pipe';
import { CardService } from '../cards/card.service';
import { CategoryService } from '../categories/category.service';
import { FixedExpenseService } from '../fixed-expenses/fixed-expense.service';
import { chargeDateIn, occursIn } from '../fixed-expenses/fixed-expense-schedule';
import { InvoiceItemsComponent } from '../invoices/invoice-items.component';
import { InvoiceService } from '../invoices/invoice.service';
import { savingLines } from '../planning/planning';
import { PlanningService } from '../planning/planning.service';

const MONTH_FORMAT = /^\d{4}-(0[1-9]|1[0-2])$/;

/**
 * Tudo o que cai num mês da projeção (/projecao/2027-03): a fatura de cada cartão, item a item,
 * as contas fixas pagas fora do cartão e o que o planejamento separa para guardar (viagens e
 * poupança, D-198), que conta como gasto do mês. As setas andam pelos meses sem voltar para a projeção.
 */
@Component({
  selector: 'app-projection-month',
  imports: [
    CurrencyPipe,
    RouterLink,
    StatementMonthPipe,
    BudgetBarComponent,
    InvoiceItemsComponent,
    IonHeader,
    IonToolbar,
    IonTitle,
    IonButtons,
    IonBackButton,
    IonButton,
    IonIcon,
    IonList,
    IonItem,
    IonLabel,
    IonNote,
    IonContent,
    IonSkeletonText,
    IonText,
  ],
  styles: `
    .months {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 8px;
    }
    /* "março de 2027" → "Março de 2027": só a primeira letra. */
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
    .summary .total {
      margin: 0;
      font-size: 2rem;
      font-family: var(--app-font-display);
      font-weight: 500;
      font-variant-numeric: tabular-nums;
      color: var(--ion-text-color, #000);
    }
    .summary p {
      margin: 4px 0 0;
      color: var(--ion-color-medium);
    }
    section {
      margin-top: 16px;
    }
    .section-header {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      margin: 0 20px 4px;
    }
    .section-header h2 {
      margin: 0;
      font-size: 1.05rem;
      font-weight: 600;
    }
    app-budget-bar {
      margin: 4px 20px 0;
    }
    ion-note {
      font-size: 0.95rem;
      color: var(--ion-text-color, #000);
    }
    .hint {
      margin: 0 20px;
      font-size: 0.85rem;
      color: var(--ion-color-medium);
    }
  `,
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-buttons slot="start">
          <ion-back-button defaultHref="/projecao" text="" />
        </ion-buttons>
        <ion-title>Mês da projeção</ion-title>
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
          <strong>{{ month() | statementMonth }}</strong>
          <ion-button fill="clear" (click)="goTo(1)" aria-label="Próximo mês">
            <ion-icon slot="icon-only" name="chevron-forward" aria-hidden="true" />
          </ion-button>
        </div>

        @if (data.value(); as month) {
          <div class="summary">
            <p class="total money">{{ total() | currency }}</p>
            <p>
              Cartões <span class="money">{{ cardsTotal() | currency }}</span> · fora do cartão
              <span class="money">{{ othersTotal() | currency }}</span>
              @if (month.savings.length) {
                · guardar <span class="money">{{ savingsTotal() | currency }}</span>
              }
            </p>
          </div>

          @if (
            month.invoices.length === 0 && month.others.length === 0 && month.savings.length === 0
          ) {
            <div class="empty-state"><p>Nada previsto para este mês.</p></div>
          }

          @for (invoice of month.invoices; track invoice.cardId) {
            <section>
              <div class="section-header">
                <h2>{{ invoice.cardName }}</h2>
                <span class="money">{{ invoice.total | currency }}</span>
              </div>
              @if (invoice.budget; as budget) {
                <app-budget-bar [budget]="budget" />
              }
              <app-invoice-items [items]="invoice.items" [categoryNames]="categoryNames()" />
            </section>
          }

          @if (month.others.length) {
            <section>
              <div class="section-header">
                <h2>Contas fora do cartão</h2>
                <span class="money">{{ othersTotal() | currency }}</span>
              </div>
              <app-invoice-items [items]="month.others" [categoryNames]="categoryNames()" />
            </section>
          }

          @if (month.savings.length) {
            <section>
              <div class="section-header">
                <h2>Guardar</h2>
                <span class="money">{{ savingsTotal() | currency }}</span>
              </div>
              <ion-list inset>
                @for (line of month.savings; track $index) {
                  <ion-item>
                    <ion-label>
                      <h2>{{ line.label }}</h2>
                      <p>{{ line.detail }}</p>
                    </ion-label>
                    <ion-note slot="end" class="money">{{ line.amount | currency }}</ion-note>
                  </ion-item>
                }
              </ion-list>
              <p class="hint">
                Do seu planejamento. <a routerLink="/planejar">Ajustar a meta de guardar</a>
              </p>
            </section>
          }
        } @else if (data.error()) {
          <div class="ion-padding ion-text-center">
            <ion-text color="danger"
              ><p>{{ errorMessage() }}</p></ion-text
            >
            <ion-button fill="outline" (click)="data.reload()">Tentar de novo</ion-button>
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
  `,
})
export class ProjectionMonthPage {
  /** Vem da rota /projecao/:month (withComponentInputBinding), no formato "2027-03". */
  readonly month = input.required<string>();

  private readonly router = inject(Router);
  private readonly cards = inject(CardService);
  private readonly invoices = inject(InvoiceService);
  private readonly fixedExpenses = inject(FixedExpenseService);
  private readonly categories = inject(CategoryService);
  private readonly planning = inject(PlanningService);

  protected readonly validMonth = computed(() => MONTH_FORMAT.test(this.month()));

  /**
   * A fatura do mês de cada cartão (uma chamada por cartão, em paralelo), as contas fixas
   * fora do cartão que caem no mês e o que guardar nele. Cartão sem nada no mês fica de fora.
   * Se o planejamento falhar, o mês aparece sem o "Guardar": as faturas são o principal.
   */
  protected readonly data = resource({
    params: () => (this.validMonth() ? { month: this.month() } : undefined),
    loader: async ({ params }) => {
      const [cards, expenses, planning] = await Promise.all([
        this.cards.list(),
        this.fixedExpenses.list(),
        this.planning.summary().catch(() => null),
      ]);
      const invoices = await Promise.all(
        cards.map((card) => this.invoices.ofMonth(card.id, params.month)),
      );
      const others: Item[] = expenses
        .filter((expense) => !expense.cardId && occursIn(expense, params.month))
        .map((expense): Item => ({
          type: 'FIXED_EXPENSE',
          sourceId: expense.id,
          description: expense.name,
          categoryId: expense.categoryId,
          date: chargeDateIn(expense, params.month),
          amount: expense.amount,
        }))
        .sort((a, b) => a.date.localeCompare(b.date));
      return {
        invoices: invoices.filter((invoice) => invoice.items.length > 0),
        others,
        savings: planning ? savingLines(planning, params.month) : [],
      };
    },
  });

  private readonly categoryList = resource({ loader: () => this.categories.list() });
  protected readonly categoryNames = computed(
    () => new Map(this.categoryList.value()?.map((c) => [c.id, c.name])),
  );

  protected readonly cardsTotal = computed(() =>
    sum(this.data.value()?.invoices.map((i) => i.total)),
  );
  protected readonly othersTotal = computed(() =>
    sum(this.data.value()?.others.map((o) => o.amount)),
  );
  protected readonly savingsTotal = computed(() =>
    sum(this.data.value()?.savings.map((s) => s.amount)),
  );
  /** O que sai no mês: faturas, contas fora do cartão e o que guardar. */
  protected readonly total = computed(() =>
    sum([this.cardsTotal(), this.othersTotal(), this.savingsTotal()]),
  );

  constructor() {
    addIcons({ chevronBack, chevronForward });
  }

  /** Troca o mês na própria URL (replaceUrl): o voltar continua levando para a projeção. */
  protected goTo(offset: number): void {
    void this.router.navigate(['/projecao', addMonths(this.month(), offset)], { replaceUrl: true });
  }

  protected errorMessage(): string {
    return problemMessage(this.data.error());
  }
}

/** Soma em centavos para não acumular erro de ponto flutuante. */
function sum(values: number[] | undefined): number {
  return (values ?? []).reduce((total, value) => total + Math.round(value * 100), 0) / 100;
}
