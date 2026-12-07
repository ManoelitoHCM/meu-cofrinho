import { CurrencyPipe } from '@angular/common';
import { Component, OnInit, computed, inject, input, resource, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { debounceTime, distinctUntilChanged, map } from 'rxjs';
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
import {
  DEFAULT_NAME,
  DEFAULT_PAYMENT_MONTH,
  EstimateParams,
  IncomeType,
  MONTHLY_TYPES,
  YEARLY_TYPES,
  estimateParams,
  estimateView,
  typeFitsFrequency,
} from './income-type';

type Frequency = IncomeRequest['frequency'];

export interface IncomeFormValue {
  name: string;
  amount: number | string | null;
  type: IncomeType;
  frequency: Frequency;
  paymentMonth: number | null;
  startMonth: string;
  endMonth: string | null;
  vacationDays: number | string | null;
  soldVacationDays: number | string | null;
}

/** O campo numérico do Ionic pode devolver texto: "" vira null. */
function toDays(value: number | string | null): number | null {
  return value === null || value === '' ? null : Number(value);
}

export function toIncomeRequest(value: IncomeFormValue): IncomeRequest {
  // Um tipo que não serve na frequência escolhida (ex.: férias numa renda mensal) volta a ser líquido.
  const type = typeFitsFrequency(value.type, value.frequency) ? value.type : 'NET';
  const vacation = type === 'VACATION';
  return {
    name: value.name.trim(),
    amount: parseMoney(value.amount) ?? 0,
    type,
    frequency: value.frequency,
    // O mês só faz sentido para renda anual; a API ignora nas mensais.
    paymentMonth: value.frequency === 'YEARLY' ? (value.paymentMonth ?? undefined) : undefined,
    startMonth: value.startMonth,
    endMonth: value.endMonth ?? undefined,
    vacationDays: vacation ? (toDays(value.vacationDays) ?? undefined) : undefined,
    soldVacationDays: vacation ? (toDays(value.soldVacationDays) ?? 0) : undefined,
  };
}

/** As mesmas regras da API: renda anual precisa do mês, o fim não vem antes do início, e os dias de férias. */
export function incomeRules(group: AbstractControl): ValidationErrors | null {
  const value = group.getRawValue() as IncomeFormValue;
  const errors: ValidationErrors = {};
  if (value.frequency === 'YEARLY' && !value.paymentMonth) {
    errors['paymentMonthRequired'] = true;
  }
  if (value.endMonth && value.endMonth < value.startMonth) {
    errors['endBeforeStart'] = true;
  }
  if (value.frequency === 'YEARLY' && value.type === 'VACATION') {
    const days = toDays(value.vacationDays);
    const sold = toDays(value.soldVacationDays) ?? 0;
    if (days === null) {
      errors['vacationDaysRequired'] = true;
    } else if (days + sold > 30) {
      errors['vacationTooLong'] = true;
    }
  }
  return Object.keys(errors).length ? errors : null;
}

/** O que pedir à API para a prévia; null quando a renda é líquida ou falta algo. */
export function previewParams(value: IncomeFormValue): EstimateParams | null {
  return estimateParams(
    value.type,
    value.frequency,
    parseMoney(value.amount),
    toDays(value.vacationDays),
    toDays(value.soldVacationDays),
  );
}

/** Criação e edição de renda. Fecha com role 'saved' ou 'deleted'. */
@Component({
  selector: 'app-income-form',
  imports: [
    CurrencyPipe,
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
    .caption {
      margin: 0 0 -8px;
      font-size: 0.85rem;
    }
    .estimate {
      margin-top: -4px;
      padding: 12px 16px;
      border-radius: 8px;
      background: var(--ion-color-light);
    }
    .estimate p {
      display: flex;
      justify-content: space-between;
      gap: 12px;
      margin: 0 0 4px;
    }
    .estimate .total {
      margin: 8px 0 0;
      font-weight: 600;
    }
    .estimate .note {
      display: block;
      margin: 8px 0 0;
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
        <ion-segment formControlName="frequency" (ionChange)="frequencyChanged($event.detail.value)">
          <ion-segment-button value="MONTHLY"><ion-label>Todo mês</ion-label></ion-segment-button>
          <ion-segment-button value="YEARLY"><ion-label>Uma vez por ano</ion-label></ion-segment-button>
        </ion-segment>

        @if (yearly()) {
          <ion-select
            formControlName="type"
            label="O que é"
            labelPlacement="stacked"
            fill="outline"
            interface="popover"
            (ionChange)="typeChanged($event.detail.value)"
          >
            @for (option of yearlyTypes; track option.value) {
              <ion-select-option [value]="option.value">{{ option.label }}</ion-select-option>
            }
          </ion-select>
        } @else {
          <ion-text color="medium"><p class="caption">Como você informa o valor</p></ion-text>
          <ion-segment formControlName="type">
            @for (option of monthlyTypes; track option.value) {
              <ion-segment-button [value]="option.value"><ion-label>{{ option.label }}</ion-label></ion-segment-button>
            }
          </ion-segment>
        }

        <ion-input
          formControlName="amount"
          appMoneyMask
          [label]="amountLabel()"
          labelPlacement="stacked"
          fill="outline"
          [helperText]="amountHelp()"
          errorText="Maior que zero."
        />

        @if (vacation()) {
          <div class="row">
            <ion-input
              formControlName="vacationDays"
              type="number"
              inputmode="numeric"
              label="Dias de férias"
              labelPlacement="stacked"
              fill="outline"
              [min]="5"
              [max]="30"
              errorText="De 5 a 30."
            />
            <ion-input
              formControlName="soldVacationDays"
              type="number"
              inputmode="numeric"
              label="Dias vendidos"
              labelPlacement="stacked"
              fill="outline"
              [min]="0"
              [max]="10"
              errorText="De 0 a 10."
            />
          </div>
          @if (form.hasError('vacationTooLong')) {
            <ion-text color="danger"><p class="rule">Os dias de férias e os vendidos somam no máximo 30.</p></ion-text>
          }
        }

        @if (preview(); as view) {
          <div class="estimate">
            @for (line of view.lines; track line.label) {
              <p><span>{{ line.label }}</span><span class="money">{{ line.sign }} {{ line.value | currency }}</span></p>
            }
            <p class="total">
              <span>{{ view.totalLabel }}</span><span class="money">{{ view.total | currency }}</span>
            </p>
            <ion-text color="medium"><p class="note">{{ view.note }}</p></ion-text>
          </div>
        }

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
  protected readonly monthlyTypes = MONTHLY_TYPES;
  protected readonly yearlyTypes = YEARLY_TYPES;
  protected readonly busy = signal(false);
  protected readonly form = this.fb.group(
    {
      name: ['', [Validators.required, Validators.maxLength(50)]],
      amount: this.fb.control<number | string | null>(null, [Validators.required, minMoney(0.01)]),
      type: this.fb.control<IncomeType>('NET'),
      frequency: this.fb.control<Frequency>('MONTHLY'),
      paymentMonth: this.fb.control<number | null>(null),
      startMonth: [currentMonth(), Validators.required],
      endMonth: this.fb.control<string | null>(null),
      vacationDays: this.fb.control<number | string | null>(30, [Validators.min(5), Validators.max(30)]),
      soldVacationDays: this.fb.control<number | string | null>(0, [Validators.min(0), Validators.max(10)]),
    },
    { validators: incomeRules },
  );

  private readonly value = toSignal(this.form.valueChanges.pipe(map(() => this.form.getRawValue())), {
    initialValue: this.form.getRawValue(),
  });
  protected readonly yearly = computed(() => this.value().frequency === 'YEARLY');
  private readonly type = computed(() => {
    const { type, frequency } = this.value();
    return typeFitsFrequency(type, frequency) ? type : 'NET';
  });
  protected readonly vacation = computed(() => this.type() === 'VACATION');
  protected readonly amountLabel = computed(() => {
    const type = this.type();
    if (type === 'NET') {
      return 'Valor líquido (R$)';
    }
    return type === 'GROSS_SALARY' ? 'Salário bruto (R$)' : 'Salário bruto mensal (R$)';
  });
  protected readonly amountHelp = computed(() => {
    switch (this.type()) {
      case 'GROSS_SALARY':
        return 'O do contracheque, antes dos descontos. O app tira o INSS e o IR.';
      case 'VACATION':
        return 'O do contracheque, antes dos descontos. As férias são calculadas sobre ele.';
      case 'NET':
        return this.yearly()
          ? 'O que cai na conta, já sem descontos.'
          : 'O que cai na conta. PJ ou autônomo: o que sobra depois dos impostos.';
      default:
        return 'O do contracheque, antes dos descontos. O 13º é calculado sobre ele, com um ano inteiro de trabalho.';
    }
  });

  /** Espera a pessoa parar de digitar para pedir a conta à API, que tem as tabelas (D-170, D-172). */
  private readonly params = toSignal(
    this.form.valueChanges.pipe(
      map(() => previewParams(this.form.getRawValue())),
      debounceTime(400),
      distinctUntilChanged((a, b) => JSON.stringify(a) === JSON.stringify(b)),
    ),
    { initialValue: null },
  );
  private readonly estimate = resource({
    params: () => this.params() ?? undefined,
    loader: async ({ params }) => ({ params, estimate: await this.service.estimate(params) }),
  });
  /** A conta só aparece se ainda for do tipo escolhido (a resposta pode chegar depois de uma troca). */
  protected readonly preview = computed(() => {
    if (!this.estimate.hasValue() || this.estimate.value().params.type !== this.type()) {
      return null;
    }
    const { params, estimate } = this.estimate.value();
    return estimateView(params, estimate);
  });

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
        type: income.type,
        frequency: income.frequency,
        paymentMonth: income.paymentMonth ?? null,
        startMonth: income.startMonth,
        endMonth: income.endMonth ?? null,
        vacationDays: income.vacationDays ?? 30,
        soldVacationDays: income.soldVacationDays ?? 0,
      });
    }
  }

  /** Trocar a frequência desfaz um tipo que não serve nela (ex.: férias numa renda mensal). */
  protected frequencyChanged(frequency: unknown): void {
    if (!typeFitsFrequency(this.form.controls.type.value, frequency as Frequency)) {
      this.form.controls.type.setValue('NET');
    }
  }

  /** Ao escolher uma parcela do 13º ou as férias, sugere o mês em que costuma entrar e o nome. */
  protected typeChanged(type: IncomeType): void {
    const month = DEFAULT_PAYMENT_MONTH[type];
    if (month) {
      this.form.controls.paymentMonth.setValue(month);
    }
    const name = DEFAULT_NAME[type];
    if (name && !this.form.controls.name.value.trim()) {
      this.form.controls.name.setValue(name);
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
