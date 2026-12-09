import { Component, OnInit, inject, input, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import {
  IonButton,
  IonButtons,
  IonContent,
  IonFooter,
  IonHeader,
  IonInput,
  IonSpinner,
  IonText,
  IonTitle,
  IonToggle,
  IonToolbar,
  ModalController,
} from '@ionic/angular';

import { OpeningBalanceRequest } from '../../core/api/generated/models';
import { currentMonth } from '../../core/ui/dates';
import { FeedbackService } from '../../core/ui/feedback.service';
import { formatMoney, parseMoney } from '../../core/ui/money';
import { MoneyMaskDirective } from '../../core/ui/money-mask.directive';
import { StatementMonthPipe } from '../../core/ui/statement-month.pipe';
import { PlanningService } from './planning.service';

export interface OpeningBalanceFormValue {
  amount: number | string | null;
  negative: boolean;
}

/** A máscara só aceita dígitos: o sinal vem da chave. Campo vazio é saldo zero. */
export function toOpeningBalanceRequest(value: OpeningBalanceFormValue): OpeningBalanceRequest {
  const amount = parseMoney(value.amount) ?? 0;
  return { amount: value.negative && amount > 0 ? -amount : amount };
}

/**
 * Quanto a pessoa tinha na conta no começo deste mês (D-233). Fecha com role 'saved' ou 'deleted'.
 */
@Component({
  selector: 'app-opening-balance',
  imports: [
    MoneyMaskDirective,
    ReactiveFormsModule,
    StatementMonthPipe,
    IonHeader,
    IonToolbar,
    IonTitle,
    IonButtons,
    IonButton,
    IonContent,
    IonInput,
    IonToggle,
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
        <ion-title>Saldo inicial</ion-title>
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
          <p class="hint">
            Quanto você tinha na conta no começo de {{ month | statementMonth }}, antes da renda e das contas deste mês.
            Não inclua o que está investido.
          </p>
        </ion-text>

        <ion-input
          formControlName="amount"
          appMoneyMask
          label="Saldo no começo do mês (R$)"
          labelPlacement="stacked"
          fill="outline"
          placeholder="0,00"
        />
        @if (estimated()) {
          <ion-text color="medium">
            <p class="hint">Este valor é a estimativa do app. Confira com o extrato do banco.</p>
          </ion-text>
        }
        <ion-toggle formControlName="negative" justify="space-between">Conta no negativo</ion-toggle>

        <ion-text color="medium">
          <p class="hint">
            Só sabe o saldo de hoje? Tire dele o que já entrou neste mês e some o que você já pagou.
          </p>
        </ion-text>
        <button type="submit" hidden></button>
      </form>
    </ion-content>

    @if (balance() !== null) {
      <ion-footer>
        <ion-toolbar>
          <ion-button expand="block" fill="clear" color="danger" (click)="remove()" [disabled]="busy()">
            Remover saldo
          </ion-button>
        </ion-toolbar>
      </ion-footer>
    }
  `,
})
export class OpeningBalanceModal implements OnInit {
  /** O saldo no começo deste mês, para editar; null = ainda não informou. */
  readonly balance = input<number | null>(null);
  /** O saldo foi informado num mês que já passou: balance é a estimativa do app para este mês. */
  readonly estimated = input(false);

  private readonly service = inject(PlanningService);
  private readonly modalController = inject(ModalController);
  private readonly feedback = inject(FeedbackService);
  private readonly fb = inject(NonNullableFormBuilder);

  protected readonly month = currentMonth();
  protected readonly busy = signal(false);
  protected readonly form = this.fb.group({
    amount: this.fb.control<number | string | null>(null),
    negative: this.fb.control(false),
  });

  ngOnInit(): void {
    const balance = this.balance();
    if (balance !== null) {
      this.form.setValue({ amount: formatMoney(Math.abs(balance)), negative: balance < 0 });
    }
  }

  protected close(): Promise<boolean> {
    return this.modalController.dismiss(null, 'cancel');
  }

  protected async save(): Promise<void> {
    await this.feedback.run(this.busy, async () => {
      const saved = await this.service.saveOpeningBalance(toOpeningBalanceRequest(this.form.getRawValue()));
      await this.modalController.dismiss(saved, 'saved');
    });
  }

  protected async remove(): Promise<void> {
    await this.feedback.run(this.busy, async () => {
      await this.service.deleteOpeningBalance();
      await this.modalController.dismiss(null, 'deleted');
    });
  }
}
