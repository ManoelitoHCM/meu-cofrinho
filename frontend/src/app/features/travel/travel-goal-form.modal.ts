import { CurrencyPipe } from '@angular/common';
import { Component, OnInit, computed, inject, input, resource, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, ValidatorFn, Validators } from '@angular/forms';
import { map } from 'rxjs';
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

import { TravelGoalRequest, TravelGoalResponse } from '../../core/api/generated/models';
import { today } from '../../core/ui/dates';
import { FeedbackService } from '../../core/ui/feedback.service';
import { formatMoney, minMoney, parseMoney } from '../../core/ui/money';
import { MoneyMaskDirective } from '../../core/ui/money-mask.directive';
import { CoupleService } from '../couple/couple.service';
import { monthsLabel, previewMonthly, splitInHalf } from './travel';
import { TravelGoalService } from './travel-goal.service';

export interface TravelGoalFormValue {
  name: string;
  targetAmount: number | string | null;
  travelDate: string;
  shared: boolean;
}

export function toTravelGoalRequest(value: TravelGoalFormValue): TravelGoalRequest {
  return {
    name: value.name.trim(),
    targetAmount: parseMoney(value.targetAmount) ?? 0,
    travelDate: value.travelDate,
    shared: value.shared,
  };
}

/**
 * A mesma regra da API: a data da viagem não pode ter passado. Na edição, a data gravada
 * continua aceita (dá para renomear a meta de uma viagem que já aconteceu).
 */
export function travelDateRule(saved?: string): ValidatorFn {
  return (control) => {
    const date = control.value as string;
    return date && date < today() && date !== saved ? { past: true } : null;
  };
}

/**
 * Criação e edição de meta de viagem. Fecha com role 'saved' ou 'deleted'. Com alguém vinculado em
 * Planejar › Casal, dá para dividir a meta com essa pessoa (D-190).
 */
@Component({
  selector: 'app-travel-goal-form',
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
    .summary {
      margin: 16px 0 0;
    }
    .share-hint {
      margin: -8px 0 0;
      font-size: 0.85rem;
    }
  `,
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-buttons slot="start">
          <ion-button (click)="close()">Cancelar</ion-button>
        </ion-buttons>
        <ion-title>{{ goal() ? 'Editar meta' : 'Nova meta' }}</ion-title>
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
          label="Viagem"
          labelPlacement="stacked"
          fill="outline"
          placeholder="Ex.: Chile em julho"
          [maxlength]="50"
          errorText="Informe o nome da viagem."
        />
        <ion-input
          formControlName="targetAmount"
          appMoneyMask
          label="Quanto juntar (R$)"
          labelPlacement="stacked"
          fill="outline"
          helperText="Passagens, hospedagem, passeios e uma reserva."
          errorText="Maior que zero."
        />
        <ion-input
          formControlName="travelDate"
          label="Data da viagem"
          labelPlacement="stacked"
          fill="outline"
          type="date"
          [min]="minDate"
          [errorText]="form.controls.travelDate.hasError('past') ? 'A data da viagem já passou.' : 'Informe a data.'"
        />
        @if (partnerName(); as partner) {
          <ion-toggle formControlName="shared" justify="space-between">Dividir com {{ partner }}</ion-toggle>
          <ion-text color="medium">
            <p class="share-hint">
              @if (formValue().shared) {
                {{ partner }} vê a meta e os aportes e guarda junto: cada um guarda metade da parcela, ou a
                parte pela renda, se os dois aceitarem no acerto do casal. Só você altera e apaga a meta.
              } @else if (goal()?.shared) {
                {{ partner }} deixa de ver a meta. Os aportes que já fez continuam nela.
              } @else {
                Para guardar a dois para a mesma viagem.
              }
            </p>
          </ion-text>
        }
        <button type="submit" hidden></button>
      </form>

      @if (preview(); as plan) {
        <ion-text color="medium">
          <p class="summary">
            @if (plan.monthsLeft === 0) {
              A viagem é neste mês: dá {{ plan.monthly | currency }} para guardar agora.
            } @else {
              Dá <strong>{{ plan.monthly | currency }} por mês</strong> em {{ months(plan.monthsLeft) }}, até o mês
              anterior ao da viagem.
            }
            @if (formValue().shared) {
              Meio a meio, cada um guarda {{ half(plan.monthly) | currency }}.
            }
          </p>
        </ion-text>
      }
    </ion-content>

    @if (goal()) {
      <ion-footer>
        <ion-toolbar>
          <ion-button expand="block" fill="clear" color="danger" (click)="remove()" [disabled]="busy()">
            Apagar meta
          </ion-button>
        </ion-toolbar>
      </ion-footer>
    }
  `,
})
export class TravelGoalFormModal implements OnInit {
  readonly goal = input<TravelGoalResponse>();

  private readonly service = inject(TravelGoalService);
  private readonly modalController = inject(ModalController);
  private readonly feedback = inject(FeedbackService);
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly coupleService = inject(CoupleService);

  protected readonly minDate = today();
  protected readonly busy = signal(false);
  protected readonly form = this.fb.group({
    name: ['', [Validators.required, Validators.maxLength(50)]],
    targetAmount: this.fb.control<number | string | null>(null, [Validators.required, minMoney(0.01)]),
    travelDate: ['', Validators.required],
    shared: [false],
  });

  /** Com quem dividir: quem está vinculado em Planejar › Casal. Sem vínculo (ou se falhar), não há opção. */
  private readonly couple = resource({ loader: () => this.coupleService.get() });
  protected readonly partnerName = computed(() => {
    const couple = this.couple.value();
    return couple?.linked ? (couple.partnerName ?? null) : null;
  });

  protected readonly formValue = toSignal(
    this.form.valueChanges.pipe(map(() => this.form.getRawValue())),
    { initialValue: this.form.getRawValue() },
  );

  /** Só na meta nova: na edição, a parcela depende dos aportes, e a tela da meta já mostra a certa. */
  protected readonly preview = computed(() => {
    if (this.goal()) {
      return null;
    }
    const { targetAmount, travelDate } = this.formValue();
    return previewMonthly(parseMoney(targetAmount), travelDate, today());
  });

  ngOnInit(): void {
    const goal = this.goal();
    this.form.controls.travelDate.addValidators(travelDateRule(goal?.travelDate));
    if (goal) {
      this.form.setValue({
        name: goal.name,
        targetAmount: formatMoney(goal.targetAmount),
        travelDate: goal.travelDate,
        shared: goal.shared,
      });
    }
  }

  protected months(count: number): string {
    return monthsLabel(count);
  }

  protected half(amount: number): number {
    return splitInHalf(amount);
  }

  protected close(): Promise<boolean> {
    return this.modalController.dismiss(null, 'cancel');
  }

  protected async save(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const request = toTravelGoalRequest(this.form.getRawValue());
    const goal = this.goal();
    await this.feedback.run(this.busy, async () => {
      const saved = goal ? await this.service.update(goal.id, request) : await this.service.create(request);
      await this.modalController.dismiss(saved, 'saved');
    });
  }

  protected async remove(): Promise<void> {
    const goal = this.goal()!;
    const deposits = goal.shared
      ? `os aportes dela, os seus e os de ${goal.partnerName},`
      : 'os aportes registrados nela';
    const confirmed = await this.feedback.confirm({
      header: 'Apagar meta?',
      message: `"${goal.name}" e ${deposits} serão apagados. O dinheiro guardado não sai de lugar nenhum: só o registro no app.`,
      confirmText: 'Apagar',
      destructive: true,
    });
    if (confirmed) {
      await this.feedback.run(this.busy, async () => {
        await this.service.delete(goal.id);
        await this.modalController.dismiss(goal, 'deleted');
      });
    }
  }
}
