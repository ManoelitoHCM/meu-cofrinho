import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, Injector, computed, inject, resource } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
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
  IonProgressBar,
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
import { add, airplaneOutline } from 'ionicons/icons';

import { TravelGoalResponse } from '../../core/api/generated/models';
import { problemMessage } from '../../core/api/problem-message';
import { FeedbackService } from '../../core/ui/feedback.service';
import { reloadAndWait } from '../../core/ui/reload';
import { PLAN_SECTIONS, SectionNavComponent } from '../../layout/section-nav.component';
import { PlanningService } from '../planning/planning.service';
import {
  PLAN_FIT_COLORS,
  describeProgress,
  monthlyTotal,
  planFit,
  planFitMessage,
  progressOf,
  shareLabel,
} from './travel';
import { TravelGoalFormModal } from './travel-goal-form.modal';
import { TravelGoalService } from './travel-goal.service';

/** Cor da barra: verde quando atingida, cinza quando a data passou. */
const BAR_COLORS: Record<TravelGoalResponse['status'], string> = {
  ACTIVE: 'primary',
  REACHED: 'success',
  EXPIRED: 'medium',
};

/**
 * Metas de viagem (Planejar › Viagens): quanto juntar, até quando, e se as parcelas
 * de todas as metas cabem na sobra do mês do planejamento (D-166).
 */
@Component({
  selector: 'app-travel-goals',
  imports: [
    SectionNavComponent,
    CurrencyPipe,
    DatePipe,
    RouterLink,
    IonHeader,
    IonToolbar,
    IonTitle,
    IonButtons,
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
    IonProgressBar,
    IonSkeletonText,
    IonText,
  ],
  styles: `
    ion-progress-bar {
      height: 6px;
      border-radius: 3px;
      margin: 8px 0 6px;
    }
    .fit {
      margin: 0;
      font-size: 0.9rem;
    }
    .empty {
      text-align: center;
      padding: 32px 24px;
    }
    .empty ion-icon {
      font-size: 48px;
    }
  `,
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-title>Metas de viagem</ion-title>
        <ion-buttons slot="end">
          <ion-button (click)="openForm()" aria-label="Nova meta">
            <ion-icon slot="icon-only" name="add" aria-hidden="true" />
          </ion-button>
        </ion-buttons>
      </ion-toolbar>
      <ion-toolbar>
        <app-section-nav [sections]="sections" current="/planejar/viagens" />
      </ion-toolbar>
    </ion-header>

    <ion-content>
      <ion-refresher slot="fixed" (ionRefresh)="refresh($event)">
        <ion-refresher-content />
      </ion-refresher>

      @if (data.isLoading() && !data.hasValue()) {
        <ion-list inset>
          @for (i of [1, 2, 3]; track i) {
            <ion-item><ion-skeleton-text animated style="width: 70%" /></ion-item>
          }
        </ion-list>
      } @else if (data.error()) {
        <div class="ion-padding ion-text-center">
          <ion-text color="danger"><p>{{ errorMessage() }}</p></ion-text>
          <ion-button fill="outline" (click)="data.reload()">Tentar de novo</ion-button>
        </div>
      } @else if (data.value(); as value) {
        @if (value.goals.length === 0) {
          <div class="empty">
            <ion-icon name="airplane-outline" color="medium" aria-hidden="true" />
            <ion-text color="medium">
              <p>
                Cadastre a viagem, quanto quer juntar e a data: o app mostra quanto guardar por mês e se cabe no seu
                planejamento.
              </p>
            </ion-text>
            <ion-button (click)="openForm()">Criar meta</ion-button>
          </div>
        } @else {
          @if (monthly() > 0) {
            <ion-list inset>
              <ion-list-header><ion-label>Este mês</ion-label></ion-list-header>
              <ion-item lines="none">
                <ion-label>Parcelas das metas</ion-label>
                <ion-note slot="end" class="money">{{ monthly() | currency }}</ion-note>
              </ion-item>
              <ion-item button routerLink="/planejar">
                <ion-label class="ion-text-wrap">
                  <ion-text [color]="fitColor()"><p class="fit">{{ fitMessage() }}</p></ion-text>
                </ion-label>
              </ion-item>
            </ion-list>
          }

          <ion-list inset>
            @for (goal of value.goals; track goal.id) {
              <ion-item button detail [routerLink]="['/planejar/viagens', goal.id]">
                <ion-label>
                  <h2>{{ goal.name }}</h2>
                  <p>{{ goal.travelDate | date: 'longDate' }}</p>
                  <ion-progress-bar [attr.aria-label]="'Quanto já foi guardado para ' + goal.name" [value]="progress(goal)" [color]="barColor(goal)" />
                  <p>
                    <span class="money">{{ goal.saved | currency }}</span> de
                    <span class="money">{{ goal.targetAmount | currency }}</span>
                  </p>
                  <p>{{ describe(goal) }}</p>
                  @if (share(goal); as text) {
                    <p>{{ text }}</p>
                  }
                </ion-label>
              </ion-item>
            }
          </ion-list>
        }
      }
    </ion-content>
  `,
})
export class TravelGoalsPage {
  protected readonly sections = PLAN_SECTIONS;

  private readonly service = inject(TravelGoalService);
  private readonly planning = inject(PlanningService);
  private readonly modals = inject(ModalController);
  private readonly feedback = inject(FeedbackService);
  private readonly injector = inject(Injector);
  private visited = false;

  /** As metas e o mês atual do planejamento, para comparar a soma das parcelas com a sobra. */
  protected readonly data = resource({
    loader: async () => {
      const [goals, plan] = await Promise.all([this.service.list(), this.planning.summary(1)]);
      return { goals, thisMonth: plan.months[0] };
    },
  });

  protected readonly monthly = computed(() => monthlyTotal(this.data.value()?.goals ?? []));
  protected readonly fitColor = computed(() => PLAN_FIT_COLORS[planFit(this.monthly(), this.data.value()?.thisMonth)]);
  protected readonly fitMessage = computed(() => planFitMessage(this.monthly(), this.data.value()?.thisMonth));

  constructor() {
    addIcons({ add, airplaneOutline });
  }

  /**
   * O Ionic mantém esta tela viva enquanto a meta está aberta: ao voltar, recarrega para mostrar
   * os aportes novos e tirar a meta apagada.
   */
  ionViewWillEnter(): void {
    if (this.visited) {
      this.data.reload();
    }
    this.visited = true;
  }

  protected progress(goal: TravelGoalResponse): number {
    return progressOf(goal);
  }

  protected barColor(goal: TravelGoalResponse): string {
    return BAR_COLORS[goal.status];
  }

  protected describe(goal: TravelGoalResponse): string {
    return describeProgress(goal);
  }

  protected share(goal: TravelGoalResponse): string | null {
    return shareLabel(goal);
  }

  protected errorMessage(): string {
    return problemMessage(this.data.error());
  }

  protected async refresh(event: RefresherCustomEvent): Promise<void> {
    await reloadAndWait(this.data, this.injector);
    await event.target.complete();
  }

  protected async openForm(): Promise<void> {
    const modal = await this.modals.create({ component: TravelGoalFormModal });
    await modal.present();
    const { role } = await modal.onDidDismiss();
    if (role === 'saved') {
      await this.feedback.success('Meta criada.');
      this.data.reload();
    }
  }
}
