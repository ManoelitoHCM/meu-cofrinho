import { CurrencyPipe, DatePipe, PercentPipe } from '@angular/common';
import { Component, Injector, computed, inject, input, resource } from '@angular/core';
import { Router } from '@angular/router';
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
import { addCircleOutline, checkmarkCircle, createOutline, peopleOutline } from 'ionicons/icons';

import { TravelDepositResponse } from '../../core/api/generated/models';
import { problemMessage } from '../../core/api/problem-message';
import { FeedbackService } from '../../core/ui/feedback.service';
import { formatMoney } from '../../core/ui/money';
import { reloadAndWait } from '../../core/ui/reload';
import { DepositModal } from './deposit.modal';
import { monthsLabel, partLabel, progressOf, savedByOthers, shareLabel } from './travel';
import { TravelGoalFormModal } from './travel-goal-form.modal';
import { TravelGoalService } from './travel-goal.service';

/**
 * Uma meta de viagem: andamento, parcela do mês e os aportes registrados. Na meta dividida com o
 * parceiro (D-190), mostra a parte de cada um e quem guardou; só quem criou edita.
 */
@Component({
  selector: 'app-travel-goal',
  imports: [
    CurrencyPipe,
    DatePipe,
    PercentPipe,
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
    IonProgressBar,
    IonSkeletonText,
    IonText,
  ],
  styles: `
    .hero {
      padding: 24px 20px 8px;
    }
    .hero .saved {
      font-size: 2rem;
      font-family: var(--app-font-display);
      font-weight: 500;
      font-variant-numeric: tabular-nums;
      margin: 0;
    }
    .hero p {
      margin: 4px 0 0;
    }
    ion-progress-bar {
      height: 8px;
      border-radius: 4px;
      margin: 12px 0 6px;
    }
    .status {
      margin: 12px 0 0;
      font-weight: 600;
    }
    .actions {
      padding: 8px 16px 0;
    }
  `,
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-buttons slot="start">
          <ion-back-button defaultHref="/planejar/viagens" text="Metas" />
        </ion-buttons>
        <ion-title>{{ data.value()?.goal.name ?? 'Meta de viagem' }}</ion-title>
        @if (data.value()?.goal?.mine) {
          <ion-buttons slot="end">
            <ion-button (click)="edit()" aria-label="Editar meta">
              <ion-icon slot="icon-only" name="create-outline" aria-hidden="true" />
            </ion-button>
          </ion-buttons>
        }
      </ion-toolbar>
    </ion-header>

    <ion-content>
      <ion-refresher slot="fixed" (ionRefresh)="refresh($event)">
        <ion-refresher-content />
      </ion-refresher>

      @if (data.isLoading() && !data.hasValue()) {
        <div class="ion-padding">
          <ion-skeleton-text animated style="width: 50%; height: 32px" />
          <ion-skeleton-text animated style="width: 100%" />
          <ion-skeleton-text animated style="width: 100%" />
        </div>
      } @else if (data.error()) {
        <div class="ion-padding ion-text-center">
          <ion-text color="danger"><p>{{ errorMessage() }}</p></ion-text>
          <ion-button fill="outline" (click)="data.reload()">Tentar de novo</ion-button>
        </div>
      } @else if (data.value(); as value) {
        <div class="hero">
          <p class="saved money">{{ value.goal.saved | currency }}</p>
          <ion-text color="medium">
            <p>
              guardados de <span class="money">{{ value.goal.targetAmount | currency }}</span> ·
              {{ progress() | percent }}
            </p>
          </ion-text>
          <ion-progress-bar aria-label="Quanto já foi guardado" [value]="progress()" [color]="value.goal.status === 'REACHED' ? 'success' : 'primary'" />
          @if (shareText(); as text) {
            <ion-text color="medium">
              <p><ion-icon name="people-outline" aria-hidden="true" /> {{ text }}</p>
            </ion-text>
          }
          @if (value.goal.status === 'REACHED') {
            <ion-text color="success">
              <p class="status"><ion-icon name="checkmark-circle" aria-hidden="true" /> Meta atingida. Boa viagem!</p>
            </ion-text>
          } @else if (value.goal.status === 'EXPIRED') {
            <ion-text color="medium">
              <p class="status">A data da viagem passou com a meta incompleta.</p>
            </ion-text>
          }
        </div>

        <ion-list inset>
          <ion-item>
            <ion-label>Data da viagem</ion-label>
            <ion-note slot="end">{{ value.goal.travelDate | date: 'longDate' }}</ion-note>
          </ion-item>
          <ion-item>
            <ion-label>Falta</ion-label>
            <ion-note slot="end" class="money">{{ value.goal.remaining | currency }}</ion-note>
          </ion-item>
          @if (value.goal.status === 'ACTIVE') {
            <ion-item>
              <ion-label>
                Guardar por mês
                <p>{{ monthsText() }}</p>
              </ion-label>
              <ion-note slot="end" class="money">{{ value.goal.monthlyAmount | currency }}</ion-note>
            </ion-item>
            @if (value.goal.shared) {
              <ion-item>
                <ion-label>
                  Sua parte
                  <p>{{ partLabel(value.goal) }}</p>
                </ion-label>
                <ion-note slot="end" class="money">{{ value.goal.myMonthlyAmount | currency }}</ion-note>
              </ion-item>
            }
            <ion-item [lines]="others() > 0 ? 'full' : 'none'">
              <ion-label>
                Neste mês
                <p>{{ thisMonthText() }}</p>
              </ion-label>
              @if (value.goal.savedByMeThisMonth >= value.goal.myMonthlyAmount) {
                <ion-icon slot="end" name="checkmark-circle" color="success" aria-label="Parcela do mês guardada" />
              }
            </ion-item>
          }
          @if (others() > 0) {
            <ion-item lines="none">
              <ion-label>
                Quem guardou
                <p>
                  Você: <span class="money">{{ value.goal.savedByMe | currency }}</span> ·
                  {{ otherName() }}: <span class="money">{{ others() | currency }}</span>
                </p>
              </ion-label>
            </ion-item>
          }
        </ion-list>

        <div class="actions">
          <ion-button expand="block" (click)="addDeposit()">
            <ion-icon slot="start" name="add-circle-outline" aria-hidden="true" />
            Guardar dinheiro
          </ion-button>
        </div>

        <ion-list inset>
          <ion-list-header><ion-label>Aportes</ion-label></ion-list-header>
          @for (deposit of value.deposits; track deposit.id) {
            <!-- Cada um só apaga o próprio aporte (D-190): o do parceiro não é botão. -->
            <ion-item [button]="deposit.mine" detail="false" (click)="deposit.mine && removeDeposit(deposit)">
              <ion-label>
                {{ deposit.depositDate | date: 'dd/MM/yyyy' }}
                @if (others() > 0) {
                  <p>{{ deposit.mine ? 'Você' : otherName() }}</p>
                }
              </ion-label>
              <ion-note slot="end" class="money">{{ deposit.amount | currency }}</ion-note>
            </ion-item>
          } @empty {
            <ion-item lines="none">
              <ion-label color="medium" class="ion-text-wrap">
                Nenhum aporte ainda. Toque em "Guardar dinheiro" quando separar um valor para a viagem.
              </ion-label>
            </ion-item>
          }
        </ion-list>
      }
    </ion-content>
  `,
})
export class TravelGoalPage {
  /** Vem da rota /planejar/viagens/:id (withComponentInputBinding). */
  readonly id = input.required<string>();

  private readonly service = inject(TravelGoalService);
  private readonly modals = inject(ModalController);
  private readonly feedback = inject(FeedbackService);
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);

  protected readonly partLabel = partLabel;
  protected readonly data = resource({
    params: () => ({ id: this.id() }),
    loader: async ({ params }) => {
      const [goal, deposits] = await Promise.all([this.service.get(params.id), this.service.deposits(params.id)]);
      return { goal, deposits };
    },
  });

  protected readonly progress = computed(() => {
    const goal = this.data.value()?.goal;
    return goal ? progressOf(goal) : 0;
  });

  protected readonly monthsText = computed(() => {
    const months = this.data.value()?.goal.monthsLeft ?? 0;
    return months === 0 ? 'A viagem é neste mês' : `Por ${monthsLabel(months)}, até o mês anterior ao da viagem`;
  });

  /** O que eu guardei neste mês da minha parte (na meta só minha, a parcela inteira). */
  protected readonly thisMonthText = computed(() => {
    const goal = this.data.value()?.goal;
    if (!goal) {
      return '';
    }
    const text = `R$ ${formatMoney(goal.savedByMeThisMonth)} de R$ ${formatMoney(goal.myMonthlyAmount)}`;
    return goal.shared ? `Você guardou ${text}` : text;
  });

  protected readonly shareText = computed(() => {
    const goal = this.data.value()?.goal;
    return goal ? shareLabel(goal) : null;
  });

  /** O que o parceiro guardou; depois de desfeito o casal, os aportes de quem foi parceiro continuam. */
  protected readonly others = computed(() => {
    const goal = this.data.value()?.goal;
    return goal ? savedByOthers(goal) : 0;
  });
  protected readonly otherName = computed(
    () => this.data.value()?.goal.partnerName ?? 'Outra pessoa',
  );

  constructor() {
    addIcons({ addCircleOutline, checkmarkCircle, createOutline, peopleOutline });
  }

  protected errorMessage(): string {
    return problemMessage(this.data.error());
  }

  protected async refresh(event: RefresherCustomEvent): Promise<void> {
    await reloadAndWait(this.data, this.injector);
    await event.target.complete();
  }

  protected async edit(): Promise<void> {
    const modal = await this.modals.create({
      component: TravelGoalFormModal,
      componentProps: { goal: this.data.value()?.goal },
    });
    await modal.present();
    const { role } = await modal.onDidDismiss();
    if (role === 'saved') {
      await this.feedback.success('Meta salva.');
      this.data.reload();
    } else if (role === 'deleted') {
      await this.feedback.success('Meta apagada.');
      await this.router.navigateByUrl('/planejar/viagens', { replaceUrl: true });
    }
  }

  protected async addDeposit(): Promise<void> {
    const modal = await this.modals.create({ component: DepositModal, componentProps: { goal: this.data.value()?.goal } });
    await modal.present();
    const { role } = await modal.onDidDismiss();
    if (role === 'saved') {
      await this.feedback.success('Aporte registrado.');
      this.data.reload();
    }
  }

  protected async removeDeposit(deposit: TravelDepositResponse): Promise<void> {
    const confirmed = await this.feedback.confirm({
      header: 'Apagar aporte?',
      message: `O aporte de R$ ${formatMoney(deposit.amount)} sai da meta. Use quando registrou errado ou tirou o dinheiro.`,
      confirmText: 'Apagar',
      destructive: true,
    });
    if (!confirmed) {
      return;
    }
    try {
      await this.service.deleteDeposit(this.id(), deposit.id);
      await this.feedback.success('Aporte apagado.');
      this.data.reload();
    } catch (error) {
      await this.feedback.error(error);
    }
  }
}
