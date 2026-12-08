import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, OnInit, computed, inject, input, resource } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import {
  IonButton,
  IonButtons,
  IonContent,
  IonFooter,
  IonHeader,
  IonIcon,
  IonInput,
  IonItem,
  IonLabel,
  IonList,
  IonListHeader,
  IonNote,
  IonSelect,
  IonSelectOption,
  IonSkeletonText,
  IonText,
  IonTitle,
  IonToolbar,
  ModalController,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import { alertCircleOutline, checkmarkCircleOutline, closeCircleOutline } from 'ionicons/icons';

import { CardResponse } from '../../core/api/generated/models';
import { problemMessage } from '../../core/api/problem-message';
import { today } from '../../core/ui/dates';
import { formatMoney, parseMoney } from '../../core/ui/money';
import { MoneyMaskDirective } from '../../core/ui/money-mask.directive';
import { StatementMonthPipe } from '../../core/ui/statement-month.pipe';
import { longestToPay } from '../cards/best-card';
import { dueDateOf } from '../cards/billing-cycle';
import { InvoiceService } from '../invoices/invoice.service';
import { PlanningService } from '../planning/planning.service';
import { MAX_INSTALLMENTS, PurchaseFormValue } from '../purchases/purchase-form.modal';
import { CardMonth, MonthStatus, PlannedMonth, Verdict, checkPurchase } from './purchase-check';

/** Meses que a simulação enxerga: o máximo de parcelas. */
const HORIZON = MAX_INSTALLMENTS;

const VERDICTS: Record<Verdict, { title: string; color: string; icon: string }> = {
  fits: { title: 'Cabe', color: 'success', icon: 'checkmark-circle-outline' },
  tight: { title: 'Cabe, mas aperta', color: 'warning', icon: 'alert-circle-outline' },
  doesNotFit: { title: 'Não cabe', color: 'danger', icon: 'close-circle-outline' },
};

const STATUS_COLORS: Record<MonthStatus, string> = {
  ok: 'medium',
  overBudget: 'warning',
  eatsSavings: 'warning',
  short: 'danger',
};

/**
 * "Cabe no cartão?" (D-199): simula uma compra parcelada antes de comprar. Nada é gravado;
 * "Lançar esta compra" fecha com role 'register' e o rascunho para o formulário de compra.
 */
@Component({
  selector: 'app-purchase-check',
  imports: [
    ReactiveFormsModule,
    MoneyMaskDirective,
    CurrencyPipe,
    DatePipe,
    StatementMonthPipe,
    IonHeader,
    IonToolbar,
    IonTitle,
    IonButtons,
    IonButton,
    IonContent,
    IonInput,
    IonSelect,
    IonSelectOption,
    IonList,
    IonListHeader,
    IonItem,
    IonLabel,
    IonNote,
    IonIcon,
    IonText,
    IonSkeletonText,
    IonFooter,
  ],
  styles: `
    form {
      display: flex;
      flex-direction: column;
      gap: 16px;
    }
    .row {
      display: flex;
      gap: 12px;
    }
    .row > * {
      flex: 1;
    }
    .verdict {
      margin: 24px 0 8px;
      padding: 16px;
      border-radius: var(--app-radius);
      background: rgba(var(--ion-color-base-rgb), 0.1);
      color: var(--ion-text-color, #000);
    }
    .verdict h2 {
      display: flex;
      align-items: center;
      gap: 8px;
      margin: 0;
      font-size: 1.3rem;
      color: var(--ion-color-base);
    }
    .verdict ul {
      margin: 8px 0 0;
      padding-left: 20px;
    }
    .verdict p {
      margin: 8px 0 0;
    }
    .summary {
      margin: 8px 0 0;
      font-size: 0.95rem;
    }
    ion-note {
      text-align: end;
    }
  `,
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-buttons slot="start">
          <ion-button (click)="close()">Fechar</ion-button>
        </ion-buttons>
        <ion-title>Cabe no cartão?</ion-title>
      </ion-toolbar>
    </ion-header>

    <ion-content class="ion-padding">
      <form [formGroup]="form">
        <div class="row">
          <ion-input
            formControlName="totalAmount"
            appMoneyMask
            label="Valor total (R$)"
            labelPlacement="stacked"
            fill="outline"
          />
          <ion-select
            formControlName="installmentCount"
            label="Parcelas"
            labelPlacement="stacked"
            fill="outline"
            interface="popover"
          >
            @for (n of installmentOptions; track n) {
              <ion-select-option [value]="n">{{ n === 1 ? 'À vista' : n + 'x' }}</ion-select-option>
            }
          </ion-select>
        </div>
        <ion-select
          formControlName="cardId"
          label="Cartão"
          labelPlacement="stacked"
          fill="outline"
          interface="popover"
          placeholder="Escolha o cartão"
        >
          @for (card of cards(); track card.id) {
            <ion-select-option [value]="card.id">{{ card.name }}</ion-select-option>
          }
        </ion-select>
        <ion-input
          formControlName="purchaseDate"
          label="Data da compra"
          labelPlacement="stacked"
          fill="outline"
          type="date"
        />
      </form>

      @if (context.error() || limit.error()) {
        <ion-text color="danger"
          ><p>{{ errorMessage() }}</p></ion-text
        >
      } @else if (check(); as result) {
        <div class="verdict" [class]="'ion-color-' + verdicts[result.verdict].color">
          <h2>
            <ion-icon [name]="verdicts[result.verdict].icon" aria-hidden="true" />
            {{ verdicts[result.verdict].title }}
          </h2>
          @if (result.reasons.length) {
            <ul>
              @for (reason of result.reasons; track reason) {
                <li>{{ reason }}</li>
              }
            </ul>
          } @else {
            <p>Todas as parcelas cabem no teto do cartão e no seu planejamento.</p>
          }
        </div>

        <p class="summary">
          <strong
            >{{ result.installments.length }}x de
            {{ result.installments[0].amount | currency }}</strong
          >
          · 1ª parcela na fatura de {{ result.installments[0].statementMonth | statementMonth }},
          que vence em
          {{ firstDueDate() | date: 'dd/MM' }}
        </p>

        <ion-list lines="inset">
          <ion-list-header>Mês a mês</ion-list-header>
          @for (month of result.months; track month.month) {
            <ion-item>
              <ion-label>
                <h3>{{ month.month | statementMonth }}</h3>
                <p>
                  Parcela <span class="money">{{ month.installment | currency }}</span>
                </p>
              </ion-label>
              <ion-note slot="end" [color]="statusColors[month.status]">
                <div>
                  Fatura <span class="money">{{ month.invoiceAfter | currency }}</span>
                  @if (month.budget !== null) {
                    de <span class="money">{{ month.budget | currency }}</span>
                  }
                </div>
                @if (month.freeAfter !== null) {
                  <div>
                    Livre <span class="money">{{ month.freeAfter | currency }}</span>
                  </div>
                }
              </ion-note>
            </ion-item>
          }
        </ion-list>
      } @else if (ready()) {
        <p class="summary">
          {{
            cards().length
              ? 'Informe o valor e o cartão para ver se cabe.'
              : 'Cadastre um cartão para simular.'
          }}
        </p>
      } @else {
        <ion-skeleton-text animated style="width: 100%; height: 80px; margin-top: 24px" />
      }
    </ion-content>

    @if (check()) {
      <ion-footer>
        <ion-toolbar>
          <ion-button expand="block" (click)="register()">Lançar esta compra</ion-button>
        </ion-toolbar>
      </ion-footer>
    }
  `,
})
export class PurchaseCheckModal implements OnInit {
  /** Cartões da tela que abriu a simulação. */
  readonly cards = input.required<CardResponse[]>();
  /** Cartão já escolhido ao abrir: o melhor para comprar hoje, que o Início calcula (D-200). */
  readonly cardId = input<string>();

  private readonly invoices = inject(InvoiceService);
  private readonly planning = inject(PlanningService);
  private readonly modalController = inject(ModalController);
  private readonly fb = inject(NonNullableFormBuilder);

  protected readonly verdicts = VERDICTS;
  protected readonly statusColors = STATUS_COLORS;
  protected readonly installmentOptions = Array.from({ length: MAX_INSTALLMENTS }, (_, i) => i + 1);
  protected readonly form = this.fb.group({
    totalAmount: this.fb.control<number | string | null>(null),
    installmentCount: [1, Validators.required],
    cardId: this.fb.control<string | null>(null),
    purchaseDate: [today(), Validators.required],
  });
  private readonly formValue = toSignal(this.form.valueChanges, {
    initialValue: this.form.getRawValue(),
  });

  /**
   * Faturas de cada cartão nos próximos meses e o planejamento, buscados uma vez ao abrir.
   * Sem renda cadastrada, a simulação confere só o cartão.
   */
  protected readonly context = resource({
    loader: async () => {
      const [projection, planning] = await Promise.all([
        this.invoices.projection(HORIZON),
        this.planning.summary(HORIZON),
      ]);
      const hasIncome = planning.months.some((month) => month.income > 0);
      return {
        projection,
        plannedMonths: hasIncome
          ? new Map(planning.months.map((m): [string, PlannedMonth] => [m.month, m]))
          : null,
      };
    },
  });

  /** O limite disponível do cartão escolhido, pela fatura aberta. */
  protected readonly limit = resource({
    params: () => {
      const cardId = this.formValue().cardId;
      return cardId ? { cardId } : undefined;
    },
    loader: async ({ params }) => (await this.invoices.current(params.cardId)).limit.available,
  });

  protected readonly ready = computed(() => this.context.hasValue());

  protected readonly check = computed(() => {
    const { totalAmount, installmentCount, purchaseDate, cardId } = this.formValue();
    const card = this.cards().find((c) => c.id === cardId);
    const total = parseMoney(totalAmount) ?? 0;
    const context = this.context.value();
    const availableLimit = this.limit.value();
    if (
      !card ||
      !purchaseDate ||
      !(total > 0) ||
      !installmentCount ||
      !context ||
      availableLimit === undefined
    ) {
      return null;
    }
    const cardMonths = new Map<string, CardMonth>();
    for (const month of context.projection.months) {
      const entry = month.cards.find((c) => c.cardId === card.id);
      if (entry) {
        cardMonths.set(month.statementMonth, {
          total: entry.total,
          budget: entry.budget?.budget ?? null,
        });
      }
    }
    return checkPurchase({
      total,
      installmentCount,
      purchaseDate,
      card,
      availableLimit,
      cardMonths,
      plannedMonths: context.plannedMonths,
    });
  });

  /** Vencimento da fatura da 1ª parcela: quando a compra começa a ser paga. */
  protected readonly firstDueDate = computed(() => {
    const result = this.check();
    const card = this.cards().find((c) => c.id === this.formValue().cardId);
    return result && card ? dueDateOf(result.installments[0].statementMonth, card) : null;
  });

  constructor() {
    addIcons({ alertCircleOutline, checkmarkCircleOutline, closeCircleOutline });
  }

  ngOnInit(): void {
    // Sem cartão indicado, o que dá mais prazo para pagar uma compra de hoje.
    const cardId = this.cardId() ?? longestToPay(this.cards(), today())?.id ?? null;
    this.form.controls.cardId.setValue(cardId);
  }

  protected close(): Promise<boolean> {
    return this.modalController.dismiss(null, 'cancel');
  }

  /** Leva os valores para o formulário de compra; a descrição e a categoria ficam com a pessoa. */
  protected register(): Promise<boolean> {
    const { totalAmount, installmentCount, purchaseDate, cardId } = this.form.getRawValue();
    const draft: Partial<PurchaseFormValue> = {
      totalAmount: formatMoney(parseMoney(totalAmount) ?? 0),
      installmentCount,
      purchaseDate,
      cardId,
    };
    return this.modalController.dismiss(draft, 'register');
  }

  protected errorMessage(): string {
    return problemMessage(this.context.error() ?? this.limit.error());
  }
}
