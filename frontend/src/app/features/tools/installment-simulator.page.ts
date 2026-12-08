import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import {
  IonBackButton,
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonInput,
  IonItem,
  IonLabel,
  IonList,
  IonNote,
  IonSelect,
  IonSelectOption,
  IonTitle,
  IonToolbar,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import { alertCircleOutline, checkmarkCircleOutline, closeCircleOutline } from 'ionicons/icons';
import { map } from 'rxjs';

import { AuthService } from '../../core/auth/auth.service';
import { today } from '../../core/ui/dates';
import { MoneyMaskDirective } from '../../core/ui/money-mask.directive';
import { StatementMonthPipe } from '../../core/ui/statement-month.pipe';
import { dueDateOf } from '../cards/billing-cycle';
import { checkPurchase } from '../purchase-check/purchase-check';
import { STATUS_COLORS, VERDICTS } from '../purchase-check/verdicts';
import { MAX_INSTALLMENTS } from '../purchases/installments';
import { hasChecks, toSimulatorInput } from './installment-simulator';

/**
 * Simulador público de compra parcelada (D-213): sem login e sem API. Mostra em qual fatura cai cada
 * parcela e, com o que a pessoa informar, se cabe no limite, no teto e na sobra do mês.
 */
@Component({
  selector: 'app-installment-simulator',
  imports: [
    CurrencyPipe,
    DatePipe,
    ReactiveFormsModule,
    RouterLink,
    MoneyMaskDirective,
    StatementMonthPipe,
    IonHeader,
    IonToolbar,
    IonButtons,
    IonBackButton,
    IonTitle,
    IonContent,
    IonInput,
    IonSelect,
    IonSelectOption,
    IonList,
    IonItem,
    IonLabel,
    IonNote,
    IonButton,
    IonIcon,
  ],
  styleUrl: './tool-page.scss',
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-buttons slot="start">
          <ion-back-button [defaultHref]="backHref()" text="Voltar" />
        </ion-buttons>
        <ion-title>Simulador de parcelas</ion-title>
      </ion-toolbar>
    </ion-header>

    <ion-content class="ion-padding">
      <article class="tool">
        <h1>Simulador de compra parcelada no cartão</h1>
        <p class="lead">
          Veja o valor de cada parcela, em qual fatura cada uma cai e quando vence. Informe também o
          limite, o teto e o que já vem na fatura para saber se a compra cabe.
        </p>

        <form [formGroup]="form">
          <section class="card">
            <header>A compra</header>
            <div class="row">
              <ion-input
                formControlName="total"
                appMoneyMask
                label="Valor total (R$)"
                labelPlacement="stacked"
                fill="outline"
                placeholder="0,00"
              />
              <ion-select
                formControlName="installmentCount"
                label="Parcelas"
                labelPlacement="stacked"
                fill="outline"
                interface="popover"
              >
                @for (n of installmentOptions; track n) {
                  <ion-select-option [value]="n">{{
                    n === 1 ? 'À vista' : n + 'x'
                  }}</ion-select-option>
                }
              </ion-select>
            </div>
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
            <p class="hint">
              Nubank, Santander e C6 fecham 7 dias antes do vencimento; Itaú, 8; outros, até 10.
            </p>
          </section>

          <section class="card">
            <header>Para saber se cabe (opcional)</header>
            <ion-input
              formControlName="availableLimit"
              appMoneyMask
              label="Limite disponível (R$)"
              labelPlacement="stacked"
              fill="outline"
            />
            <ion-input
              formControlName="monthlyBudget"
              appMoneyMask
              label="Teto da fatura (R$)"
              labelPlacement="stacked"
              fill="outline"
              helperText="Quanto você quer gastar no cartão por mês."
            />
            <ion-input
              formControlName="committed"
              appMoneyMask
              label="Já vem na fatura todo mês (R$)"
              labelPlacement="stacked"
              fill="outline"
              helperText="Parcelas e assinaturas que já estão no cartão."
            />
            <ion-input
              formControlName="leftover"
              appMoneyMask
              label="Sobra por mês (R$)"
              labelPlacement="stacked"
              fill="outline"
              helperText="A renda menos todas as contas do mês."
            />
          </section>
        </form>

        <h2 class="section-title">Resultado</h2>
        @if (result(); as result) {
          @if (checking()) {
            <div class="verdict" [class]="'ion-color-' + verdicts[result.verdict].color">
              <h3>
                <ion-icon [name]="verdicts[result.verdict].icon" aria-hidden="true" />
                {{ verdicts[result.verdict].title }}
              </h3>
              @if (result.reasons.length) {
                <ul>
                  @for (reason of result.reasons; track reason) {
                    <li>{{ reason }}</li>
                  }
                </ul>
              } @else {
                <p>Todas as parcelas cabem no que você informou.</p>
              }
            </div>
          }

          <p class="summary">
            <strong
              >{{ result.installments.length }}x de
              {{ result.installments[0].amount | currency }}</strong
            >
            · 1ª parcela na fatura de {{ result.installments[0].statementMonth | statementMonth }},
            que vence em {{ rows()[0].dueDate | date: 'dd/MM/yyyy' }}
          </p>

          <ion-list inset>
            @for (row of rows(); track row.month) {
              <ion-item lines="full">
                <ion-label>
                  <h3>{{ row.month | statementMonth }}</h3>
                  <p>Vence em {{ row.dueDate | date: 'dd/MM' }}</p>
                </ion-label>
                <ion-note slot="end" [color]="statusColors[row.status]">
                  <div>
                    Parcela <span class="money">{{ row.installment | currency }}</span>
                  </div>
                  @if (showInvoice()) {
                    <div>
                      Fatura <span class="money">{{ row.invoiceAfter | currency }}</span>
                      @if (row.budget !== null) {
                        de <span class="money">{{ row.budget | currency }}</span>
                      }
                    </div>
                  }
                  @if (row.freeAfter !== null) {
                    <div>
                      Sobra <span class="money">{{ row.freeAfter | currency }}</span>
                    </div>
                  }
                </ion-note>
              </ion-item>
            }
          </ion-list>
        } @else {
          <p class="hint">
            Informe o valor da compra e o vencimento do cartão para ver as parcelas.
          </p>
        }

        <h2>Em qual fatura cai cada parcela</h2>
        <p>
          A fatura fecha alguns dias antes do vencimento. A compra feita antes do fechamento entra
          na fatura do mês; a partir do dia do fechamento, entra na seguinte. A 1ª parcela vai para
          essa fatura e cada uma das outras para a fatura do mês seguinte, até a última.
        </p>
        <p>
          Enquanto isso, o limite fica preso pelo valor inteiro da compra e volta aos poucos, a cada
          parcela paga. Por isso a compra parcelada precisa caber no limite de uma vez.
        </p>

        <h2>Perguntas frequentes</h2>
        <h3>Como o valor é dividido?</h3>
        <p>
          Em partes iguais, e os centavos que sobram ficam na última parcela: R$ 100,00 em 3x são
          duas parcelas de R$ 33,33 e uma de R$ 33,34. O banco pode arredondar de outro jeito, por
          centavos.
        </p>
        <h3>O simulador conta juros?</h3>
        <p>
          Não. Ele é para o parcelado sem juros, o mais comum nas lojas. No parcelado com juros, use
          como valor total o que o banco informar.
        </p>
        <h3>Por que "já vem na fatura" e "sobra" são iguais todo mês?</h3>
        <p>
          Aqui é uma estimativa: o que você digita vale para todos os meses das parcelas. Na vida
          real, parcelas antigas terminam e outras começam, e cada mês tem um valor.
        </p>

        <section class="cta">
          <p>
            No Meu Cofrinho, o "Cabe no cartão?" faz esta conta com as suas faturas de verdade: as
            parcelas que já existem em cada mês, o teto de cada cartão e a sobra do seu
            planejamento.
          </p>
          @if (loggedIn()) {
            <ion-button routerLink="/compras">Abrir o app</ion-button>
          } @else {
            <ion-button routerLink="/cadastro">Criar conta grátis</ion-button>
          }
        </section>

        <footer>
          <p>
            Tem mais de um cartão? Veja qual dá mais prazo hoje no
            <a routerLink="/melhor-dia-de-compra">melhor dia de compra</a>.
          </p>
          <p>
            Guia:
            <a routerLink="/como-controlar-compras-parceladas"
              >como controlar compras parceladas no cartão</a
            >.
          </p>
          <p>
            Os dados digitados aqui não saem do seu aparelho.
            <a routerLink="/privacidade">Privacidade</a> · <a routerLink="/termos">Termos de uso</a>
          </p>
        </footer>
      </article>
    </ion-content>
  `,
})
export class InstallmentSimulatorPage {
  private readonly auth = inject(AuthService);
  private readonly fb = inject(NonNullableFormBuilder);

  protected readonly verdicts = VERDICTS;
  protected readonly statusColors = STATUS_COLORS;
  protected readonly installmentOptions = Array.from({ length: MAX_INSTALLMENTS }, (_, i) => i + 1);
  protected readonly loggedIn = this.auth.isAuthenticated;
  protected readonly backHref = computed(() =>
    this.auth.isAuthenticated() ? '/inicio' : '/login',
  );
  private readonly todayDate = today();

  // O ciclo mais comum já preenchido; o valor fica com a pessoa
  protected readonly form = this.fb.group({
    total: this.fb.control<string | null>(null),
    installmentCount: [3, Validators.required],
    dueDay: this.fb.control<number | string | null>(10, [
      Validators.required,
      Validators.min(1),
      Validators.max(31),
    ]),
    closingDaysBeforeDue: this.fb.control<number | string | null>(7, [
      Validators.required,
      Validators.min(1),
      Validators.max(15),
    ]),
    availableLimit: this.fb.control<string | null>(null),
    monthlyBudget: this.fb.control<string | null>(null),
    committed: this.fb.control<string | null>(null),
    leftover: this.fb.control<string | null>(null),
  });
  private readonly value = toSignal(
    this.form.valueChanges.pipe(map(() => this.form.getRawValue())),
    {
      initialValue: this.form.getRawValue(),
    },
  );

  private readonly input = computed(() => toSimulatorInput(this.value(), this.todayDate));
  protected readonly result = computed(() => {
    const input = this.input();
    return input ? checkPurchase(input) : null;
  });
  protected readonly checking = computed(() => hasChecks(this.value()));
  /** A fatura de cada mês só diz algo com o teto ou o que já vem nela. */
  protected readonly showInvoice = computed(() => {
    const { monthlyBudget, committed } = this.value();
    return !!monthlyBudget || !!committed;
  });
  /** Os meses do resultado com o vencimento de cada fatura. */
  protected readonly rows = computed(() => {
    const input = this.input();
    const result = this.result();
    if (!input || !result) return [];
    return result.months.map((month) => ({
      ...month,
      dueDate: dueDateOf(month.month, input.card),
    }));
  });

  constructor() {
    addIcons({ alertCircleOutline, checkmarkCircleOutline, closeCircleOutline });
  }
}
