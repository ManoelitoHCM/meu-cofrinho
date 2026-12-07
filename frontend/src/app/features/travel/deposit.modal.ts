import { CurrencyPipe } from '@angular/common';
import { Component, OnInit, inject, input, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, ValidatorFn, Validators } from '@angular/forms';
import {
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonInput,
  IonSpinner,
  IonText,
  IonTitle,
  IonToolbar,
  ModalController,
} from '@ionic/angular';

import { TravelDepositRequest, TravelGoalResponse } from '../../core/api/generated/models';
import { today } from '../../core/ui/dates';
import { FeedbackService } from '../../core/ui/feedback.service';
import { formatMoney, minMoney, parseMoney } from '../../core/ui/money';
import { MoneyMaskDirective } from '../../core/ui/money-mask.directive';
import { TravelGoalService } from './travel-goal.service';

export interface DepositFormValue {
  amount: number | string | null;
  depositDate: string;
}

export function toTravelDepositRequest(value: DepositFormValue): TravelDepositRequest {
  return { amount: parseMoney(value.amount) ?? 0, depositDate: value.depositDate };
}

/**
 * O que falta guardar neste mês para cumprir a minha parte da parcela (a parcela inteira, se a meta
 * não é dividida); zero se já cumpri ou se a meta não pede mais.
 */
export function suggestedDeposit(
  goal: Pick<TravelGoalResponse, 'status' | 'myMonthlyAmount' | 'savedByMeThisMonth'>,
): number {
  if (goal.status !== 'ACTIVE') {
    return 0;
  }
  return Math.max(0, Math.round((goal.myMonthlyAmount - goal.savedByMeThisMonth) * 100) / 100);
}

/** A mesma regra da API: o aporte não pode ter data futura. */
export const notInFuture: ValidatorFn = (control) => {
  const date = control.value as string;
  return date && date > today() ? { future: true } : null;
};

/** Registra um valor guardado para a meta. Fecha com role 'saved'. */
@Component({
  selector: 'app-deposit',
  imports: [
    CurrencyPipe,
    MoneyMaskDirective,
    ReactiveFormsModule,
    IonHeader,
    IonToolbar,
    IonTitle,
    IonButtons,
    IonButton,
    IonContent,
    IonInput,
    IonText,
    IonSpinner,
  ],
  styles: `
    form {
      display: flex;
      flex-direction: column;
      gap: 16px;
    }
    .hint {
      margin: 0 0 16px;
    }
  `,
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-buttons slot="start">
          <ion-button (click)="close()">Cancelar</ion-button>
        </ion-buttons>
        <ion-title>Guardar dinheiro</ion-title>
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
      <ion-text color="medium">
        <p class="hint">
          Registre o que você separou para <strong>{{ goal().name }}</strong>.
          @if (goal().status === 'ACTIVE' && goal().myMonthlyAmount > 0) {
            @if (goal().shared) {
              A sua parte deste mês é de {{ goal().myMonthlyAmount | currency }}; {{ goal().partnerName }} guarda a
              outra metade.
            } @else {
              A parcela deste mês é de {{ goal().monthlyAmount | currency }}.
            }
          }
        </p>
      </ion-text>
      <form [formGroup]="form" (ngSubmit)="save()">
        <ion-input
          formControlName="amount"
          appMoneyMask
          label="Valor (R$)"
          labelPlacement="stacked"
          fill="outline"
          errorText="Maior que zero."
        />
        <ion-input
          formControlName="depositDate"
          label="Data"
          labelPlacement="stacked"
          fill="outline"
          type="date"
          [max]="maxDate"
          [errorText]="form.controls.depositDate.hasError('future') ? 'A data não pode ser futura.' : 'Informe a data.'"
        />
        <button type="submit" hidden></button>
      </form>
    </ion-content>
  `,
})
export class DepositModal implements OnInit {
  readonly goal = input.required<TravelGoalResponse>();

  private readonly service = inject(TravelGoalService);
  private readonly modalController = inject(ModalController);
  private readonly feedback = inject(FeedbackService);
  private readonly fb = inject(NonNullableFormBuilder);

  protected readonly maxDate = today();
  protected readonly busy = signal(false);
  protected readonly form = this.fb.group({
    amount: this.fb.control<number | string | null>(null, [Validators.required, minMoney(0.01)]),
    depositDate: [today(), [Validators.required, notInFuture]],
  });

  /** Já abre com o que falta da parcela deste mês. */
  ngOnInit(): void {
    const suggested = suggestedDeposit(this.goal());
    if (suggested > 0) {
      this.form.controls.amount.setValue(formatMoney(suggested));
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
    await this.feedback.run(this.busy, async () => {
      const deposit = await this.service.addDeposit(this.goal().id, toTravelDepositRequest(this.form.getRawValue()));
      await this.modalController.dismiss(deposit, 'saved');
    });
  }
}
