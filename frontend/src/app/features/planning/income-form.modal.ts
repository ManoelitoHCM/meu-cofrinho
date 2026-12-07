import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import {
  IonButton,
  IonButtons,
  IonContent,
  IonFooter,
  IonHeader,
  IonInput,
  IonLabel,
  IonSegment,
  IonSegmentButton,
  IonSelect,
  IonSelectOption,
  IonSpinner,
  IonText,
  IonTitle,
  IonToolbar,
  ModalController,
} from '@ionic/angular';

import { IncomeRequest, IncomeResponse } from '../../core/api/generated/models';
import { addMonths, currentMonth } from '../../core/ui/dates';
import { FeedbackService } from '../../core/ui/feedback.service';
import { formatMoney, minMoney, parseMoney } from '../../core/ui/money';
import { MoneyMaskDirective } from '../../core/ui/money-mask.directive';
import { StatementMonthPipe } from '../../core/ui/statement-month.pipe';
import { MONTH_NAMES } from '../fixed-expenses/fixed-expense-schedule';
import { IncomeService } from './income.service';

type Frequency = IncomeRequest['frequency'];

export interface IncomeFormValue {
  name: string;
  amount: number | string | null;
  frequency: Frequency;
  paymentMonth: number | null;
  startMonth: string;
  endMonth: string | null;
}

export function toIncomeRequest(value: IncomeFormValue): IncomeRequest {
  return {
    name: value.name.trim(),
    amount: parseMoney(value.amount) ?? 0,
    frequency: value.frequency,
    // O mês só faz sentido para renda anual; a API ignora nas mensais.
    paymentMonth: value.frequency === 'YEARLY' ? (value.paymentMonth ?? undefined) : undefined,
    startMonth: value.startMonth,
    endMonth: value.endMonth ?? undefined,
  };
}

/** As mesmas regras da API: renda anual precisa do mês, e o fim não vem antes do início. */
export function incomeRules(group: AbstractControl): ValidationErrors | null {
  const { frequency, paymentMonth, startMonth, endMonth } = group.getRawValue() as IncomeFormValue;
  const errors: ValidationErrors = {};
  if (frequency === 'YEARLY' && !paymentMonth) {
    errors['paymentMonthRequired'] = true;
  }
  if (endMonth && endMonth < startMonth) {
    errors['endBeforeStart'] = true;
  }
  return Object.keys(errors).length ? errors : null;
}

/** Criação e edição de renda. Fecha com role 'saved' ou 'deleted'. */
@Component({
  selector: 'app-income-form',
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
    IonSelect,
    IonSelectOption,
    IonSegment,
    IonSegmentButton,
    IonLabel,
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
    .row {
      display: flex;
      gap: 12px;
    }
    .row > * {
      flex: 1;
    }
    .rule {
      margin: -8px 0 0;
      font-size: 0.8rem;
    }
  `,
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-buttons slot="start">
          <ion-button (click)="close()">Cancelar</ion-button>
        </ion-buttons>
        <ion-title>{{ income() ? 'Editar renda' : 'Nova renda' }}</ion-title>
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
          placeholder="Ex.: Salário, 13º, Freela"
          [maxlength]="50"
          errorText="Informe o nome da renda."
        />
        <ion-input
          formControlName="amount"
          appMoneyMask
          label="Valor líquido (R$)"
          labelPlacement="stacked"
          fill="outline"
          helperText="O que cai na conta, já sem descontos."
          errorText="Maior que zero."
        />

        <ion-segment formControlName="frequency">
          <ion-segment-button value="MONTHLY"><ion-label>Todo mês</ion-label></ion-segment-button>
          <ion-segment-button value="YEARLY"><ion-label>Uma vez por ano</ion-label></ion-segment-button>
        </ion-segment>

        @if (yearly()) {
          <ion-select
            formControlName="paymentMonth"
            label="Mês em que entra"
            labelPlacement="stacked"
            fill="outline"
            interface="popover"
            placeholder="Escolha"
          >
            @for (name of monthNames; track $index) {
              <ion-select-option [value]="$index + 1">{{ name }}</ion-select-option>
            }
          </ion-select>
          @if (form.hasError('paymentMonthRequired') && form.controls.paymentMonth.touched) {
            <ion-text color="danger"><p class="rule">Renda anual precisa do mês em que entra.</p></ion-text>
          }
        }

        <div class="row">
          <ion-select formControlName="startMonth" label="A partir de" labelPlacement="stacked" fill="outline">
            @for (month of monthOptions(); track month) {
              <ion-select-option [value]="month">{{ month | statementMonth }}</ion-select-option>
            }
          </ion-select>
          <ion-select formControlName="endMonth" label="Até" labelPlacement="stacked" fill="outline">
            <ion-select-option [value]="null">Sem data de fim</ion-select-option>
            @for (month of monthOptions(); track month) {
              <ion-select-option [value]="month">{{ month | statementMonth }}</ion-select-option>
            }
          </ion-select>
        </div>
        @if (form.hasError('endBeforeStart')) {
          <ion-text color="danger"><p class="rule">O mês final não pode ser antes do inicial.</p></ion-text>
        }
        <button type="submit" hidden></button>
      </form>
    </ion-content>

    @if (income()) {
      <ion-footer>
        <ion-toolbar>
          <ion-button expand="block" fill="clear" color="danger" (click)="remove()" [disabled]="busy()">
            Apagar renda
          </ion-button>
        </ion-toolbar>
      </ion-footer>
    }
  `,
})
export class IncomeFormModal implements OnInit {
  readonly income = input<IncomeResponse>();

  private readonly service = inject(IncomeService);
  private readonly modalController = inject(ModalController);
  private readonly feedback = inject(FeedbackService);
  private readonly fb = inject(NonNullableFormBuilder);

  protected readonly monthNames = MONTH_NAMES;
  protected readonly busy = signal(false);
  protected readonly form = this.fb.group(
    {
      name: ['', [Validators.required, Validators.maxLength(50)]],
      amount: this.fb.control<number | string | null>(null, [Validators.required, minMoney(0.01)]),
      frequency: this.fb.control<Frequency>('MONTHLY'),
      paymentMonth: this.fb.control<number | null>(null),
      startMonth: [currentMonth(), Validators.required],
      endMonth: this.fb.control<string | null>(null),
    },
    { validators: incomeRules },
  );

  private readonly frequency = toSignal(this.form.controls.frequency.valueChanges, {
    initialValue: this.form.controls.frequency.value,
  });
  protected readonly yearly = computed(() => this.frequency() === 'YEARLY');

  /** 1 ano para trás e 3 para a frente; na edição, os meses gravados entram mesmo fora disso. */
  protected readonly monthOptions = computed(() => {
    const start = addMonths(currentMonth(), -12);
    const months = new Set(Array.from({ length: 48 }, (_, i) => addMonths(start, i)));
    const income = this.income();
    if (income) {
      months.add(income.startMonth);
      if (income.endMonth) {
        months.add(income.endMonth);
      }
    }
    return [...months].sort();
  });

  ngOnInit(): void {
    const income = this.income();
    if (income) {
      this.form.setValue({
        name: income.name,
        amount: formatMoney(income.amount),
        frequency: income.frequency,
        paymentMonth: income.paymentMonth ?? null,
        startMonth: income.startMonth,
        endMonth: income.endMonth ?? null,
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
    const request = toIncomeRequest(this.form.getRawValue());
    const income = this.income();
    await this.run(async () => {
      const saved = income ? await this.service.update(income.id, request) : await this.service.create(request);
      await this.modalController.dismiss(saved, 'saved');
    });
  }

  protected async remove(): Promise<void> {
    const income = this.income()!;
    const confirmed = await this.feedback.confirm({
      header: 'Apagar renda?',
      message: `"${income.name}" sai do planejamento, inclusive dos meses passados. Se ela só acabou, prefira definir o mês final.`,
      confirmText: 'Apagar',
      destructive: true,
    });
    if (confirmed) {
      await this.run(async () => {
        await this.service.delete(income.id);
        await this.modalController.dismiss(income, 'deleted');
      });
    }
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
