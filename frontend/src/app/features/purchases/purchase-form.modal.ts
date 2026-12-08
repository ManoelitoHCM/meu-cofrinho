import { CurrencyPipe } from '@angular/common';
import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import {
  IonButton,
  IonButtons,
  IonContent,
  IonFooter,
  IonHeader,
  IonInput,
  IonItem,
  IonLabel,
  IonList,
  IonListHeader,
  IonNote,
  IonSelect,
  IonSelectOption,
  IonSpinner,
  IonTitle,
  IonToolbar,
  ModalController,
} from '@ionic/angular';

import {
  CardResponse,
  CategoryResponse,
  PurchaseRequest,
  PurchaseSummaryResponse,
} from '../../core/api/generated/models';
import { today } from '../../core/ui/dates';
import { FeedbackService } from '../../core/ui/feedback.service';
import { formatMoney, minMoney, parseMoney } from '../../core/ui/money';
import { MoneyMaskDirective } from '../../core/ui/money-mask.directive';
import { StatementMonthPipe } from '../../core/ui/statement-month.pipe';
import { previewInstallments } from './installments';
import { PurchaseService } from './purchase.service';

export const MAX_INSTALLMENTS = 24;

export interface PurchaseFormValue {
  description: string;
  totalAmount: number | string | null;
  installmentCount: number;
  purchaseDate: string;
  cardId: string | null;
  categoryId: string | null;
}

export function toPurchaseRequest(value: PurchaseFormValue): PurchaseRequest {
  return {
    description: value.description.trim(),
    totalAmount: parseMoney(value.totalAmount) ?? 0,
    installmentCount: value.installmentCount,
    purchaseDate: value.purchaseDate,
    cardId: value.cardId!,
    categoryId: value.categoryId ?? undefined,
  };
}

/**
 * Nova compra e edição. Embaixo do formulário, a prévia das parcelas se atualiza a cada mudança.
 * Fecha com role 'saved' ou 'deleted'.
 */
@Component({
  selector: 'app-purchase-form',
  imports: [
    MoneyMaskDirective,
    ReactiveFormsModule,
    CurrencyPipe,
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
    IonFooter,
    IonSpinner,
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
    .summary {
      margin: 24px 0 0;
      font-size: 0.95rem;
    }
  `,
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-buttons slot="start">
          <ion-button (click)="close()">Cancelar</ion-button>
        </ion-buttons>
        <ion-title>{{ purchase() ? 'Editar compra' : 'Nova compra' }}</ion-title>
        <ion-buttons slot="end">
          <ion-button strong (click)="save()" [disabled]="busy()">
            @if (busy()) {
              <ion-spinner name="crescent" />
            } @else {
              Salvar
            }
          </ion-button>
        </ion-buttons>
      </ion-toolbar>
    </ion-header>

    <ion-content class="ion-padding">
      <form [formGroup]="form" (ngSubmit)="save()">
        <ion-input
          formControlName="description"
          label="Descrição"
          labelPlacement="stacked"
          fill="outline"
          placeholder="Ex.: Mercado do mês"
          [maxlength]="100"
          errorText="Descreva a compra."
        />
        <div class="row">
          <ion-input
            formControlName="totalAmount"
            appMoneyMask
            label="Valor total (R$)"
            labelPlacement="stacked"
            fill="outline"
            errorText="Maior que zero."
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
        <ion-select
          formControlName="categoryId"
          label="Categoria"
          labelPlacement="stacked"
          fill="outline"
          interface="popover"
          placeholder="Sem categoria"
        >
          <ion-select-option [value]="null">Sem categoria</ion-select-option>
          @for (category of categories(); track category.id) {
            <ion-select-option [value]="category.id">{{ category.name }}</ion-select-option>
          }
        </ion-select>
        <ion-input
          formControlName="purchaseDate"
          label="Data da compra"
          labelPlacement="stacked"
          fill="outline"
          type="date"
          errorText="Informe a data."
        />
        <button type="submit" hidden></button>
      </form>

      @if (preview(); as installments) {
        <p class="summary">
          <strong>{{ installments.length }}x de {{ installments[0].amount | currency }}</strong>
          · 1ª parcela na fatura de {{ installments[0].statementMonth | statementMonth }}
        </p>
        @if (installments.length > 1) {
          <ion-list lines="inset">
            <ion-list-header>Parcelas</ion-list-header>
            @for (installment of installments; track installment.number) {
              <ion-item>
                <ion-label>{{ installment.number }}/{{ installments.length }}</ion-label>
                <ion-note slot="end">
                  {{ installment.statementMonth | statementMonth: 'short' }} ·
                  <span class="money">{{ installment.amount | currency }}</span>
                </ion-note>
              </ion-item>
            }
          </ion-list>
        }
      }
    </ion-content>

    @if (purchase()) {
      <ion-footer>
        <ion-toolbar>
          <ion-button expand="block" fill="clear" color="danger" (click)="remove()" [disabled]="busy()">
            Apagar compra
          </ion-button>
        </ion-toolbar>
      </ion-footer>
    }
  `,
})
export class PurchaseFormModal implements OnInit {
  /** Compra a editar; sem ela, cria uma nova. */
  readonly purchase = input<PurchaseSummaryResponse>();
  /** Cartões e categorias vêm da tela de compras, que já os carregou. */
  readonly cards = input.required<CardResponse[]>();
  readonly categories = input<CategoryResponse[]>([]);
  /** Valores para começar uma compra nova (vindos do "Cabe no cartão?", D-199). */
  readonly draft = input<Partial<PurchaseFormValue>>();

  private readonly purchases = inject(PurchaseService);
  private readonly modalController = inject(ModalController);
  private readonly feedback = inject(FeedbackService);
  private readonly fb = inject(NonNullableFormBuilder);

  /** Gerada uma vez por formulário aberto: repetir o Salvar depois de uma falha não duplica a compra. */
  private readonly idempotencyKey = crypto.randomUUID();

  protected readonly installmentOptions = Array.from({ length: MAX_INSTALLMENTS }, (_, i) => i + 1);
  protected readonly busy = signal(false);
  protected readonly form = this.fb.group({
    description: ['', [Validators.required, Validators.maxLength(100)]],
    totalAmount: this.fb.control<number | string | null>(null, [Validators.required, minMoney(0.01)]),
    installmentCount: [1, Validators.required],
    purchaseDate: [today(), Validators.required],
    cardId: this.fb.control<string | null>(null, Validators.required),
    categoryId: this.fb.control<string | null>(null),
  });

  private readonly formValue = toSignal(this.form.valueChanges, { initialValue: this.form.getRawValue() });

  /** Prévia só aparece com valor, cartão e data preenchidos. */
  protected readonly preview = computed(() => {
    const { totalAmount, installmentCount, purchaseDate, cardId } = this.formValue();
    const card = this.cards().find((c) => c.id === cardId);
    const total = parseMoney(totalAmount) ?? 0;
    if (!card || !purchaseDate || !(total > 0) || !installmentCount) {
      return null;
    }
    return previewInstallments(total, installmentCount, purchaseDate, card);
  });

  ngOnInit(): void {
    const purchase = this.purchase();
    if (purchase) {
      this.form.setValue({
        description: purchase.description,
        totalAmount: formatMoney(purchase.totalAmount),
        installmentCount: purchase.installmentCount,
        purchaseDate: purchase.purchaseDate,
        cardId: purchase.cardId,
        categoryId: purchase.categoryId ?? null,
      });
    } else if (this.draft()) {
      this.form.patchValue(this.draft()!);
    } else if (this.cards().length === 1) {
      // Um cartão só: já vem escolhido.
      this.form.controls.cardId.setValue(this.cards()[0].id);
    }
  }

  protected close(): Promise<boolean> {
    return this.modalController.dismiss(null, 'cancel');
  }

  protected async save(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const request = toPurchaseRequest(this.form.getRawValue());
    const purchase = this.purchase();
    await this.feedback.run(this.busy, async () => {
      const saved = purchase
        ? await this.purchases.update(purchase.id, request)
        : await this.purchases.create(request, this.idempotencyKey);
      await this.modalController.dismiss(saved, 'saved');
    });
  }

  protected async remove(): Promise<void> {
    const purchase = this.purchase()!;
    const confirmed = await this.feedback.confirm({
      header: 'Apagar compra?',
      message: `"${purchase.description}" e todas as parcelas saem das faturas.`,
      confirmText: 'Apagar',
      destructive: true,
    });
    if (confirmed) {
      await this.feedback.run(this.busy, async () => {
        await this.purchases.delete(purchase.id);
        await this.modalController.dismiss(purchase, 'deleted');
      });
    }
  }
}
