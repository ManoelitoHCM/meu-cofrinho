import { CurrencyPipe } from '@angular/common';
import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { AbstractControl, NonNullableFormBuilder, ReactiveFormsModule, ValidationErrors } from '@angular/forms';
import { map } from 'rxjs';
import {
  IonButton,
  IonButtons,
  IonContent,
  IonFooter,
  IonHeader,
  IonInput,
  IonLabel,
  IonNote,
  IonSegment,
  IonSegmentButton,
  IonSpinner,
  IonText,
  IonTitle,
  IonToolbar,
  ModalController,
} from '@ionic/angular';

import { SavingsGoalRequest, SavingsGoalResponse } from '../../core/api/generated/models';
import { FeedbackService } from '../../core/ui/feedback.service';
import { formatMoney, parseMoney } from '../../core/ui/money';
import { MoneyMaskDirective } from '../../core/ui/money-mask.directive';
import { PlanningService } from './planning.service';

type Mode = SavingsGoalRequest['mode'];

export interface SavingsGoalFormValue {
  mode: Mode;
  amount: number | string | null;
  percent: number | string | null;
}

/** Porcentagem inteira, de 1 a 100 (D-161); null se o campo não tiver um número válido. */
export function parsePercent(value: number | string | null): number | null {
  const percent = Number(value);
  return value !== null && value !== '' && Number.isInteger(percent) && percent >= 1 && percent <= 100
    ? percent
    : null;
}

export function toSavingsGoalRequest(value: SavingsGoalFormValue): SavingsGoalRequest {
  return {
    mode: value.mode,
    value: value.mode === 'AMOUNT' ? (parseMoney(value.amount) ?? 0) : (parsePercent(value.percent) ?? 0),
  };
}

/** Só vale o campo do modo escolhido: o outro pode ficar vazio. */
export function savingsGoalRules(group: AbstractControl): ValidationErrors | null {
  const value = group.getRawValue() as SavingsGoalFormValue;
  if (value.mode === 'AMOUNT') {
    const amount = parseMoney(value.amount);
    return amount !== null && amount >= 0.01 ? null : { amountInvalid: true };
  }
  return parsePercent(value.percent) === null ? { percentInvalid: true } : null;
}

/**
 * Quanto guardar por mês. income é a renda do mês atual, para mostrar quanto a porcentagem dá.
 * Fecha com role 'saved' ou 'deleted'.
 */
@Component({
  selector: 'app-savings-goal',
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
    IonSegment,
    IonSegmentButton,
    IonLabel,
    IonNote,
    IonText,
    IonFooter,
    IonSpinner,
  ],
  styles: `
    form {
      display: flex;
      flex-direction: column;
      gap: 16px;
    }
    .hint {
      margin: 0;
      font-size: 0.9rem;
    }
  `,
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-buttons slot="start">
          <ion-button (click)="close()">Cancelar</ion-button>
        </ion-buttons>
        <ion-title>Meta de guardar</ion-title>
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
        <ion-text color="medium">
          <p class="hint">Quanto você quer separar todo mês, antes de gastar o resto.</p>
        </ion-text>

        <ion-segment formControlName="mode">
          <ion-segment-button value="PERCENT"><ion-label>% da renda</ion-label></ion-segment-button>
          <ion-segment-button value="AMOUNT"><ion-label>Valor fixo</ion-label></ion-segment-button>
        </ion-segment>

        @if (mode() === 'PERCENT') {
          <ion-input
            formControlName="percent"
            label="Porcentagem da renda (%)"
            labelPlacement="stacked"
            fill="outline"
            type="number"
            inputmode="numeric"
            placeholder="Ex.: 10"
          />
          @if (form.hasError('percentInvalid') && form.controls.percent.touched) {
            <ion-text color="danger"><p class="hint">Um número inteiro de 1 a 100.</p></ion-text>
          }
          @if (percentPreview(); as preview) {
            <ion-note>Com a renda deste mês, dá {{ preview | currency }}.</ion-note>
          }
        } @else {
          <ion-input
            formControlName="amount"
            appMoneyMask
            label="Valor por mês (R$)"
            labelPlacement="stacked"
            fill="outline"
          />
          @if (form.hasError('amountInvalid') && form.controls.amount.touched) {
            <ion-text color="danger"><p class="hint">Maior que zero.</p></ion-text>
          }
        }
        <button type="submit" hidden></button>
      </form>
    </ion-content>

    @if (goal()) {
      <ion-footer>
        <ion-toolbar>
          <ion-button expand="block" fill="clear" color="danger" (click)="remove()" [disabled]="busy()">
            Remover meta
          </ion-button>
        </ion-toolbar>
      </ion-footer>
    }
  `,
})
export class SavingsGoalModal implements OnInit {
  readonly goal = input<SavingsGoalResponse>();
  /** Renda do mês atual. */
  readonly income = input(0);

  private readonly service = inject(PlanningService);
  private readonly modalController = inject(ModalController);
  private readonly feedback = inject(FeedbackService);
  private readonly fb = inject(NonNullableFormBuilder);

  protected readonly busy = signal(false);
  protected readonly form = this.fb.group(
    {
      mode: this.fb.control<Mode>('PERCENT'),
      amount: this.fb.control<number | string | null>(null),
      percent: this.fb.control<number | string | null>(null),
    },
    { validators: savingsGoalRules },
  );

  /** O formulário inteiro a cada mudança (o valueChanges sozinho é tipado como parcial). */
  private readonly value = toSignal(this.form.valueChanges.pipe(map(() => this.form.getRawValue())), {
    initialValue: this.form.getRawValue(),
  });
  protected readonly mode = computed(() => this.value().mode);
  protected readonly percentPreview = computed(() => {
    const percent = parsePercent(this.value().percent);
    return percent && this.income() > 0 ? (this.income() * percent) / 100 : null;
  });

  ngOnInit(): void {
    const goal = this.goal();
    if (goal) {
      this.form.setValue({
        mode: goal.mode,
        amount: goal.mode === 'AMOUNT' ? formatMoney(goal.value) : null,
        percent: goal.mode === 'PERCENT' ? goal.value : null,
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
    await this.run(async () => {
      const saved = await this.service.saveGoal(toSavingsGoalRequest(this.form.getRawValue()));
      await this.modalController.dismiss(saved, 'saved');
    });
  }

  protected async remove(): Promise<void> {
    await this.run(async () => {
      await this.service.deleteGoal();
      await this.modalController.dismiss(null, 'deleted');
    });
  }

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
