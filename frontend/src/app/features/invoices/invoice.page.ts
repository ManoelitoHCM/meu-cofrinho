import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, computed, inject, input, resource, signal } from '@angular/core';
import {
  IonBackButton,
  IonBadge,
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

import { problemMessage } from '../../core/api/problem-message';
import { BudgetBarComponent } from '../../core/ui/budget-bar.component';
import { addMonths } from '../../core/ui/dates';
import { StatementMonthPipe } from '../../core/ui/statement-month.pipe';
import { CategoryService } from '../categories/category.service';
import { INVOICE_STATUS } from './invoice-labels';
import { InvoiceService } from './invoice.service';

/**
 * Fatura de um cartão, item a item. Abre na fatura em aberto; as setas andam pelos meses
 * (faturas passadas e futuras, com as parcelas que ainda vão cair).
 */
@Component({
  selector: 'app-invoice',
  imports: [
    CurrencyPipe,
    DatePipe,
    StatementMonthPipe,
    BudgetBarComponent,
    IonHeader,
    IonToolbar,
    IonTitle,
    IonButtons,
    IonBackButton,
    IonButton,
    IonIcon,
    IonContent,
    IonList,
    IonItem,
    IonLabel,
    IonNote,
    IonBadge,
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
    /* "dezembro de 2026" → "Dezembro de 2026": só a primeira letra. */
    .months strong {
      display: inline-block;
    }
    .months strong::first-letter {
      text-transform: uppercase;
    }
    ion-note {
      font-size: 0.95rem;
      color: var(--ion-text-color, #000);
    }
    .summary {
      margin: 0 16px 8px;
      padding: 20px;
      border-radius: var(--app-radius);
      background: var(--app-surface);
      box-shadow: var(--app-shadow);
      border: 1px solid var(--app-border);
    }
    .summary p {
      margin: 4px 0 12px;
      color: var(--ion-color-medium);
    }
    .summary p.total {
      margin: 0;
      font-size: 2rem;
      letter-spacing: -0.02em;
      font-weight: 700;
      color: var(--ion-text-color, #000);
    }
  `,
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-buttons slot="start">
          <ion-back-button defaultHref="/inicio" text="" />
        </ion-buttons>
        <ion-title>{{ invoice.value()?.cardName ?? 'Fatura' }}</ion-title>
      </ion-toolbar>
    </ion-header>

    <ion-content>
      @if (invoice.value(); as current) {
        <div class="months">
          <ion-button fill="clear" (click)="goTo(-1)" aria-label="Fatura anterior">
            <ion-icon slot="icon-only" name="chevron-back" />
          </ion-button>
          <div class="ion-text-center">
            <strong>{{ current.statementMonth | statementMonth }}</strong>
            <br />
            <ion-badge [color]="status[current.status].color">{{ status[current.status].label }}</ion-badge>
          </div>
          <ion-button fill="clear" (click)="goTo(1)" aria-label="Próxima fatura">
            <ion-icon slot="icon-only" name="chevron-forward" />
          </ion-button>
        </div>

        <div class="summary">
          <p class="total money">{{ current.total | currency }}</p>
          <p>Fecha {{ current.closingDate | date: 'dd/MM' }} · vence {{ current.dueDate | date: 'dd/MM/yyyy' }}</p>
          @if (current.budget; as budget) {
            <app-budget-bar [budget]="budget" />
          }
        </div>

        @if (current.items.length === 0) {
          <div class="empty-state"><p>Nada nesta fatura.</p></div>
        } @else {
          <ion-list inset>
            @for (item of current.items; track item.type + item.sourceId) {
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
        }
      } @else if (invoice.error()) {
        <div class="ion-padding ion-text-center">
          <ion-text color="danger"><p>{{ errorMessage() }}</p></ion-text>
          <ion-button fill="outline" (click)="invoice.reload()">Tentar de novo</ion-button>
        </div>
      } @else {
        <div class="ion-padding">
          <ion-skeleton-text animated style="width: 50%; height: 32px" />
          <ion-skeleton-text animated style="width: 100%" />
          <ion-skeleton-text animated style="width: 100%" />
        </div>
      }
    </ion-content>
  `,
})
export class InvoicePage {
  /** Vem da rota /inicio/fatura/:cardId (withComponentInputBinding). */
  readonly cardId = input.required<string>();

  private readonly invoices = inject(InvoiceService);
  private readonly categories = inject(CategoryService);

  protected readonly status = INVOICE_STATUS;
  /** null = fatura em aberto; depois das setas, o mês escolhido. */
  private readonly month = signal<string | null>(null);

  /** params muda → o resource busca de novo sozinho, e cancela a resposta antiga se ela chegar depois. */
  protected readonly invoice = resource({
    params: () => ({ cardId: this.cardId(), month: this.month() }),
    loader: ({ params }) =>
      params.month ? this.invoices.ofMonth(params.cardId, params.month) : this.invoices.current(params.cardId),
  });

  private readonly categoryList = resource({ loader: () => this.categories.list() });
  protected readonly categoryNames = computed(
    () => new Map(this.categoryList.value()?.map((c) => [c.id, c.name])),
  );

  constructor() {
    addIcons({ chevronBack, chevronForward });
  }

  protected goTo(offset: number): void {
    const shown = this.invoice.value()?.statementMonth;
    if (shown) {
      this.month.set(addMonths(shown, offset));
    }
  }

  protected errorMessage(): string {
    return problemMessage(this.invoice.error());
  }
}
