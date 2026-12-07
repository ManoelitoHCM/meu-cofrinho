import { CurrencyPipe } from '@angular/common';
import { Component, Injector, computed, inject, resource } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  IonBackButton,
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonItem,
  IonLabel,
  IonList,
  IonListHeader,
  IonNote,
  IonRefresher,
  IonRefresherContent,
  IonSkeletonText,
  IonText,
  IonTitle,
  IonToolbar,
  ModalController,
  RefresherCustomEvent,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import { add, airplaneOutline, flagOutline, trendingUpOutline } from 'ionicons/icons';

import { IncomeResponse, PlanningMonth } from '../../core/api/generated/models';
import { problemMessage } from '../../core/api/problem-message';
import { currentMonth } from '../../core/ui/dates';
import { FeedbackService } from '../../core/ui/feedback.service';
import { reloadAndWait } from '../../core/ui/reload';
import { StatementMonthPipe } from '../../core/ui/statement-month.pipe';
import { isEnded } from '../fixed-expenses/fixed-expense-schedule';
import { IncomeFormModal } from './income-form.modal';
import { IncomeService } from './income.service';
import { describeIncomeType } from './income-type';
import { MonthSummaryComponent } from './month-summary.component';
import { HEALTH_COLORS, describeGoal, describeIncome, monthHealth, toSave } from './planning';
import { PlanningService } from './planning.service';
import { SavingsGoalModal } from './savings-goal.modal';

/**
 * Planejamento (Mais > Planejamento): renda, meta de guardar (dividida entre viagens e poupança)
 * e a sobra de cada mês.
 * Os gastos de cada mês são os da projeção; tocar num mês abre o detalhe dele lá.
 */
@Component({
  selector: 'app-planning',
  imports: [
    CurrencyPipe,
    RouterLink,
    StatementMonthPipe,
    MonthSummaryComponent,
    IonHeader,
    IonToolbar,
    IonTitle,
    IonButtons,
    IonBackButton,
    IonButton,
    IonIcon,
    IonContent,
    IonRefresher,
    IonRefresherContent,
    IonList,
    IonListHeader,
    IonItem,
    IonLabel,
    IonNote,
    IonSkeletonText,
    IonText,
  ],
  styles: `
    .free {
      display: flex;
      flex-direction: column;
      align-items: flex-end;
      font-size: 0.95rem;
    }
    .free ion-note {
      font-size: 0.75rem;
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
          <ion-back-button defaultHref="/mais" text="Mais" />
        </ion-buttons>
        <ion-title>Planejamento</ion-title>
        <ion-buttons slot="end">
          <ion-button (click)="openIncome()" aria-label="Nova renda">
            <ion-icon slot="icon-only" name="add" />
          </ion-button>
        </ion-buttons>
      </ion-toolbar>
    </ion-header>

    <ion-content>
      <ion-refresher slot="fixed" (ionRefresh)="refresh($event)">
        <ion-refresher-content />
      </ion-refresher>

      @if (data.isLoading() && !data.hasValue()) {
        <ion-list inset>
          @for (i of [1, 2, 3, 4]; track i) {
            <ion-item><ion-skeleton-text animated style="width: 70%" /></ion-item>
          }
        </ion-list>
      } @else if (data.error()) {
        <div class="ion-padding ion-text-center">
          <ion-text color="danger"><p>{{ errorMessage() }}</p></ion-text>
          <ion-button fill="outline" (click)="data.reload()">Tentar de novo</ion-button>
        </div>
      } @else if (data.value(); as value) {
        @if (thisMonthPlan(); as month) {
          <app-month-summary [month]="month" [travelGoals]="value.summary.travelGoals" />
        }

        <ion-list inset>
          <ion-list-header>
            <ion-label>Renda</ion-label>
            <ion-button (click)="openIncome()">Adicionar</ion-button>
          </ion-list-header>
          @for (income of value.incomes; track income.id) {
            <ion-item button (click)="openIncome(income)">
              <ion-label [color]="ended(income) ? 'medium' : undefined">
                <h2>{{ income.name }}</h2>
                <p>{{ schedule(income) }}</p>
                @if (typeLabel(income); as label) {
                  <p>{{ label }}</p>
                }
                @if (ended(income)) {
                  <p>Encerrada em {{ income.endMonth | statementMonth }}</p>
                } @else if (income.startMonth > thisMonth) {
                  <p>Começa em {{ income.startMonth | statementMonth }}</p>
                } @else if (income.endMonth) {
                  <p>Até {{ income.endMonth | statementMonth }}</p>
                }
              </ion-label>
              <ion-note slot="end" class="money">{{ income.netAmount | currency }}</ion-note>
            </ion-item>
          } @empty {
            <ion-item lines="none">
              <ion-label color="medium" class="ion-text-wrap">
                Cadastre o salário e outras rendas (13º, freela) para ver quanto sobra em cada mês.
              </ion-label>
            </ion-item>
          }
        </ion-list>

        <ion-list inset>
          <ion-item button (click)="openGoal()">
            <ion-icon slot="start" name="flag-outline" color="primary" aria-hidden="true" />
            <ion-label>
              Meta de guardar
              <p>{{ value.summary.savingsGoal ? goalLabel() : 'Defina quanto separar por mês' }}</p>
            </ion-label>
          </ion-item>
          <ion-item button routerLink="/mais/simulador" [queryParams]="simulatorParams()">
            <ion-icon slot="start" name="trending-up-outline" color="primary" aria-hidden="true" />
            <ion-label>
              Simular investimento
              <p>Quanto o dinheiro guardado rende com o tempo</p>
            </ion-label>
          </ion-item>
          <ion-item button routerLink="/mais/viagens">
            <ion-icon slot="start" name="airplane-outline" color="primary" aria-hidden="true" />
            <ion-label>
              Metas de viagem
              <p>Quanto guardar por mês para cada viagem</p>
            </ion-label>
          </ion-item>
        </ion-list>

        <ion-list inset>
          <ion-list-header><ion-label>Próximos 12 meses</ion-label></ion-list-header>
          @for (month of value.summary.months; track month.month) {
            <ion-item button detail [routerLink]="['/projecao', month.month]">
              <ion-label>
                <h2>{{ month.month | statementMonth }}</h2>
                <p>Renda <span class="money">{{ month.income | currency }}</span></p>
                <p>Gastos <span class="money">{{ month.committed | currency }}</span></p>
                @if (saving(month) > 0) {
                  <p>Guardar <span class="money">{{ saving(month) | currency }}</span></p>
                }
              </ion-label>
              <div slot="end" class="free">
                <ion-text class="money" [color]="colorOf(month)">{{ month.freeToSpend | currency }}</ion-text>
                <ion-note>livre</ion-note>
              </div>
            </ion-item>
          }
        </ion-list>
        <ion-text color="medium">
          <p class="footnote">
            Gastos previstos: as faturas que fecham no mês e as contas pagas fora do cartão, os mesmos valores da
            Projeção. O valor à direita é o que fica livre depois de guardar a meta e as parcelas das viagens.
          </p>
        </ion-text>
      }
    </ion-content>
  `,
})
export class PlanningPage {
  private readonly planningService = inject(PlanningService);
  private readonly incomeService = inject(IncomeService);
  private readonly modals = inject(ModalController);
  private readonly feedback = inject(FeedbackService);
  private readonly injector = inject(Injector);

  protected readonly thisMonth = currentMonth();

  protected readonly data = resource({
    loader: async () => {
      const [summary, incomes] = await Promise.all([this.planningService.summary(), this.incomeService.list()]);
      return { summary, incomes };
    },
  });

  protected readonly thisMonthPlan = computed(() => this.data.value()?.summary.months[0]);
  protected readonly goalLabel = computed(() => {
    const goal = this.data.value()?.summary.savingsGoal;
    return goal ? describeGoal(goal) : '';
  });
  /** O simulador já abre com a poupança deste mês, se houver: o dinheiro das viagens não fica investido. */
  protected readonly simulatorParams = computed(() => {
    const savings = this.thisMonthPlan()?.generalSavings ?? 0;
    return savings > 0 ? { aporte: savings } : {};
  });

  /** Para recarregar ao voltar das metas de viagem: o Ionic mantém esta tela viva por baixo. */
  private visited = false;

  constructor() {
    addIcons({ add, airplaneOutline, flagOutline, trendingUpOutline });
  }

  /** Volta das metas de viagem: a divisão do que guardar pode ter mudado. */
  ionViewWillEnter(): void {
    if (this.visited) {
      this.data.reload();
    }
    this.visited = true;
  }

  protected saving(month: PlanningMonth): number {
    return toSave(month);
  }

  protected schedule(income: IncomeResponse): string {
    return describeIncome(income);
  }

  protected typeLabel(income: IncomeResponse): string | null {
    return describeIncomeType(income);
  }

  protected ended(income: IncomeResponse): boolean {
    return isEnded(income, this.thisMonth);
  }

  protected colorOf(month: PlanningMonth): string {
    return HEALTH_COLORS[monthHealth(month)];
  }

  protected errorMessage(): string {
    return problemMessage(this.data.error());
  }

  protected async refresh(event: RefresherCustomEvent): Promise<void> {
    await reloadAndWait(this.data, this.injector);
    await event.target.complete();
  }

  protected async openIncome(income?: IncomeResponse): Promise<void> {
    const modal = await this.modals.create({ component: IncomeFormModal, componentProps: { income } });
    await modal.present();
    const { role } = await modal.onDidDismiss();
    if (role === 'saved' || role === 'deleted') {
      await this.feedback.success(role === 'saved' ? 'Renda salva.' : 'Renda apagada.');
      this.data.reload();
    }
  }

  protected async openGoal(): Promise<void> {
    const modal = await this.modals.create({
      component: SavingsGoalModal,
      componentProps: {
        goal: this.data.value()?.summary.savingsGoal ?? undefined,
        income: this.thisMonthPlan()?.income ?? 0,
      },
    });
    await modal.present();
    const { role } = await modal.onDidDismiss();
    if (role === 'saved' || role === 'deleted') {
      await this.feedback.success(role === 'saved' ? 'Meta salva.' : 'Meta removida.');
      this.data.reload();
    }
  }
}
