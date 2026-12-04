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

import {
  CardResponse,
  CategoryResponse,
  FixedExpenseRequest,
  FixedExpenseResponse,
} from '../../core/api/generated/models';
import { addMonths, currentMonth } from '../../core/ui/dates';
import { FeedbackService } from '../../core/ui/feedback.service';
import { formatMoney, minMoney, parseMoney } from '../../core/ui/money';
import { MoneyMaskDirective } from '../../core/ui/money-mask.directive';
import { StatementMonthPipe } from '../../core/ui/statement-month.pipe';
import { MONTH_NAMES } from './fixed-expense-schedule';
import { FixedExpenseService } from './fixed-expense.service';

type Frequency = FixedExpenseRequest['frequency'];

export interface FixedExpenseFormValue {
  name: string;
  amount: number | string | null;
  frequency: Frequency;
  dueDay: number | string | null;
  dueMonth: number | null;
  startMonth: string;
  endMonth: string | null;
  cardId: string | null;
  categoryId: string | null;
}

export function toFixedExpenseRequest(value: FixedExpenseFormValue): FixedExpenseRequest {
  return {
    name: value.name.trim(),
    amount: parseMoney(value.amount) ?? 0,
    frequency: value.frequency,
    dueDay: Number(value.dueDay),
    // Mês de vencimento só faz sentido para conta anual; a API ignora nas mensais.
    dueMonth: value.frequency === 'YEARLY' ? (value.dueMonth ?? undefined) : undefined,
    startMonth: value.startMonth,
    endMonth: value.endMonth ?? undefined,
    cardId: value.cardId ?? undefined,
    categoryId: value.categoryId ?? undefined,
  };
}

/**
 * Regras que envolvem mais de um campo, as mesmas da API: conta anual precisa do mês,
 * e o mês final não pode vir antes do inicial. Validar aqui dá o erro antes do envio.
 */
export function fixedExpenseRules(group: AbstractControl): ValidationErrors | null {
  const { frequency, dueMonth, startMonth, endMonth } = group.getRawValue() as FixedExpenseFormValue;
  const errors: ValidationErrors = {};
  if (frequency === 'YEARLY' && !dueMonth) {
    errors['dueMonthRequired'] = true;
  }
  if (endMonth && endMonth < startMonth) {
    errors['endBeforeStart'] = true;
  }
  return Object.keys(errors).length ? errors : null;
}

/** Criação e edição de conta fixa. Fecha com role 'saved' ou 'deleted'. */
@Component({
  selector: 'app-fixed-expense-form',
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
        <ion-title>{{ expense() ? 'Editar conta' : 'Nova conta fixa' }}</ion-title>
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
          placeholder="Ex.: Internet, Netflix, IPVA"
          [maxlength]="50"
          errorText="Informe o nome da conta."
        />
        <ion-input
          formControlName="amount"
          appMoneyMask
          label="Valor (R$)"
          labelPlacement="stacked"
          fill="outline"
          helperText="Conta que varia (luz, água): use a média."
          errorText="Maior que zero."
        />

        <ion-segment formControlName="frequency">
          <ion-segment-button value="MONTHLY"><ion-label>Todo mês</ion-label></ion-segment-button>
          <ion-segment-button value="YEARLY"><ion-label>Uma vez por ano</ion-label></ion-segment-button>
        </ion-segment>

        <div class="row">
          @if (yearly()) {
            <ion-select
              formControlName="dueMonth"
              label="Mês"
              labelPlacement="stacked"
              fill="outline"
              interface="popover"
              placeholder="Escolha"
            >
              @for (name of monthNames; track $index) {
                <ion-select-option [value]="$index + 1">{{ name }}</ion-select-option>
              }
            </ion-select>
          }
          <ion-input
            formControlName="dueDay"
            label="Dia do vencimento"
            labelPlacement="stacked"
            fill="outline"
            type="number"
            inputmode="numeric"
            errorText="De 1 a 31."
          />
        </div>
        @if (form.hasError('dueMonthRequired') && form.controls.dueMonth.touched) {
          <ion-text color="danger"><p class="rule">Conta anual precisa do mês de vencimento.</p></ion-text>
        }

        <ion-select
          formControlName="cardId"
          label="Como você paga"
          labelPlacement="stacked"
          fill="outline"
          interface="popover"
        >
          <ion-select-option [value]="null">Fora do cartão (boleto, débito, Pix)</ion-select-option>
          @for (card of cards(); track card.id) {
            <ion-select-option [value]="card.id">No cartão {{ card.name }}</ion-select-option>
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

    @if (expense()) {
      <ion-footer>
        <ion-toolbar>
          <ion-button expand="block" fill="clear" color="danger" (click)="remove()" [disabled]="busy()">
            Apagar conta
          </ion-button>
        </ion-toolbar>
      </ion-footer>
    }
  `,
})
export class FixedExpenseFormModal implements OnInit {
  readonly expense = input<FixedExpenseResponse>();
  readonly cards = input<CardResponse[]>([]);
  readonly categories = input<CategoryResponse[]>([]);

  private readonly service = inject(FixedExpenseService);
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
      dueDay: this.fb.control<number | string | null>(null, [
        Validators.required,
        Validators.min(1),
        Validators.max(31),
      ]),
      dueMonth: this.fb.control<number | null>(null),
      startMonth: [currentMonth(), Validators.required],
      endMonth: this.fb.control<string | null>(null),
      cardId: this.fb.control<string | null>(null),
      categoryId: this.fb.control<string | null>(null),
    },
    { validators: fixedExpenseRules },
  );

  private readonly frequency = toSignal(this.form.controls.frequency.valueChanges, {
    initialValue: this.form.controls.frequency.value,
  });
  protected readonly yearly = computed(() => this.frequency() === 'YEARLY');

  /**
   * Meses para os selects: 1 ano para trás e 3 para a frente. Na edição, os meses já gravados
   * entram mesmo se estiverem fora dessa janela.
   */
  protected readonly monthOptions = computed(() => {
    const start = addMonths(currentMonth(), -12);
    const months = new Set(Array.from({ length: 48 }, (_, i) => addMonths(start, i)));
    const expense = this.expense();
    if (expense) {
      months.add(expense.startMonth);
      if (expense.endMonth) {
        months.add(expense.endMonth);
      }
    }
    return [...months].sort();
  });

  ngOnInit(): void {
    const expense = this.expense();
    if (expense) {
      this.form.setValue({
        name: expense.name,
        amount: formatMoney(expense.amount),
        frequency: expense.frequency,
        dueDay: expense.dueDay,
        dueMonth: expense.dueMonth ?? null,
        startMonth: expense.startMonth,
        endMonth: expense.endMonth ?? null,
        cardId: expense.cardId ?? null,
        categoryId: expense.categoryId ?? null,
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
    const request = toFixedExpenseRequest(this.form.getRawValue());
    const expense = this.expense();
    await this.run(async () => {
      const saved = expense ? await this.service.update(expense.id, request) : await this.service.create(request);
      await this.modalController.dismiss(saved, 'saved');
    });
  }

  protected async remove(): Promise<void> {
    const expense = this.expense()!;
    const confirmed = await this.feedback.confirm({
      header: 'Apagar conta fixa?',
      message: `"${expense.name}" sai das faturas e da projeção, inclusive dos meses passados. Se ela só acabou, prefira definir o mês final.`,
      confirmText: 'Apagar',
      destructive: true,
    });
    if (confirmed) {
      await this.run(async () => {
        await this.service.delete(expense.id);
        await this.modalController.dismiss(expense, 'deleted');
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
