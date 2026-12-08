import { CurrencyPipe, DecimalPipe } from '@angular/common';
import { Component, OnInit, computed, inject, input } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { map } from 'rxjs';
import {
  IonBackButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonInput,
  IonItem,
  IonLabel,
  IonList,
  IonListHeader,
  IonNote,
  IonText,
  IonTitle,
  IonToolbar,
} from '@ionic/angular';

import { formatMoney, parseMoney } from '../../core/ui/money';
import { MoneyMaskDirective } from '../../core/ui/money-mask.directive';
import { InvestmentInput, simulateInvestment } from './investment';

export interface SimulatorFormValue {
  initial: number | string | null;
  monthly: number | string | null;
  annualRate: number | string | null;
  years: number | string | null;
}

/** Até 50 anos e 100% ao ano: mais que isso é erro de digitação. */
export const MAX_YEARS = 50;
export const MAX_RATE = 100;

/**
 * Formulário → entrada do cálculo; null se a taxa ou o prazo forem inválidos.
 * Valores vazios contam como zero. A taxa aceita vírgula ("10,5").
 */
export function toInvestmentInput(value: SimulatorFormValue): InvestmentInput | null {
  const rate = Number(String(value.annualRate ?? '').replace(',', '.'));
  const years = Number(value.years);
  if (value.annualRate === null || value.annualRate === '' || !Number.isFinite(rate) || rate < 0 || rate > MAX_RATE) {
    return null;
  }
  if (!Number.isInteger(years) || years < 1 || years > MAX_YEARS) {
    return null;
  }
  return {
    initial: parseMoney(value.initial) ?? 0,
    monthly: parseMoney(value.monthly) ?? 0,
    annualRate: rate,
    months: years * 12,
  };
}

/**
 * Simulador de investimento (Planejar › Orçamento › Simulador). O resultado acompanha o que se digita.
 * Chega com ?aporte=500 quando aberto pelo planejamento (a meta do mês).
 */
@Component({
  selector: 'app-investment-simulator',
  imports: [
    CurrencyPipe,
    DecimalPipe,
    MoneyMaskDirective,
    ReactiveFormsModule,
    IonHeader,
    IonToolbar,
    IonTitle,
    IonButtons,
    IonBackButton,
    IonContent,
    IonInput,
    IonList,
    IonListHeader,
    IonItem,
    IonLabel,
    IonNote,
    IonText,
  ],
  styles: `
    form {
      display: flex;
      flex-direction: column;
      gap: 16px;
      padding: 16px;
    }
    .row {
      display: flex;
      gap: 12px;
    }
    .row > * {
      flex: 1;
    }
    .balance {
      font-size: 1.25rem;
      font-weight: 600;
    }
    .footnote {
      margin: 0 16px 24px;
      font-size: 0.8rem;
    }
  `,
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-buttons slot="start">
          <ion-back-button defaultHref="/planejar" text="Voltar" />
        </ion-buttons>
        <ion-title>Simulador</ion-title>
      </ion-toolbar>
    </ion-header>

    <ion-content>
      <form [formGroup]="form">
        <ion-input
          formControlName="initial"
          appMoneyMask
          label="Já tenho investido (R$)"
          labelPlacement="stacked"
          fill="outline"
          placeholder="0,00"
        />
        <ion-input
          formControlName="monthly"
          appMoneyMask
          label="Guardar por mês (R$)"
          labelPlacement="stacked"
          fill="outline"
          placeholder="0,00"
        />
        <div class="row">
          <ion-input
            formControlName="annualRate"
            label="Rendimento ao ano (%)"
            labelPlacement="stacked"
            fill="outline"
            inputmode="decimal"
            placeholder="Ex.: 10,5"
          />
          <ion-input
            formControlName="years"
            label="Por quantos anos"
            labelPlacement="stacked"
            fill="outline"
            type="number"
            inputmode="numeric"
          />
        </div>
      </form>

      @if (result(); as data) {
        <ion-list inset>
          <ion-list-header>
            <ion-label>Em {{ years() }} {{ years() === 1 ? 'ano' : 'anos' }}</ion-label>
          </ion-list-header>
          <ion-item>
            <ion-label><strong>Saldo final</strong></ion-label>
            <ion-text slot="end" color="success" class="money balance">{{ data.balance | currency }}</ion-text>
          </ion-item>
          <ion-item lines="none">
            <ion-label>Total que você guardou</ion-label>
            <ion-note slot="end" class="money">{{ data.invested | currency }}</ion-note>
          </ion-item>
          <ion-item lines="none">
            <ion-label>Rendimento</ion-label>
            <ion-note slot="end" class="money">{{ data.interest | currency }}</ion-note>
          </ion-item>
          <ion-item lines="none">
            <ion-label color="medium">
              <p>Equivale a {{ data.monthlyRate | number: '1.2-4' }}% ao mês, com juros compostos.</p>
            </ion-label>
          </ion-item>
        </ion-list>

        <ion-list inset>
          <ion-list-header><ion-label>Ano a ano</ion-label></ion-list-header>
          @for (point of data.points; track point.month) {
            <ion-item>
              <ion-label>
                Ano {{ point.month / 12 }}
                <p>Guardado: <span class="money">{{ point.invested | currency }}</span></p>
              </ion-label>
              <ion-note slot="end" class="money">{{ point.balance | currency }}</ion-note>
            </ion-item>
          }
        </ion-list>
      } @else {
        <ion-text color="medium">
          <p class="footnote">
            Informe o rendimento ao ano (de 0 a {{ maxRate }}%) e o prazo (de 1 a {{ maxYears }} anos) para ver o
            resultado.
          </p>
        </ion-text>
      }

      <ion-text color="medium">
        <p class="footnote">
          É uma estimativa: não desconta imposto de renda, taxas nem inflação, e supõe a mesma taxa o tempo todo. Use a
          taxa do investimento que você tem em mente (por exemplo, quanto um CDB rende hoje ao ano).
        </p>
      </ion-text>
    </ion-content>
  `,
})
export class InvestmentSimulatorPage implements OnInit {
  /** Query param ?aporte=500, vindo do planejamento. */
  readonly aporte = input<string>();

  private readonly fb = inject(NonNullableFormBuilder);

  protected readonly maxRate = MAX_RATE;
  protected readonly maxYears = MAX_YEARS;
  protected readonly form = this.fb.group({
    initial: this.fb.control<number | string | null>(null),
    monthly: this.fb.control<number | string | null>(null),
    annualRate: this.fb.control<number | string | null>(null),
    years: this.fb.control<number | string | null>(10),
  });

  /** O formulário inteiro a cada mudança (o valueChanges sozinho é tipado como parcial). */
  private readonly value = toSignal(this.form.valueChanges.pipe(map(() => this.form.getRawValue())), {
    initialValue: this.form.getRawValue(),
  });
  private readonly simulation = computed(() => toInvestmentInput(this.value()));
  protected readonly years = computed(() => (this.simulation()?.months ?? 0) / 12);
  protected readonly result = computed(() => {
    const simulation = this.simulation();
    return simulation ? simulateInvestment(simulation) : null;
  });

  ngOnInit(): void {
    const aporte = Number(this.aporte());
    if (aporte > 0) {
      this.form.controls.monthly.setValue(formatMoney(aporte));
    }
  }
}
