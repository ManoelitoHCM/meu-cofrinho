import { Component, OnInit, inject, input, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import {
  IonButton,
  IonButtons,
  IonContent,
  IonFooter,
  IonHeader,
  IonInput,
  IonSelect,
  IonSelectOption,
  IonSpinner,
  IonTitle,
  IonToolbar,
  ModalController,
} from '@ionic/angular';

import { CardRequest, CardResponse } from '../../core/api/generated/models';
import { FeedbackService } from '../../core/ui/feedback.service';
import { formatMoney, minMoney, parseMoney } from '../../core/ui/money';
import { MoneyMaskDirective } from '../../core/ui/money-mask.directive';
import { CARD_BRANDS, CardBrand } from './card-brand';
import { CardService } from './card.service';

/** Valores do formulário. Campos numéricos começam vazios (null) em vez de 0. */
export interface CardFormValue {
  name: string;
  brand: CardBrand | null;
  creditLimit: number | string | null;
  monthlyBudget: number | string | null;
  dueDay: number | string | null;
  closingDaysBeforeDue: number | string | null;
}

/**
 * Converte o formulário no corpo da API. Valores vêm com máscara ("1.234,56"), por isso o parseMoney();
 * o ion-input type="number" dos dias pode devolver texto, por isso o Number(). Teto vazio: cartão sem teto.
 */
export function toCardRequest(value: CardFormValue): CardRequest {
  const budget = value.monthlyBudget;
  return {
    name: value.name.trim(),
    brand: value.brand!,
    creditLimit: parseMoney(value.creditLimit) ?? 0,
    monthlyBudget: parseMoney(budget) ?? undefined,
    dueDay: Number(value.dueDay),
    closingDaysBeforeDue: Number(value.closingDaysBeforeDue),
  };
}

/** Criação e edição de cartão. Fecha com role 'saved' ou 'deleted' para a lista recarregar. */
@Component({
  selector: 'app-card-form',
  imports: [
    ReactiveFormsModule,
    MoneyMaskDirective,
    IonHeader,
    IonToolbar,
    IonTitle,
    IonButtons,
    IonButton,
    IonContent,
    IonInput,
    IonSelect,
    IonSelectOption,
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
    .hint {
      margin: -8px 4px 0;
      font-size: 0.8rem;
      color: var(--ion-color-medium);
    }
  `,
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-buttons slot="start">
          <ion-button (click)="close()">Cancelar</ion-button>
        </ion-buttons>
        <ion-title>{{ card() ? 'Editar cartão' : 'Novo cartão' }}</ion-title>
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
          formControlName="name"
          label="Nome"
          labelPlacement="stacked"
          fill="outline"
          placeholder="Ex.: Nubank"
          [maxlength]="50"
          errorText="Informe o nome do cartão."
        />
        <ion-select formControlName="brand" label="Bandeira" labelPlacement="stacked" fill="outline" interface="popover">
          @for (brand of brands; track brand[0]) {
            <ion-select-option [value]="brand[0]">{{ brand[1] }}</ion-select-option>
          }
        </ion-select>
        <ion-input
          formControlName="creditLimit"
          appMoneyMask
          label="Limite (R$)"
          labelPlacement="stacked"
          fill="outline"
          errorText="Informe um limite maior que zero."
        />
        <ion-input
          formControlName="monthlyBudget"
          appMoneyMask
          label="Teto mensal (R$)"
          labelPlacement="stacked"
          fill="outline"
          helperText="Opcional. Quanto você quer gastar por fatura."
          errorText="O teto precisa ser maior que zero."
        />
        <div class="row">
          <ion-input
            formControlName="dueDay"
            label="Vence no dia"
            labelPlacement="stacked"
            fill="outline"
            type="number"
            inputmode="numeric"
            errorText="De 1 a 31."
          />
          <ion-input
            formControlName="closingDaysBeforeDue"
            label="Fecha (dias antes)"
            labelPlacement="stacked"
            fill="outline"
            type="number"
            inputmode="numeric"
            errorText="De 1 a 15."
          />
        </div>
        <p class="hint">Nubank, Santander e C6 fecham 7 dias antes do vencimento; Itaú, 8; outros, até 10.</p>
        <!-- Botão invisível: Enter no teclado envia o formulário. -->
        <button type="submit" hidden></button>
      </form>
    </ion-content>

    @if (card()) {
      <ion-footer>
        <ion-toolbar>
          <ion-button expand="block" fill="clear" color="danger" (click)="remove()" [disabled]="busy()">
            Apagar cartão
          </ion-button>
        </ion-toolbar>
      </ion-footer>
    }
  `,
})
export class CardFormModal implements OnInit {
  /** Cartão a editar; sem ele, o formulário cria um novo. */
  readonly card = input<CardResponse>();

  private readonly cards = inject(CardService);
  private readonly modalController = inject(ModalController);
  private readonly feedback = inject(FeedbackService);

  protected readonly brands = Object.entries(CARD_BRANDS) as [CardBrand, string][];
  protected readonly busy = signal(false);

  // Campos numéricos começam vazios (null), não com 0: por isso o control<T | null> explícito.
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly day = [Validators.required, Validators.min(1), Validators.max(31)];
  protected readonly form = this.fb.group({
    name: ['', [Validators.required, Validators.maxLength(50)]],
    brand: this.fb.control<CardBrand | null>(null, Validators.required),
    creditLimit: this.fb.control<number | string | null>(null, [Validators.required, minMoney(0.01)]),
    monthlyBudget: this.fb.control<number | string | null>(null, minMoney(0.01)),
    dueDay: this.fb.control<number | string | null>(null, this.day),
    // 7 dias é o mais comum (Nubank, Santander, C6).
    closingDaysBeforeDue: this.fb.control<number | string | null>(7, [
      Validators.required,
      Validators.min(1),
      Validators.max(15),
    ]),
  });

  ngOnInit(): void {
    // input() só tem valor depois da criação, por isso o preenchimento fica aqui e não no construtor.
    const card = this.card();
    if (card) {
      this.form.setValue({
        name: card.name,
        brand: card.brand,
        // Valores com 2 casas (5000.50), como a pessoa digitaria.
        creditLimit: formatMoney(card.creditLimit),
        monthlyBudget: card.monthlyBudget ? formatMoney(card.monthlyBudget) : null,
        dueDay: card.dueDay,
        closingDaysBeforeDue: card.closingDaysBeforeDue,
      });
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
    const request = toCardRequest(this.form.getRawValue());
    const card = this.card();
    await this.run(async () => {
      const saved = card ? await this.cards.update(card.id, request) : await this.cards.create(request);
      await this.modalController.dismiss(saved, 'saved');
    });
  }

  protected async remove(): Promise<void> {
    const card = this.card()!;
    const confirmed = await this.feedback.confirm({
      header: 'Apagar cartão?',
      message: `"${card.name}" sai da sua lista. Cartões com compras ou contas fixas não podem ser apagados.`,
      confirmText: 'Apagar',
      destructive: true,
    });
    if (confirmed) {
      await this.run(async () => {
        await this.cards.delete(card.id);
        await this.modalController.dismiss(card, 'deleted');
      });
    }
  }

  /** Trava os botões enquanto a API responde e mostra o erro dela, se houver. */
  private async run(action: () => Promise<void>): Promise<void> {
    this.busy.set(true);
    try {
      await action();
    } catch (error) {
      await this.feedback.error(error);
    } finally {
      this.busy.set(false);
    }
  }
}
